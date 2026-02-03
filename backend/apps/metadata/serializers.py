"""
Serializers for Metadata Engine
"""
from rest_framework import serializers
from .models import (
    TableMetadata, ColumnMetadata, ButtonMetadata, DialogMetadata, PermissionMetadata,
    ActionMapping, CalculationRule, ConditionalRule, ActionLog, ErrorLog, Integration, AppCustomization,
    FieldMetadata, SharedTableGroup, ColumnOverride, ReportMetadata, ReportJoin, ReportParameter,
    SMTPSettings, EmailTemplate, EmailLog, IntegrationConfig, IntegrationRule, IntegrationLog,
    DialogRecordMatch, TableMatchingConfig, TableMatchingRule, TableMatchingLog, IntegrationQueue,
    PopupMetadata, PopupHistory, TriggerConfig, TriggerConditionGroup, TriggerCondition, TriggerAction, TriggerLog,
    PDFTemplate, TableRelationship
)


class ColumnMetadataSerializer(serializers.ModelSerializer):
    """Serializer for column metadata"""

    class Meta:
        model = ColumnMetadata
        fields = [
            'id',
            'table',  # ← Eksik olan alan
            'ui_id',
            'column_name',
            'display_name',
            'data_type',
            'input_type',
            'is_visible_in_table',
            'is_visible_in_form',
            'is_sortable',
            'is_filterable',
            'is_required',
            'is_unique',
            'max_length',
            'min_value',
            'max_value',
            'validation_regex',
            'options',
            'options_source',
            'order',
            'default_value',
            # Integration fields
            'data_source',
            'integration_id',
            'input_field_id',
            'source_function',
            'field_mapping',
            'refresh_interval',
            # Dropdown/Status fields
            'is_dropdown',
            'dropdown_options',
            'is_status_column',
            'status_options',
            # Auto Timestamp fields
            'timestamp_format',
            'auto_timestamp_on_button',
            'auto_timestamp_button',
            # Calculation Column fields
            'is_calculation_column',
            'calculation_formula',
        ]


class FieldMetadataListSerializer(serializers.ModelSerializer):
    """Simplified serializer for listing fields"""
    table_name = serializers.CharField(source='table.table_name', read_only=True, allow_null=True)
    table_display_name = serializers.CharField(source='table.display_name', read_only=True, allow_null=True)
    dialog_count = serializers.SerializerMethodField()

    class Meta:
        model = FieldMetadata
        fields = [
            'id',
            'field_name',
            'display_name',
            'field_type',
            'table',
            'table_name',
            'table_display_name',
            'target_column',
            'dialog_count',
            'is_required',
            'is_active',
            'options',
            'placeholder',
            'default_value',
        ]

    def get_dialog_count(self, obj):
        """Get count of dialogs using this field"""
        return obj.dialogs.count()


class FieldMetadataSerializer(serializers.ModelSerializer):
    """Serializer for reusable input field metadata"""
    table_name = serializers.CharField(source='table.table_name', read_only=True, allow_null=True)
    table_display_name = serializers.CharField(source='table.display_name', read_only=True, allow_null=True)
    actual_db_table = serializers.SerializerMethodField()
    is_shared = serializers.SerializerMethodField()
    dialog_names = serializers.SerializerMethodField()
    dialog_count = serializers.SerializerMethodField()

    class Meta:
        model = FieldMetadata
        fields = [
            'id',
            'field_name',
            'integration_id',
            'display_name',
            'description',
            'field_type',
            # Relationships
            'table',
            'table_name',
            'table_display_name',
            'actual_db_table',
            'is_shared',
            'target_column',
            'dialogs',
            'dialog_names',
            'dialog_count',
            # Validation
            'is_required',
            'validation_regex',
            'default_value',
            'min_length',
            'max_length',
            'min_value',
            'max_value',
            # UI
            'placeholder',
            'help_text',
            'input_width',
            'order',
            'options',
            # PDF Configuration
            'pdf_storage_path',
            'pdf_filename_fields',
            # Metadata
            'is_active',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'integration_id', 'created_at', 'updated_at']

    def get_actual_db_table(self, obj):
        """Return the actual database table name (shared or own)"""
        if obj.table:
            if obj.table.shared_table_group:
                return obj.table.shared_table_group.shared_db_table_name
            return obj.table.table_name
        return None

    def get_is_shared(self, obj):
        """Check if this field's table is part of a shared group"""
        if obj.table:
            return obj.table.shared_table_group is not None
        return False

    def get_dialog_names(self, obj):
        """Get list of dialog names that use this field"""
        return [dialog.dialog_name for dialog in obj.dialogs.all()]

    def get_dialog_count(self, obj):
        """Get count of dialogs using this field"""
        return obj.dialogs.count()

    def to_representation(self, instance):
        """Convert field_type 'datetime' to 'datetime-local' for HTML input compatibility"""
        representation = super().to_representation(instance)
        if representation.get('field_type') == 'datetime':
            representation['field_type'] = 'datetime-local'
        return representation

    def to_internal_value(self, data):
        """Convert field_type 'datetime-local' back to 'datetime' for backend storage"""
        if data.get('field_type') == 'datetime-local':
            data = data.copy() if hasattr(data, 'copy') else dict(data)
            data['field_type'] = 'datetime'
        return super().to_internal_value(data)


class ButtonMetadataSerializer(serializers.ModelSerializer):
    """Serializer for button metadata"""
    table_name = serializers.SerializerMethodField()

    def get_table_name(self, obj):
        """Get table name from TableMetadata"""
        if obj.table:
            return obj.table.table_name
        return None

    def to_representation(self, instance):
        """Custom representation to ensure button_action_types is populated correctly"""
        data = super().to_representation(instance)

        # If button_action_types is empty or None but function_name exists, default to ['default']
        if (not data.get('button_action_types') or data.get('button_action_types') == []) and data.get('function_name'):
            # Check if function_name is a system function
            system_functions = ['system_change_status', 'system_confirm_dropdown', 'system_open_dialog', 'system_open_pdf', 'system_delete_record']
            if data.get('function_name') in system_functions:
                # Extract action type from system function name
                action_map = {
                    'system_change_status': 'change_status',
                    'system_confirm_dropdown': 'confirm_dropdown',
                    'system_open_dialog': 'open_dialog',
                    'system_open_pdf': 'open_pdf',
                    'system_delete_record': 'delete_record'
                }
                data['button_action_types'] = [action_map.get(data.get('function_name'), 'default')]
            else:
                # Custom function, set default
                data['button_action_types'] = ['default']

        # Backward compatibility: if button_action_types is still empty, check old button_action_type
        if (not data.get('button_action_types') or data.get('button_action_types') == []) and data.get('button_action_type'):
            data['button_action_types'] = [data.get('button_action_type')]

        return data

    class Meta:
        model = ButtonMetadata
        fields = [
            'id',
            'table',
            'table_name',
            'data_table',
            'ui_id',
            'integration_id',
            'button_name',
            'display_text',
            'button_type',
            'button_style',
            'icon',
            'display_mode',
            'function_name',
            'show_condition',
            'requires_confirmation',
            'confirmation_message',
            'order',
            'opens_dialog',
            'dialog_id',
            'dialog_title',
            'dialog_columns',
            'dialog_config',
            # Dialog filtering fields
            'dialog_filter_enabled',
            'dialog_filter_column',
            'row_id_source_column',
            # Date-based dialog filtering fields
            'dialog_date_filter_enabled',
            'dialog_date_filter_column',
            'row_date_source_column',
            # Button action type fields
            'button_action_type',  # DEPRECATED
            'button_action_types',  # NEW: Multiple actions support
            'status_direction',  # DEPRECATED
            'target_status',  # NEW: Target status value
            'target_column',  # DEPRECATED
            'status_target_column',  # NEW: For change_status
            'dropdown_target_column',  # NEW: For confirm_dropdown
            'droplist_lock_mode',
            'pdf_field_name',  # NEW: For open_pdf action
            'pdf_column_name',
            'pdf_folder_path',
            'visibility_rules',
            # Auto timestamp trigger fields
            'auto_trigger_timestamp',
            'auto_trigger_column',
            'auto_trigger_format',
            # Delete operation fields
            'delete_mode',
            'snapshot_target_table',
            'snapshot_columns',
            # New fields for auto-created dialog buttons
            'related_dialog',
            'action_type',
            'icon_class',
            'show_in_detail_row',
            'show_in_table_header'
        ]


