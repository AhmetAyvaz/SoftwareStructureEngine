"""
Admin interface for Error Logging
"""
from django.contrib import admin
from django.utils.html import format_html
from .models import ErrorLog


@admin.register(ErrorLog)
class ErrorLogAdmin(admin.ModelAdmin):
    list_display = [
        'id', 'severity_badge', 'error_type', 'message_short',
        'user', 'request_path', 'is_resolved', 'created_at'
    ]
    list_filter = [
        'severity', 'error_type', 'is_resolved',
        'created_at', 'error_type'
    ]
    search_fields = [
        'message', 'traceback', 'request_path',
        'user__username', 'ip_address'
    ]
    readonly_fields = [
        'user', 'error_type', 'severity', 'message',
        'traceback', 'request_path', 'request_method',
        'request_data', 'context_data', 'user_agent',
        'ip_address', 'created_at'
    ]

    fieldsets = (
        ('Error Information', {
            'fields': ('severity', 'error_type', 'message', 'traceback')
        }),
        ('Request Information', {
            'fields': (
                'user', 'request_path', 'request_method',
                'request_data', 'user_agent', 'ip_address'
            )
        }),
        ('Context', {
            'fields': ('context_data',),
            'classes': ('collapse',)
        }),
        ('Resolution', {
            'fields': (
                'is_resolved', 'resolved_at', 'resolved_by', 'resolution_notes'
            )
        }),
        ('Timestamps', {
            'fields': ('created_at',)
        }),
    )

    def severity_badge(self, obj):
        """Display severity with color badge"""
        colors = {
            'debug': '#6c757d',
            'info': '#17a2b8',
            'warning': '#ffc107',
            'error': '#dc3545',
            'critical': '#8B0000',
        }
        color = colors.get(obj.severity, '#6c757d')
        return format_html(
            '<span style="background-color: {}; color: white; '
            'padding: 3px 10px; border-radius: 3px;">{}</span>',
            color,
            obj.severity.upper()
        )
    severity_badge.short_description = 'Severity'

    def message_short(self, obj):
        """Display truncated message"""
        return obj.message[:100] + '...' if len(obj.message) > 100 else obj.message
    message_short.short_description = 'Message'

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        # Only allow changing resolution fields
        return True

    actions = ['mark_as_resolved', 'mark_as_unresolved']

    def mark_as_resolved(self, request, queryset):
        from django.utils import timezone
        count = queryset.update(
            is_resolved=True,
            resolved_at=timezone.now(),
            resolved_by=request.user
        )
        self.message_user(request, f'{count} error(s) marked as resolved.')
    mark_as_resolved.short_description = 'Mark selected errors as resolved'

    def mark_as_unresolved(self, request, queryset):
        count = queryset.update(
            is_resolved=False,
            resolved_at=None,
            resolved_by=None
        )
        self.message_user(request, f'{count} error(s) marked as unresolved.')
    mark_as_unresolved.short_description = 'Mark selected errors as unresolved'
