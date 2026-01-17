"""
Dynamic Database Router
Routes database queries to the appropriate company database based on request context.
"""
from django.conf import settings
from threading import local

# Thread-local storage for current database alias
_thread_locals = local()


class DynamicDatabaseRouter:
    """
    A router to control all database operations on models dynamically.

    Usage in views:
        from apps.database_manager.router import set_db_for_request
        set_db_for_request('company_code_123')
        # Now all queries will use company_code_123 database
    """

    def db_for_read(self, model, **hints):
        """
        Attempts to read from the dynamically selected database.
        Falls back to 'default' if no database is set.
        """
        # Internal master database models always use 'default'
        if self._is_master_model(model):
            return 'default'

        return getattr(_thread_locals, 'db_alias', 'default')

    def db_for_write(self, model, **hints):
        """
        Attempts to write to the dynamically selected database.
        Falls back to 'default' if no database is set.
        """
        # Internal master database models always use 'default'
        if self._is_master_model(model):
            return 'default'

        return getattr(_thread_locals, 'db_alias', 'default')

    def allow_relation(self, obj1, obj2, **hints):
        """
        Allow relations if both objects are in the same database.
        """
        db1 = obj1._state.db
        db2 = obj2._state.db

        if db1 and db2:
            return db1 == db2
        return None

    def allow_migrate(self, db, app_label, model_name=None, **hints):
        """
        Control which databases migrations should run on.

        - 'default' database: Only master app models (database_manager, metadata, etc.)
        - Company databases: Only company-specific models
        """
        # Master database apps
        master_apps = [
            'database_manager',
            'metadata',
            'action_dispatcher',
            'error_logging',
            'authentication',
            'pages',
            'auth',
            'contenttypes',
            'sessions',
            'admin',
        ]

        if db == 'default':
            # Only allow migrations for master apps on default database
            return app_label in master_apps
        else:
            # Company databases: Don't allow master app migrations
            return app_label not in master_apps

    def _is_master_model(self, model):
        """Check if a model belongs to the master database."""
        master_apps = [
            'database_manager',
            'metadata',
            'action_dispatcher',
            'error_logging',
            'authentication',
            'pages',
            'auth',
            'contenttypes',
            'sessions',
            'admin',
        ]
        return model._meta.app_label in master_apps


def set_db_for_request(db_alias):
    """
    Set the database alias to be used for the current thread/request.

    Args:
        db_alias (str): Database alias (company_code) to use

    Example:
        set_db_for_request('acme_corp')
    """
    _thread_locals.db_alias = db_alias


def get_current_db():
    """
    Get the current database alias for this thread/request.

    Returns:
        str: Current database alias or 'default'
    """
    return getattr(_thread_locals, 'db_alias', 'default')


def clear_db_for_request():
    """
    Clear the database alias for the current thread/request.
    Resets to using 'default' database.
    """
    if hasattr(_thread_locals, 'db_alias'):
        delattr(_thread_locals, 'db_alias')


def load_company_databases():
    """
    Load all active company databases into Django's DATABASES setting.
    This should be called during application startup and when databases are added/modified.

    Returns:
        dict: Updated DATABASES configuration
    """
    from django.conf import settings
    from apps.database_manager.models import CompanyDatabase

    # Start with existing default database
    databases = {'default': settings.DATABASES['default']}

    # Add all active company databases
    try:
        company_dbs = CompanyDatabase.get_active_databases()
        databases.update(company_dbs)
    except Exception as e:
        # During initial migration, CompanyDatabase table might not exist yet
        print(f"Warning: Could not load company databases: {e}")

    return databases


def ensure_database_loaded(company_code):
    """
    Ensure a specific company database is loaded into Django connections.

    Args:
        company_code (str): Company code to load

    Returns:
        bool: True if database was loaded, False if it doesn't exist
    """
    from django.conf import settings
    from django.db import connections
    from apps.database_manager.models import CompanyDatabase

    # Check if already loaded
    if company_code in connections:
        return True

    # Load from database
    try:
        company_db = CompanyDatabase.objects.get(
            company_code=company_code,
            is_active=True
        )

        # Add to settings
        settings.DATABASES[company_code] = company_db.get_database_config()

        return True
    except CompanyDatabase.DoesNotExist:
        return False