class PermissionMetadataSerializer(serializers.ModelSerializer):
    """Serializer for permission metadata"""

    class Meta:
        model = PermissionMetadata
        fields = [
            'id',
            'permission_type',
            'button',
            'is_granted'
        ]


class TableFieldListSerializer(serializers.ModelSerializer):
    """Simplified serializer for tables used as dialog fields"""
    column_count = serializers.SerializerMethodField()

    class Meta:
        model = TableMetadata
        fields = ['id', 'table_name', 'display_name', 'description', 'icon', 'display_location', 'column_count']

    def get_column_count(self, obj):
        return obj.columns.count() if hasattr(obj, 'columns') else 0


class DialogMetadataSerializer(serializers.ModelSerializer):
    """Serializer for dialog metadata"""
    linked_table_name = serializers.CharField(source='linked_table.table_name', read_only=True, allow_null=True)
    table_display_name = serializers.SerializerMethodField()
    table_actual_db_table = serializers.SerializerMethodField()
    table_is_shared = serializers.SerializerMethodField()
    table_is_parent = serializers.SerializerMethodField()
    table_is_child = serializers.SerializerMethodField()
    dialog_fields = FieldMetadataListSerializer(many=True, read_only=True, source='dialog_fields.all')
    field_ids = serializers.ListField(
        child=serializers.IntegerField(),
        write_only=True,
        required=False,
        help_text="List of FieldMetadata IDs to associate with this dialog"
    )
    table_fields = TableFieldListSerializer(many=True, read_only=True, source='table_fields.all')
    table_ids = serializers.ListField(
        child=serializers.IntegerField(),
        write_only=True,
        required=False,
        help_text="List of TableMetadata IDs to associate with this dialog as fields"
    )

    class Meta:
        model = DialogMetadata
        fields = [
            'id',
            'dialog_name',
            'integration_id',
            'table',
            'own_table_name',
            'table_display_name',
            'table_actual_db_table',
            'table_is_shared',
            'table_is_parent',
            'table_is_child',
            'linked_table',
            'linked_table_name',
            'title',
            'description',
            'dialog_type',
            'width',
            'height',
            'fields',
            'actions',
            'closable',
            'close_on_backdrop',
            'show_close_button',
            'submit_function',
            'validation_rules',
            'custom_class',
            'is_active',
            'is_row_detail_dialog',
            'dialog_fields',  # Read-only: list of FieldMetadata
            'field_ids',  # Write-only: for updating field associations
            'table_fields',  # Read-only: list of TableMetadata used as fields
            'table_ids',  # Write-only: for updating table field associations
            'created_at',
            'updated_at'
        ]
        read_only_fields = ['created_at', 'updated_at']

    def get_table_display_name(self, obj):
        """Get the display name of the associated table"""
        if obj.table:
            return obj.table.display_name
        return None

    def get_table_actual_db_table(self, obj):
        """Get the actual database table name (shared or own)"""
        if obj.table:
            if obj.table.shared_table_group:
                return obj.table.shared_table_group.shared_db_table_name
            return obj.table.table_name
        return None

    def get_table_is_shared(self, obj):
        """Check if the dialog's table is part of a shared group"""
        if obj.table:
            return obj.table.shared_table_group is not None
        return False

    def get_table_is_parent(self, obj):
        """Check if the dialog's associated table is a parent table"""
        # Check table field first
        if obj.table:
            return obj.table.is_parent
        # Check linked_table field
        if obj.linked_table:
            return obj.linked_table.is_parent
        return False

    def get_table_is_child(self, obj):
        """Check if the dialog's associated table is a child table"""
        # Check table field first
        if obj.table:
            return obj.table.is_child
        # Check linked_table field
        if obj.linked_table:
            return obj.linked_table.is_child
        return False

    def create(self, validated_data):
        """Handle field_ids and table_ids during creation"""
        field_ids = validated_data.pop('field_ids', [])
        table_ids = validated_data.pop('table_ids', [])
        dialog = DialogMetadata.objects.create(**validated_data)

        # Associate form fields
        if field_ids:
            dialog.dialog_fields.set(field_ids)

        # Associate table fields
        if table_ids:
            from apps.metadata.models import TableMetadata
            tables = TableMetadata.objects.filter(id__in=table_ids)
            for table in tables:
                table.dialog_fields_tables.add(dialog)

        return dialog

    def update(self, instance, validated_data):
        """Handle field_ids and table_ids during update"""
        field_ids = validated_data.pop('field_ids', None)
        table_ids = validated_data.pop('table_ids', None)

        # Update basic fields
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        # Update form field associations if provided
        if field_ids is not None:
            instance.dialog_fields.set(field_ids)

        # Update table field associations if provided
        if table_ids is not None:
            from apps.metadata.models import TableMetadata
            # Clear existing associations
            instance.table_fields.clear()
            # Add new associations
            if table_ids:
                tables = TableMetadata.objects.filter(id__in=table_ids)
                for table in tables:
                    table.dialog_fields_tables.add(instance)

        return instance


