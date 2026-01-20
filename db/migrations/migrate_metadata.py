#!/usr/bin/env python
"""
SQLite'dan PostgreSQL'e Gelişmiş Veri Taşıma Scripti - Part 2
Boolean ve JSON dönüşümlerini düzgün yaparak metadata tablolarını taşır.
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


class MetadataMigrator:
    """Metadata tablolarını doğru tiplerle taşır"""
    
    def __init__(self, sqlite_path: str):
        self.sqlite_path = sqlite_path
        self.sqlite_conn = sqlite3.connect(sqlite_path)
        self.sqlite_conn.row_factory = sqlite3.Row
        
    def log(self, message: str):
        print(f"[{datetime.now().strftime('%H:%M:%S')}] {message}")
        
    def convert_bool(self, value):
        """SQLite integer'ı PostgreSQL boolean'a çevir"""
        if value is None:
            return None
        return bool(value)
        
    def convert_json(self, value):
        """String'i JSON'a çevir"""
        if value is None:
            return None
        if isinstance(value, str):
            try:
                return json.loads(value)
            except:
                return value
        return value
        
    def to_json_str(self, value):
        """Değeri JSON string'e çevir"""
        if value is None:
            return None
        if isinstance(value, str):
            try:
                # Zaten geçerli JSON mu kontrol et
                json.loads(value)
                return value
            except:
                return json.dumps(value)
        return json.dumps(value)
    
    def truncate_table(self, table_name: str):
        """Tabloyu temizle"""
        try:
            with connection.cursor() as cursor:
                cursor.execute(f'TRUNCATE TABLE "{table_name}" CASCADE')
            return True
        except Exception as e:
            self.log(f"Truncate hatası ({table_name}): {e}")
            return False
            
    def migrate_table_metadata(self):
        """table_metadata tablosunu taşı"""
        self.log("table_metadata taşınıyor...")
        
        cursor = self.sqlite_conn.cursor()
        cursor.execute("SELECT * FROM table_metadata")
        rows = cursor.fetchall()
        columns = [d[0] for d in cursor.description]
        
        self.truncate_table('table_metadata')
        
        inserted = 0
        for row in rows:
            try:
                data = dict(zip(columns, row))
                
                # Boolean dönüşümleri
                bool_fields = ['is_active', 'allow_create', 'allow_update', 'allow_delete', 
                              'allow_export_pdf', 'allow_export_excel', 'show_row_numbers',
                              'enable_search', 'enable_pagination', 'enable_sorting',
                              'enable_filtering', 'enable_column_visibility', 'enable_row_selection',
                              'show_in_menu', 'is_system_table', 'soft_delete_enabled']
                
                for field in bool_fields:
                    if field in data:
                        data[field] = self.convert_bool(data[field])
                
                # JSON dönüşümleri
                json_fields = ['filters', 'default_filters', 'row_actions_config', 
                              'custom_actions', 'extra_config']
                for field in json_fields:
                    if field in data and data[field]:
                        data[field] = self.to_json_str(data[field])
                
                # Insert
                pg_columns = []
                pg_values = []
                for col, val in data.items():
                    pg_columns.append(f'"{col}"')
                    pg_values.append(val)
                
                placeholders = ', '.join(['%s'] * len(pg_columns))
                sql = f'INSERT INTO "table_metadata" ({", ".join(pg_columns)}) VALUES ({placeholders}) ON CONFLICT (id) DO NOTHING'
                
                with connection.cursor() as pg_cursor:
                    pg_cursor.execute(sql, pg_values)
                inserted += 1
                
            except Exception as e:
                self.log(f"  Satır hatası: {e}")
                
        self.log(f"  {inserted}/{len(rows)} satır eklendi")
        return inserted
        
    def migrate_column_metadata(self):
        """column_metadata tablosunu taşı"""
        self.log("column_metadata taşınıyor...")
        
        cursor = self.sqlite_conn.cursor()
        cursor.execute("SELECT * FROM column_metadata")
        rows = cursor.fetchall()
        columns = [d[0] for d in cursor.description]
        
        self.truncate_table('column_metadata')
        
        inserted = 0
        for row in rows:
            try:
                data = dict(zip(columns, row))
                
                # Boolean dönüşümleri
                bool_fields = ['is_required', 'is_visible', 'is_editable', 'is_searchable',
                              'is_sortable', 'is_filterable', 'is_primary_key', 'is_unique',
                              'is_indexed', 'show_in_table', 'show_in_form', 'show_in_detail',
                              'is_system_column', 'auto_increment', 'is_visible_in_table',
                              'is_visible_in_dialog', 'is_foreign_key']
                
                for field in bool_fields:
                    if field in data:
                        data[field] = self.convert_bool(data[field])
                
                # JSON dönüşümleri
                json_fields = ['options', 'validation_rules', 'conditional_visibility',
                              'dropdown_options', 'extra_config', 'filter_config']
                for field in json_fields:
                    if field in data and data[field]:
                        data[field] = self.to_json_str(data[field])
                
                # Insert
                pg_columns = []
                pg_values = []
                for col, val in data.items():
                    pg_columns.append(f'"{col}"')
                    pg_values.append(val)
                
                placeholders = ', '.join(['%s'] * len(pg_columns))
                sql = f'INSERT INTO "column_metadata" ({", ".join(pg_columns)}) VALUES ({placeholders}) ON CONFLICT (id) DO NOTHING'
                
                with connection.cursor() as pg_cursor:
                    pg_cursor.execute(sql, pg_values)
                inserted += 1
                
            except Exception as e:
                self.log(f"  Satır hatası: {e}")
                
        self.log(f"  {inserted}/{len(rows)} satır eklendi")
        return inserted
        
    def migrate_button_metadata(self):
        """button_metadata tablosunu taşı"""
        self.log("button_metadata taşınıyor...")
        
        cursor = self.sqlite_conn.cursor()
        cursor.execute("SELECT * FROM button_metadata")
        rows = cursor.fetchall()
        columns = [d[0] for d in cursor.description]
        
        self.truncate_table('button_metadata')
        
        inserted = 0
        for row in rows:
            try:
                data = dict(zip(columns, row))
                
                # Boolean dönüşümleri
                bool_fields = ['requires_confirmation', 'requires_selection', 'is_visible',
                              'is_enabled', 'open_in_new_tab', 'refresh_after_action',
                              'close_dialog_after', 'show_in_toolbar', 'show_in_row',
                              'is_active']
                
                for field in bool_fields:
                    if field in data:
                        data[field] = self.convert_bool(data[field])
                
                # JSON dönüşümleri
                json_fields = ['action_params', 'conditional_visibility', 'permissions',
                              'extra_config', 'style_config', 'validation_rules',
                              'button_action_types', 'confirmation_config']
                for field in json_fields:
                    if field in data and data[field]:
                        data[field] = self.to_json_str(data[field])
                
                # Insert
                pg_columns = []
                pg_values = []
                for col, val in data.items():
                    pg_columns.append(f'"{col}"')
                    pg_values.append(val)
                
                placeholders = ', '.join(['%s'] * len(pg_columns))
                sql = f'INSERT INTO "button_metadata" ({", ".join(pg_columns)}) VALUES ({placeholders}) ON CONFLICT (id) DO NOTHING'
                
                with connection.cursor() as pg_cursor:
                    pg_cursor.execute(sql, pg_values)
                inserted += 1
                
            except Exception as e:
                self.log(f"  Satır hatası: {e}")
                
        self.log(f"  {inserted}/{len(rows)} satır eklendi")
        return inserted
        
    def migrate_dialog_metadata(self):
        """dialog_metadata tablosunu taşı"""
        self.log("dialog_metadata taşınıyor...")
        
        cursor = self.sqlite_conn.cursor()
        cursor.execute("SELECT * FROM dialog_metadata")
        rows = cursor.fetchall()
        columns = [d[0] for d in cursor.description]
        
        self.truncate_table('dialog_metadata')
        
        inserted = 0
        for row in rows:
            try:
                data = dict(zip(columns, row))
                
                # Boolean dönüşümleri
                bool_fields = ['closable', 'show_footer', 'is_active', 'maximizable',
                              'draggable', 'resizable', 'modal', 'close_on_escape']
                
                for field in bool_fields:
                    if field in data:
                        data[field] = self.convert_bool(data[field])
                
                # JSON dönüşümleri
                json_fields = ['fields_config', 'extra_config', 'validation_rules',
                              'default_values', 'conditional_fields']
                for field in json_fields:
                    if field in data and data[field]:
                        data[field] = self.to_json_str(data[field])
                
                # Insert
                pg_columns = []
                pg_values = []
                for col, val in data.items():
                    pg_columns.append(f'"{col}"')
                    pg_values.append(val)
                
                placeholders = ', '.join(['%s'] * len(pg_columns))
                sql = f'INSERT INTO "dialog_metadata" ({", ".join(pg_columns)}) VALUES ({placeholders}) ON CONFLICT (id) DO NOTHING'
                
                with connection.cursor() as pg_cursor:
                    pg_cursor.execute(sql, pg_values)
                inserted += 1
                
            except Exception as e:
                self.log(f"  Satır hatası: {e}")
                
        self.log(f"  {inserted}/{len(rows)} satır eklendi")
        return inserted
        
    def migrate_integration_configs(self):
        """integration_configs tablosunu taşı"""
        self.log("integration_configs taşınıyor...")
        
        cursor = self.sqlite_conn.cursor()
        cursor.execute("SELECT * FROM integration_configs")
        rows = cursor.fetchall()
        columns = [d[0] for d in cursor.description]
        
        self.truncate_table('integration_configs')
        
        inserted = 0
        for row in rows:
            try:
                data = dict(zip(columns, row))
                
                # Boolean dönüşümleri
                bool_fields = ['is_active', 'auto_match', 'update_on_match', 'exact_match_only',
                              'create_if_not_found', 'log_all_requests']
                
                for field in bool_fields:
                    if field in data:
                        data[field] = self.convert_bool(data[field])
                
                # JSON dönüşümleri
                json_fields = ['field_mapping', 'match_fields', 'update_fields', 
                              'transform_rules', 'validation_rules', 'extra_config',
                              'headers', 'auth_config']
                for field in json_fields:
                    if field in data and data[field]:
                        data[field] = self.to_json_str(data[field])
                
                # Insert
                pg_columns = []
                pg_values = []
                for col, val in data.items():
                    pg_columns.append(f'"{col}"')
                    pg_values.append(val)
                
                placeholders = ', '.join(['%s'] * len(pg_columns))
                sql = f'INSERT INTO "integration_configs" ({", ".join(pg_columns)}) VALUES ({placeholders}) ON CONFLICT (id) DO NOTHING'
                
                with connection.cursor() as pg_cursor:
                    pg_cursor.execute(sql, pg_values)
                inserted += 1
                
            except Exception as e:
                self.log(f"  Satır hatası: {e}")
                
        self.log(f"  {inserted}/{len(rows)} satır eklendi")
        return inserted
        
    def migrate_row_metadata(self):
        """row_metadata tablosunu taşı"""
        self.log("row_metadata taşınıyor...")
        
        cursor = self.sqlite_conn.cursor()
        cursor.execute("SELECT * FROM row_metadata")
        rows = cursor.fetchall()
        columns = [d[0] for d in cursor.description]
        
        self.truncate_table('row_metadata')
        
        inserted = 0
        for row in rows:
            try:
                data = dict(zip(columns, row))
                
                # Boolean dönüşümleri
                bool_fields = ['is_locked', 'is_deleted', 'is_approved']
                
                for field in bool_fields:
                    if field in data:
                        data[field] = self.convert_bool(data[field])
                
                # JSON dönüşümleri
                json_fields = ['row_data', 'original_data', 'change_history', 
                              'permissions', 'extra_data', 'matched_data']
                for field in json_fields:
                    if field in data and data[field]:
                        data[field] = self.to_json_str(data[field])
                
                # Insert
                pg_columns = []
                pg_values = []
                for col, val in data.items():
                    pg_columns.append(f'"{col}"')
                    pg_values.append(val)
                
                placeholders = ', '.join(['%s'] * len(pg_columns))
                sql = f'INSERT INTO "row_metadata" ({", ".join(pg_columns)}) VALUES ({placeholders}) ON CONFLICT (id) DO NOTHING'
                
                with connection.cursor() as pg_cursor:
                    pg_cursor.execute(sql, pg_values)
                inserted += 1
                
            except Exception as e:
                self.log(f"  Satır hatası: {e}")
                
        self.log(f"  {inserted}/{len(rows)} satır eklendi")
        return inserted
        
    def migrate_field_metadata(self):
        """field_metadata tablosunu taşı"""
        self.log("field_metadata taşınıyor...")
        
        cursor = self.sqlite_conn.cursor()
        cursor.execute("SELECT * FROM field_metadata")
        rows = cursor.fetchall()
        columns = [d[0] for d in cursor.description]
        
        self.truncate_table('field_metadata')
        
        inserted = 0
        for row in rows:
            try:
                data = dict(zip(columns, row))
                
                # Boolean dönüşümleri
                bool_fields = ['is_required', 'is_visible', 'is_readonly', 'is_searchable']
                
                for field in bool_fields:
                    if field in data:
                        data[field] = self.convert_bool(data[field])
                
                # JSON dönüşümleri
                json_fields = ['options', 'validation_rules', 'conditional_visibility',
                              'default_value', 'extra_config']
                for field in json_fields:
                    if field in data and data[field]:
                        data[field] = self.to_json_str(data[field])
                
                # Foreign key kontrolü - table_id'nin var olduğundan emin ol
                if 'table_id' in data:
                    with connection.cursor() as pg_cursor:
                        pg_cursor.execute("SELECT id FROM table_metadata WHERE id = %s", [data['table_id']])
                        if not pg_cursor.fetchone():
                            self.log(f"  Atlanıyor: table_id={data['table_id']} bulunamadı")
                            continue
                
                # Insert
                pg_columns = []
                pg_values = []
                for col, val in data.items():
                    pg_columns.append(f'"{col}"')
                    pg_values.append(val)
                
                placeholders = ', '.join(['%s'] * len(pg_columns))
                sql = f'INSERT INTO "field_metadata" ({", ".join(pg_columns)}) VALUES ({placeholders}) ON CONFLICT (id) DO NOTHING'
                
                with connection.cursor() as pg_cursor:
                    pg_cursor.execute(sql, pg_values)
                inserted += 1
                
            except Exception as e:
                self.log(f"  Satır hatası: {e}")
                
        self.log(f"  {inserted}/{len(rows)} satır eklendi")
        return inserted
        
    def migrate_smtp_settings(self):
        """smtp_settings tablosunu taşı"""
        self.log("smtp_settings taşınıyor...")
        
        cursor = self.sqlite_conn.cursor()
        cursor.execute("SELECT * FROM smtp_settings")
        rows = cursor.fetchall()
        columns = [d[0] for d in cursor.description]
        
        self.truncate_table('smtp_settings')
        
        inserted = 0
        for row in rows:
            try:
                data = dict(zip(columns, row))
                
                # Boolean dönüşümleri
                bool_fields = ['use_tls', 'use_ssl', 'is_active']
                
                for field in bool_fields:
                    if field in data:
                        data[field] = self.convert_bool(data[field])
                
                # Insert
                pg_columns = []
                pg_values = []
                for col, val in data.items():
                    pg_columns.append(f'"{col}"')
                    pg_values.append(val)
                
                placeholders = ', '.join(['%s'] * len(pg_columns))
                sql = f'INSERT INTO "smtp_settings" ({", ".join(pg_columns)}) VALUES ({placeholders}) ON CONFLICT (id) DO NOTHING'
                
                with connection.cursor() as pg_cursor:
                    pg_cursor.execute(sql, pg_values)
                inserted += 1
                
            except Exception as e:
                self.log(f"  Satır hatası: {e}")
                
        self.log(f"  {inserted}/{len(rows)} satır eklendi")
        return inserted
        
    def update_sequences(self):
        """Sequence'ları güncelle"""
        self.log("Sequence'lar güncelleniyor...")
        
        tables = ['table_metadata', 'column_metadata', 'button_metadata', 
                  'dialog_metadata', 'integration_configs', 'row_metadata',
                  'field_metadata', 'smtp_settings']
        
        for table in tables:
            try:
                with connection.cursor() as cursor:
                    cursor.execute(f"SELECT pg_get_serial_sequence('\"{table}\"', 'id')")
                    result = cursor.fetchone()
                    if result and result[0]:
                        cursor.execute(f'SELECT COALESCE(MAX(id), 0) FROM "{table}"')
                        max_id = cursor.fetchone()[0]
                        cursor.execute(f"SELECT setval('{result[0]}', {max_id + 1}, false)")
                        self.log(f"  {table} sequence -> {max_id + 1}")
            except Exception as e:
                pass
                
    def run(self):
        """Tüm metadata tablolarını taşı"""
        self.log("=" * 60)
        self.log("METADATA TABLOLARI TAŞINIYOR")
        self.log("=" * 60)
        
        # Önce ana tabloları taşı
        self.migrate_table_metadata()
        self.migrate_column_metadata()
        self.migrate_button_metadata()
        self.migrate_dialog_metadata()
        self.migrate_integration_configs()
        self.migrate_row_metadata()
        self.migrate_field_metadata()
        self.migrate_smtp_settings()
        
        # Sequence'ları güncelle
        self.update_sequences()
        
        self.log("=" * 60)
        self.log("TAŞIMA TAMAMLANDI")
        self.log("=" * 60)
        

def main():
    sqlite_path = Path(__file__).parent / 'db.sqlite3'
    
    if not sqlite_path.exists():
        print(f"HATA: SQLite dosyası bulunamadı: {sqlite_path}")
        sys.exit(1)
        
    migrator = MetadataMigrator(str(sqlite_path))
    migrator.run()
    
    print("\n✅ Metadata tabloları başarıyla taşındı!")


if __name__ == '__main__':
    main()
