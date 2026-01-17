
import os
import django
import sys
from django.db import connections

# Add project root to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

def check_schema():
    table_name = 'sisteme_giris_i_slemleri'
    print(f"Checking physical schema for: {table_name}")
    
    try:
        with connections['default'].cursor() as cursor:
            # For SQLite
            cursor.execute(f"PRAGMA table_info({table_name})")
            columns = cursor.fetchall()
            
            if columns:
                print(f"Found {len(columns)} physical columns:")
                for col in columns:
                    # cid, name, type, notnull, dflt_value, pk
                    print(f"- {col[1]} ({col[2]})")
            else:
                print("Table not found or no columns (SQLite)")
                
    except Exception as e:
        print(f"Error: {e}")

if __name__ == '__main__':
    check_schema()