class TableMetadataSerializer(serializers.ModelSerializer):
    """Complete serializer for table metadata with nested data"""
    columns = ColumnMetadataSerializer(many=True, read_only=True)
    buttons = ButtonMetadataSerializer(many=True, read_only=True)
    dialogs = DialogMetadataSerializer(many=True, read_only=True)
    permissions = PermissionMetadataSerializer(many=True, read_only=True)
    actual_db_table = serializers.SerializerMethodField()
    is_shared = serializers.SerializerMethodField()

    class Meta:
        model = TableMetadata
        fields = [
            'id',
            'table_name',
            'integration_id',
            'display_name',
            'description',
            'database_alias',
            'icon',
            'default_page_size',
            'allow_export_pdf',
            'allow_export_excel',
            'display_location',
            'default_sort_column',
            'default_sort_order',
            'is_parent',
            'is_child',
            'parent_table',
            'parent_visibility',
            'actual_db_table',
            'is_shared',
            'display_days_limit',
            'columns',
            'buttons',
            'dialogs',
            'permissions',
            'created_at',
            'updated_at'
        ]
        read_only_fields = ['created_at', 'updated_at']

    def get_actual_db_table(self, obj):
        """Return the actual database table name (parent or own)"""
        if obj.is_child and obj.parent_table:
            return obj.parent_table.table_name
        return obj.table_name

    def get_is_shared(self, obj):
        """Check if this table is a child (uses parent's table)"""
        return obj.is_child and obj.parent_table is not None


class TableMetadataListSerializer(serializers.ModelSerializer):
    """Simplified serializer for listing tables"""
    column_count = serializers.SerializerMethodField()
    columns = serializers.SerializerMethodField()
    actual_db_table = serializers.SerializerMethodField()
    is_shared = serializers.SerializerMethodField()
    shared_table_count = serializers.SerializerMethodField()

    class Meta:
        model = TableMetadata
        fields = [
            'id',
            'table_name',
            'integration_id',
            'display_name',
            'description',
            'icon',
            'database_alias',
            'display_location',
            'column_count',
            'columns',
            'default_sort_column',
            'default_sort_order',
            'is_parent',
            'is_child',
            'parent_table',
            'parent_visibility',
            'actual_db_table',
            'is_shared',
            'shared_table_count',
            'display_days_limit'
        ]

    def get_column_count(self, obj):
        return obj.columns.count() if hasattr(obj, 'columns') else 0

    def get_actual_db_table(self, obj):
        """Return the actual database table name (parent or own)"""
        if obj.is_child and obj.parent_table:
            return obj.parent_table.table_name
        return obj.table_name

    def get_is_shared(self, obj):
        """Check if this table is a child (uses parent's table)"""
        return obj.is_child and obj.parent_table is not None

    def get_shared_table_count(self, obj):
        """Get count of tables in the shared group"""
        if obj.shared_table_group:
            return obj.shared_table_group.tables.count()
        return 0

    def get_columns(self, obj):
        """Get simplified column list for wizard"""
        return [
            {
                'id': col.id,
                'column_name': col.column_name,
                'display_name': col.display_name,
                'data_type': col.data_type,
                'input_type': col.input_type,
            }
            for col in obj.columns.all()
        ]


class ActionMappingSerializer(serializers.ModelSerializer):
    """Serializer for action mappings"""

    class Meta:
        model = ActionMapping
        fields = [
            'id',
            'source_id',
            'source_event',
            'target_id',
            'action_type',
            'action_config',
            'condition',
            'order',
            'debounce_ms',
            'is_active',
            'created_at',
            'updated_at'
        ]
        read_only_fields = ['created_at', 'updated_at']


class CalculationRuleSerializer(serializers.ModelSerializer):
    """Serializer for calculation rules"""

    class Meta:
        model = CalculationRule
        fields = [
            'id',
            'rule_name',
            'target_id',
            'operands',
            'operator',
            'expression',
            'decimal_places',
            'auto_calculate',
            'is_active',
            'created_at',
            'updated_at'
        ]
        read_only_fields = ['created_at', 'updated_at']


class ConditionalRuleSerializer(serializers.ModelSerializer):
    """Serializer for conditional rules"""

    then_action = ActionMappingSerializer(source='then_action_mapping', read_only=True)
    else_action = ActionMappingSerializer(source='else_action_mapping', read_only=True)

    class Meta:
        model = ConditionalRule
        fields = [
            'id',
            'rule_name',
            'condition_id',
            'condition_type',
            'condition_value',
            'custom_condition',
            'then_action_mapping',
            'else_action_mapping',
            'then_action',
            'else_action',
            'then_action_config',
            'else_action_config',
            'is_active',
            'created_at',
            'updated_at'
        ]
        read_only_fields = ['created_at', 'updated_at']


class ActionLogSerializer(serializers.ModelSerializer):
    """Serializer for action logs"""

    username = serializers.CharField(source='user.username', read_only=True)

    class Meta:
        model = ActionLog
        fields = [
            'id',
            'user',
            'username',
            'source_id',
            'target_id',
            'action_type',
            'action_mapping',
            'input_data',
            'output_data',
            'execution_time_ms',
            'success',
            'created_at'
        ]
        read_only_fields = ['created_at']


class ErrorLogSerializer(serializers.ModelSerializer):
    """Serializer for error logs"""

    username = serializers.CharField(source='user.username', read_only=True)
    resolved_by_username = serializers.CharField(source='resolved_by.username', read_only=True)

    class Meta:
        model = ErrorLog
        fields = [
            'id',
            'user',
            'username',
            'severity',
            'page_id',
            'action_id',
            'source_id',
            'error_message',
            'error_type',
            'stack_trace',
            'request_data',
            'is_resolved',
            'resolved_by',
            'resolved_by_username',
            'resolved_at',
            'notes',
            'created_at'
        ]
        read_only_fields = ['created_at']


class ErrorLogUserSerializer(serializers.ModelSerializer):
    """Simplified error log serializer for end users (no stack trace)"""

    class Meta:
        model = ErrorLog
        fields = [
            'id',
            'severity',
            'error_message',
            'created_at'
        ]
        read_only_fields = ['created_at']


class IntegrationSerializer(serializers.ModelSerializer):
    """Serializer for integrations with enriched data"""

    target_name = serializers.SerializerMethodField()
    target_id = serializers.SerializerMethodField()

    class Meta:
        model = Integration
        fields = [
            'id',
            'name',
            'target_type',
            'target_table',
            'target_dialog',
            'target_id',
            'target_name',
            'column_field_name',
            'method',
            'function_name',
            'json_data',
            'key_path',
            'trigger',
            'trigger_field',
            'refresh_interval',
            'use_row_context',
            'context_id_field',
            'overwrite_existing',
            'cache_duration',
            'on_error',
            'error_default_value',
            'retry_count',
            'is_active',
            'last_execution',
            'last_error',
            'execution_count',
            'error_count',
            'created_at',
            'updated_at'
        ]
        read_only_fields = ['created_at', 'updated_at', 'last_execution', 'execution_count', 'error_count']
        extra_kwargs = {
            'trigger_field': {'required': False, 'allow_null': True, 'allow_blank': True},
            'refresh_interval': {'required': False, 'allow_null': True},
            'function_name': {'required': False, 'allow_null': True, 'allow_blank': True},
            'json_data': {'required': False, 'allow_null': True},
            'key_path': {'required': False, 'allow_null': True, 'allow_blank': True},
        }

    def get_target_name(self, obj):
        """Get the display name of the target (table or dialog)"""
        if obj.target_type == 'table' and obj.target_table:
            return obj.target_table.display_name
        elif obj.target_type == 'dialog' and obj.target_dialog:
            return obj.target_dialog.dialog_name
        return None

    def get_target_id(self, obj):
        """Get the ID of the target (table or dialog)"""
        if obj.target_type == 'table' and obj.target_table:
            return obj.target_table.id
        elif obj.target_type == 'dialog' and obj.target_dialog:
            return obj.target_dialog.id
        return None


