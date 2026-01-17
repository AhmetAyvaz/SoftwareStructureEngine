
import os
import django
import sys

# Add project root to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from apps.metadata.models import TableMetadata, ColumnMetadata

def find_table():
    search_term = "Sisteme Giriş İşlemleri"
    try:
        # Try exact match first
        table = TableMetadata.objects.filter(display_name=search_term).first()
        
        if not table:
            # Try contains
            table = TableMetadata.objects.filter(display_name__icontains=search_term).first()
            
        if table:
            print(f"FOUND_TABLE_NAME:{table.table_name}")
            print(f"FOUND_DB_ALIAS:{table.database_alias}")
            
            # Print columns
            columns = ColumnMetadata.objects.filter(table=table).order_by('order')
            print("COLUMNS:")
            for col in columns:
                print(f"{col.column_name}|{col.data_type}|{col.is_required}")
                
        else:
            print("TABLE_NOT_FOUND")
            
    except Exception as e:
        print(f"ERROR: {e}")

if __name__ == '__main__':
    find_table()
