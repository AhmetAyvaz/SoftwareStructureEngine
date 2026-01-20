"""
Celery Configuration for MegaYapı
"""
import os
from celery import Celery
from celery.schedules import crontab

# Set default Django settings module
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')

app = Celery('megayapi')

# Load config from Django settings (namespace='CELERY' means all celery settings start with CELERY_)
app.config_from_object('django.conf:settings', namespace='CELERY')

# Auto-discover tasks from all installed Django apps
app.autodiscover_tasks()


@app.task(bind=True)
def debug_task(self):
    """Debug task for testing"""
    print(f'Request: {self.request!r}')


# Celery Beat Schedule for periodic tasks
app.conf.beat_schedule = {
    # Integration executor - runs every 10 seconds to check and execute integrations
    'execute-interval-integrations': {
        'task': 'apps.metadata.tasks.execute_interval_integrations',
        'schedule': 10.0,  # Run every 10 seconds
    },

    # Table matching executor - runs every 1 minute to check pending matches
    'execute-table-matching-periodic': {
        'task': 'apps.metadata.tasks.execute_table_matching_periodic',
        'schedule': 60.0,  # Run every 1 minute (will check each config's interval)
    },

    # Scheduled email sender - runs every 1 minute to send due emails
    'send-scheduled-emails': {
        'task': 'apps.metadata.tasks.send_scheduled_emails_task',
        'schedule': 60.0,  # Run every 1 minute
    },
}

app.conf.timezone = 'Europe/Istanbul'
