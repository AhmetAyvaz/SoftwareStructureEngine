"""
Metadata Signals
Auto-sync database columns when metadata is created
Auto-generate integration_id for all metadata models
Auto-create matching columns for TableMatchingConfig
"""
from django.db.models.signals import post_save, pre_save, m2m_changed
from django.dispatch import receiver
from django.db import connections
from .models import TableMetadata, ColumnMetadata, ButtonMetadata, DialogMetadata, TableMatchingConfig
import uuid
import logging

logger = logging.getLogger(__name__)


@receiver(pre_save, sender=TableMetadata)
def generate_table_integration_id(sender, instance, **kwargs):
    """
    Automatically generate integration_id for tables
    Format: TBL_{table_name}
    """
    if not instance.integration_id:
        base_id = f"TBL_{instance.table_name}"

        # Check if exists
        existing = TableMetadata.objects.filter(integration_id=base_id).exclude(pk=instance.pk).exists()

        if existing:
            base_id = f"{base_id}_{uuid.uuid4().hex[:6]}"

        instance.integration_id = base_id
        logger.info(f"Generated table integration_id: {instance.integration_id}")


@receiver(pre_save, sender=DialogMetadata)
def generate_dialog_integration_id(sender, instance, **kwargs):
    """
    Automatically generate integration_id for dialogs
    Format: DLG_{dialog_name}
    """
    if not instance.integration_id:
        base_id = f"DLG_{instance.dialog_name}"

        # Check if exists
        existing = DialogMetadata.objects.filter(integration_id=base_id).exclude(pk=instance.pk).exists()

        if existing:
            base_id = f"{base_id}_{uuid.uuid4().hex[:6]}"

        instance.integration_id = base_id
        logger.info(f"Generated dialog integration_id: {instance.integration_id}")


@receiver(pre_save, sender=ColumnMetadata)
def generate_column_ids(sender, instance, **kwargs):
    """
    Automatically generate unique IDs for columns
    - ui_id: For UI element connections
    - integration_id: For integration data mapping
    """
    # Generate ui_id if not set
    if not instance.ui_id:
        # Format: COL_{table_name}_{column_name}_{random}
        table_name = instance.table.table_name if instance.table else 'unknown'
        base_ui_id = f"COL_{table_name}_{instance.column_name}"

        # Check if exists
        existing = ColumnMetadata.objects.filter(ui_id=base_ui_id).exclude(pk=instance.pk).exists()

        if existing:
            base_ui_id = f"{base_ui_id}_{uuid.uuid4().hex[:6]}"

        instance.ui_id = base_ui_id
        logger.info(f"Generated ui_id: {instance.ui_id}")

    # Generate integration_id if not manual and not set
    if instance.data_source != 'manual' and not instance.integration_id:
        # Format: {column_name}_{data_source}
        base_id = f"{instance.column_name}_{instance.data_source}"

        # Check if this ID already exists
        existing = ColumnMetadata.objects.filter(integration_id=base_id).exclude(pk=instance.pk).exists()

        if existing:
            # Add unique suffix if duplicate
            base_id = f"{base_id}_{uuid.uuid4().hex[:8]}"

        instance.integration_id = base_id
        logger.info(f"Generated integration_id: {instance.integration_id}")


@receiver(pre_save, sender=ButtonMetadata)
def generate_button_ids(sender, instance, **kwargs):
    """
    Automatically generate unique IDs for buttons
    - ui_id: For UI element connections
    - integration_id: For integration data mapping
    Format: BTN_{table_name}_{button_name}
    """
    table_name = instance.table.table_name if instance.table else 'unknown'

    # Generate ui_id if not set
    if not instance.ui_id:
        base_ui_id = f"BTN_{table_name}_{instance.button_name}"

        # Check if exists
        existing = ButtonMetadata.objects.filter(ui_id=base_ui_id).exclude(pk=instance.pk).exists()

        if existing:
            base_ui_id = f"{base_ui_id}_{uuid.uuid4().hex[:6]}"

        instance.ui_id = base_ui_id
        logger.info(f"Generated button ui_id: {instance.ui_id}")

    # Generate integration_id if not set
    if not instance.integration_id:
        # Same format as ui_id for consistency
        base_integration_id = f"BTN_{table_name}_{instance.button_name}_{instance.button_type}"

        # Check if exists
        existing = ButtonMetadata.objects.filter(integration_id=base_integration_id).exclude(pk=instance.pk).exists()

        if existing:
            base_integration_id = f"{base_integration_id}_{uuid.uuid4().hex[:6]}"

        instance.integration_id = base_integration_id
        logger.info(f"Generated button integration_id: {instance.integration_id}")


