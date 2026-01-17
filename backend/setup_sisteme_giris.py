
import os
import django
import sys
import random
from datetime import datetime, timedelta

# Add project root to path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')
django.setup()

from django.db import connections
from apps.metadata.models import TableMetadata, ColumnMetadata

def setup_table():
    print("Setting up 'Sisteme Giriş İşlemleri'...")
    
    # 1. Get/Create Table Metadata
    table_name = 'sisteme_giris_i_slemleri'
    try:
        table = TableMetadata.objects.get(display_name="Sisteme Giriş İşlemleri")
        print(f"[OK] Found table metadata: {table.table_name}")
    except TableMetadata.DoesNotExist:
        print("[!] Table metadata not found via display name. Searching by likely name...")
        # Fallback in case of weird char mismatch
        table = TableMetadata.objects.filter(table_name__contains='sisteme').first()
        if not table:
             print("[ERROR] Table not found!")
             return
    
    # Update table_name if needed to be clean
    # table.table_name = 'sisteme_giris_islemleri' 
    # table.save()
    # Let's keep existing name to avoid breaking things if possible, or just use it.
    
    current_columns = ColumnMetadata.objects.filter(table=table)
    if current_columns.count() == 0:
        print("[INFO] Creating default columns...")
        
        columns_to_create = [
            {
                'column_name': 'plaka',
                'display_name': 'Araç Plakası',
                'data_type': 'string',
                'input_type': 'text',
                'is_required': True,
                'is_visible_in_table': True,
                'order': 1
            },
            {
                'column_name': 'surucu_adi',
                'display_name': 'Sürücü Adı Soyadı',
                'data_type': 'string',
                'input_type': 'text',
                'is_visible_in_table': True,
                'order': 2
            },
            {
                'column_name': 'firma',
                'display_name': 'Firma',
                'data_type': 'string',
                'input_type': 'text',
                'is_visible_in_table': True,
                'order': 3
            },
            {
                'column_name': 'giris_zamani',
                'display_name': 'Giriş Zamanı',
                'data_type': 'datetime',
                'input_type': 'datetime',
                'is_visible_in_table': True,
                'order': 4,
                'timestamp_format': '%d/%m/%Y %H:%M:%S'
            },
            {
                'column_name': 'durum',
                'display_name': 'Durum',
                'data_type': 'string',
                'input_type': 'select',
                'is_visible_in_table': True,
                'order': 5,
                'is_status_column': True,
                'status_options': [
                    {'label': 'İçeride', 'color': 'success', 'blink': False},
                    {'label': 'Çıktı', 'color': 'secondary', 'blink': False}
                ]
            }
        ]
        
        for col_data in columns_to_create:
            ColumnMetadata.objects.create(table=table, **col_data)
        
        print(f"[OK] Created {len(columns_to_create)} columns.")
    else:
        print(f"[INFO] Table already has {current_columns.count()} columns. Skipping column creation.")

    # 2. Sync Physical Table
    with connections['default'].cursor() as cursor:
        # Check if table exists
        cursor.execute(f"SELECT name FROM sqlite_master WHERE type='table' AND name='{table.table_name}'")
        if not cursor.fetchone():
            print(f"[INFO] Creating physical table '{table.table_name}'...")
            cursor.execute(f"""
                CREATE TABLE {table.table_name} (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    plaka TEXT,
                    surucu_adi TEXT,
                    firma TEXT,
                    giris_zamani DATETIME,
                    durum TEXT,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            """)
        else:
            print("[INFO] Physical table exists.")
            # We assume columns exist if table exists for now, or trust sync_columns command later.

    # 3. Generate 50 Dummy Records
    print("[INFO] Generating 50 dummy records...")
    
    first_names = ["Ahmet", "Mehmet", "Ayşe", "Fatma", "Ali", "Veli", "Hasan", "Hüseyin", "Zeynep", "Elif"]
    last_names = ["Yılmaz", "Kaya", "Demir", "Çelik", "Şahin", "Yıldız", "Özdemir", "Arslan", "Doğan", "Kılıç"]
    companies = ["ABC Lojistik", "XYZ Nakliyat", "Global Kargo", "Hızlı Teslimat", "Sürat Kurye"]
    plates_prefix = ["34", "06", "35", "16", "07", "01", "42"]
    
    records = []
    base_time = datetime.now()
    
    for i in range(50):
        plaka = f"{random.choice(plates_prefix)} {random.choice(['AB', 'CD', 'EF', 'KL', 'KP', 'ZB'])} {random.randint(100, 999)}"
        ad_soyad = f"{random.choice(first_names)} {random.choice(last_names)}"
        firma = random.choice(companies)
        
        # Random time in last 48 hours
        minutes_back = random.randint(0, 48 * 60)
        giris_time = base_time - timedelta(minutes=minutes_back)
        giris_str = giris_time.strftime('%Y-%m-%d %H:%M:%S')
        
        durum = random.choice(['İçeride', 'Çıktı'])
        
        records.append((plaka, ad_soyad, firma, giris_str, durum))

    with connections['default'].cursor() as cursor:
        cursor.executemany(f"""
            INSERT INTO {table.table_name} (plaka, surucu_adi, firma, giris_zamani, durum)
            VALUES (%s, %s, %s, %s, %s)
        """, records)
        
    print(f"[OK] Successfully added 50 records to '{table.table_name}'.")

if __name__ == '__main__':
    setup_table()
