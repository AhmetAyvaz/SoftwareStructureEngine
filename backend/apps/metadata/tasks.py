"""
Celery Tasks for Integration Execution and Scheduled Emails
Handles periodic and scheduled integration executions and email sending
"""
from celery import shared_task
from django.utils import timezone
from django.db import transaction
from datetime import timedelta, datetime
import logging

logger = logging.getLogger(__name__)


@shared_task(bind=True, max_retries=3)
def execute_interval_integrations(self):
    """
    Periodic task that executes integrations with 'on_interval' trigger.
    Runs every 10 seconds and checks which integrations need to be executed.

    This task:
    1. Finds all active integrations with trigger='on_interval'
    2. Checks if their refresh_interval has elapsed since last_execution
    3. Executes the integration for all affected records
    """
    from apps.metadata.models import Integration, TableMetadata
    from apps.metadata.services import IntegrationService

    logger.info("🔄 Starting interval integration execution check...")

    # Get all active integrations with on_interval trigger
    integrations = Integration.objects.filter(
        is_active=True,
        trigger='on_interval'
    ).select_related('target_table', 'target_dialog')

    executed_count = 0
    error_count = 0

    for integration in integrations:
        try:
            # Check if it's time to execute this integration
            now = timezone.now()

            # If never executed or refresh_interval has elapsed
            should_execute = False
            if integration.last_execution is None:
                should_execute = True
            elif integration.refresh_interval:
                time_since_last = (now - integration.last_execution).total_seconds()
                should_execute = time_since_last >= integration.refresh_interval

            if not should_execute:
                continue

            logger.info(f"⏰ Executing integration: {integration.name} (ID: {integration.id})")

            # Execute based on target type
            if integration.target_type == 'table' and integration.target_table:
                executed = execute_table_integration(integration)
                executed_count += executed

            elif integration.target_type == 'dialog' and integration.target_dialog:
                # Dialog integrations are usually executed on-demand
                # But we can still update metadata here
                integration.last_execution = now
                integration.execution_count = (integration.execution_count or 0) + 1
                integration.save(update_fields=['last_execution', 'execution_count'])
                executed_count += 1

        except Exception as e:
            error_count += 1
            logger.error(f"❌ Error executing integration {integration.name}: {str(e)}")

            # Update error statistics
            integration.error_count = (integration.error_count or 0) + 1
            integration.last_error = str(e)
            integration.save(update_fields=['error_count', 'last_error'])

    logger.info(f"✅ Integration execution complete. Executed: {executed_count}, Errors: {error_count}")

    return {
        'executed': executed_count,
        'errors': error_count,
        'total_checked': integrations.count()
    }


