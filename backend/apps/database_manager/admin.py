"""
Admin interface for Database Manager
"""
from django.contrib import admin
from .models import CompanyDatabase


@admin.register(CompanyDatabase)
class CompanyDatabaseAdmin(admin.ModelAdmin):
    list_display = [
        'company_name',
        'company_code',
        'db_engine',
        'db_host',
        'is_active',
        'created_at'
    ]
    list_filter = ['is_active', 'db_engine', 'created_at']
    search_fields = ['company_name', 'company_code', 'db_name']
    readonly_fields = ['created_at', 'updated_at']

    fieldsets = (
        ('Company Information', {
            'fields': ('company_name', 'company_code')
        }),
        ('Database Configuration', {
            'fields': (
                'db_engine',
                'db_name',
                'db_host',
                'db_port',
                'db_user',
                'db_password',
                'db_options'
            )
        }),
        ('Status', {
            'fields': ('is_active', 'created_at', 'updated_at')
        }),
    )

    def save_model(self, request, obj, form, change):
        """Reload databases after saving"""
        super().save_model(request, obj, form, change)
        from .router import load_company_databases
        from django.conf import settings
        settings.DATABASES.update(load_company_databases())