class AppCustomizationSerializer(serializers.ModelSerializer):
    """Serializer for app customization settings"""
    class Meta:
        model = AppCustomization
        fields = [
            'id', 'app_name', 'app_subtitle', 'version_text', 'footer_text',
            'browser_title', 'login_title', 'login_subtitle',
            # Visual Customization Fields
            'sidebar_button_size', 'sidebar_icon_size',
            'header_logo_size', 'header_logo_image',
            'sidebar_home_image', 'sidebar_yonetim_image',
            'sidebar_sistem_image', 'sidebar_sayfalarim_image',
            'theme_colors',
            'updated_at'
        ]
        read_only_fields = ['id', 'updated_at']


class SharedTableGroupSerializer(serializers.ModelSerializer):
    """Serializer for shared table groups"""
    table_count = serializers.SerializerMethodField()
    tables = serializers.SerializerMethodField()

    class Meta:
        model = SharedTableGroup
        fields = [
            'id',
            'group_name',
            'shared_db_table_name',
            'database_alias',
            'description',
            'table_count',
            'tables',
            'created_at',
            'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at']

    def get_table_count(self, obj):
        """Get number of tables in this group"""
        return obj.tables.count()

    def get_tables(self, obj):
        """Get list of tables in this group"""
        return [
            {
                'id': table.id,
                'table_name': table.table_name,
                'display_name': table.display_name
            }
            for table in obj.tables.all()
        ]


class ColumnOverrideSerializer(serializers.ModelSerializer):
    """Serializer for column overrides"""
    column_name = serializers.CharField(source='column.column_name', read_only=True)
    column_display_name = serializers.CharField(source='column.display_name', read_only=True)
    table_name = serializers.CharField(source='table.table_name', read_only=True)

    class Meta:
        model = ColumnOverride
        fields = [
            'id',
            'table',
            'column',
            'column_name',
            'column_display_name',
            'table_name',
            'is_visible_in_table',
            'is_visible_in_form',
            'is_editable',
            'dropdown_locked',
            'status_filter_conditions',
            'display_name_override',
            'created_at',
            'updated_at'
        ]
        read_only_fields = ['id', 'created_at', 'updated_at', 'column_name', 'column_display_name', 'table_name']


# ==================== REPORT SERIALIZERS ====================

class ReportJoinSerializer(serializers.ModelSerializer):
    """Serializer for report JOINs"""
    join_table_name = serializers.CharField(source='join_table.table_name', read_only=True)
    join_table_display_name = serializers.CharField(source='join_table.display_name', read_only=True)

    class Meta:
        model = ReportJoin
        fields = [
            'id',
            'report',
            'join_table',
            'join_table_name',
            'join_table_display_name',
            'join_type',
            'base_column',
            'join_column',
            'order',
            'created_at'
        ]
        read_only_fields = ['id', 'created_at']


class ReportParameterSerializer(serializers.ModelSerializer):
    """Serializer for report parameters/filters"""

    class Meta:
        model = ReportParameter
        fields = [
            'id',
            'report',
            'parameter_name',
            'display_name',
            'parameter_type',
            'target_column',
            'operator',
            'default_value',
            'dropdown_options',
            'is_required',
            'order',
            'created_at'
        ]
        read_only_fields = ['id', 'created_at']


class ReportMetadataSerializer(serializers.ModelSerializer):
    """Serializer for report metadata with nested JOINs and parameters"""
    base_table_name = serializers.CharField(source='base_table.table_name', read_only=True)
    base_table_display_name = serializers.CharField(source='base_table.display_name', read_only=True)
    joins = ReportJoinSerializer(many=True, read_only=True)
    parameters = ReportParameterSerializer(many=True, read_only=True)
    created_by_username = serializers.CharField(source='created_by.username', read_only=True)

    class Meta:
        model = ReportMetadata
        fields = [
            'id',
            'name',
            'description',
            'base_table',
            'base_table_name',
            'base_table_display_name',
            'selected_columns',
            'x_axis_column',
            'y_axis_columns',
            'display_mode',
            'chart_type',
            'order_direction',
            'created_by',
            'created_by_username',
            'is_active',
            'show_on_dashboard',
            'execution_count',
            'last_executed_at',
            'created_at',
            'updated_at',
            'joins',
            'parameters'
        ]
        read_only_fields = ['id', 'created_by', 'execution_count', 'last_executed_at', 'created_at', 'updated_at']


class ReportMetadataListSerializer(serializers.ModelSerializer):
    """Simplified serializer for listing reports"""
    base_table_display_name = serializers.CharField(source='base_table.display_name', read_only=True)
    created_by_username = serializers.CharField(source='created_by.username', read_only=True)
    join_count = serializers.SerializerMethodField()
    parameter_count = serializers.SerializerMethodField()

    class Meta:
        model = ReportMetadata
        fields = [
            'id',
            'name',
            'description',
            'base_table_display_name',
            'display_mode',
            'chart_type',
            'created_by_username',
            'is_active',
            'show_on_dashboard',
            'execution_count',
            'last_executed_at',
            'created_at',
            'join_count',
            'parameter_count'
        ]

    def get_join_count(self, obj):
        """Get number of JOINs"""
        return obj.joins.count()

    def get_parameter_count(self, obj):
        """Get number of parameters"""
        return obj.parameters.count()





class SMTPSettingsSerializer(serializers.ModelSerializer):
    """Serializer for SMTP settings"""

    class Meta:
        model = SMTPSettings
        fields = [
            "id",
            "smtp_host",
            "smtp_port",
            "smtp_username",
            "smtp_password",
            "use_tls",
            "use_ssl",
            "from_email",
            "from_name",
            "is_active",
            "password_reset_template",
            "created_at",
            "updated_at"
        ]
        read_only_fields = ["id", "created_at", "updated_at"]
        extra_kwargs = {
            "smtp_password": {"write_only": True}  # Don't expose password in responses
        }

    def validate(self, data):
        """Clean input data to remove non-ASCII characters and extra whitespace"""
        # Clean string fields
        if 'smtp_host' in data:
            data['smtp_host'] = data['smtp_host'].strip().encode('ascii', 'ignore').decode('ascii')
        if 'smtp_username' in data:
            data['smtp_username'] = data['smtp_username'].strip().encode('ascii', 'ignore').decode('ascii')
        if 'smtp_password' in data:
            data['smtp_password'] = data['smtp_password'].strip()
        if 'from_email' in data:
            data['from_email'] = data['from_email'].strip()
        if 'from_name' in data:
            data['from_name'] = data['from_name'].strip()
        return data


