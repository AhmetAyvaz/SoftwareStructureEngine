"""
Admin interface for Action Dispatcher
"""
from django.contrib import admin
from .models import ActionLog


@admin.register(ActionLog)
class ActionLogAdmin(admin.ModelAdmin):
    list_display = [
        'id', 'user', 'function_name', 'table_name',
        'status', 'execution_time', 'created_at'
    ]
    list_filter = ['status', 'function_name', 'table_name', 'created_at']
    search_fields = ['user__username', 'function_name', 'table_name', 'error_message']
    readonly_fields = [
        'user', 'function_name', 'table_name', 'row_id',
        'request_data', 'response_data', 'status', 'error_message',
        'execution_time', 'created_at'
    ]

    fieldsets = (
        ('Action Information', {
            'fields': ('user', 'function_name', 'table_name', 'row_id')
        }),
        ('Request & Response', {
            'fields': ('request_data', 'response_data')
        }),
        ('Execution', {
            'fields': ('status', 'error_message', 'execution_time', 'created_at')
        }),
    )

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False