@receiver(post_save, sender=ColumnMetadata)
def auto_sync_column(sender, instance, created, **kwargs):
    """
    Automatically add physical database column when ColumnMetadata is created

    This prevents 500 errors from missing columns
    Works for both table columns and dialog columns (table=null)
    """
    if not created:
        # Only run for new columns, not updates
        return

    try:
        # Determine table name and db_alias
        if instance.table:
            # Regular table column
            table_name = instance.table.table_name
            db_alias = instance.table.database_alias
        else:
            # Dialog column (table=null) - find dialog's own_table_name
            from apps.metadata.models import DialogMetadata

            # Find dialog that owns this column
            dialog = None
            for d in DialogMetadata.objects.all():
                if d.fields:
                    for field in d.fields:
                        if (field.get('column_mapping', {}).get('column_id') == instance.id or
                            field.get('integration_id') == instance.integration_id):
                            dialog = d
                            break
                if dialog:
                    break

            if not dialog or not dialog.own_table_name:
                logger.warning(f"Dialog column {instance.column_name} has no associated dialog table, skipping auto-sync")
                return

            table_name = dialog.own_table_name
            # Get db_alias from parent table if exists
            db_alias = dialog.table.database_alias if dialog.table else 'default'

        column_name = instance.column_name

        # Check if column exists in database
        with connections[db_alias].cursor() as cursor:
            # For SQLite
            if 'sqlite' in connections[db_alias].settings_dict['ENGINE']:
                cursor.execute(f"PRAGMA table_info({table_name})")
                existing_cols = [row[1] for row in cursor.fetchall()]
            else:
                # PostgreSQL/MySQL
                cursor.execute(
                    f"SELECT column_name FROM information_schema.columns "
                    f"WHERE table_name = '{table_name}'"
                )
                existing_cols = [row[0] for row in cursor.fetchall()]

        # Column already exists, skip
        if column_name in existing_cols:
            logger.info(f"Column {column_name} already exists in {table_name}")
            return

        # Map data types
        type_map = {
            'string': 'TEXT',
            'number': 'REAL',
            'integer': 'INTEGER',
            'boolean': 'INTEGER',
            'date': 'TEXT',
            'datetime': 'TEXT',
            'email': 'TEXT',
            'url': 'TEXT',
            'phone': 'TEXT',
            'json': 'TEXT',
            'file': 'TEXT',
            'image': 'TEXT',
        }

        sql_type = type_map.get(instance.data_type, 'TEXT')

        # Build SQL
        sql = f"ALTER TABLE {table_name} ADD COLUMN {column_name} {sql_type}"

        # Add default value if specified
        if instance.default_value:
            sql += f" DEFAULT '{instance.default_value}'"

        # Execute
        with connections[db_alias].cursor() as cursor:
            cursor.execute(sql)

        logger.info(f"Auto-synced: {table_name}.{column_name} ({sql_type})")

    except Exception as e:
        logger.error(f"Auto-sync failed for {instance.column_name}: {e}")
        # Don't raise exception - let the metadata be created anyway
        # User can manually run sync_columns if needed


@receiver(post_save, sender=DialogMetadata)
def create_dialog_buttons(sender, instance, created, **kwargs):
    """
    Automatically create Save and Cancel buttons when a dialog is created
    These buttons will appear in the dialog and can have secondary actions
    """
    if not created:
        # Only run for new dialogs, not updates
        return

    try:
        logger.info(f"Creating dialog buttons for: {instance.dialog_name}")

        # Get the table this dialog belongs to
        if not instance.table:
            logger.warning(f"Dialog {instance.dialog_name} has no table, skipping button creation")
            return

        # Create Save button
        save_button, save_created = ButtonMetadata.objects.get_or_create(
            table=instance.table,
            button_name=f"dialog_save_{instance.dialog_name}",
            defaults={
                'display_text': 'Kaydet',
                'button_type': 'dialog_button',
                'button_style': 'primary',
                'icon': 'Save',
                'display_mode': 'icon_text',
                'function_name': 'system_save_dialog',  # Default function
                'button_action_types': ['default'],  # Can add more actions
                'order': 1,
                'data_table': instance.table,  # Use same table
            }
        )
        if save_created:
            logger.info(f"Created Save button: {save_button.button_name}")
        else:
            logger.info(f"Save button already exists: {save_button.button_name}")

        # Create Cancel button
        cancel_button, cancel_created = ButtonMetadata.objects.get_or_create(
            table=instance.table,
            button_name=f"dialog_cancel_{instance.dialog_name}",
            defaults={
                'display_text': 'İptal',
                'button_type': 'dialog_button',
                'button_style': 'secondary',
                'icon': 'X',
                'display_mode': 'icon_text',
                'function_name': 'system_cancel_dialog',  # Just closes dialog
                'button_action_types': ['default'],
                'order': 2,
                'data_table': instance.table,
            }
        )
        if cancel_created:
            logger.info(f"Created Cancel button: {cancel_button.button_name}")
        else:
            logger.info(f"Cancel button already exists: {cancel_button.button_name}")

    except Exception as e:
        logger.error(f"Failed to create dialog buttons for {instance.dialog_name}: {e}")
        # Don't raise - let dialog be created anyway


