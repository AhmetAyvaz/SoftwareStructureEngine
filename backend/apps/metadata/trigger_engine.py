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
            trigger_source__in=['webhook', 'both', 'integration_webhook']  # Hem yeni hem eski format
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

        # ==================== ZAMAN ARALIĞI KONTROLÜ ====================
        # Eğer time_range ayarları varsa, zaman aralığı kontrolü yap
        # Bu kontrol, değerin zaman aralığında olup olmadığını belirler
        # trigger_logic = if_conditions_fail → Koşul FALSE olunca tetikle
        # Yani: Araç zaman aralığındaysa (izinli) → Koşul TRUE olmalı → Tetikleme YOK
        if condition.time_range_payload_key and condition.time_range_table:
            time_range_result = self._check_time_range(condition, payload, value)
            logger.info(f"Time range check for condition {condition.id}: result={time_range_result}, value={value}")
            if time_range_result:
                # Değer zaman aralığında bulundu = İZİNLİ = Koşul BAŞARILI (TRUE)
                # Bu sayede if_conditions_fail mantığıyla trigger çalışmaz
                logger.info(f"Time range check PASSED (value in time range) - condition SUCCEEDS (TRUE) to prevent trigger")
                return True

        # Condition type'a göre kontrol et
        if condition.condition_type == 'field_exists_in_table':
            # Ana tabloda kontrol
            main_result = self._check_exists_in_table(
                value,
                condition.check_table,
                condition.check_table_column,
                condition.check_daily_only,
                condition.daily_check_column
            )
            
            # Eğer ana tabloda bulunduysa TRUE döndür
            if main_result:
                logger.info(f"Value {value} found in main table {condition.check_table}")
                return True
            
            # Ek tabloları kontrol et (OR mantığı)
            additional_tables = condition.additional_check_tables or []
            if additional_tables:
                for extra_table in additional_tables:
                    extra_table_id = extra_table.get('table')
                    extra_column = extra_table.get('column')
                    
                    if extra_table_id and extra_column:
                        try:
                            from apps.metadata.models import TableMetadata
                            extra_table_meta = TableMetadata.objects.get(id=extra_table_id)
                            extra_result = self._check_exists_in_table(
                                value,
                                extra_table_meta,
                                extra_column,
                                condition.check_daily_only,
                                condition.daily_check_column
                            )
                            if extra_result:
                                logger.info(f"Value {value} found in additional table {extra_table_meta.table_name}.{extra_column}")
                                return True
                        except Exception as e:
                            logger.warning(f"Error checking additional table {extra_table_id}: {str(e)}")
                            continue
            
            # Hiçbir tabloda bulunamadı
            return False

        elif condition.condition_type == 'field_not_exists_in_table':
            return not self._check_exists_in_table(
                value,
                condition.check_table,
                condition.check_table_column,
                condition.check_daily_only,
                condition.daily_check_column
            )

        elif condition.condition_type == 'field_comparison':
            # Aggregate vs target karşılaştırması: COUNT(tablo) >= hedef_değer
            if condition.comparison_type == 'aggregate_query' and condition.count_target_value_source:
                return self._compare_aggregate_vs_target(condition, payload)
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

    def _check_exists_in_table(self, value, table_metadata, column_name, check_daily_only=False, daily_check_column=None):
        """
        Tabloda değer var mı kontrol et
        
        Args:
            value: Kontrol edilecek değer
            table_metadata: TableMetadata nesnesi
            column_name: Kontrol edilecek kolon adı
            check_daily_only: Sadece bugünkü kayıtlara mı bakılsın?
            daily_check_column: Günlük kontrol için kullanılacak tarih kolonu
        """
        if not table_metadata or not column_name:
            return False

        # Dinamik SQL query
        table_name = table_metadata.table_name
        db_alias = table_metadata.database_alias or 'default'

        try:
            with connection.cursor() as cursor:
                # SQL injection'a karşı parameterized query
                query = f"SELECT 1 FROM {table_name} WHERE {column_name} = %s"
                params = [value]
                
                # Günlük kayıt kontrolü
                if check_daily_only:
                    date_column = daily_check_column or 'created_at'
                    query += f" AND DATE({date_column}) = CURRENT_DATE"
                
                query += " LIMIT 1"
                cursor.execute(query, params)
                return cursor.fetchone() is not None
        except Exception as e:
            logger.error(f"Error checking table {table_name}.{column_name}: {str(e)}")
            return False

    def _check_time_range(self, condition, payload, lookup_value):
        """
        Zaman aralığı kontrolü yap
        
        Args:
            condition: TriggerCondition nesnesi
            payload: Webhook payload
            lookup_value: Tablo araması için kullanılacak değer (örn: plaka)
        
        Returns:
            bool: Zaman aralığında mı?
        """
        try:
            # Payload'dan zaman değerini al
            time_value = self._get_nested_value(payload, condition.time_range_payload_key)
            if not time_value:
                logger.warning(f"Time range payload key not found: {condition.time_range_payload_key}")
                return False
            
            # Zaman aralığı tablosu ve kolonları
            time_range_table = condition.time_range_table
            start_column = condition.time_range_start_column
            end_column = condition.time_range_end_column
            lookup_column = condition.time_range_lookup_column  # YENİ: Arama kolonu
            
            if not time_range_table or not start_column or not end_column:
                logger.warning("Time range check requires table, start_column and end_column")
                return False
            
            table_name = time_range_table.table_name
            
            # Payload'daki zaman değerini datetime'a dönüştür
            from datetime import datetime
            from dateutil import parser as date_parser
            
            try:
                if isinstance(time_value, str):
                    payload_time = date_parser.parse(time_value)
                elif isinstance(time_value, (int, float)):
                    # Unix timestamp
                    payload_time = datetime.fromtimestamp(time_value)
                else:
                    payload_time = time_value
            except Exception as e:
                logger.error(f"Failed to parse time value '{time_value}': {str(e)}")
                return False
            
            logger.info(f"Time range check: lookup_value={lookup_value}, payload_time={payload_time}, table={table_name}, lookup_column={lookup_column}")
            
            with connection.cursor() as cursor:
                if lookup_column:
                    # Zaman aralığı tablosunda lookup_column ile ara
                    query = f"""
                        SELECT 1 FROM {table_name} 
                        WHERE {lookup_column} = %s 
                        AND %s BETWEEN {start_column} AND {end_column}
                        LIMIT 1
                    """
                    cursor.execute(query, [lookup_value, payload_time])
                    logger.info(f"Time range query: SELECT 1 FROM {table_name} WHERE {lookup_column} = '{lookup_value}' AND '{payload_time}' BETWEEN {start_column} AND {end_column}")
                else:
                    # lookup_column yoksa, sadece zaman aralığı kontrolü
                    query = f"""
                        SELECT 1 FROM {table_name} 
                        WHERE %s BETWEEN {start_column} AND {end_column}
                        LIMIT 1
                    """
                    cursor.execute(query, [payload_time])
                
                result = cursor.fetchone() is not None
                logger.info(f"Time range check result: {result}")
                return result
                
        except Exception as e:
            logger.error(f"Error in time range check: {str(e)}")
            import traceback
            logger.error(traceback.format_exc())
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
        Gelişmiş karşılaştırma - kolon, payload, static değer veya aggregate query
        Between operatörünü destekler
        """
        operator = condition.operator

        if operator == 'between':
            # Between için iki değer gerekli (min ve max)
            min_value = self._get_comparison_value_from_condition(
                condition,
                payload,
                use_max=False
            )

            max_value = self._get_comparison_value_from_condition(
                condition,
                payload,
                use_max=True
            )

            # Convert to comparable values
            try:
                # Try numeric comparison first
                return float(min_value) <= float(left_value) <= float(max_value)
            except (ValueError, TypeError):
                # Fall back to string comparison
                return str(min_value) <= str(left_value) <= str(max_value)

        elif operator == 'greater_equal':
            right_value = self._get_comparison_value_from_condition(
                condition,
                payload,
                use_max=False
            )
            try:
                return float(left_value) >= float(right_value)
            except (ValueError, TypeError):
                return str(left_value) >= str(right_value)

        elif operator == 'less_equal':
            right_value = self._get_comparison_value_from_condition(
                condition,
                payload,
                use_max=False
            )
            try:
                return float(left_value) <= float(right_value)
            except (ValueError, TypeError):
                return str(left_value) <= str(right_value)

        else:
            # Diğer operatörler için tek değer
            right_value = self._get_comparison_value_from_condition(
                condition,
                payload,
                use_max=False
            )
            return self._compare_values(left_value, operator, right_value)

    def _compare_aggregate_vs_target(self, condition, payload):
        """
        Aggregate sonucunu count_target ile karşılaştır.
        SOL = COUNT/SUM/AVG result (aggregate query)
        SAĞ = count_target (static, table_column, veya payload_field)

        Otomatik filtre oluşturur:
        - check_table_column = payload değeri (örn: plaka = '34ATA841')
        - check_daily_only ise DATE(created_at) = CURRENT_DATE
        """
        # --- SOL TARAF: Aggregate sorgu ---
        filters = list(condition.aggregate_filters or [])

        # Filtreler boşsa mevcut koşul alanlarından otomatik oluştur
        if not filters:
            if condition.check_table_column and condition.payload_field_path:
                filters.append({
                    'column': condition.check_table_column,
                    'operator': 'equals',
                    'value_source': 'payload',
                    'value': condition.payload_field_path
                })

        aggregate_table = condition.aggregate_table or condition.check_table
        left_value = self._execute_aggregate_query_with_daily(
            aggregate_type=condition.aggregate_type or 'count',
            table_metadata=aggregate_table,
            column_name=condition.aggregate_column,
            filters=filters,
            payload=payload,
            check_daily_only=condition.check_daily_only,
            daily_check_column=condition.daily_check_column
        )

        if left_value is None:
            left_value = 0

        logger.info(f"Aggregate SOL değer: {left_value}")

        # --- SAĞ TARAF: Count target değeri ---
        right_value = self._get_count_target_value(condition, payload)

        logger.info(f"Count target SAĞ değer: {right_value}")

        # --- KARŞILAŞTIR ---
        operator = condition.operator
        try:
            left_float = float(left_value)
            right_float = float(right_value)

            if operator == 'equals':
                result = left_float == right_float
            elif operator == 'not_equals':
                result = left_float != right_float
            elif operator == 'greater_than':
                result = left_float > right_float
            elif operator == 'less_than':
                result = left_float < right_float
            elif operator == 'greater_equal':
                result = left_float >= right_float
            elif operator == 'less_equal':
                result = left_float <= right_float
            else:
                result = self._compare_values(left_value, operator, right_value)

            logger.info(f"Aggregate karşılaştırma: {left_float} {operator} {right_float} = {result}")
            return result
        except (ValueError, TypeError) as e:
            logger.error(f"Aggregate karşılaştırma hatası: {left_value} {operator} {right_value} - {str(e)}")
            return False

    def _execute_aggregate_query_with_daily(self, aggregate_type, table_metadata, column_name,
                                             filters, payload, check_daily_only=False,
                                             daily_check_column=None):
        """
        Aggregate sorgu çalıştır + günlük filtre desteği

        Args:
            aggregate_type: count, sum, avg, min, max
            table_metadata: TableMetadata nesnesi
            column_name: Aggregate kolonu (COUNT için None olabilir)
            filters: Filter listesi
            payload: Webhook payload
            check_daily_only: Sadece bugünkü kayıtlar
            daily_check_column: Günlük kontrol için tarih kolonu
        """
        if not table_metadata:
            logger.error("Aggregate query: table_metadata gerekli")
            return None

        table_name = table_metadata.table_name

        try:
            if aggregate_type == 'count':
                agg_expr = "COUNT(*)"
            elif aggregate_type == 'sum' and column_name:
                agg_expr = f"SUM({column_name})"
            elif aggregate_type == 'avg' and column_name:
                agg_expr = f"AVG({column_name})"
            elif aggregate_type == 'min' and column_name:
                agg_expr = f"MIN({column_name})"
            elif aggregate_type == 'max' and column_name:
                agg_expr = f"MAX({column_name})"
            else:
                agg_expr = "COUNT(*)"

            # WHERE clause oluştur
            where_clause, where_params = self._build_filter_conditions(filters, payload)

            # Günlük filtre ekle
            if check_daily_only:
                date_col = daily_check_column or 'created_at'
                daily_clause = f"DATE({date_col}) = CURRENT_DATE"
                if where_clause:
                    where_clause = f"{where_clause} AND {daily_clause}"
                else:
                    where_clause = daily_clause

            # Sorgu oluştur ve çalıştır
            if where_clause:
                query = f"SELECT {agg_expr} FROM {table_name} WHERE {where_clause}"
            else:
                query = f"SELECT {agg_expr} FROM {table_name}"

            logger.info(f"Aggregate sorgu: {query} params: {where_params}")

            with connection.cursor() as cursor:
                cursor.execute(query, where_params)
                result = cursor.fetchone()
                if result and result[0] is not None:
                    return result[0]
                return 0 if aggregate_type == 'count' else None

        except Exception as e:
            logger.error(f"Aggregate sorgu hatası ({table_name}): {str(e)}")
            return None

    def _get_comparison_value_from_condition(self, condition, payload, use_max=False):
        """
        Condition nesnesinden karşılaştırma değerini al
        Aggregate query desteği eklenmiş versiyon

        Args:
            condition: TriggerCondition nesnesi
            payload: Webhook payload
            use_max: Between operatörü için max değeri mi kullanılacak?

        Returns:
            Comparison value
        """
        if use_max:
            comp_type = condition.comparison_type_max
            static_val = condition.comparison_value_max
            column = condition.comparison_column_max
            payload_field = condition.comparison_payload_field_max
            table = condition.comparison_table_max
        else:
            comp_type = condition.comparison_type
            static_val = condition.comparison_value
            column = condition.comparison_column
            payload_field = condition.comparison_payload_field
            table = condition.comparison_table

        # Aggregate query desteği
        if comp_type == 'aggregate_query':
            return self._execute_aggregate_query(
                aggregate_type=condition.aggregate_type,
                table_metadata=condition.aggregate_table,
                column_name=condition.aggregate_column,
                filters=condition.aggregate_filters or [],
                payload=payload
            )

        # COUNT karşılaştırması için count_target_value_source kullan (offset dahil)
        if condition.count_target_value_source:
            return self._get_count_target_value(condition, payload)

        # Diğer tipler için mevcut metodu kullan
        return self._get_comparison_value(
            payload=payload,
            comp_type=comp_type,
            static_val=static_val,
            column=column,
            payload_field=payload_field,
            table=table,
            lookup_field_path=condition.payload_field_path,
            lookup_column=condition.check_table_column
        )

    def _get_comparison_value(self, payload, comp_type, static_val,
                              column, payload_field, table,
                              lookup_field_path=None, lookup_column=None):
        """
        Karşılaştırma değerini kaynağına göre al
        - static_value: Sabit değer kullan
        - table_column: Tablodaki kolondan al (lookup_field_path ile eşleşen satırdan)
        - payload_field: Payload'daki alandan al
        - aggregate_query: Aggregate sorgu sonucunu al (condition nesnesinden)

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

    def _get_count_target_value(self, condition, payload):
        """
        COUNT karşılaştırması için hedef değeri al (offset dahil)

        Args:
            condition: TriggerCondition nesnesi
            payload: Webhook payload

        Returns:
            Hedef değer (offset uygulanmış)
        """
        base_value = 0
        source = condition.count_target_value_source or 'static_value'

        if source == 'static_value':
            base_value = condition.count_target_value or 0
        elif source == 'table_column':
            # Tablodaki kolondan değeri al
            if condition.count_target_table and condition.count_target_column:
                try:
                    table_name = condition.count_target_table.table_name
                    column = condition.count_target_column

                    # Payload'dan lookup değerini al (payload_field_path ile eşleşen kolon)
                    lookup_value = None
                    # Hedef tabloda arama için count_target_lookup_column öncelikli
                    lookup_column = getattr(condition, 'count_target_lookup_column', None) or condition.check_table_column
                    if condition.payload_field_path and lookup_column:
                        lookup_value = self._get_nested_value(payload, condition.payload_field_path)

                    with connection.cursor() as cursor:
                        if lookup_value and lookup_column:
                            # Lookup ile eşleşen satırdan değeri al
                            query = f"SELECT {column} FROM {table_name} WHERE {lookup_column} = %s LIMIT 1"
                            cursor.execute(query, [lookup_value])
                        else:
                            # İlk satırdan değeri al
                            query = f"SELECT {column} FROM {table_name} LIMIT 1"
                            cursor.execute(query)

                        result = cursor.fetchone()
                        if result and result[0] is not None:
                            base_value = float(result[0])
                            logger.info(f"Count target value from table {table_name}.{column}: {base_value}")
                        else:
                            logger.warning(f"No value found in {table_name}.{column}")
                            base_value = 0
                except Exception as e:
                    logger.error(f"Error getting count target value from table: {str(e)}")
                    base_value = 0
        elif source == 'payload_field':
            # Payload'daki alandan değeri al
            if condition.count_target_payload_field:
                try:
                    value = self._get_nested_value(payload, condition.count_target_payload_field)
                    base_value = float(value) if value is not None else 0
                    logger.info(f"Count target value from payload field {condition.count_target_payload_field}: {base_value}")
                except (KeyError, IndexError, TypeError, ValueError) as e:
                    logger.warning(f"Error getting count target value from payload: {str(e)}")
                    base_value = 0

        # Offset ekle
        offset = condition.count_target_offset or 0
        final_value = base_value + offset

        logger.info(f"Count target final value: {base_value} + {offset} = {final_value}")
        return final_value

    def _execute_aggregate_query(self, aggregate_type, table_metadata, column_name, filters, payload):
        """
        Aggregate sorgu çalıştır (COUNT, SUM, AVG, MIN, MAX)

        Args:
            aggregate_type: count, sum, avg, min, max
            table_metadata: TableMetadata nesnesi
            column_name: Aggregate yapılacak kolon (COUNT için None olabilir)
            filters: Filter conditions listesi [{'column': 'x', 'operator': 'equals', 'value_source': 'static', 'value': 'y'}]
            payload: Webhook payload (dynamic değerler için)

        Returns:
            Aggregate sonuç değeri (int/float)
        """
        if not table_metadata:
            logger.error("Aggregate query: table_metadata is required")
            return None

        table_name = table_metadata.table_name
        db_alias = table_metadata.database_alias or 'default'

        try:
            # Aggregate function'ı belirle
            if aggregate_type == 'count':
                agg_expr = "COUNT(*)"
            elif aggregate_type == 'sum':
                if not column_name:
                    logger.error("SUM aggregate requires column_name")
                    return None
                agg_expr = f"SUM({column_name})"
            elif aggregate_type == 'avg':
                if not column_name:
                    logger.error("AVG aggregate requires column_name")
                    return None
                agg_expr = f"AVG({column_name})"
            elif aggregate_type == 'min':
                if not column_name:
                    logger.error("MIN aggregate requires column_name")
                    return None
                agg_expr = f"MIN({column_name})"
            elif aggregate_type == 'max':
                if not column_name:
                    logger.error("MAX aggregate requires column_name")
                    return None
                agg_expr = f"MAX({column_name})"
            else:
                logger.error(f"Unknown aggregate type: {aggregate_type}")
                return None

            # WHERE clause'u oluştur
            where_clause, where_params = self._build_filter_conditions(filters, payload)

            # SQL sorgusu oluştur
            if where_clause:
                query = f"SELECT {agg_expr} FROM {table_name} WHERE {where_clause}"
            else:
                query = f"SELECT {agg_expr} FROM {table_name}"

            logger.info(f"Executing aggregate query: {query} with params: {where_params}")

            with connection.cursor() as cursor:
                cursor.execute(query, where_params)
                result = cursor.fetchone()

                if result and result[0] is not None:
                    return result[0]
                else:
                    # COUNT için 0 döndür, diğerleri için None
                    return 0 if aggregate_type == 'count' else None

        except Exception as e:
            logger.error(f"Error executing aggregate query on {table_name}: {str(e)}")
            return None

    def _build_filter_conditions(self, filters, payload):
        """
        Filter conditions listesinden WHERE clause oluştur

        Args:
            filters: [{'column': 'status', 'operator': 'equals', 'value_source': 'static', 'value': 'active'}]
            payload: Webhook payload (dynamic değerler için)

        Returns:
            (where_clause_str, params_list)
        """
        if not filters or not isinstance(filters, list):
            return "", []

        conditions = []
        params = []

        for filter_item in filters:
            column = filter_item.get('column')
            operator = filter_item.get('operator')
            value_source = filter_item.get('value_source', 'static')
            value = filter_item.get('value')

            if not column or not operator:
                continue

            # Değeri kaynağına göre al
            if value_source == 'static':
                actual_value = value
            elif value_source == 'payload':
                try:
                    actual_value = self._get_nested_value(payload, value)
                except Exception as e:
                    logger.warning(f"Could not get payload value for {value}: {str(e)}")
                    actual_value = None
            elif value_source == 'computed':
                # Computed değerler (NOW(), CURRENT_DATE, etc.)
                if value == 'NOW()':
                    actual_value = timezone.now()
                else:
                    actual_value = value
            else:
                actual_value = value

            # Operator'e göre SQL condition oluştur
            if operator == 'equals':
                conditions.append(f"{column} = %s")
                params.append(actual_value)
            elif operator == 'not_equals':
                conditions.append(f"{column} != %s")
                params.append(actual_value)
            elif operator == 'greater_than':
                conditions.append(f"{column} > %s")
                params.append(actual_value)
            elif operator == 'less_than':
                conditions.append(f"{column} < %s")
                params.append(actual_value)
            elif operator == 'greater_equal':
                conditions.append(f"{column} >= %s")
                params.append(actual_value)
            elif operator == 'less_equal':
                conditions.append(f"{column} <= %s")
                params.append(actual_value)
            elif operator == 'contains':
                conditions.append(f"{column} LIKE %s")
                params.append(f"%{actual_value}%")
            elif operator == 'not_contains':
                conditions.append(f"{column} NOT LIKE %s")
                params.append(f"%{actual_value}%")
            elif operator == 'starts_with':
                conditions.append(f"{column} LIKE %s")
                params.append(f"{actual_value}%")
            elif operator == 'ends_with':
                conditions.append(f"{column} LIKE %s")
                params.append(f"%{actual_value}")
            elif operator == 'is_null':
                conditions.append(f"{column} IS NULL")
            elif operator == 'is_not_null':
                conditions.append(f"{column} IS NOT NULL")
            elif operator == 'in_list':
                # value should be comma-separated
                if isinstance(actual_value, str):
                    values_list = [v.strip() for v in actual_value.split(',')]
                    placeholders = ','.join(['%s'] * len(values_list))
                    conditions.append(f"{column} IN ({placeholders})")
                    params.extend(values_list)

        # AND ile birleştir
        where_clause = " AND ".join(conditions) if conditions else ""
        return where_clause, params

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

                elif action.action_type == 'update_database':
                    result = self._action_update_database(action, payload)

                elif action.action_type == 'insert_database':
                    result = self._action_insert_database(action, payload)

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

    def _action_update_database(self, action, payload):
        """
        Veritabanı güncelleme aksiyonu (UPDATE)

        update_fields format:
        {
            'status': {'value_source': 'static', 'value': 'completed'},
            'amount': {'value_source': 'payload', 'value': 'total_amount'},
            'updated_at': {'value_source': 'computed', 'value': 'NOW()'}
        }

        update_where_conditions format:
        [
            {'column': 'id', 'operator': 'equals', 'value_source': 'payload', 'value': 'record_id'}
        ]
        """
        if not action.update_target_table:
            logger.error("Update action: target table is required")
            return {'error': 'Target table not specified'}

        table_name = action.update_target_table.table_name
        update_fields = action.update_fields or {}
        where_conditions = action.update_where_conditions or []

        if not update_fields:
            logger.warning("Update action: no fields to update")
            return {'warning': 'No fields to update'}

        try:
            # SET clause oluştur
            set_clauses = []
            set_params = []

            for field_name, field_config in update_fields.items():
                value_source = field_config.get('value_source', 'static')
                value = field_config.get('value')

                # Değeri kaynağına göre al
                if value_source == 'static':
                    actual_value = value
                elif value_source == 'payload':
                    try:
                        actual_value = self._get_nested_value(payload, value)
                    except Exception as e:
                        logger.warning(f"Could not get payload value for {value}: {str(e)}")
                        actual_value = None
                elif value_source == 'computed':
                    # Computed değerler (NOW(), CURRENT_DATE, etc.)
                    if value == 'NOW()':
                        actual_value = timezone.now()
                    else:
                        actual_value = value
                elif value_source == 'aggregate_query':
                    # Aggregate query sonucunu al (eğer field_config'de aggregate bilgisi varsa)
                    # Bu durumda value, aggregate config objesi olmalı
                    if isinstance(value, dict):
                        actual_value = self._execute_aggregate_query(
                            aggregate_type=value.get('aggregate_type'),
                            table_metadata=action.update_target_table,  # veya başka bir tablo
                            column_name=value.get('column'),
                            filters=value.get('filters', []),
                            payload=payload
                        )
                    else:
                        actual_value = value
                else:
                    actual_value = value

                set_clauses.append(f"{field_name} = %s")
                set_params.append(actual_value)

            # WHERE clause oluştur
            where_clause, where_params = self._build_filter_conditions(where_conditions, payload)

            if not where_clause:
                logger.error("Update action: WHERE conditions are required for safety")
                return {'error': 'WHERE conditions are required'}

            # UPDATE query oluştur
            set_clause_str = ", ".join(set_clauses)
            query = f"UPDATE {table_name} SET {set_clause_str} WHERE {where_clause}"
            params = set_params + where_params

            logger.info(f"Executing UPDATE: {query} with params: {params}")

            with connection.cursor() as cursor:
                cursor.execute(query, params)
                rows_affected = cursor.rowcount

            logger.info(f"UPDATE completed: {rows_affected} rows affected")

            return {
                'table': table_name,
                'rows_affected': rows_affected,
                'fields_updated': list(update_fields.keys()),
                'query': query
            }

        except Exception as e:
            logger.error(f"Error executing UPDATE on {table_name}: {str(e)}")
            raise

    def _action_insert_database(self, action, payload):
        """
        Veritabanına kayıt ekleme aksiyonu (INSERT)

        insert_fields format:
        {
            'status': {'value_source': 'static', 'value': 'pending'},
            'card_no': {'value_source': 'payload', 'value': 'card_number'},
            'created_at': {'value_source': 'computed', 'value': 'NOW()'}
        }
        """
        if not action.update_target_table:
            logger.error("Insert action: target table is required")
            return {'error': 'Target table not specified'}

        table_name = action.update_target_table.table_name
        insert_fields = action.insert_fields or {}

        if not insert_fields:
            logger.warning("Insert action: no fields to insert")
            return {'warning': 'No fields to insert'}

        try:
            # Kolonlar ve değerler oluştur
            columns = []
            values = []
            params = []

            for field_name, field_config in insert_fields.items():
                value_source = field_config.get('value_source', 'static')
                value = field_config.get('value')

                # Değeri kaynağına göre al
                if value_source == 'static':
                    actual_value = value
                elif value_source == 'payload':
                    try:
                        actual_value = self._get_nested_value(payload, value)
                    except Exception as e:
                        logger.warning(f"Could not get payload value for {value}: {str(e)}")
                        actual_value = None
                elif value_source == 'computed':
                    # Computed değerler (NOW(), CURRENT_DATE, etc.)
                    if value == 'NOW()':
                        actual_value = timezone.now()
                    else:
                        actual_value = value
                elif value_source == 'aggregate_query':
                    # Aggregate query sonucunu al
                    if isinstance(value, dict):
                        actual_value = self._execute_aggregate_query(
                            aggregate_type=value.get('aggregate_type'),
                            table_metadata=action.update_target_table,
                            column_name=value.get('column'),
                            filters=value.get('filters', []),
                            payload=payload
                        )
                    else:
                        actual_value = value
                else:
                    actual_value = value

                columns.append(field_name)
                values.append("%s")
                params.append(actual_value)

            # INSERT query oluştur
            columns_str = ", ".join(columns)
            values_str = ", ".join(values)
            query = f"INSERT INTO {table_name} ({columns_str}) VALUES ({values_str})"

            logger.info(f"Executing INSERT: {query} with params: {params}")

            with connection.cursor() as cursor:
                cursor.execute(query, params)
                rows_affected = cursor.rowcount

            logger.info(f"INSERT completed: {rows_affected} rows inserted")

            return {
                'table': table_name,
                'rows_inserted': rows_affected,
                'fields': list(insert_fields.keys()),
                'query': query
            }

        except Exception as e:
            logger.error(f"Error executing INSERT on {table_name}: {str(e)}")
            raise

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