def execute_table_integration(integration):
    """
    Execute an integration for records in a table using raw SQL.

    Applies record_filter if specified to determine which records to update.

    Args:
        integration: Integration model instance

    Returns:
        int: Number of records updated
    """
    from django.db import connections
    from apps.metadata.services import IntegrationService

    try:
        # Get table info
        table_name = integration.target_table.table_name
        db_alias = integration.target_table.database_alias

        # Check if we should apply to existing records
        if not integration.apply_to_existing_records:
            logger.info(f"  ⏭️  Skipping existing records (apply_to_existing_records=False)")
            return 0

        # Initialize integration service
        service = IntegrationService(table_name)

        updated_count = 0

        with connections[db_alias].cursor() as cursor:
            # Build query to get record IDs
            base_query = f"SELECT id FROM {table_name}"

            # Apply record filter if specified
            if integration.record_filter:
                try:
                    # Simple filter support: {"id": 5} or {"status": "active"}
                    # Convert to WHERE clause
                    conditions = []
                    params = []
                    for field, value in integration.record_filter.items():
                        conditions.append(f"{field} = %s")
                        params.append(value)

                    where_clause = " AND ".join(conditions)
                    query = f"{base_query} WHERE {where_clause}"
                    cursor.execute(query, params)
                    logger.info(f"  📋 Applied filter: {integration.record_filter}")
                except Exception as e:
                    logger.error(f"  ✗ Invalid record filter: {e}")
                    cursor.execute(base_query)
            else:
                cursor.execute(base_query)

            # Get all record IDs
            row_ids = [row[0] for row in cursor.fetchall()]

            # Execute integration for each record
            for row_id in row_ids:
                try:
                    # Prepare row data
                    row_data = {
                        'id': row_id,
                        'integration_id': integration.id
                    }

                    # Execute integration to get value
                    value = service.execute_integration(
                        integration,
                        row_id=row_id if integration.use_row_context else None,
                        row_data=row_data
                    )

                    # Update the field if we got a value
                    if value is not None:
                        # Check current value if needed
                        should_update = integration.overwrite_existing

                        if not should_update:
                            # Check if current value is NULL
                            cursor.execute(
                                f"SELECT {integration.column_field_name} FROM {table_name} WHERE id = %s",
                                [row_id]
                            )
                            current_value = cursor.fetchone()[0]
                            should_update = current_value is None

                        if should_update:
                            cursor.execute(
                                f"UPDATE {table_name} SET {integration.column_field_name} = %s WHERE id = %s",
                                [value, row_id]
                            )
                            updated_count += 1
                            logger.debug(f"  ✓ Updated {table_name}.{integration.column_field_name} (row {row_id}): {value}")

                except Exception as e:
                    logger.error(f"  ✗ Error updating record {row_id}: {str(e)}")

                    # Handle error based on integration settings
                    if integration.on_error == 'use_default' and integration.error_default_value:
                        cursor.execute(
                            f"UPDATE {table_name} SET {integration.column_field_name} = %s WHERE id = %s",
                            [integration.error_default_value, row_id]
                        )
                    elif integration.on_error == 'skip':
                        continue
                    # For 'raise' we let it propagate

        logger.info(f"  📊 Integration '{integration.name}' updated {updated_count}/{len(row_ids)} records")

        # Update integration statistics
        integration.last_execution = timezone.now()
        integration.execution_count = (integration.execution_count or 0) + 1
        integration.save(update_fields=['last_execution', 'execution_count'])

        return updated_count

    except Exception as e:
        logger.error(f"Failed to execute table integration: {str(e)}")
        raise


@shared_task
def execute_integration_for_record(integration_id, record_id):
    """
    Execute a specific integration for a specific record using raw SQL.
    Used for on-demand execution (manual trigger, on_save, etc.)

    Args:
        integration_id: ID of the Integration model
        record_id: ID of the record to update
    """
    from django.db import connections
    from apps.metadata.models import Integration
    from apps.metadata.services import IntegrationService

    try:
        integration = Integration.objects.select_related('target_table').get(id=integration_id)

        if integration.target_type == 'table' and integration.target_table:
            table_name = integration.target_table.table_name
            db_alias = integration.target_table.database_alias

            service = IntegrationService(table_name)

            with connections[db_alias].cursor() as cursor:
                # Get row context
                row_id = record_id if integration.use_row_context else None
                row_data = {
                    'id': record_id,
                    'integration_id': integration.id
                }

                # Execute integration
                value = service.execute_integration(
                    integration,
                    row_id=row_id,
                    row_data=row_data
                )

                # Update field
                if value is not None:
                    should_update = integration.overwrite_existing

                    if not should_update:
                        # Check current value
                        cursor.execute(
                            f"SELECT {integration.column_field_name} FROM {table_name} WHERE id = %s",
                            [record_id]
                        )
                        result = cursor.fetchone()
                        current_value = result[0] if result else None
                        should_update = current_value is None

                    if should_update:
                        cursor.execute(
                            f"UPDATE {table_name} SET {integration.column_field_name} = %s WHERE id = %s",
                            [value, record_id]
                        )
                        logger.info(f"✓ Integration executed: {integration.name} for record {record_id}")
                        return True

        return False

    except Exception as e:
        logger.error(f"Error executing integration for record: {str(e)}")
        raise


