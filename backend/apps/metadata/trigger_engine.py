"""
Trigger Engine - Tetikleme Motoru
Integration webhook'larını dinleyip tanımlı kurallara göre aksiyonlar alır
"""

from django.utils import timezone
from django.db import connection
from django.utils.translation import gettext_lazy as _
import json
import logging
import re
from datetime import timedelta

logger = logging.getLogger(__name__)


class TriggerEngine:
    """Tetikleme motorunun ana sınıfı"""

    def process_integration_webhook(self, integration_id, payload):
        """
        Integration webhook geldiğinde çalışır

        Args:
            integration_id: IntegrationConfig ID
            payload: Webhook'tan gelen JSON data

        Returns:
            Dict: Execution sonuçları
        """
        from apps.metadata.models import TriggerConfig, TriggerLog

        start_time = timezone.now()
        results = []

        # Bu integration için aktif tetiklemeleri getir
        triggers = TriggerConfig.objects.filter(
            integration_id=integration_id,
            is_active=True,
            trigger_source='integration_webhook'
        ).prefetch_related(
            'condition_groups__conditions__check_table',
            'actions'
        ).order_by('-priority')

        for trigger in triggers:
            try:
                # Rate limiting kontrolü
                if not self._check_rate_limit(trigger):
                    logger.warning(f"Rate limit exceeded for trigger: {trigger.trigger_name}")
                    continue

                # Koşulları değerlendir
                condition_results, final_result = self._evaluate_conditions(
                    trigger,
                    payload
                )

                # Trigger logic'e göre karar ver
                should_trigger = self._should_trigger(trigger, final_result)

                if should_trigger:
                    # Aksiyonları çalıştır
                    actions_taken = self._execute_actions(trigger, payload)

                    # İstatistikleri güncelle
                    trigger.trigger_count += 1
                    trigger.last_triggered_at = timezone.now()
                    trigger.save(update_fields=['trigger_count', 'last_triggered_at'])

                    status = 'success'
                else:
                    actions_taken = []
                    status = 'skipped'

                # Log kaydet
                execution_time = (timezone.now() - start_time).total_seconds() * 1000

                TriggerLog.objects.create(
                    config=trigger,
                    integration_id=integration_id,
                    payload=payload,
                    conditions_result=condition_results,
                    final_result=final_result,
                    actions_taken=actions_taken,
                    status=status,
                    execution_time_ms=int(execution_time)
                )

                results.append({
                    'trigger': trigger.trigger_name,
                    'triggered': should_trigger,
                    'actions': len(actions_taken)
                })

            except Exception as e:
                logger.error(f"Error processing trigger {trigger.trigger_name}: {str(e)}")
                TriggerLog.objects.create(
                    config=trigger,
                    integration_id=integration_id,
                    payload=payload,
                    conditions_result={},
                    final_result=False,
                    actions_taken=[],
                    status='failed',
                    error_message=str(e),
                    execution_time_ms=int((timezone.now() - start_time).total_seconds() * 1000)
                )

        return {
            'processed_triggers': len(results),
            'results': results
        }

    def _check_rate_limit(self, trigger):
        """Rate limiting kontrolü"""
        from apps.metadata.models import TriggerRateLimit

        now = timezone.now()
        window_start = now.replace(second=0, microsecond=0)  # Dakika başı

        rate_limit, created = TriggerRateLimit.objects.get_or_create(
            config=trigger,
            window_start=window_start,
            defaults={'trigger_count': 0}
        )

        if rate_limit.trigger_count >= trigger.max_triggers_per_minute:
            return False

        rate_limit.trigger_count += 1
        rate_limit.save()
        return True

    def _evaluate_conditions(self, trigger, payload):
        """Tüm koşulları değerlendir"""
        group_results = []
        condition_details = {}

        for group in trigger.condition_groups.all():
            group_result = self._evaluate_condition_group(group, payload, condition_details)
            group_results.append({
                'group_id': group.id,
                'group_type': group.group_type,
                'result': group_result
            })

        # Tüm grupların final sonucunu hesapla
        # Şimdilik basit: hepsi AND ise hepsi True olmalı
        if not group_results:
            final_result = True
        else:
            # İlk grup olmazsa false
            final_result = all(gr['result'] for gr in group_results)

        return condition_details, final_result

    def _evaluate_condition_group(self, group, payload, condition_details):
        """Bir koşul grubunu değerlendir"""
        condition_results = []

        for condition in group.conditions.all():
            result = self._evaluate_single_condition(condition, payload)
            condition_details[f"condition_{condition.id}"] = result
            condition_results.append(result)

        if not condition_results:
            return True

        if group.group_type == 'AND':
            return all(condition_results)
        else:  # OR
            return any(condition_results)

    def _evaluate_single_condition(self, condition, payload):
        """Tek bir koşulu değerlendir"""
        # Payload'dan değeri al (JSON path)
        try:
            value = self._get_nested_value(payload, condition.payload_field_path)
        except (KeyError, IndexError, TypeError) as e:
            logger.warning(f"Field not found in payload: {condition.payload_field_path} - {str(e)}")
            return False

        # Transform uygula
        if condition.transform_before_check:
            value = self._transform_value(value, condition.transform_before_check)

        # Condition type'a göre kontrol et
        if condition.condition_type == 'field_exists_in_table':
            return self._check_exists_in_table(
                value,
                condition.check_table,
                condition.check_table_column
            )

        elif condition.condition_type == 'field_not_exists_in_table':
            return not self._check_exists_in_table(
                value,
                condition.check_table,
                condition.check_table_column
            )

        elif condition.condition_type == 'field_comparison':
            return self._compare_values_advanced(
                value,
                condition,
                payload
            )

        elif condition.condition_type == 'field_regex':
            if condition.regex_pattern:
                return bool(re.match(condition.regex_pattern, str(value)))
            return False

        return False

    def _get_nested_value(self, data, path):
        """JSON path ile nested değer al"""
        if not path:
            return data

        keys = path.split('.')
        value = data
        for key in keys:
            if isinstance(value, dict):
                value = value[key]
            elif isinstance(value, list):
                value = value[int(key)]
            else:
                raise KeyError(f"Cannot navigate path: {path}")
        return value

    def _transform_value(self, value, transform_type):
        """Değeri transform et"""
        if value is None:
            return value

        if transform_type == 'trim':
            return str(value).strip()
        elif transform_type == 'uppercase':
            return str(value).upper()
        elif transform_type == 'lowercase':
            return str(value).lower()
        elif transform_type == 'strip_special':
            return re.sub(r'[^a-zA-Z0-9]', '', str(value))
        return value

    def _check_exists_in_table(self, value, table_metadata, column_name):
        """Tabloda değer var mı kontrol et"""
        if not table_metadata or not column_name:
            return False

        # Dinamik SQL query
        table_name = table_metadata.table_name
        db_alias = table_metadata.database_alias or 'default'

        try:
            with connection.cursor() as cursor:
                # SQL injection'a karşı parameterized query
                query = f"SELECT 1 FROM {table_name} WHERE {column_name} = %s LIMIT 1"
                cursor.execute(query, [value])
                return cursor.fetchone() is not None
        except Exception as e:
            logger.error(f"Error checking table {table_name}.{column_name}: {str(e)}")
            return False

    def _compare_values(self, value, operator, comparison_value):
        """İki değeri karşılaştır"""
        if not operator:
            return False

        try:
            if operator == 'equals':
                return str(value) == str(comparison_value)
            elif operator == 'not_equals':
                return str(value) != str(comparison_value)
            elif operator == 'greater_than':
                return float(value) > float(comparison_value)
            elif operator == 'less_than':
                return float(value) < float(comparison_value)
            elif operator == 'contains':
                return str(comparison_value) in str(value)
            elif operator == 'not_contains':
                return str(comparison_value) not in str(value)
            elif operator == 'starts_with':
                return str(value).startswith(str(comparison_value))
            elif operator == 'ends_with':
                return str(value).endswith(str(comparison_value))
            elif operator == 'is_null':
                return value is None or value == ''
            elif operator == 'is_not_null':
                return value is not None and value != ''
            elif operator == 'in_list':
                # comparison_value: "a,b,c" formatında
                list_values = [v.strip() for v in str(comparison_value).split(',')]
                return str(value) in list_values
            elif operator == 'not_in_list':
                list_values = [v.strip() for v in str(comparison_value).split(',')]
                return str(value) not in list_values
        except (ValueError, TypeError) as e:
            logger.error(f"Error comparing values: {value} {operator} {comparison_value} - {str(e)}")
            return False

        return False

    def _compare_values_advanced(self, left_value, condition, payload):
        """
        Gelişmiş karşılaştırma - kolon, payload veya static değer
        Between operatörünü destekler
        """
        operator = condition.operator

        if operator == 'between':
            # Between için iki değer gerekli (min ve max)
            min_value = self._get_comparison_value(
                payload,
                condition.comparison_type,
                condition.comparison_value,
                condition.comparison_column,
                condition.comparison_payload_field,
                condition.comparison_table,
                condition.payload_field_path,
                condition.check_table_column
            )

            max_value = self._get_comparison_value(
                payload,
                condition.comparison_type_max,
                condition.comparison_value_max,
                condition.comparison_column_max,
                condition.comparison_payload_field_max,
                condition.comparison_table_max,
                condition.payload_field_path,
                condition.check_table_column
            )

            # Convert to comparable values
            try:
                # Try numeric comparison first
                return float(min_value) <= float(left_value) <= float(max_value)
            except (ValueError, TypeError):
                # Fall back to string comparison
                return str(min_value) <= str(left_value) <= str(max_value)

        elif operator == 'greater_equal':
            right_value = self._get_comparison_value(
                payload,
                condition.comparison_type,
                condition.comparison_value,
                condition.comparison_column,
                condition.comparison_payload_field,
                condition.comparison_table,
                condition.payload_field_path,
                condition.check_table_column
            )
            try:
                return float(left_value) >= float(right_value)
            except (ValueError, TypeError):
                return str(left_value) >= str(right_value)

        elif operator == 'less_equal':
            right_value = self._get_comparison_value(
                payload,
                condition.comparison_type,
                condition.comparison_value,
                condition.comparison_column,
                condition.comparison_payload_field,
                condition.comparison_table,
                condition.payload_field_path,
                condition.check_table_column
            )
            try:
                return float(left_value) <= float(right_value)
            except (ValueError, TypeError):
                return str(left_value) <= str(right_value)

        else:
            # Diğer operatörler için tek değer
            right_value = self._get_comparison_value(
                payload,
                condition.comparison_type,
                condition.comparison_value,
                condition.comparison_column,
                condition.comparison_payload_field,
                condition.comparison_table,
                condition.payload_field_path,
                condition.check_table_column
            )
            return self._compare_values(left_value, operator, right_value)

    def _get_comparison_value(self, payload, comp_type, static_val,
                              column, payload_field, table,
                              lookup_field_path=None, lookup_column=None):
        """
        Karşılaştırma değerini kaynağına göre al
        - static_value: Sabit değer kullan
        - table_column: Tablodaki kolondan al (lookup_field_path ile eşleşen satırdan)
        - payload_field: Payload'daki alandan al

        Args:
            lookup_field_path: Payload'dan alınacak değerin path'i (örn: "card_no")
            lookup_column: Tabloda arama yapılacak kolon (örn: "card_no")
        """
        if comp_type == 'static_value':
            return static_val

        elif comp_type == 'table_column' and table and column:
            # Tablodaki kolondan değeri al
            # Eğer lookup bilgisi varsa, önce eşleşen satırı bul
            try:
                table_name = table.table_name
                db_alias = table.database_alias or 'default'

                with connection.cursor() as cursor:
                    # Eğer lookup field path ve lookup column varsa, eşleşen satırı bul
                    if lookup_field_path and lookup_column:
                        try:
                            # Payload'dan lookup değerini al
                            lookup_value = self._get_nested_value(payload, lookup_field_path)

                            # Eşleşen satırdan column değerini al
                            query = f"SELECT {column} FROM {table_name} WHERE {lookup_column} = %s LIMIT 1"
                            cursor.execute(query, [lookup_value])
                            result = cursor.fetchone()

                            if result:
                                logger.info(f"Found match in {table_name}.{lookup_column}={lookup_value}, returning {column}={result[0]}")
                                return result[0]
                            else:
                                logger.warning(f"No match found in {table_name}.{lookup_column}={lookup_value}")
                                return None
                        except Exception as lookup_error:
                            logger.warning(f"Lookup failed, falling back to first row: {str(lookup_error)}")
                            # Fall back to first row if lookup fails

                    # Fallback: Tablodaki ilk satırdan değeri al
                    query = f"SELECT {column} FROM {table_name} LIMIT 1"
                    cursor.execute(query)
                    result = cursor.fetchone()
                    return result[0] if result else None

            except Exception as e:
                logger.error(f"Error fetching table column {table_name}.{column}: {str(e)}")
                return None

        elif comp_type == 'payload_field' and payload_field:
            # Payload'dan değer al
            try:
                return self._get_nested_value(payload, payload_field)
            except (KeyError, IndexError, TypeError) as e:
                logger.warning(f"Field not found in payload: {payload_field} - {str(e)}")
                return None

        return static_val  # Default olarak static değeri döndür

    def _should_trigger(self, trigger, final_result):
        """Trigger logic'e göre tetiklenmeli mi?"""
        if trigger.trigger_logic == 'if_conditions_met':
            return final_result  # Koşullar sağlanıyorsa tetikle
        else:  # if_conditions_fail
            return not final_result  # Koşullar sağlanmıyorsa tetikle

    def _execute_actions(self, trigger, payload):
        """Aksiyonları çalıştır"""
        actions_taken = []

        for action in trigger.actions.all():
            try:
                result = None

                if action.action_type == 'show_popup':
                    result = self._action_show_popup(action, payload)

                elif action.action_type == 'send_email':
                    result = self._action_send_email(action, payload)

                elif action.action_type == 'send_sms':
                    result = self._action_send_sms(action, payload)

                elif action.action_type == 'log_message':
                    result = self._action_log_message(action, payload)

                actions_taken.append({
                    'action_id': action.id,
                    'action_type': action.action_type,
                    'status': 'success',
                    'result': result
                })

            except Exception as e:
                logger.error(f"Action failed: {action.action_type} - {str(e)}")
                actions_taken.append({
                    'action_id': action.id,
                    'action_type': action.action_type,
                    'status': 'failed',
                    'error': str(e)
                })

        return actions_taken

    def _action_show_popup(self, action, payload):
        """Popup göster aksiyonu"""
        from apps.metadata.models import PopupMetadata, PopupHistory
        from django.contrib.auth.models import User

        # Template'i render et
        content = self._render_template(action.popup_template, payload)
        title = self._render_template(action.popup_title, payload)

        # PopupMetadata oluştur
        popup = PopupMetadata.objects.create(
            popup_name=f"trigger_{int(timezone.now().timestamp())}",
            display_title=title or "Sistem Bildirimi",
            content_template=content,
            trigger='integration_webhook',
            auto_close_seconds=action.popup_auto_close,
            show_close_button=True,
            is_active=True,
            priority=999  # Yüksek öncelik
        )

        # PopupHistory oluştur - bildirimi kullanıcılara göster
        # Eğer özel bir kullanıcı belirtilmemişse, süperadmin'e göster
        target_user = None
        try:
            # Varsayılan olarak süperadmin kullanıcısına göster
            target_user = User.objects.filter(is_superuser=True).first()
        except:
            pass

        history = PopupHistory.objects.create(
            popup=popup,
            user=target_user,  # None ise tüm kullanıcılar görecek
            rendered_content=content,
            variable_values={},
            status='shown'
        )

        logger.info(f"Popup created: ID={popup.id}, History ID={history.id}, User={target_user.username if target_user else 'All'}")

        return {
            'popup_id': popup.id,
            'history_id': history.id,
            'title': title,
            'content': content,
            'user': target_user.username if target_user else 'All Users'
        }

    def _action_send_email(self, action, payload):
        """Email gönder aksiyonu"""
        # TODO: Email gönderme sistemi entegrasyonu
        subject = self._render_template(action.email_subject, payload)
        body = self._render_template(action.email_body_template, payload)

        logger.info(f"Email would be sent: {subject} to {action.email_recipients}")

        return {
            'recipients': action.email_recipients,
            'subject': subject,
            'sent': False,  # TODO: Implement actual sending
            'message': 'Email service not configured yet'
        }

    def _action_send_sms(self, action, payload):
        """SMS gönder aksiyonu"""
        # TODO: SMS servisi entegrasyonu
        message = self._render_template(action.sms_template, payload)

        logger.info(f"SMS would be sent: {message} to {action.sms_recipients}")

        return {
            'recipients': action.sms_recipients,
            'message': message,
            'sent': False,  # TODO: Implement actual sending
            'message': 'SMS service not configured yet'
        }

    def _action_log_message(self, action, payload):
        """Log kaydet aksiyonu"""
        message = self._render_template(action.log_message_template, payload)

        log_level = action.log_level
        if log_level == 'DEBUG':
            logger.debug(message)
        elif log_level == 'INFO':
            logger.info(message)
        elif log_level == 'WARNING':
            logger.warning(message)
        elif log_level == 'ERROR':
            logger.error(message)
        elif log_level == 'CRITICAL':
            logger.critical(message)

        return {
            'message': message,
            'level': log_level,
            'logged': True
        }

    def _render_template(self, template, payload):
        """Dinamik template'i render et"""
        if not template:
            return ""

        # Basit placeholder replacement: {key} -> payload[key]
        def replacer(match):
            key = match.group(1)
            try:
                value = self._get_nested_value(payload, key)
                return str(value)
            except:
                return match.group(0)  # Bulunamazsa olduğu gibi bırak

        return re.sub(r'\{([\w\.]+)\}', replacer, template)
