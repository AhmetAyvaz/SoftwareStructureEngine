#!/usr/bin/env python
"""
SQLite'dan PostgreSQL'e veri aktarım scripti (RAW SQL)
Bu script mevcut SQLite veritabanındaki tüm verileri PostgreSQL'e aktarır.
"""

import os
import sys
import json
import sqlite3

# Django setup
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')

import django
django.setup()

from django.db import connection


def get_sqlite_connection():
    """SQLite bağlantısı oluştur"""
    conn = sqlite3.connect('db.sqlite3')
    conn.row_factory = sqlite3.Row
    return conn


def get_sqlite_data(cursor, table_name):
    """SQLite'dan tablo verilerini çeker"""
    try:
        cursor.execute(f'SELECT * FROM {table_name}')
        columns = [desc[0] for desc in cursor.description]
        rows = cursor.fetchall()
        data = [dict(zip(columns, row)) for row in rows]
        print(f"  ✓ {table_name}: {len(data)} kayıt okundu")
        return columns, data
    except Exception as e:
        print(f"  ✗ {table_name}: {e}")
        return [], []


def insert_data(pg_cursor, table_name, columns, data, column_mapping=None):
    """PostgreSQL'e veri ekler"""
    if not data:
        return 0
    
    inserted = 0
    for row in data:
        try:
            # Column mapping varsa uygula
            if column_mapping:
                mapped_row = {}
                for old_col, new_col in column_mapping.items():
                    if old_col in row:
                        mapped_row[new_col] = row[old_col]
                row = mapped_row
                columns = list(row.keys())
            
            # Sadece mevcut alanları al
            valid_columns = [c for c in columns if c in row]
            values = []
            for col in valid_columns:
                val = row[col]
                # Boolean dönüşümü
                if isinstance(val, int) and col.startswith('is_') or col.startswith('allow_'):
                    val = bool(val)
                values.append(val)
            
            placeholders = ', '.join(['%s'] * len(valid_columns))
            col_names = ', '.join([f'"{c}"' for c in valid_columns])
            
            sql = f'INSERT INTO {table_name} ({col_names}) VALUES ({placeholders})'
            pg_cursor.execute(sql, values)
            inserted += 1
        except Exception as e:
            if 'duplicate key' in str(e).lower() or 'already exists' in str(e).lower():
                pass  # Skip duplicate
            else:
                print(f"    ✗ Satır hatası: {e}")
    
    return inserted


def migrate_table(sqlite_cursor, pg_cursor, table_name, skip_columns=None, id_field='id'):
    """Tek bir tabloyu aktarır"""
    columns, data = get_sqlite_data(sqlite_cursor, table_name)
    
    if not data:
        return
    
    skip_columns = skip_columns or []
    columns = [c for c in columns if c not in skip_columns]
    
    inserted = 0
    skipped = 0
    
    for row in data:
        try:
            # ID kontrolü - mevcut mu?
            if id_field and id_field in row:
                check_sql = f'SELECT 1 FROM {table_name} WHERE {id_field} = %s'
                pg_cursor.execute(check_sql, [row[id_field]])
                if pg_cursor.fetchone():
                    skipped += 1
                    continue
            
            valid_columns = [c for c in columns if c in row]
            values = []
            for col in valid_columns:
                val = row[col]
                # Boolean dönüşümü
                if val is not None and (col.startswith('is_') or col.startswith('allow_') or 
                    col.startswith('requires_') or col.startswith('auto_') or 
                    col in ['closable', 'close_on_backdrop', 'show_close_button', 'opens_dialog',
                           'dialog_filter_enabled']):
                    val = bool(val)
                values.append(val)
            
            placeholders = ', '.join(['%s'] * len(valid_columns))
            col_names = ', '.join([f'"{c}"' for c in valid_columns])
            
            sql = f'INSERT INTO {table_name} ({col_names}) VALUES ({placeholders})'
            pg_cursor.execute(sql, values)
            inserted += 1
        except Exception as e:
            err_str = str(e).lower()
            if 'duplicate' in err_str or 'unique' in err_str:
                skipped += 1
            else:
                print(f"    ✗ Hata: {e}")
    
    print(f"  → {table_name}: {inserted} eklendi, {skipped} atlandı")


def reset_sequence(pg_cursor, table_name, id_field='id'):
    """PostgreSQL sequence değerini düzelt"""
    try:
        pg_cursor.execute(f"""
            SELECT setval(pg_get_serial_sequence('{table_name}', '{id_field}'), 
                   COALESCE((SELECT MAX({id_field}) FROM {table_name}), 1))
        """)
        return True
    except:
        return False


def main():
    print("=" * 60)
    print("🚀 SQLite → PostgreSQL RAW SQL Veri Aktarımı")
    print("=" * 60)
    
    # SQLite bağlantısı
    print("\n📡 SQLite bağlantısı...")
    sqlite_conn = get_sqlite_connection()
    sqlite_cursor = sqlite_conn.cursor()
    
    # PostgreSQL bağlantısı
    print("📡 PostgreSQL bağlantısı...")
    pg_cursor = connection.cursor()
    
    try:
        pg_cursor.execute("SELECT version()")
        version = pg_cursor.fetchone()[0]
        print(f"  ✓ PostgreSQL: {version[:60]}...")
    except Exception as e:
        print(f"  ✗ Bağlantı hatası: {e}")
        return 1
    
    # Tabloları aktar
    tables_to_migrate = [
        'auth_user',
        'table_metadata',
        'column_metadata',
        'button_metadata',
        'dialog_metadata',
        'field_metadata',
        'integration_configs',
        'integration_rules',
    ]
    
    print("\n📦 Veriler aktarılıyor...")
    
    for table in tables_to_migrate:
        try:
            migrate_table(sqlite_cursor, pg_cursor, table)
        except Exception as e:
            print(f"  ✗ {table} aktarım hatası: {e}")
    
    # Sequence'ları düzelt
    print("\n🔧 Sequence değerleri düzeltiliyor...")
    for table in tables_to_migrate:
        if reset_sequence(pg_cursor, table):
            print(f"  ✓ {table}")
    
    # Değişiklikleri kaydet
    connection.commit()
    
    # Kontrol
    print("\n📊 Aktarım sonucu:")
    for table in tables_to_migrate:
        try:
            pg_cursor.execute(f'SELECT COUNT(*) FROM {table}')
            count = pg_cursor.fetchone()[0]
            print(f"  {table}: {count} kayıt")
        except:
            pass
    
    sqlite_conn.close()
    
    print("\n" + "=" * 60)
    print("✅ Veri aktarımı tamamlandı!")
    print("=" * 60)
    
    return 0


if __name__ == '__main__':
    sys.exit(main())