@shared_task
def refresh_all_integrations():
    """
    Manually refresh all active integrations.
    Useful for admin panel "Refresh All" button.
    """
    from apps.metadata.models import Integration

    integrations = Integration.objects.filter(is_active=True)

    for integration in integrations:
        if integration.target_type == 'table' and integration.target_table:
            try:
                execute_table_integration(integration)
            except Exception as e:
                logger.error(f"Error refreshing integration {integration.name}: {str(e)}")


# ============================================================================
# TABLE MATCHING TASKS
# Periodic and event-based matching tasks
# ============================================================================

@shared_task(bind=True, max_retries=3)
def execute_table_matching_periodic(self):
    """
    Periodic task that executes table-to-table matching
    Runs based on each config's periodic_interval_minutes setting

    This task:
    1. Finds all active TableMatchingConfig with periodic_matching_enabled=True
    2. Checks if their interval has elapsed since last_execution
    3. Executes matching for pending (NULL) records
    """
    from apps.metadata.models import TableMatchingConfig
    from apps.metadata.table_matching_engine import TableMatchingEngine

    logger.info("🔄 Starting periodic table matching execution...")

    # Get all active configs with periodic matching enabled
    configs = TableMatchingConfig.objects.filter(
        is_active=True,
        periodic_matching_enabled=True
    ).select_related('target_table')

    executed_count = 0
    error_count = 0
    total_matched = 0

    for config in configs:
        try:
            # Check if it's time to execute
            now = timezone.now()
            should_execute = False

            if config.last_execution is None:
                should_execute = True
            elif config.periodic_interval_minutes:
                time_since_last = (now - config.last_execution).total_seconds() / 60
                should_execute = time_since_last >= config.periodic_interval_minutes

            if not should_execute:
                continue

            logger.info(f"⏰ Executing table matching: {config.name} (ID: {config.id})")

            # Execute matching for pending records
            engine = TableMatchingEngine(config)
            result = engine.match_pending_records(limit=100)  # Process 100 records at a time

            executed_count += 1
            total_matched += result.get('successful', 0)

            logger.info(
                f"   ✓ Processed {result.get('total_processed', 0)} records, "
                f"matched {result.get('successful', 0)}, "
                f"failed {result.get('failed', 0)}"
            )

        except Exception as e:
            error_count += 1
            logger.error(f"❌ Error executing table matching {config.name}: {str(e)}")

    logger.info(
        f"✅ Periodic table matching complete. "
        f"Executed: {executed_count}, Matched: {total_matched}, Errors: {error_count}"
    )

    return {
        'executed': executed_count,
        'total_matched': total_matched,
        'errors': error_count,
        'total_checked': configs.count()
    }