class EmailTemplateSerializer(serializers.ModelSerializer):
    """Serializer for email templates"""

    class Meta:
        model = EmailTemplate
        fields = [
            "id",
            "name",
            "recipients",
            "cc_recipients",
            "subject",
            "body",
            "attachments",
            "schedule_type",
            "schedule_interval",
            "schedule_time",
            "next_send_date",
            "is_active",
            "created_at",
            "updated_at"
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class EmailLogSerializer(serializers.ModelSerializer):
    """Serializer for email logs"""
    template_name = serializers.CharField(source='template.name', read_only=True, allow_null=True)

    class Meta:
        model = EmailLog
        fields = [
            "id",
            "template",
            "template_name",
            "recipients",
            "cc_recipients",
            "subject",
            "body",
            "attachments",
            "status",
            "error_message",
            "sent_at"
        ]
        read_only_fields = ["id", "sent_at"]


class IntegrationRuleSerializer(serializers.ModelSerializer):
    """Serializer for integration rules"""

    class Meta:
        model = IntegrationRule
        fields = [
            "id",
            "integration",
            "rule_type",
            "group_id",
            "group_operator",
            "source_field",
            "target_field",
            "operator",
            "compare_value",
            "weight",
            "is_required",
            "apply_transformations",
            "order"
        ]
        read_only_fields = ["id"]


class IntegrationConfigSerializer(serializers.ModelSerializer):
    """Serializer for integration configurations"""
    rules = IntegrationRuleSerializer(many=True, read_only=True)
    webhook_url = serializers.SerializerMethodField()

    class Meta:
        model = IntegrationConfig
        fields = [
            "id",
            "name",
            "description",
            "webhook_token",
            "custom_base_url",
            "webhook_url",
            "target_table",
            "target_model",
            "is_active",
            "field_mapping",
            "field_transformations",
            "matching_strategy",
            "on_no_match",
            "on_multiple_matches",
            "time_tolerance_minutes",
            "total_calls",
            "successful_calls",
            "failed_calls",
            "last_call_at",
            "created_at",
            "updated_at",
            "rules"
        ]
        read_only_fields = ["id", "total_calls", "successful_calls", "failed_calls", "last_call_at", "created_at", "updated_at"]

    def get_webhook_url(self, obj):
        """Generate full webhook URL"""
        request = self.context.get('request')
        return obj.generate_webhook_url(request)

    def create(self, validated_data):
        """Auto-generate webhook token on create if not provided"""
        import uuid
        if not validated_data.get('webhook_token'):
            validated_data['webhook_token'] = str(uuid.uuid4())
        return super().create(validated_data)

    def update(self, instance, validated_data):
        """Allow updating webhook_token and custom_base_url"""
        import uuid
        # If webhook_token is empty, generate a new one
        if 'webhook_token' in validated_data and not validated_data['webhook_token']:
            validated_data['webhook_token'] = str(uuid.uuid4())
        return super().update(instance, validated_data)


class IntegrationLogSerializer(serializers.ModelSerializer):
    """Serializer for integration logs"""
    integration_name = serializers.CharField(source='integration.name', read_only=True)

    class Meta:
        model = IntegrationLog
        fields = [
            "id",
            "integration",
            "integration_name",
            "payload",
            "status",
            "matched_records",
            "updated_records",
            "match_score",
            "error_message",
            "processing_time_ms",
            "source_ip",
            "user_agent",
            "created_at"
        ]
        read_only_fields = ["id", "created_at"]


class IntegrationQueueSerializer(serializers.ModelSerializer):
    """Serializer for integration queue items"""
    integration_name = serializers.CharField(source='integration.name', read_only=True)
    integration_target_table = serializers.CharField(source='integration.target_table', read_only=True)
    rules_summary = serializers.SerializerMethodField()

    class Meta:
        from .models import IntegrationQueue
        model = IntegrationQueue
        fields = [
            "id",
            "integration",
            "integration_name",
            "integration_target_table",
            "payload",
            "transformed_payload",
            "status",
            "failure_reason",
            "matched_records",
            "best_match_score",
            "unmatched_rules",
            "target_table",
            "retry_count",
            "max_retries",
            "next_retry_at",
            "resolved_at",
            "resolved_by",
            "resolution_notes",
            "rules_summary",
            "created_at",
            "updated_at"
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def get_rules_summary(self, obj):
        """Get summary of integration rules"""
        rules = obj.integration.rules.all()
        return [
            {
                'source_field': rule.source_field,
                'target_field': rule.target_field,
                'operator': rule.operator,
                'is_required': rule.is_required,
                'weight': rule.weight
            }
            for rule in rules
        ]


class DialogRecordMatchSerializer(serializers.ModelSerializer):
    """Serializer for dialog record matches"""
    dialog_name = serializers.CharField(source='dialog.title', read_only=True)

    class Meta:
        model = DialogRecordMatch
        fields = [
            'id',
            'dialog',
            'dialog_name',
            'source_table_name',
            'source_record_id',
            'target_table_name',
            'target_record_id',
            'match_score',
            'match_criteria',
            'matched_fields',
            'status',
            'is_primary',
            'matched_at',
            'matched_by',
            'is_valid',
        ]
        read_only_fields = ['id', 'matched_at', 'dialog_name']


# ============================================================================
# TABLE MATCHING SERIALIZERS
# For table-to-table record matching system
# ============================================================================

class TableMatchingRuleSerializer(serializers.ModelSerializer):
    """Serializer for table matching rules"""
    source_table_name = serializers.CharField(source='source_table.table_name', read_only=True)
    source_table_display = serializers.CharField(source='source_table.display_name', read_only=True)

    class Meta:
        model = TableMatchingRule
        fields = [
            'id',
            'config',
            'source_table',
            'source_table_name',
            'source_table_display',
            'source_field',
            'target_field',
            'operator',
            'compare_value',
            'weight',
            'is_required',
            'group_id',
            'group_operator',
            'apply_transformations',
            'transformations',
            'order',
            'is_active',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at', 'source_table_name', 'source_table_display']


class TableMatchingConfigSerializer(serializers.ModelSerializer):
    """Serializer for table matching configuration"""
    target_table_name = serializers.CharField(source='target_table.table_name', read_only=True)
    target_table_display = serializers.CharField(source='target_table.display_name', read_only=True)
    source_tables_data = serializers.SerializerMethodField()
    rules = TableMatchingRuleSerializer(many=True, read_only=True)

    # Statistics
    match_success_rate = serializers.SerializerMethodField()

    class Meta:
        model = TableMatchingConfig
        fields = [
            'id',
            'name',
            'description',
            'target_table',
            'target_table_name',
            'target_table_display',
            'source_tables',
            'source_tables_data',
            'min_score_threshold',
            'auto_match_enabled',
            'trigger_on_new_record',
            'trigger_on_update',
            'trigger_on_page_refresh',
            'periodic_matching_enabled',
            'periodic_interval_minutes',
            'on_multiple_matches',
            'on_no_match',
            'is_active',
            'total_attempts',
            'successful_matches',
            'failed_matches',
            'queued_records',
            'last_execution',
            'match_success_rate',
            'rules',
            'created_at',
            'updated_at',
        ]
        read_only_fields = [
            'id',
            'created_at',
            'updated_at',
            'target_table_name',
            'target_table_display',
            'total_attempts',
            'successful_matches',
            'failed_matches',
            'queued_records',
            'last_execution',
            'match_success_rate',
        ]

    def get_source_tables_data(self, obj):
        """Return detailed source tables info"""
        return [
            {
                'id': table.id,
                'table_name': table.table_name,
                'display_name': table.display_name,
            }
            for table in obj.source_tables.all()
        ]

    def get_match_success_rate(self, obj):
        """Calculate match success rate percentage"""
        if obj.total_attempts == 0:
            return 0
        return round((obj.successful_matches / obj.total_attempts) * 100, 2)

    def create(self, validated_data):
        """Handle ManyToMany source_tables during creation"""
        source_tables = validated_data.pop('source_tables', [])
        config = TableMatchingConfig.objects.create(**validated_data)

        # Set ManyToMany relationship
        if source_tables:
            config.source_tables.set(source_tables)

        return config

    def update(self, instance, validated_data):
        """Handle ManyToMany source_tables during update"""
        source_tables = validated_data.pop('source_tables', None)

        # Update regular fields
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        # Update ManyToMany relationship
        if source_tables is not None:
            instance.source_tables.set(source_tables)

        return instance


class TableMatchingConfigListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for listing matching configurations"""
    target_table_name = serializers.CharField(source='target_table.table_name', read_only=True)
    target_table_display = serializers.CharField(source='target_table.display_name', read_only=True)
    source_tables_count = serializers.SerializerMethodField()
    rules_count = serializers.SerializerMethodField()
    match_success_rate = serializers.SerializerMethodField()

    class Meta:
        model = TableMatchingConfig
        fields = [
            'id',
            'name',
            'description',
            'target_table',
            'target_table_name',
            'target_table_display',
            'source_tables_count',
            'rules_count',
            'min_score_threshold',
            'auto_match_enabled',
            'periodic_matching_enabled',
            'periodic_interval_minutes',
            'is_active',
            'total_attempts',
            'successful_matches',
            'failed_matches',
            'queued_records',
            'last_execution',
            'match_success_rate',
            'created_at',
        ]
        read_only_fields = ['id', 'created_at']

    def get_source_tables_count(self, obj):
        """Return count of source tables"""
        return obj.source_tables.count()

    def get_rules_count(self, obj):
        """Return count of matching rules"""
        return obj.rules.count()

    def get_match_success_rate(self, obj):
        """Calculate match success rate percentage"""
        if obj.total_attempts == 0:
            return 0
        return round((obj.successful_matches / obj.total_attempts) * 100, 2)


class TableMatchingLogSerializer(serializers.ModelSerializer):
    """Serializer for table matching logs"""
    config_name = serializers.CharField(source='config.name', read_only=True)
    source_table_name = serializers.CharField(source='source_table.table_name', read_only=True)
    source_table_display = serializers.CharField(source='source_table.display_name', read_only=True)
    target_table_name = serializers.CharField(source='config.target_table.table_name', read_only=True)

    class Meta:
        model = TableMatchingLog
        fields = [
            'id',
            'config',
            'config_name',
            'source_table',
            'source_table_name',
            'source_table_display',
            'target_table_name',
            'target_record_id',
            'source_record_id',
            'status',
            'match_score',
            'all_candidates',
            'rule_evaluations',
            'error_message',
            'processing_time_ms',
            'triggered_by',
            'created_at',
        ]
        read_only_fields = [
            'id',
            'created_at',
            'config_name',
            'source_table_name',
            'source_table_display',
            'target_table_name',
        ]


class PopupMetadataSerializer(serializers.ModelSerializer):
    """Serializer for popup metadata"""
    visibility_type_display = serializers.CharField(source='get_visibility_type_display', read_only=True)
    trigger_button_name = serializers.CharField(source='trigger_button.display_text', read_only=True, allow_null=True)
    required_page_name = serializers.CharField(source='required_page.display_name', read_only=True, allow_null=True)
    variables = serializers.SerializerMethodField()

    class Meta:
        model = PopupMetadata
        fields = [
            'id',
            'popup_name',
            'display_title',
            'content_template',
            'trigger',
            'trigger_delay_seconds',
            'trigger_button',
            'trigger_button_name',
            'visibility_type',
            'visibility_type_display',
            'allowed_roles',
            'required_page',
            'required_page_name',
            'auto_close_seconds',
            'show_close_button',
            'is_active',
            'priority',
            'variables',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at', 'variables']

    def get_variables(self, obj):
        """Extract variables from content template"""
        return obj.get_variables_from_template()


class PopupMetadataListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for popup list view"""
    visibility_type_display = serializers.CharField(source='get_visibility_type_display', read_only=True)

    class Meta:
        model = PopupMetadata
        fields = [
            'id',
            'popup_name',
            'display_title',
            'trigger',
            'visibility_type',
            'visibility_type_display',
            'is_active',
            'priority',
            'created_at',
        ]


class PopupHistorySerializer(serializers.ModelSerializer):
    """Serializer for popup history"""
    popup_title = serializers.SerializerMethodField()
    popup_name = serializers.SerializerMethodField()
    username = serializers.SerializerMethodField()
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    def get_popup_title(self, obj):
        return obj.popup.display_title if obj.popup else None

    def get_popup_name(self, obj):
        return obj.popup.popup_name if obj.popup else None

    def get_username(self, obj):
        return obj.user.username if obj.user else None

    class Meta:
        model = PopupHistory
        fields = [
            'id',
            'popup',
            'popup_title',
            'popup_name',
            'user',
            'username',
            'rendered_content',
            'variable_values',
            'status',
            'status_display',
            'is_read',
            'shown_at',
            'closed_at',
        ]
        read_only_fields = ['id', 'shown_at']


# ==================== TRIGGER SYSTEM SERIALIZERS ====================

class TriggerConditionSerializer(serializers.ModelSerializer):
    """Serializer for trigger conditions"""
    condition_type_display = serializers.CharField(source='get_condition_type_display', read_only=True)
    operator_display = serializers.CharField(source='get_operator_display', read_only=True, allow_null=True)
    transform_display = serializers.CharField(source='get_transform_before_check_display', read_only=True, allow_null=True)
    check_table_name = serializers.CharField(source='check_table.display_name', read_only=True, allow_null=True)
    comparison_table_name = serializers.CharField(source='comparison_table.display_name', read_only=True, allow_null=True)
    comparison_table_max_name = serializers.CharField(source='comparison_table_max.display_name', read_only=True, allow_null=True)
    aggregate_table_name = serializers.CharField(source='aggregate_table.display_name', read_only=True, allow_null=True)
    aggregate_type_display = serializers.CharField(source='get_aggregate_type_display', read_only=True, allow_null=True)
    time_range_table_name = serializers.CharField(source='time_range_table.display_name', read_only=True, allow_null=True)
    count_target_table_name = serializers.CharField(source='count_target_table.display_name', read_only=True, allow_null=True)

    class Meta:
        model = TriggerCondition
        fields = [
            'id',
            'condition_order',
            'condition_type',
            'condition_type_display',
            'payload_field_path',
            'operator',
            'operator_display',
            'comparison_value',
            'check_table',
            'check_table_name',
            'check_table_column',
            'regex_pattern',
            'transform_before_check',
            'transform_display',
            # Gelişmiş karşılaştırma alanları
            'comparison_type',
            'comparison_table',
            'comparison_table_name',
            'comparison_column',
            'comparison_payload_field',
            # Between için max alanları
            'comparison_type_max',
            'comparison_value_max',
            'comparison_table_max',
            'comparison_table_max_name',
            'comparison_column_max',
            'comparison_payload_field_max',
            # Aggregate query alanları
            'aggregate_type',
            'aggregate_type_display',
            'aggregate_table',
            'aggregate_table_name',
            'aggregate_column',
            'aggregate_filters',
            # Günlük kayıt kontrol alanları
            'check_daily_only',
            'daily_check_column',
            # Zaman aralığı kontrol alanları
            'time_range_payload_key',
            'time_range_table',
            'time_range_table_name',
            'time_range_start_column',
            'time_range_end_column',
            'time_range_lookup_column',
            # COUNT hedef değeri alanları
            'count_target_value_source',
            'count_target_value',
            'count_target_table',
            'count_target_table_name',
            'count_target_column',
            'count_target_payload_field',
            'count_target_offset',
            'count_target_lookup_column',
            # Çoklu tablo validasyonu
            'additional_check_tables',
        ]


class TriggerConditionGroupSerializer(serializers.ModelSerializer):
    """Serializer for condition groups"""
    conditions = TriggerConditionSerializer(many=True, read_only=True)
    group_type_display = serializers.CharField(source='get_group_type_display', read_only=True)

    class Meta:
        model = TriggerConditionGroup
        fields = [
            'id',
            'group_type',
            'group_type_display',
            'group_order',
            'conditions',
        ]


class TriggerActionSerializer(serializers.ModelSerializer):
    """Serializer for trigger actions"""
    action_type_display = serializers.CharField(source='get_action_type_display', read_only=True)
    log_level_display = serializers.CharField(source='get_log_level_display', read_only=True, allow_null=True)
    email_template_name = serializers.CharField(source='email_template.template_name', read_only=True, allow_null=True)
    update_target_table_name = serializers.CharField(source='update_target_table.display_name', read_only=True, allow_null=True)

    class Meta:
        model = TriggerAction
        fields = [
            'id',
            'action_type',
            'action_type_display',
            'action_order',
            # Popup fields
            'popup_template',
            'popup_title',
            'popup_auto_close',
            # Email fields
            'email_template',
            'email_template_name',
            'email_recipients',
            'email_subject',
            'email_body_template',
            # SMS fields
            'sms_template',
            'sms_recipients',
            # Log fields
            'log_level',
            'log_level_display',
            'log_message_template',
            # Webhook fields
            'webhook_url',
            'webhook_payload_template',
            # Database update fields
            'update_target_table',
            'update_target_table_name',
            'update_fields',
            'update_where_conditions',
            'insert_fields',
        ]


class TriggerConfigSerializer(serializers.ModelSerializer):
    """Full serializer for trigger config"""
    trigger_source_display = serializers.CharField(source='get_trigger_source_display', read_only=True)
    trigger_logic_display = serializers.CharField(source='get_trigger_logic_display', read_only=True)
    integration_name = serializers.CharField(source='integration.name', read_only=True, allow_null=True)
    condition_groups = TriggerConditionGroupSerializer(many=True, read_only=True)
    actions = TriggerActionSerializer(many=True, read_only=True)

    class Meta:
        model = TriggerConfig
        fields = [
            'id',
            'trigger_name',
            'display_name',
            'description',
            'is_active',
            'trigger_source',
            'trigger_source_display',
            'interval_minutes',
            'integration',
            'integration_name',
            'trigger_logic',
            'trigger_logic_display',
            'priority',
            'max_triggers_per_minute',
            'trigger_count',
            'last_triggered_at',
            'condition_groups',
            'actions',
            'created_at',
            'updated_at',
        ]
        read_only_fields = ['id', 'trigger_count', 'last_triggered_at', 'created_at', 'updated_at']


class TriggerConfigListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for list view"""
    trigger_source_display = serializers.CharField(source='get_trigger_source_display', read_only=True)
    trigger_logic_display = serializers.CharField(source='get_trigger_logic_display', read_only=True)
    integration_name = serializers.CharField(source='integration.name', read_only=True, allow_null=True)
    condition_count = serializers.SerializerMethodField()
    action_count = serializers.SerializerMethodField()

    class Meta:
        model = TriggerConfig
        fields = [
            'id',
            'trigger_name',
            'display_name',
            'is_active',
            'trigger_source',
            'trigger_source_display',
            'interval_minutes',
            'integration',
            'integration_name',
            'trigger_logic',
            'trigger_logic_display',
            'trigger_count',
            'last_triggered_at',
            'condition_count',
            'action_count',
            'created_at',
        ]

    def get_condition_count(self, obj):
        """Total number of conditions"""
        return sum(group.conditions.count() for group in obj.condition_groups.all())

    def get_action_count(self, obj):
        """Total number of actions"""
        return obj.actions.count()


class TriggerLogSerializer(serializers.ModelSerializer):
    """Serializer for trigger execution logs"""
    config_name = serializers.CharField(source='config.trigger_name', read_only=True, allow_null=True)
    config_display_name = serializers.CharField(source='config.display_name', read_only=True, allow_null=True)
    integration_name = serializers.CharField(source='integration.name', read_only=True, allow_null=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = TriggerLog
        fields = [
            'id',
            'config',
            'config_name',
            'config_display_name',
            'integration',
            'integration_name',
            'triggered_at',
            'payload',
            'conditions_result',
            'final_result',
            'actions_taken',
            'status',
            'status_display',
            'error_message',
            'execution_time_ms',
        ]
        read_only_fields = ['id', 'triggered_at']


# Create/Update Serializers (for nested writes)

class TriggerConditionCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating/updating conditions"""

    class Meta:
        model = TriggerCondition
        fields = [
            'condition_order',
            'condition_type',
            'payload_field_path',
            'operator',
            'comparison_value',
            'check_table',
            'check_table_column',
            'regex_pattern',
            'transform_before_check',
            # Gelişmiş karşılaştırma alanları
            'comparison_type',
            'comparison_table',
            'comparison_column',
            'comparison_payload_field',
            'comparison_type_max',
            'comparison_value_max',
            'comparison_table_max',
            'comparison_column_max',
            'comparison_payload_field_max',
            # Aggregate query alanları
            'aggregate_type',
            'aggregate_table',
            'aggregate_column',
            'aggregate_filters',
            # Günlük kayıt kontrol alanları
            'check_daily_only',
            'daily_check_column',
            # Zaman aralığı kontrol alanları
            'time_range_payload_key',
            'time_range_table',
            'time_range_start_column',
            'time_range_end_column',
            'time_range_lookup_column',
            # COUNT hedef değeri alanları
            'count_target_value_source',
            'count_target_value',
            'count_target_table',
            'count_target_column',
            'count_target_payload_field',
            'count_target_offset',
            'count_target_lookup_column',
            # Çoklu tablo validasyonu
            'additional_check_tables',
        ]


class TriggerConditionGroupCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating/updating condition groups"""
    conditions = TriggerConditionCreateSerializer(many=True)

    class Meta:
        model = TriggerConditionGroup
        fields = [
            'group_type',
            'group_order',
            'conditions',
        ]

    def create(self, validated_data):
        conditions_data = validated_data.pop('conditions', [])
        group = TriggerConditionGroup.objects.create(**validated_data)

        for condition_data in conditions_data:
            TriggerCondition.objects.create(group=group, **condition_data)

        return group


class TriggerActionCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating/updating actions"""

    class Meta:
        model = TriggerAction
        fields = [
            'action_type',
            'action_order',
            'popup_template',
            'popup_title',
            'popup_auto_close',
            'email_template',
            'email_recipients',
            'email_subject',
            'email_body_template',
            'sms_template',
            'sms_recipients',
            'log_level',
            'log_message_template',
            'webhook_url',
            'webhook_payload_template',
            # Database update fields
            'update_target_table',
            'update_fields',
            'update_where_conditions',
            'insert_fields',
        ]


class TriggerConfigCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating full trigger config with nested data"""
    condition_groups = TriggerConditionGroupCreateSerializer(many=True)
    actions = TriggerActionCreateSerializer(many=True)

    class Meta:
        model = TriggerConfig
        fields = [
            'trigger_name',
            'display_name',
            'description',
            'is_active',
            'trigger_source',
            'interval_minutes',
            'integration',
            'trigger_logic',
            'priority',
            'max_triggers_per_minute',
            'condition_groups',
            'actions',
        ]

    def create(self, validated_data):
        condition_groups_data = validated_data.pop('condition_groups', [])
        actions_data = validated_data.pop('actions', [])

        # Create trigger config
        trigger = TriggerConfig.objects.create(**validated_data)

        # Create condition groups and conditions
        for group_data in condition_groups_data:
            conditions_data = group_data.pop('conditions', [])
            group = TriggerConditionGroup.objects.create(config=trigger, **group_data)

            for condition_data in conditions_data:
                TriggerCondition.objects.create(group=group, **condition_data)

        # Create actions
        for action_data in actions_data:
            TriggerAction.objects.create(config=trigger, **action_data)

        return trigger

    def update(self, instance, validated_data):
        condition_groups_data = validated_data.pop('condition_groups', None)
        actions_data = validated_data.pop('actions', None)

        # Update basic fields
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        # Update condition groups if provided
        if condition_groups_data is not None:
            # Delete existing groups and conditions
            instance.condition_groups.all().delete()

            # Create new ones
            for group_data in condition_groups_data:
                conditions_data = group_data.pop('conditions', [])
                group = TriggerConditionGroup.objects.create(config=instance, **group_data)

                for condition_data in conditions_data:
                    TriggerCondition.objects.create(group=group, **condition_data)

        # Update actions if provided
        if actions_data is not None:
            # Delete existing actions
            instance.actions.all().delete()

            # Create new ones
            for action_data in actions_data:
                TriggerAction.objects.create(config=instance, **action_data)

        return instance



class PDFTemplateSerializer(serializers.ModelSerializer):
    """Serializer for PDF Template"""
    created_by_username = serializers.SerializerMethodField()
    tables_count = serializers.SerializerMethodField()
    
    class Meta:
        model = PDFTemplate
        fields = '__all__'
        read_only_fields = ['created_at', 'updated_at', 'created_by']
    
    def get_created_by_username(self, obj):
        return obj.created_by.username if obj.created_by else None

    def get_tables_count(self, obj):
        return obj.tables.count()


# TABLE RELATIONSHIPS SERIALIZERS
class TableRelationshipListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for listing relationships"""
    source_table_name = serializers.CharField(source='source_table.table_name', read_only=True)
    source_table_display = serializers.CharField(source='source_table.display_name', read_only=True)
    target_table_name = serializers.CharField(source='target_table.table_name', read_only=True)
    target_table_display = serializers.CharField(source='target_table.display_name', read_only=True)

    class Meta:
        model = TableRelationship
        fields = [
            'id',
            'name',
            'relationship_type',
            'source_table',
            'source_table_name',
            'source_table_display',
            'source_column',
            'target_table',
            'target_table_name',
            'target_table_display',
            'target_column',
            'on_delete',
            'is_active',
            'is_applied_to_db',
            'created_at',
        ]
        read_only_fields = ['id', 'created_at', 'is_applied_to_db']


class TableRelationshipSerializer(serializers.ModelSerializer):
    """Full serializer for table relationships"""
    source_table_name = serializers.CharField(source='source_table.table_name', read_only=True)
    source_table_display = serializers.CharField(source='source_table.display_name', read_only=True)
    target_table_name = serializers.CharField(source='target_table.table_name', read_only=True)
    target_table_display = serializers.CharField(source='target_table.display_name', read_only=True)
    created_by_username = serializers.CharField(source='created_by.username', read_only=True, allow_null=True)
    target_column = serializers.CharField(required=False, allow_blank=True)

    class Meta:
        model = TableRelationship
        fields = [
            'id',
            'name',
            'description',
            'relationship_type',
            'source_table',
            'source_table_name',
            'source_table_display',
            'source_column',
            'target_table',
            'target_table_name',
            'target_table_display',
            'target_column',
            'junction_table_name',
            'on_delete',
            'is_active',
            'is_applied_to_db',
            'created_at',
            'updated_at',
            'created_by',
            'created_by_username',
        ]
        read_only_fields = ['id', 'created_at', 'updated_at', 'is_applied_to_db', 'junction_table_name', 'created_by_username']
        extra_kwargs = {
            'target_column': {'required': False, 'allow_blank': True}
        }

    def validate(self, data):
        """Validate relationship before creation"""
        source_table = data.get('source_table')
        target_table = data.get('target_table')

        # Check: source and target are different
        if source_table == target_table:
            raise serializers.ValidationError("Source and target tables must be different")

        # Check: source column exists
        source_column_name = data.get('source_column', 'id')
        source_columns = ColumnMetadata.objects.filter(
            table=source_table,
            column_name=source_column_name
        )
        if not source_columns.exists():
            raise serializers.ValidationError(f"Column '{source_column_name}' does not exist in source table")

        # Check: no duplicate relationship
        if self.instance is None:  # Creating new relationship
            existing = TableRelationship.objects.filter(
                source_table=source_table,
                target_table=target_table,
                target_column=data.get('target_column')
            )
            if existing.exists():
                raise serializers.ValidationError("A relationship with these parameters already exists")

        return data
