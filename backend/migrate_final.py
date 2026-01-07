#!/usr/bin/env python
"""
SQLite'dan PostgreSQL'e Veri Taşıma Scripti - FINAL VERSION
Tüm boolean/JSON dönüşümlerini düzgün yaparak metadata tablolarını taşır.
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


class FinalMigrator:
    """Tüm metadata tablolarını doğru tiplerle taşır"""
    
    # Boolean olması gereken alanlar (tüm tablolar için)
    BOOL_FIELDS = {
        'is_active', 'is_required', 'is_visible', 'is_editable', 'is_searchable',
        'is_sortable', 'is_filterable', 'is_primary', 'is_primary_key', 'is_unique',
        'is_indexed', 'is_superuser', 'is_staff', 'is_approved', 'show_in_table',
        'auto_match', 'update_on_match', 'exact_match_only', 'allow_create',
        'allow_update', 'allow_delete', 'allow_export_pdf', 'allow_export_excel',
        'show_row_numbers', 'enable_search', 'enable_pagination', 'enable_sorting',
        'enable_filtering', 'enable_column_visibility', 'enable_row_selection',
        'show_in_menu', 'is_system_table', 'soft_delete_enabled', 'show_in_form',
        'show_in_detail', 'is_system_column', 'auto_increment', 'is_visible_in_table',
        'is_visible_in_dialog', 'is_foreign_key', 'requires_confirmation',
        'requires_selection', 'is_enabled', 'open_in_new_tab', 'refresh_after_action',
        'close_dialog_after', 'show_in_toolbar', 'show_in_row', 'closable',
        'show_footer', 'maximizable', 'draggable', 'resizable', 'modal',
        'close_on_escape', 'create_if_not_found', 'log_all_requests', 'is_locked',
        'is_deleted', 'is_readonly', 'use_tls', 'use_ssl', 'auto_match_enabled',
        'apply_transformations', 'is_successful', 'is_used', 'opens_dialog',
        'close_on_backdrop', 'is_child', 'is_visible_in_form'
    }
    
    # JSON olması gereken alanlar
    JSON_FIELDS = {
        'filters', 'default_filters', 'row_actions_config', 'custom_actions',
        'extra_config', 'options', 'validation_rules', 'conditional_visibility',
        'dropdown_options', 'filter_config', 'action_params', 'permissions',
        'style_config', 'button_action_types', 'confirmation_config',
        'fields_config', 'default_values', 'conditional_fields', 'field_mapping',
        'match_fields', 'update_fields', 'transform_rules', 'headers',
        'auth_config', 'row_data', 'original_data', 'change_history',
        'extra_data', 'matched_data', 'recipients', 'request_data', 'response_data',
        'context_data', 'stack_trace', 'old_data', 'new_data', 'metadata',
        'matched_records', 'update_summary', 'error_details'
    }
    
    def __init__(self, sqlite_path: str):
        self.sqlite_path = sqlite_path
        self.sqlite_conn = sqlite3.connect(sqlite_path)
        self.sqlite_conn.row_factory = sqlite3.Row
        
    def log(self, message: str):
        print(f"[{datetime.now().strftime('%H:%M:%S')}] {message}")
        
    def convert_value(self, value, col_name: str):
        """Değeri PostgreSQL için uygun tipe çevir"""
        if value is None:
            return None
            
        # Boolean dönüşümü
        if col_name in self.BOOL_FIELDS:
            if isinstance(value, int):
                return bool(value)
            if isinstance(value, str):
                return value.lower() in ('true', '1', 'yes')
            return bool(value)
        
        # JSON dönüşümü
        if col_name in self.JSON_FIELDS:
            if isinstance(value, str):
                try:
                    parsed = json.loads(value)
                    return json.dumps(parsed)  # Re-serialize
                except:
                    return json.dumps(value)
            return json.dumps(value) if value else None
            
        return value
        
    def get_pg_columns(self, table_name: str):
        """PostgreSQL tablosundaki kolonları al"""
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT column_name 
                FROM information_schema.columns 
                WHERE table_schema = 'public' 
                AND table_name = %s
            """, [table_name])
            return [row[0] for row in cursor.fetchall()]
            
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
            
    def truncate_table(self, table_name: str):
        """Tabloyu temizle"""
        try:
            with connection.cursor() as cursor:
                cursor.execute(f'TRUNCATE TABLE "{table_name}" CASCADE')
            return True
        except Exception as e:
            self.log(f"  Truncate hatası: {e}")
            return False
            
    def migrate_table_direct_sql(self, table_name: str, truncate: bool = True):
        """Tabloyu direkt SQL ile taşı - tüm değerleri doğru tiplere çevirerek"""
        self.log(f"Taşınıyor: {table_name}")
        
        if not self.table_exists(table_name):
            self.log(f"  PostgreSQL'de tablo yok, atlanıyor")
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
            
        # PostgreSQL kolonlarını al
        pg_columns = self.get_pg_columns(table_name)
        
        # Ortak kolonları bul
        common_columns = [col for col in sqlite_columns if col in pg_columns]
        
        if not common_columns:
            self.log(f"  Ortak kolon yok")
            return 0
            
        # Truncate
        if truncate:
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
                    converted_value = self.convert_value(raw_value, col)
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
                if errors <= 3:
                    self.log(f"  Satır hatası: {e}")
                    
        self.log(f"  {inserted}/{len(rows)} eklendi, {errors} hata")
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
        self.log("FINAL MIGRATION BAŞLIYOR")
        self.log("=" * 60)
        
        # Metadata tabloları (foreign key sırasına göre)
        metadata_tables = [
            'table_metadata',
            'column_metadata', 
            'button_metadata',
            'dialog_metadata',
            'field_metadata',
            'row_metadata',
            'permission_metadata',
            'integration_configs',
            'integration_logs',
            'integration_rules',
            'smtp_settings',
            'email_templates',
            'email_logs',
            'error_logs',
            'action_logs',
            'table_matching_configs',
            'table_matching_rules',
            'table_matching_logs',
            'report_metadata',
            'column_override',
        ]
        
        total_inserted = 0
        for table in metadata_tables:
            count = self.migrate_table_direct_sql(table)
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
        
    migrator = FinalMigrator(str(sqlite_path))
    migrator.run()
    
    print("\n✅ Final migration tamamlandı!")


if __name__ == '__main__':
    main()