@shared_task
def execute_table_matching_for_record(config_id, target_record_id, triggered_by='new_record'):
    """
    Execute table matching for a specific target record
    Used when:
    - New record is created (trigger_on_new_record=True)
    - Record is updated (trigger_on_update=True)
    - Page is refreshed (trigger_on_page_refresh=True)
    - Manual trigger from UI

    Args:
        config_id: ID of TableMatchingConfig
        target_record_id: ID of the record in target table
        triggered_by: 'new_record', 'update', 'page_refresh', 'manual'
    """
    from apps.metadata.models import TableMatchingConfig
    from apps.metadata.table_matching_engine import TableMatchingEngine

    try:
        config = TableMatchingConfig.objects.select_related('target_table').get(id=config_id)

        if not config.is_active:
            logger.info(f"⏭️ Config {config.name} is not active, skipping")
            return {'status': 'skipped', 'reason': 'config_inactive'}

        # Check if auto-match is enabled
        if not config.auto_match_enabled:
            logger.info(f"⏭️ Auto-match disabled for {config.name}, skipping")
            return {'status': 'skipped', 'reason': 'auto_match_disabled'}

        # Check trigger settings
        if triggered_by == 'new_record' and not config.trigger_on_new_record:
            return {'status': 'skipped', 'reason': 'trigger_disabled'}
        elif triggered_by == 'update' and not config.trigger_on_update:
            return {'status': 'skipped', 'reason': 'trigger_disabled'}
        elif triggered_by == 'page_refresh' and not config.trigger_on_page_refresh:
            return {'status': 'skipped', 'reason': 'trigger_disabled'}

        logger.info(f"🎯 Matching record {target_record_id} for config {config.name} (triggered by: {triggered_by})")

        engine = TableMatchingEngine(config)
        result = engine.match_target_record(
            target_record_id=target_record_id,
            triggered_by=triggered_by
        )

        logger.info(f"✓ Matching result: {result['status']}")
        return result

    except TableMatchingConfig.DoesNotExist:
        logger.error(f"Config {config_id} not found")
        return {'status': 'error', 'error': 'config_not_found'}
    except Exception as e:
        logger.error(f"Error executing table matching for record: {str(e)}")
        return {'status': 'error', 'error': str(e)}


@shared_task
def execute_all_table_matchings():
    """
    Manually execute all active table matching configs
    Useful for admin panel "Match All" button
    """
    from apps.metadata.models import TableMatchingConfig
    from apps.metadata.table_matching_engine import TableMatchingEngine

    logger.info("🔄 Executing all table matchings manually...")

    configs = TableMatchingConfig.objects.filter(is_active=True)
    total_processed = 0
    total_matched = 0
    errors = []

    for config in configs:
        try:
            engine = TableMatchingEngine(config)
            result = engine.match_pending_records(limit=1000)

            total_processed += result.get('total_processed', 0)
            total_matched += result.get('successful', 0)

            logger.info(
                f"✓ {config.name}: processed {result.get('total_processed', 0)}, "
                f"matched {result.get('successful', 0)}"
            )

        except Exception as e:
            error_msg = f"{config.name}: {str(e)}"
            errors.append(error_msg)
            logger.error(f"❌ {error_msg}")

    logger.info(
        f"✅ Manual matching complete. "
        f"Processed: {total_processed}, Matched: {total_matched}, Errors: {len(errors)}"
    )

    return {
        'total_processed': total_processed,
        'total_matched': total_matched,
        'errors': errors
    }


