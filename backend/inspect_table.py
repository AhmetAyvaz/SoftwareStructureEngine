
import os
import django
import sys

# Add project root to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from apps.metadata.models import TableMetadata, ColumnMetadata

def inspect_table():
    print("\nListing ALL Tables:")
    for t in TableMetadata.objects.all():
        col_count = t.columns.count()
        print(f"Table: {t.table_name} | Display: {t.display_name} | Cols: {col_count}")

if __name__ == '__main__':
    inspect_table()
