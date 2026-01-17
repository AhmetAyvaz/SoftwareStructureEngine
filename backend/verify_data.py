
import os
import django
import sys
from django.db import connections

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

def verify():
    table_name = 'sisteme_giris_i_slemleri'
    with connections['default'].cursor() as cursor:
        cursor.execute(f"SELECT COUNT(*) FROM {table_name}")
        count = cursor.fetchone()[0]
        print(f"Total Records in {table_name}: {count}")

if __name__ == '__main__':
    verify()
