"""
Database Manager Models
Handles dynamic database connection configurations for multi-tenancy
"""
from django.db import models
from django.core.exceptions import ValidationError
from django.utils.translation import gettext_lazy as _


class CompanyDatabase(models.Model):
    """
    Stores database connection details for each company/tenant.
    Each company can have its own separate database or use a shared database with tenant isolation.
    """

    DB_ENGINE_CHOICES = [
        ('postgresql', 'PostgreSQL'),
        ('mysql', 'MySQL'),
        ('mssql', 'Microsoft SQL Server'),
        ('oracle', 'Oracle'),
    ]

    company_name = models.CharField(
        max_length=200,
        unique=True,
        verbose_name=_("Company Name"),
        help_text=_("Unique identifier for the company")
    )

    company_code = models.CharField(
        max_length=50,
        unique=True,
        db_index=True,
        verbose_name=_("Company Code"),
        help_text=_("Short code used as database alias")
    )

    # Database Connection Details
    db_engine = models.CharField(
        max_length=20,
        choices=DB_ENGINE_CHOICES,
        default='postgresql',
        verbose_name=_("Database Engine")
    )

    db_name = models.CharField(
        max_length=100,
        verbose_name=_("Database Name")
    )

    db_host = models.CharField(
        max_length=200,
        default='localhost',
        verbose_name=_("Database Host")
    )

    db_port = models.CharField(
        max_length=10,
        verbose_name=_("Database Port"),
        help_text=_("Default: PostgreSQL=5432, MySQL=3306, MSSQL=1433")
    )

    db_user = models.CharField(
        max_length=100,
        verbose_name=_("Database User")
    )

    db_password = models.CharField(
        max_length=200,
        verbose_name=_("Database Password"),
        help_text=_("Encrypted in production")
    )

    # Connection Options
    db_options = models.JSONField(
        default=dict,
        blank=True,
        verbose_name=_("Additional Connection Options"),
        help_text=_("JSON object with extra database connection parameters")
    )

    # Status and Metadata
    is_active = models.BooleanField(
        default=True,
        verbose_name=_("Is Active"),
        help_text=_("Inactive databases won't be available for connection")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'company_databases'
        verbose_name = _("Company Database")
        verbose_name_plural = _("Company Databases")
        ordering = ['company_name']

    def __str__(self):
        return f"{self.company_name} ({self.company_code})"

    def clean(self):
        """Validate database configuration"""
        if not self.db_port:
            # Set default ports based on engine
            port_defaults = {
                'postgresql': '5432',
                'mysql': '3306',
                'mssql': '1433',
                'oracle': '1521',
            }
            self.db_port = port_defaults.get(self.db_engine, '5432')

    def get_database_config(self):
        """
        Returns Django database configuration dict for this company.
        Used by DynamicDatabaseRouter to add this database to connections.
        """
        engine_mapping = {
            'postgresql': 'django.db.backends.postgresql',
            'mysql': 'django.db.backends.mysql',
            'mssql': 'mssql',
            'oracle': 'django.db.backends.oracle',
        }

        config = {
            'ENGINE': engine_mapping[self.db_engine],
            'NAME': self.db_name,
            'USER': self.db_user,
            'PASSWORD': self.db_password,
            'HOST': self.db_host,
            'PORT': self.db_port,
        }

        if self.db_options:
            config['OPTIONS'] = self.db_options

        return config

    @classmethod
    def get_active_databases(cls):
        """Returns all active company databases as a dict {company_code: config}"""
        databases = {}
        for company_db in cls.objects.filter(is_active=True):
            databases[company_db.company_code] = company_db.get_database_config()
        return databases
