"""
Celery Tasks for Integration Execution
Handles periodic and scheduled integration executions
"""
from celery import shared_task
from django.utils import timezone
from django.db import transaction
from datetime import timedelta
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

    logger.info("[SYNC] Starting interval integration execution check...")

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

            logger.info(f"   [TIME] Executing integration: {integration.name} (ID: {integration.id})")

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
            logger.error(f"   [ERROR] Error executing integration {integration.name}: {str(e)}")

            # Update error statistics
            integration.error_count = (integration.error_count or 0) + 1
            integration.last_error = str(e)
            integration.save(update_fields=['error_count', 'last_error'])

    logger.info(f"   [OK] Integration execution complete. Executed: {executed_count}, Errors: {error_count}")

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
            logger.info(f"   [SKIP] Skipping existing records (apply_to_existing_records=False)")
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
                    logger.info(f"   [FILTER] Applied filter: {integration.record_filter}")
                except Exception as e:
                    logger.error(f"   [ERROR] Invalid record filter: {e}")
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
                            logger.debug(f"   [OK] Updated {table_name}.{integration.column_field_name} (row {row_id}): {value}")

                except Exception as e:
                    logger.error(f"   [ERROR] Error updating record {row_id}: {str(e)}")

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
                        logger.info(f"   [OK] Integration executed: {integration.name} for record {record_id}")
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

    logger.info("[SYNC] Starting periodic table matching execution...")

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

            logger.info(f"   [TIME] Executing table matching: {config.name} (ID: {config.id})")

            # Execute matching for pending records
            engine = TableMatchingEngine(config)
            result = engine.match_pending_records(limit=100)  # Process 100 records at a time

            executed_count += 1
            total_matched += result.get('successful', 0)

            logger.info(
                f"   [OK] Processed {result.get('total_processed', 0)} records, "
                f"matched {result.get('successful', 0)}, "
                f"failed {result.get('failed', 0)}"
            )

        except Exception as e:
            error_count += 1
            logger.error(f"   [ERROR] Error executing table matching {config.name}: {str(e)}")

    logger.info(
        f"   [OK] Periodic table matching complete. "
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
            logger.info(f"   [SKIP] Config {config.name} is not active, skipping")
            return {'status': 'skipped', 'reason': 'config_inactive'}

        # Check if auto-match is enabled
        if not config.auto_match_enabled:
            logger.info(f"   [SKIP] Auto-match disabled for {config.name}, skipping")
            return {'status': 'skipped', 'reason': 'auto_match_disabled'}

        # Check trigger settings
        if triggered_by == 'new_record' and not config.trigger_on_new_record:
            return {'status': 'skipped', 'reason': 'trigger_disabled'}
        elif triggered_by == 'update' and not config.trigger_on_update:
            return {'status': 'skipped', 'reason': 'trigger_disabled'}
        elif triggered_by == 'page_refresh' and not config.trigger_on_page_refresh:
            return {'status': 'skipped', 'reason': 'trigger_disabled'}

        logger.info(f"   [TARGET] Matching record {target_record_id} for config {config.name} (triggered by: {triggered_by})")

        engine = TableMatchingEngine(config)
        result = engine.match_target_record(
            target_record_id=target_record_id,
            triggered_by=triggered_by
        )

        logger.info(f"   [OK] Matching result: {result['status']}")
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

    logger.info("[SYNC] Executing all table matchings manually...")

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
                f"   [OK] {config.name}: processed {result.get('total_processed', 0)}, "
                f"matched {result.get('successful', 0)}"
            )

        except Exception as e:
            error_msg = f"{config.name}: {str(e)}"
            errors.append(error_msg)
            logger.error(f"   [ERROR] {error_msg}")

    logger.info(
        f"   [OK] Manual matching complete. "
        f"Processed: {total_processed}, Matched: {total_matched}, Errors: {len(errors)}"
    )

    return {
        'total_processed': total_processed,
        'total_matched': total_matched,
        'errors': errors
    }
