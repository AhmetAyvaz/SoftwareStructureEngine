#!/usr/bin/env python
"""
SQLite'dan PostgreSQL'e Veri Taşıma Scripti
============================================
Bu script SQLite veritabanındaki tüm verileri PostgreSQL'e taşır.

Kullanım:
    python migrate_sqlite_to_postgres.py

Önemli: 
    - Çalıştırmadan önce PostgreSQL veritabanının var olduğundan emin olun
    - Django migrations'ların PostgreSQL'de çalıştırıldığından emin olun
"""

import os
import sys
import sqlite3
import json
from datetime import datetime
from pathlib import Path

# Django setup
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'core.settings')

import django
django.setup()

from django.db import connection, connections
from django.core.management import call_command
from django.conf import settings


class DatabaseMigrator:
    """SQLite'dan PostgreSQL'e veri taşıma sınıfı"""
    
    def __init__(self, sqlite_path: str):
        self.sqlite_path = sqlite_path
        self.sqlite_conn = None
        self.pg_conn = None
        self.migration_log = []
        self.errors = []
        
    def log(self, message: str, level: str = "INFO"):
        """Log mesajı ekle"""
        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        log_entry = f"[{timestamp}] [{level}] {message}"
        print(log_entry)
        self.migration_log.append(log_entry)
        
    def error(self, message: str):
        """Hata mesajı ekle"""
        self.log(message, "ERROR")
        self.errors.append(message)
        
    def connect_sqlite(self):
        """SQLite'a bağlan"""
        try:
            self.sqlite_conn = sqlite3.connect(self.sqlite_path)
            self.sqlite_conn.row_factory = sqlite3.Row
            self.log(f"SQLite bağlantısı başarılı: {self.sqlite_path}")
            return True
        except Exception as e:
            self.error(f"SQLite bağlantı hatası: {e}")
            return False
            
    def get_sqlite_tables(self):
        """SQLite'daki tüm tabloları al"""
        cursor = self.sqlite_conn.cursor()
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
        tables = [row[0] for row in cursor.fetchall()]
        self.log(f"SQLite'da {len(tables)} tablo bulundu")
        return tables
        
    def get_table_schema(self, table_name: str):
        """Tablo şemasını al"""
        cursor = self.sqlite_conn.cursor()
        cursor.execute(f"PRAGMA table_info({table_name})")
        columns = []
        for row in cursor.fetchall():
            columns.append({
                'cid': row[0],
                'name': row[1],
                'type': row[2],
                'notnull': row[3],
                'default': row[4],
                'pk': row[5]
            })
        return columns
        
    def get_table_data(self, table_name: str):
        """Tablo verilerini al"""
        cursor = self.sqlite_conn.cursor()
        cursor.execute(f"SELECT * FROM {table_name}")
        columns = [description[0] for description in cursor.description]
        rows = cursor.fetchall()
        return columns, rows
        
    def table_exists_in_postgres(self, table_name: str):
        """PostgreSQL'de tablo var mı kontrol et"""
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT EXISTS (
                    SELECT FROM information_schema.tables 
                    WHERE table_schema = 'public' 
                    AND table_name = %s
                )
            """, [table_name])
            return cursor.fetchone()[0]
            
    def get_postgres_columns(self, table_name: str):
        """PostgreSQL tablosundaki kolonları al"""
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT column_name 
                FROM information_schema.columns 
                WHERE table_schema = 'public' 
                AND table_name = %s
            """, [table_name])
            return [row[0] for row in cursor.fetchall()]
            
    def create_dynamic_table_in_postgres(self, table_name: str, schema: list):
        """Dinamik tablo oluştur (records, records_from_camera gibi)"""
        type_mapping = {
            'INTEGER': 'INTEGER',
            'TEXT': 'TEXT',
            'REAL': 'DOUBLE PRECISION',
            'BLOB': 'BYTEA',
            'NUMERIC': 'NUMERIC',
            'BOOLEAN': 'BOOLEAN',
            'DATETIME': 'TIMESTAMP',
            'DATE': 'DATE',
            'TIME': 'TIME',
            '': 'TEXT'  # Default
        }
        
        columns_sql = []
        for col in schema:
            col_name = col['name']
            col_type = col['type'].upper() if col['type'] else 'TEXT'
            
            # Type mapping
            pg_type = type_mapping.get(col_type, 'TEXT')
            
            # VARCHAR handling
            if 'VARCHAR' in col_type or 'CHAR' in col_type:
                pg_type = col_type.replace('VARCHAR', 'VARCHAR')
            
            # Primary key
            if col['pk']:
                if col_type == 'INTEGER':
                    columns_sql.append(f'"{col_name}" SERIAL PRIMARY KEY')
                else:
                    columns_sql.append(f'"{col_name}" {pg_type} PRIMARY KEY')
            else:
                null_constraint = 'NOT NULL' if col['notnull'] else ''
                default = f"DEFAULT {col['default']}" if col['default'] else ''
                columns_sql.append(f'"{col_name}" {pg_type} {null_constraint} {default}'.strip())
        
        create_sql = f'CREATE TABLE IF NOT EXISTS "{table_name}" ({", ".join(columns_sql)})'
        
        try:
            with connection.cursor() as cursor:
                cursor.execute(create_sql)
            self.log(f"Tablo oluşturuldu: {table_name}")
            return True
        except Exception as e:
            self.error(f"Tablo oluşturma hatası ({table_name}): {e}")
            return False
            
    def convert_value(self, value, col_name: str):
        """Değeri PostgreSQL için dönüştür"""
        if value is None:
            return None
            
        # Boolean dönüşümü
        if isinstance(value, int) and col_name in ['is_active', 'is_required', 'is_visible', 
                                                      'is_editable', 'is_searchable', 'is_sortable',
                                                      'is_filterable', 'is_primary', 'is_superuser',
                                                      'is_staff', 'is_approved', 'show_in_table',
                                                      'auto_match', 'update_on_match', 'exact_match_only']:
            return bool(value)
            
        # JSON dönüşümü
        if isinstance(value, str):
            # JSON string kontrolü
            if value.startswith('{') or value.startswith('['):
                try:
                    return json.loads(value)
                except:
                    pass
                    
        return value
        
    def migrate_table(self, table_name: str, create_if_missing: bool = True):
        """Tek bir tabloyu taşı"""
        self.log(f"Tablo taşınıyor: {table_name}")
        
        # Tablo PostgreSQL'de var mı?
        if not self.table_exists_in_postgres(table_name):
            if create_if_missing:
                schema = self.get_table_schema(table_name)
                if not self.create_dynamic_table_in_postgres(table_name, schema):
                    return False
            else:
                self.log(f"Tablo PostgreSQL'de yok, atlanıyor: {table_name}", "WARNING")
                return False
        
        # Veriyi al
        try:
            columns, rows = self.get_table_data(table_name)
        except Exception as e:
            self.error(f"Veri okuma hatası ({table_name}): {e}")
            return False
            
        if not rows:
            self.log(f"Tablo boş, atlanıyor: {table_name}")
            return True
            
        # PostgreSQL'deki kolonları al
        pg_columns = self.get_postgres_columns(table_name)
        
        # Ortak kolonları bul
        common_columns = [col for col in columns if col in pg_columns]
        
        if not common_columns:
            self.log(f"Ortak kolon yok, atlanıyor: {table_name}", "WARNING")
            return False
            
        # Veriyi ekle
        inserted = 0
        skipped = 0
        
        for row in rows:
            try:
                values = []
                for col in common_columns:
                    idx = columns.index(col)
                    value = self.convert_value(row[idx], col)
                    values.append(value)
                
                placeholders = ', '.join(['%s'] * len(common_columns))
                columns_str = ', '.join([f'"{col}"' for col in common_columns])
                
                # UPSERT - conflict durumunda güncelle veya atla
                sql = f'''
                    INSERT INTO "{table_name}" ({columns_str}) 
                    VALUES ({placeholders})
                    ON CONFLICT DO NOTHING
                '''
                
                with connection.cursor() as cursor:
                    cursor.execute(sql, values)
                    
                inserted += 1
                
            except Exception as e:
                skipped += 1
                if skipped <= 3:  # İlk 3 hatayı göster
                    self.log(f"Satır ekleme hatası ({table_name}): {e}", "WARNING")
                    
        self.log(f"Tablo taşındı: {table_name} - {inserted} eklendi, {skipped} atlandı")
        return True
        
    def reset_sequences(self):
        """PostgreSQL sequence'larını sıfırla"""
        self.log("Sequence'lar sıfırlanıyor...")
        
        with connection.cursor() as cursor:
            # Tüm tabloları al
            cursor.execute("""
                SELECT table_name 
                FROM information_schema.tables 
                WHERE table_schema = 'public' 
                AND table_type = 'BASE TABLE'
            """)
            tables = [row[0] for row in cursor.fetchall()]
            
            for table in tables:
                try:
                    # Sequence adını bul
                    cursor.execute(f"""
                        SELECT pg_get_serial_sequence('"{table}"', 'id')
                    """)
                    result = cursor.fetchone()
                    
                    if result and result[0]:
                        sequence_name = result[0]
                        # Max ID'yi al
                        cursor.execute(f'SELECT COALESCE(MAX(id), 0) FROM "{table}"')
                        max_id = cursor.fetchone()[0]
                        
                        # Sequence'ı güncelle
                        cursor.execute(f"SELECT setval('{sequence_name}', {max_id + 1}, false)")
                        self.log(f"Sequence güncellendi: {table} -> {max_id + 1}")
                        
                except Exception as e:
                    pass  # Sequence olmayan tablolar için hata normal
                    
    def run_django_migrations(self):
        """Django migrations'ları çalıştır"""
        self.log("Django migrations çalıştırılıyor...")
        try:
            call_command('migrate', '--run-syncdb', verbosity=0)
            self.log("Django migrations tamamlandı")
            return True
        except Exception as e:
            self.error(f"Migration hatası: {e}")
            return False
            
    def migrate_all(self):
        """Tüm tabloları taşı"""
        self.log("=" * 60)
        self.log("SQLite -> PostgreSQL Veri Taşıma Başlıyor")
        self.log("=" * 60)
        
        # SQLite'a bağlan
        if not self.connect_sqlite():
            return False
            
        # Django migrations çalıştır
        if not self.run_django_migrations():
            return False
            
        # Tabloları al
        sqlite_tables = self.get_sqlite_tables()
        
        # Öncelikli tablolar (sıralama önemli - foreign key bağımlılıkları)
        priority_tables = [
            # Django core tables
            'auth_user',
            'auth_group',
            'auth_permission',
            'auth_group_permissions',
            'auth_user_groups',
            'auth_user_user_permissions',
            'django_content_type',
            'django_session',
            
            # App metadata tables
            'table_metadata',
            'column_metadata',
            'button_metadata',
            'dialog_metadata',
            'field_metadata',
            'row_metadata',
            'permission_metadata',
            
            # Integration tables
            'integration_configs',
            'integration_logs',
            'integration_rules',
            
            # User data tables
            'user_profiles',
            'role_extended',
            'login_history',
            
            # Application tables
            'pages_page',
            'pages_pagebutton',
            'company_databases',
            'app_customization',
            'smtp_settings',
            'email_templates',
            'email_logs',
            'error_logs',
            
            # Matching tables
            'table_matching_configs',
            'table_matching_rules',
            'table_matching_logs',
            
            # Report tables
            'report_metadata',
            'report_join',
            'report_parameter',
            
            # Dynamic/User data tables (en son)
            'records',
            'records_from_camera',
            'beyaz_liste',
            'kamera_bilgileri',
            'kullanici_atama',
            'rol_atama',
        ]
        
        # Öncelikli tabloları taşı
        migrated = []
        for table in priority_tables:
            if table in sqlite_tables:
                if self.migrate_table(table, create_if_missing=True):
                    migrated.append(table)
                    
        # Kalan tabloları taşı
        remaining = [t for t in sqlite_tables if t not in priority_tables and not t.startswith('django_')]
        for table in remaining:
            if self.migrate_table(table, create_if_missing=True):
                migrated.append(table)
                
        # Sequence'ları sıfırla
        self.reset_sequences()
        
        # Özet
        self.log("=" * 60)
        self.log("TAŞIMA TAMAMLANDI")
        self.log("=" * 60)
        self.log(f"Toplam tablo: {len(sqlite_tables)}")
        self.log(f"Taşınan tablo: {len(migrated)}")
        self.log(f"Hata sayısı: {len(self.errors)}")
        
        if self.errors:
            self.log("HATALAR:")
            for err in self.errors:
                self.log(f"  - {err}")
                
        # Log dosyasına yaz
        log_path = Path(self.sqlite_path).parent / 'migration_log.txt'
        with open(log_path, 'w') as f:
            f.write('\n'.join(self.migration_log))
        self.log(f"Log dosyası: {log_path}")
        
        return len(self.errors) == 0
        
    def close(self):
        """Bağlantıları kapat"""
        if self.sqlite_conn:
            self.sqlite_conn.close()


def main():
    """Ana fonksiyon"""
    # SQLite dosya yolu
    base_dir = Path(__file__).parent
    sqlite_path = base_dir / 'db.sqlite3'
    
    if not sqlite_path.exists():
        print(f"HATA: SQLite dosyası bulunamadı: {sqlite_path}")
        sys.exit(1)
        
    # Migrator oluştur ve çalıştır
    migrator = DatabaseMigrator(str(sqlite_path))
    
    try:
        success = migrator.migrate_all()
        migrator.close()
        
        if success:
            print("\n✅ Veri taşıma başarıyla tamamlandı!")
            sys.exit(0)
        else:
            print("\n⚠️ Veri taşıma tamamlandı ancak bazı hatalar oluştu.")
            sys.exit(1)
            
    except Exception as e:
        print(f"\n❌ Kritik hata: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)


if __name__ == '__main__':
    main()
