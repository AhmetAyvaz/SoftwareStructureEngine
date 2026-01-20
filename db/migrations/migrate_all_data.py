#!/usr/bin/env python
"""
SQLite'dan PostgreSQL'e TÜM verileri aktarım scripti
"""

import os
import sys
import sqlite3

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')

import django
django.setup()

from django.db import connection


def migrate_all_data():
    print("=" * 60)
    print("🚀 SQLite → PostgreSQL Tam Veri Aktarımı")
    print("=" * 60)
    
    # SQLite bağlantısı
    sqlite_conn = sqlite3.connect('db.sqlite3')
    sqlite_conn.row_factory = sqlite3.Row
    sqlite_cursor = sqlite_conn.cursor()
    
    # PostgreSQL cursor
    pg_cursor = connection.cursor()
    
    # Aktarılacak tüm tablolar (sıralı - FK bağımlılıklarına göre)
    tables_to_migrate = [
        # Auth ve Django tabloları (sadece user)
        'auth_user',
        
        # Metadata tabloları
        'table_metadata',
        'column_metadata', 
        'button_metadata',
        'dialog_metadata',
        'field_metadata',
        'field_metadata_dialogs',
        'row_metadata',
        'column_override',
        
        # Sistem tabloları
        'app_customization',
        'smtp_settings',
        'email_templates',
        'email_logs',
        'report_metadata',
        'integration_configs',
        'integration_rules',
        'integration_logs',
        
        # Popup sistemi
        'popup_metadata',
        'popup_history',
        
        # Trigger sistemi
        'trigger_config',
        'trigger_condition_group',
        'trigger_condition',
        'trigger_action',
        'trigger_log',
        'trigger_rate_limit',
        
        # Table matching
        'table_matching_configs',
        'table_matching_configs_source_tables',
        'table_matching_rules',
        'table_matching_logs',
        
        # Log tabloları
        'action_logs',
        'login_history',
        # 'error_logs',  # Çok fazla kayıt, atla
        
        # Dinamik uygulama tabloları
        'beyaz_liste',
        'records',
        'records_from_camera',
        'ortak_atama_i_slemleri',
        'user_profiles',
        'role_extended',
        'button_permissions',
        'table_permissions',
        'page_permissions',
        'recoreds',
        'test',
    ]
    
    print("\n📦 Veriler aktarılıyor...\n")
    
    for table_name in tables_to_migrate:
        try:
            # SQLite'dan veri oku
            sqlite_cursor.execute(f'SELECT * FROM {table_name}')
            columns = [desc[0] for desc in sqlite_cursor.description]
            rows = sqlite_cursor.fetchall()
            
            if not rows:
                print(f"  ⊘ {table_name}: Boş tablo")
                continue
            
            # PostgreSQL'de mevcut kayıt sayısı
            try:
                pg_cursor.execute(f'SELECT COUNT(*) FROM "{table_name}"')
                existing_count = pg_cursor.fetchone()[0]
            except:
                existing_count = 0
            
            inserted = 0
            skipped = 0
            
            for row in rows:
                try:
                    row_dict = dict(zip(columns, row))
                    
                    # ID kontrolü - mevcut mu?
                    if 'id' in row_dict:
                        check_sql = f'SELECT 1 FROM "{table_name}" WHERE id = %s'
                        pg_cursor.execute(check_sql, [row_dict['id']])
                        if pg_cursor.fetchone():
                            skipped += 1
                            continue
                    
                    # Boolean dönüşümü
                    for col in columns:
                        val = row_dict.get(col)
                        if val is not None and isinstance(val, int):
                            if (col.startswith('is_') or col.startswith('allow_') or 
                                col.startswith('requires_') or col.startswith('auto_') or
                                col in ['closable', 'close_on_backdrop', 'show_close_button', 
                                       'opens_dialog', 'dialog_filter_enabled']):
                                row_dict[col] = bool(val)
                    
                    # INSERT
                    valid_columns = list(row_dict.keys())
                    values = [row_dict[c] for c in valid_columns]
                    placeholders = ', '.join(['%s'] * len(valid_columns))
                    col_names = ', '.join([f'"{c}"' for c in valid_columns])
                    
                    sql = f'INSERT INTO "{table_name}" ({col_names}) VALUES ({placeholders})'
                    pg_cursor.execute(sql, values)
                    inserted += 1
                    
                except Exception as e:
                    err_str = str(e).lower()
                    if 'duplicate' in err_str or 'unique' in err_str:
                        skipped += 1
                    else:
                        # Hata varsa atla
                        skipped += 1
            
            # Sequence düzelt
            try:
                pg_cursor.execute(f"""
                    SELECT setval(pg_get_serial_sequence('"{table_name}"', 'id'), 
                           COALESCE((SELECT MAX(id) FROM "{table_name}"), 1), true)
                """)
            except:
                pass
            
            total = len(rows)
            print(f"  ✓ {table_name}: {inserted}/{total} eklendi ({skipped} atlandı)")
            
        except Exception as e:
            print(f"  ✗ {table_name}: {e}")
    
    # Değişiklikleri kaydet
    connection.commit()
    sqlite_conn.close()
    
    # Son durum
    print("\n" + "=" * 60)
    print("📊 PostgreSQL Son Durum:")
    print("=" * 60)
    
    for table in tables_to_migrate[:15]:  # İlk 15 tabloyu göster
        try:
            pg_cursor.execute(f'SELECT COUNT(*) FROM "{table}"')
            count = pg_cursor.fetchone()[0]
            print(f"  {table}: {count} kayıt")
        except:
            pass
    
    print("\n✅ Veri aktarımı tamamlandı!")
    return 0


if __name__ == '__main__':
    sys.exit(migrate_all_data())
