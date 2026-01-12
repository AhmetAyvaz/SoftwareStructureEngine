"""
Admin interface for Authentication
"""
from django.contrib import admin
from .models import UserProfile, LoginHistory, PasswordResetToken, RoleExtended


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ['user', 'company_code', 'phone', 'created_at']
    list_filter = ['company_code', 'created_at']
    search_fields = ['user__username', 'user__email', 'phone']
    readonly_fields = ['created_at', 'updated_at']

    fieldsets = (
        ('User Information', {
            'fields': ('user', 'company_code', 'phone', 'avatar')
        }),
        ('Preferences', {
            'fields': ('preferences',)
        }),
        ('Timestamps', {
            'fields': ('created_at', 'updated_at')
        }),
    )


@admin.register(LoginHistory)
class LoginHistoryAdmin(admin.ModelAdmin):
    list_display = [
        'user', 'ip_address', 'is_successful',
        'login_time', 'logout_time'
    ]
    list_filter = ['is_successful', 'login_time']
    search_fields = ['user__username', 'ip_address']
    readonly_fields = ['login_time', 'logout_time']

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False


@admin.register(PasswordResetToken)
class PasswordResetTokenAdmin(admin.ModelAdmin):
    list_display = ['user', 'token', 'created_at', 'expires_at', 'is_used']
    list_filter = ['is_used', 'created_at']
    search_fields = ['user__username', 'token']
    readonly_fields = ['created_at']


@admin.register(RoleExtended)
class RoleExtendedAdmin(admin.ModelAdmin):
    list_display = ['group', 'can_manage_users', 'can_manage_roles', 'can_manage_tables']
    list_filter = ['can_manage_users', 'can_manage_roles', 'can_manage_tables']
    search_fields = ['group__name']