# ============================================================================
# TABLE MATCHING SYSTEM SIGNALS
# Auto-create {source_table}_id columns in target tables
# ============================================================================

@receiver(m2m_changed, sender=TableMatchingConfig.source_tables.through)
def create_matching_columns(sender, instance, action, pk_set, **kwargs):
    """
    Automatically create {source_table}_id columns in target table
    when source tables are added to TableMatchingConfig

    Workflow:
    1. User creates TableMatchingConfig and selects source tables
    2. This signal fires after source_tables are saved
    3. For each source table:
       - Create {source_table_name}_id column in target table
       - Make it hidden in UI (is_visible_in_table=False, is_visible_in_form=False)
       - Add to database with ALTER TABLE
    """
    # Only run when source tables are added
    if action not in ['post_add', 'post_clear']:
        return

    try:
        target_table = instance.target_table
        target_table_name = target_table.table_name
        db_alias = target_table.database_alias

        logger.info(f"🔧 Creating matching columns for config: {instance.name}")
        logger.info(f"   Target table: {target_table_name}")

        # Get all source tables
        source_tables = instance.source_tables.all()

        for source_table in source_tables:
            try:
                # Column name: {source_table_name}_id
                column_name = f"{source_table.table_name}_id"

                logger.info(f"   Processing source table: {source_table.table_name} → column: {column_name}")

                # Check if ColumnMetadata already exists
                existing_col = ColumnMetadata.objects.filter(
                    table=target_table,
                    column_name=column_name
                ).first()

                if existing_col:
                    logger.info(f"   ✓ Column metadata already exists: {column_name}")
                    # Update to ensure it's hidden
                    existing_col.is_visible_in_table = False
                    existing_col.is_visible_in_form = False
                    existing_col.save(update_fields=['is_visible_in_table', 'is_visible_in_form'])
                else:
                    # Create ColumnMetadata (this will trigger auto_sync_column signal)
                    col = ColumnMetadata.objects.create(
                        table=target_table,
                        column_name=column_name,
                        display_name=f"{source_table.display_name} ID",
                        data_type='number',
                        input_type='number',
                        is_visible_in_table=False,  # HIDDEN in table view
                        is_visible_in_form=False,   # HIDDEN in form
                        is_required=False,
                        is_sortable=True,
                        is_filterable=True,
                        default_value='',  # Empty string instead of None
                        order=9999,  # Put at the end
                        data_source='auto_func',  # Automatic field
                    )
                    logger.info(f"   ✅ Created hidden column metadata: {column_name}")

                # Verify column exists in database
                with connections[db_alias].cursor() as cursor:
                    # Check if column exists
                    if 'sqlite' in connections[db_alias].settings_dict['ENGINE']:
                        cursor.execute(f"PRAGMA table_info({target_table_name})")
                        existing_cols = [row[1] for row in cursor.fetchall()]
                    else:
                        cursor.execute(
                            f"SELECT column_name FROM information_schema.columns "
                            f"WHERE table_name = '{target_table_name}'"
                        )
                        existing_cols = [row[0] for row in cursor.fetchall()]

                    if column_name not in existing_cols:
                        # Column doesn't exist in DB, create it
                        sql = f"ALTER TABLE {target_table_name} ADD COLUMN {column_name} INTEGER DEFAULT NULL"
                        cursor.execute(sql)
                        logger.info(f"   ✅ Created database column: {column_name}")
                    else:
                        logger.info(f"   ✓ Database column already exists: {column_name}")

            except Exception as e:
                logger.error(f"   ❌ Error creating column for {source_table.table_name}: {e}")
                # Continue with other source tables

        logger.info(f"✅ Matching columns creation completed for {instance.name}")

    except Exception as e:
        logger.error(f"❌ Failed to create matching columns: {e}", exc_info=True)
        # Don't raise - let the config be saved anyway
