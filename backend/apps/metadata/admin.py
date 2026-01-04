"""
Admin interface for Metadata Engine
"""
from django.contrib import admin
from .models import TableMetadata, ColumnMetadata, ButtonMetadata, PermissionMetadata, Integration, AppCustomization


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
