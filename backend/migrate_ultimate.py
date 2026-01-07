#!/usr/bin/env python
"""
SQLite'dan PostgreSQL'e Veri Taşıma - ULTIMATE VERSION
PostgreSQL şemasından boolean alanları otomatik tespit eder.
"""

import os
import sys
import sqlite3
import json
from datetime import datetime
from pathlib import Path

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')

import django
django.setup()

from django.db import connection


class UltimateMigrator:
    """PostgreSQL şemasını kullanarak otomatik tip dönüşümü yapar"""
    
    def __init__(self, sqlite_path: str):
        self.sqlite_path = sqlite_path
        self.sqlite_conn = sqlite3.connect(sqlite_path)
        self.sqlite_conn.row_factory = sqlite3.Row
        
    def log(self, message: str):
        print(f"[{datetime.now().strftime('%H:%M:%S')}] {message}")
        
    def get_pg_column_types(self, table_name: str):
        """PostgreSQL tablosundaki kolon tiplerini al"""
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT column_name, data_type, udt_name
                FROM information_schema.columns 
                WHERE table_schema = 'public' 
                AND table_name = %s
            """, [table_name])
            return {row[0]: (row[1], row[2]) for row in cursor.fetchall()}
            
    def table_exists(self, table_name: str):
        """Tablo var mı kontrol et"""
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT EXISTS (
                    SELECT FROM information_schema.tables 
                    WHERE table_schema = 'public' 
                    AND table_name = %s
                )
            """, [table_name])
            return cursor.fetchone()[0]
            
    def convert_value(self, value, col_name: str, pg_type: tuple):
        """Değeri PostgreSQL tipine göre dönüştür"""
        if value is None:
            return None
            
        data_type, udt_name = pg_type
        
        # Boolean dönüşümü
        if data_type == 'boolean':
            if isinstance(value, int):
                return bool(value)
            if isinstance(value, str):
                return value.lower() in ('true', '1', 'yes', 't')
            return bool(value)
        
        # JSON/JSONB dönüşümü
        if udt_name in ('json', 'jsonb'):
            if value is None or value == '':
                return None
            if isinstance(value, str):
                try:
                    parsed = json.loads(value)
                    return json.dumps(parsed)
                except:
                    return json.dumps(value)
            return json.dumps(value)
        
        # Array dönüşümü
        if data_type == 'ARRAY':
            if isinstance(value, str):
                try:
                    parsed = json.loads(value)
                    if isinstance(parsed, list):
                        return parsed
                except:
                    pass
            return value
            
        return value
        
    def truncate_table(self, table_name: str):
        """Tabloyu temizle"""
        try:
            with connection.cursor() as cursor:
                cursor.execute(f'TRUNCATE TABLE "{table_name}" CASCADE')
            return True
        except Exception as e:
            return False
            
    def migrate_table(self, table_name: str):
        """Tabloyu PostgreSQL şemasına göre taşı"""
        self.log(f"Taşınıyor: {table_name}")
        
        if not self.table_exists(table_name):
            self.log(f"  PostgreSQL'de tablo yok, atlanıyor")
            return 0
            
        # PostgreSQL kolon tiplerini al
        pg_types = self.get_pg_column_types(table_name)
        
        if not pg_types:
            self.log(f"  PostgreSQL'de kolon yok")
            return 0
            
        # SQLite'dan veri al
        cursor = self.sqlite_conn.cursor()
        try:
            cursor.execute(f"SELECT * FROM {table_name}")
        except:
            self.log(f"  SQLite'da tablo yok, atlanıyor")
            return 0
            
        rows = cursor.fetchall()
        sqlite_columns = [d[0] for d in cursor.description]
        
        if not rows:
            self.log(f"  Tablo boş")
            return 0
            
        # Ortak kolonları bul
        common_columns = [col for col in sqlite_columns if col in pg_types]
        
        if not common_columns:
            self.log(f"  Ortak kolon yok")
            return 0
            
        # Truncate
        self.truncate_table(table_name)
        
        # Insert
        inserted = 0
        errors = 0
        
        for row in rows:
            try:
                values = []
                for col in common_columns:
                    idx = sqlite_columns.index(col)
                    raw_value = row[idx]
                    pg_type = pg_types[col]
                    converted_value = self.convert_value(raw_value, col, pg_type)
                    values.append(converted_value)
                
                placeholders = ', '.join(['%s'] * len(common_columns))
                columns_str = ', '.join([f'"{col}"' for col in common_columns])
                
                sql = f'''
                    INSERT INTO "{table_name}" ({columns_str}) 
                    VALUES ({placeholders})
                    ON CONFLICT DO NOTHING
                '''
                
                with connection.cursor() as pg_cursor:
                    pg_cursor.execute(sql, values)
                inserted += 1
                
            except Exception as e:
                errors += 1
                if errors <= 2:
                    self.log(f"  Hata: {str(e)[:100]}")
                    
        self.log(f"  {inserted}/{len(rows)} eklendi" + (f", {errors} hata" if errors else ""))
        return inserted
        
    def update_sequence(self, table_name: str):
        """Sequence'ı güncelle"""
        try:
            with connection.cursor() as cursor:
                cursor.execute(f"SELECT pg_get_serial_sequence('\"{table_name}\"', 'id')")
                result = cursor.fetchone()
                if result and result[0]:
                    cursor.execute(f'SELECT COALESCE(MAX(id), 0) FROM "{table_name}"')
                    max_id = cursor.fetchone()[0]
                    cursor.execute(f"SELECT setval('{result[0]}', {max_id + 1}, false)")
        except:
            pass
            
    def run(self):
        """Ana taşıma işlemi"""
        self.log("=" * 60)
        self.log("ULTIMATE MIGRATION BAŞLIYOR")
        self.log("PostgreSQL şemasından tip bilgisi alınarak taşıma yapılacak")
        self.log("=" * 60)
        
        # Taşınacak tablolar (foreign key sırasına göre)
        tables = [
            # Ana metadata tabloları
            'table_metadata',
            'column_metadata', 
            'button_metadata',
            'dialog_metadata',
            'field_metadata',
            'row_metadata',
            'permission_metadata',
            
            # Integration tabloları
            'integration_configs',
            'integration_logs',
            'integration_rules',
            
            # Email tabloları
            'smtp_settings',
            'email_templates',
            'email_logs',
            
            # Log tabloları
            'error_logs',
            'action_logs',
            
            # Matching tabloları
            'table_matching_configs',
            'table_matching_rules',
            'table_matching_logs',
            
            # Report tabloları
            'report_metadata',
            'report_join',
            'report_parameter',
            
            # Diğer
            'column_override',
            'app_customization',
        ]
        
        total_inserted = 0
        for table in tables:
            count = self.migrate_table(table)
            total_inserted += count
            self.update_sequence(table)
            
        self.log("=" * 60)
        self.log(f"TAMAMLANDI - Toplam {total_inserted} satır eklendi")
        self.log("=" * 60)
        
        return total_inserted


def main():
    sqlite_path = Path(__file__).parent / 'db.sqlite3'
    
    if not sqlite_path.exists():
        print(f"HATA: SQLite dosyası bulunamadı: {sqlite_path}")
        sys.exit(1)
        
    migrator = UltimateMigrator(str(sqlite_path))
    migrator.run()
    
    print("\n✅ Ultimate migration tamamlandı!")


if __name__ == '__main__':
    main()
