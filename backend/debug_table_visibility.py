
import os
import django
import sys
from django.db import connections

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from apps.metadata.models import TableMetadata, ColumnMetadata

def debug_visibility():
    print("DEBUGGING TABLE VISIBILITY\n")
    
    # 1. Find Table
    display_name = "Sisteme Giriş İşlemleri"
    table = TableMetadata.objects.filter(display_name=display_name).first()
    
    if not table:
        print(f"[ERROR] Table '{display_name}' NOT FOUND in metadata!")
        return

    print(f"Table Found: {table.table_name} (ID: {table.id})")
    print(f"Display Location: {table.display_location}")
    print(f"Parent Visibility: {table.parent_visibility}")
    
    # 2. Check Columns
    columns = ColumnMetadata.objects.filter(table=table).order_by('order')
    print(f"\nMetadata Columns ({columns.count()}):")
    visible_count = 0
    for col in columns:
        status = "VISIBLE" if col.is_visible_in_table else "HIDDEN"
        if col.is_visible_in_table: visible_count += 1
        print(f" - {col.column_name} ({col.display_name}): {status}, Type: {col.data_type}")

    if visible_count == 0:
        print("\n[WARNING] No columns are marked as visible in table!")

    # 3. Check Physical Data (via direct SQL)
    with connections['default'].cursor() as cursor:
        cursor.execute(f"SELECT COUNT(*) FROM {table.table_name}")
        count = cursor.fetchone()[0]
        print(f"\nPhysical Row Count: {count}")
        
        if count > 0:
            cursor.execute(f"SELECT * FROM {table.table_name} LIMIT 1")
            row = cursor.fetchone()
            print(f"Sample Row: {row}")

if __name__ == '__main__':
    debug_visibility()
