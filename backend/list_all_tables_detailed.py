
import os
import django
import sys

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from apps.metadata.models import TableMetadata

def list_tables():
    print("Listing ALL Tables (Detailed):")
    for t in TableMetadata.objects.all():
        print(f"ID: {t.id}")
        print(f"Table Name (repr): {repr(t.table_name)}")
        print(f"Display Name (repr): {repr(t.display_name)}")
        print(f"Columns: {t.columns.count()}")
        print("-" * 40)

if __name__ == '__main__':
    list_tables()
