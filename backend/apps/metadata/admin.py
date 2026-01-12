"""
Admin interface for Metadata Engine
"""
from django.contrib import admin
from .models import (
    TableMetadata, ColumnMetadata, ButtonMetadata, PermissionMetadata, 
    Integration, AppCustomization, PopupMetadata, PopupHistory,
    TriggerCondition, TriggerConditionGroup, TriggerAction, TriggerConfig, TriggerLog
)


class ColumnMetadataInline(admin.TabularInline):
    model = ColumnMetadata
    extra = 1
    fields = [
        'column_name', 'display_name', 'data_type', 'input_type',
        'is_visible_in_table', 'is_visible_in_form', 'is_required', 'order'
    ]


class ButtonMetadataInline(admin.TabularInline):
    model = ButtonMetadata
    fk_name = 'table'  # Specify which ForeignKey to use (table, not data_table)
    extra = 1
    fields = [
        'button_name', 'display_text', 'button_type', 'function_name',
        'button_style', 'show_condition', 'order'
    ]


@admin.register(TableMetadata)
class TableMetadataAdmin(admin.ModelAdmin):
    list_display = [
        'display_name', 'table_name', 'database_alias',
        'created_at'
    ]
    list_filter = ['database_alias', 'created_at']
    search_fields = ['table_name', 'display_name']
    inlines = [ColumnMetadataInline, ButtonMetadataInline]

    fieldsets = (
        ('Basic Information', {
            'fields': ('table_name', 'display_name', 'description', 'icon')
        }),
        ('Database Configuration', {
            'fields': ('database_alias',)
        }),
        ('UI Configuration', {
            'fields': (
                'default_page_size',
                'allow_export_pdf',
                'allow_export_excel'
            )
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )
    readonly_fields = ['created_at', 'updated_at']


@admin.register(ColumnMetadata)
class ColumnMetadataAdmin(admin.ModelAdmin):
    list_display = [
        'table', 'column_name', 'display_name', 'data_type',
        'is_visible_in_table', 'is_required', 'order'
    ]
    list_filter = ['table', 'data_type', 'is_visible_in_table', 'is_required']
    search_fields = ['column_name', 'display_name']
    ordering = ['table', 'order']


@admin.register(ButtonMetadata)
class ButtonMetadataAdmin(admin.ModelAdmin):
    list_display = [
        'table', 'button_name', 'display_text', 'button_type',
        'function_name', 'order'
    ]
    list_filter = ['table', 'button_type', 'button_style']
    search_fields = ['button_name', 'display_text', 'function_name']
    ordering = ['table', 'order']


@admin.register(PermissionMetadata)
class PermissionMetadataAdmin(admin.ModelAdmin):
    list_display = [
        'table', 'user', 'role_name', 'permission_type', 'is_granted'
    ]
    list_filter = ['table', 'permission_type', 'is_granted']
    search_fields = ['user__username', 'role_name']


@admin.register(Integration)
class IntegrationAdmin(admin.ModelAdmin):
    list_display = [
        'name', 'target_type', 'get_target_name', 'column_field_name',
        'method', 'is_active', 'execution_count', 'error_count'
    ]
    list_filter = ['target_type', 'method', 'trigger', 'is_active', 'created_at']
    search_fields = ['name', 'column_field_name', 'function_name']
    readonly_fields = ['last_execution', 'execution_count', 'error_count', 'created_at', 'updated_at']

    fieldsets = (
        ('Basic Information', {
            'fields': ('name', 'is_active')
        }),
        ('Target Configuration', {
            'fields': ('target_type', 'target_table', 'target_dialog', 'column_field_name')
        }),
        ('Integration Method', {
            'fields': ('method', 'function_name', 'json_data', 'json_file_path', 'key_path'),
            'description': 'JSON Method: Önce json_file_path kontrol edilir, yoksa json_data kullanılır.'
        }),
        ('Execution Configuration', {
            'fields': ('trigger', 'trigger_field', 'refresh_interval')
        }),
        ('Row Context & Data Isolation', {
            'fields': ('use_row_context', 'context_id_field')
        }),
        ('Behavior', {
            'fields': ('overwrite_existing', 'cache_duration')
        }),
        ('Record Filtering - Hangi Kayıtlara Uygulanacak?', {
            'fields': ('record_filter', 'apply_to_existing_records', 'apply_to_new_records'),
            'description': 'Entegrasyonun hangi kayıtlara uygulanacağını belirleyin. '
                          'Örnek filtreler: {"id": 5} veya {"status": "active"} veya {"id__in": [1,2,3]}'
        }),
        ('Error Handling', {
            'fields': ('on_error', 'error_default_value', 'retry_count')
        }),
        ('Status & Logs', {
            'fields': ('last_execution', 'last_error', 'execution_count', 'error_count'),
            'classes': ('collapse',)
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )

    def get_target_name(self, obj):
        """Display target table or dialog name"""
        if obj.target_type == 'table' and obj.target_table:
            return obj.target_table.display_name
        elif obj.target_type == 'dialog' and obj.target_dialog:
            return obj.target_dialog.dialog_name
        return '-'
    get_target_name.short_description = 'Target'


@admin.register(AppCustomization)
class AppCustomizationAdmin(admin.ModelAdmin):
    list_display = ['app_name', 'app_subtitle', 'version_text', 'updated_at']
    
    fieldsets = (
        ('Application Branding', {
            'fields': ('app_name', 'app_subtitle')
        }),
        ('Sidebar Footer', {
            'fields': ('version_text', 'footer_text')
        }),
    )
    
    def has_add_permission(self, request):
        # Only allow one instance
        return not AppCustomization.objects.exists()
    
    def has_delete_permission(self, request, obj=None):
        # Prevent deletion of the singleton
        return False


class PopupHistoryInline(admin.TabularInline):
    model = PopupHistory
    extra = 0
    readonly_fields = ['user', 'rendered_content', 'status', 'is_read', 'shown_at', 'closed_at']
    can_delete = False

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(PopupMetadata)
class PopupMetadataAdmin(admin.ModelAdmin):
    list_display = [
        'display_title', 'popup_name', 'trigger', 'visibility_type',
        'is_active', 'priority', 'created_at'
    ]
    list_filter = ['visibility_type', 'is_active', 'created_at']
    search_fields = ['popup_name', 'display_title', 'content_template']
    ordering = ['-priority', '-created_at']
    inlines = [PopupHistoryInline]

    fieldsets = (
        ('Temel Bilgiler', {
            'fields': ('popup_name', 'display_title', 'is_active', 'priority')
        }),
        ('İçerik', {
            'fields': ('content_template',),
            'description': 'Değişken kullanımı: {plaka} nolu araç {depo} deposunda'
        }),
        ('Tetikleyici Ayarları', {
            'fields': ('trigger', 'trigger_delay_seconds', 'trigger_button')
        }),
        ('Görünürlük Ayarları', {
            'fields': ('visibility_type', 'allowed_roles', 'required_page')
        }),
        ('Görünüm Ayarları', {
            'fields': ('auto_close_seconds', 'show_close_button')
        }),
    )


@admin.register(PopupHistory)
class PopupHistoryAdmin(admin.ModelAdmin):
    list_display = ['popup', 'user', 'status', 'is_read', 'shown_at', 'closed_at']
    list_filter = ['status', 'is_read', 'shown_at', 'popup']
    search_fields = ['user__username', 'popup__display_title', 'rendered_content']
    readonly_fields = ['popup', 'user', 'rendered_content', 'variable_values', 'status', 'shown_at', 'closed_at']
    ordering = ['-shown_at']

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


# ==================== TRIGGER SYSTEM ADMIN ====================

class TriggerConditionInline(admin.TabularInline):
    model = TriggerCondition
    extra = 0
    fields = ['condition_order', 'condition_type', 'payload_field_path', 'operator', 'check_table', 'check_table_column']


class TriggerConditionGroupInline(admin.TabularInline):
    model = TriggerConditionGroup
    extra = 0
    fields = ['group_order', 'group_type']


class TriggerActionInline(admin.TabularInline):
    model = TriggerAction
    extra = 0
    fields = ['action_order', 'action_type', 'popup_title', 'log_level']


@admin.register(TriggerConfig)
class TriggerConfigAdmin(admin.ModelAdmin):
    list_display = [
        'display_name', 'trigger_name', 'integration', 'trigger_logic',
        'is_active', 'trigger_count', 'last_triggered_at', 'created_at'
    ]
    list_filter = ['trigger_source', 'trigger_logic', 'is_active', 'integration', 'created_at']
    search_fields = ['trigger_name', 'display_name', 'description']
    readonly_fields = ['trigger_count', 'last_triggered_at', 'created_at', 'updated_at']
    ordering = ['-priority', '-created_at']
    inlines = [TriggerConditionGroupInline, TriggerActionInline]

    fieldsets = (
        ('Temel Bilgiler', {
            'fields': ('trigger_name', 'display_name', 'description', 'is_active')
        }),
        ('Kaynak ve Mantık', {
            'fields': ('trigger_source', 'integration', 'trigger_logic')
        }),
        ('Performans', {
            'fields': ('priority', 'max_triggers_per_minute')
        }),
        ('İstatistikler', {
            'fields': ('trigger_count', 'last_triggered_at', 'created_at', 'updated_at'),
            'classes': ('collapse',)
        }),
    )


@admin.register(TriggerLog)
class TriggerLogAdmin(admin.ModelAdmin):
    list_display = ['config', 'integration', 'status', 'final_result', 'triggered_at', 'execution_time_ms']
    list_filter = ['status', 'final_result', 'triggered_at', 'config']
    search_fields = ['config__trigger_name', 'config__display_name']
    readonly_fields = ['config', 'integration', 'triggered_at', 'payload', 'conditions_result',
                      'final_result', 'actions_taken', 'status', 'error_message', 'execution_time_ms']
    ordering = ['-triggered_at']

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False