@shared_task(bind=True, max_retries=2)
def send_scheduled_emails_task(self):
    """
    Periodic task to send scheduled emails that are due.
    Runs every minute to check and send scheduled emails.
    """
    from apps.metadata.models import EmailTemplate, EmailLog, SMTPSettings
    import smtplib
    from email.mime.text import MIMEText
    from email.mime.multipart import MIMEMultipart
    from email.utils import formatdate, make_msgid
    import re

    logger.info("📧 Starting scheduled email check...")

    now = timezone.now()

    # Get all active scheduled emails that are due
    due_emails = EmailTemplate.objects.filter(
        is_active=True,
        schedule_type='recurring',
        next_send_date__lte=now
    )

    logger.info(f"Found {due_emails.count()} email(s) to send")

    sent_count = 0
    error_count = 0

    for template in due_emails:
        logger.info(f"Processing: {template.name}")

        try:
            smtp_settings = SMTPSettings.load()

            if not smtp_settings.is_active:
                logger.warning("SMTP is not active")
                continue

            # Create email log
            email_log = EmailLog.objects.create(
                template=template,
                recipients=template.recipients,
                cc_recipients=template.cc_recipients,
                subject=template.subject,
                body=template.body,
                status='pending'
            )

            # Clean SMTP credentials
            smtp_host = smtp_settings.smtp_host.strip().encode('ascii', 'ignore').decode('ascii')
            smtp_username = smtp_settings.smtp_username.strip().encode('ascii', 'ignore').decode('ascii')
            smtp_password = smtp_settings.smtp_password.strip().encode('ascii', 'ignore').decode('ascii')

            # Create message
            msg = MIMEMultipart('alternative')
            msg['Subject'] = template.subject
            msg['From'] = f"{smtp_settings.from_name} <{smtp_settings.from_email}>" if smtp_settings.from_name else smtp_settings.from_email
            msg['To'] = ', '.join(template.recipients)
            if template.cc_recipients:
                msg['Cc'] = ', '.join(template.cc_recipients)

            # Add headers
            msg['Date'] = formatdate(localtime=True)
            msg['Message-ID'] = make_msgid(domain=smtp_settings.from_email.split('@')[1])
            msg['Reply-To'] = smtp_settings.from_email
            msg['X-Mailer'] = 'MegaYapi Scheduled Email System'

            # Create plain text version
            text_body = re.sub('<[^<]+?>', '', template.body)
            text_body = re.sub(r'\s+', ' ', text_body).strip()

            # Attach both versions
            text_part = MIMEText(text_body, 'plain', 'utf-8')
            html_part = MIMEText(template.body, 'html', 'utf-8')
            msg.attach(text_part)
            msg.attach(html_part)

            # Connect and send
            if smtp_settings.use_ssl:
                server = smtplib.SMTP_SSL(smtp_host, smtp_settings.smtp_port, timeout=30)
            else:
                server = smtplib.SMTP(smtp_host, smtp_settings.smtp_port, timeout=30)
                if smtp_settings.use_tls:
                    server.starttls()

            server.login(smtp_username, smtp_password)
            all_recipients = template.recipients + template.cc_recipients
            server.sendmail(smtp_settings.from_email, all_recipients, msg.as_string())
            server.quit()

            # Update log
            email_log.status = 'success'
            email_log.save()

            # Update next send date based on interval
            # IMPORTANT: Preserve the schedule_time to avoid time drift
            if template.schedule_interval == 'hourly':
                next_date = now + timedelta(hours=1)
            elif template.schedule_interval == 'daily':
                # For daily/weekly/monthly, preserve the original schedule time
                base_date = now + timedelta(days=1)
                if template.schedule_time:
                    next_date = datetime.combine(
                        base_date.date(),
                        template.schedule_time
                    )
                    # Make it timezone-aware
                    next_date = timezone.make_aware(next_date, timezone.get_current_timezone())
                else:
                    next_date = base_date
            elif template.schedule_interval == 'weekly':
                base_date = now + timedelta(weeks=1)
                if template.schedule_time:
                    next_date = datetime.combine(
                        base_date.date(),
                        template.schedule_time
                    )
                    next_date = timezone.make_aware(next_date, timezone.get_current_timezone())
                else:
                    next_date = base_date
            elif template.schedule_interval == 'monthly':
                base_date = now + timedelta(days=30)
                if template.schedule_time:
                    next_date = datetime.combine(
                        base_date.date(),
                        template.schedule_time
                    )
                    next_date = timezone.make_aware(next_date, timezone.get_current_timezone())
                else:
                    next_date = base_date
            else:
                next_date = now + timedelta(days=1)

            template.next_send_date = next_date
            template.save(update_fields=['next_send_date'])

            sent_count += 1
            logger.info(f"✓ Sent: {template.name}, Next send: {next_date}")

        except Exception as e:
            error_count += 1
            logger.error(f"✗ Failed: {template.name} - {str(e)}")
            if 'email_log' in locals():
                email_log.status = 'failed'
                email_log.error_message = str(e)
                email_log.save()

    logger.info(f"✅ Scheduled email check complete. Sent: {sent_count}, Errors: {error_count}")

    return {
        'sent': sent_count,
        'errors': error_count
    }
