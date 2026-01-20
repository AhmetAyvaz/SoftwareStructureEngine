#!/usr/bin/env python
"""
SQLite'dan PostgreSQL'e veri aktarım scripti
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

from django.db import connection, connections
from django.contrib.auth.models import User
from apps.metadata.models import (
    TableMetadata, ColumnMetadata, ButtonMetadata, DialogMetadata,
    FieldMetadata, Integration, IntegrationConfig, IntegrationRule,
    ReportMetadata, TriggerConfig, PopupMetadata
)


def get_sqlite_data(table_name, sqlite_path='db.sqlite3'):
    """SQLite'dan tablo verilerini çeker"""
    conn = sqlite3.connect(sqlite_path)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    
    try:
        cursor.execute(f'SELECT * FROM {table_name}')
        columns = [desc[0] for desc in cursor.description]
        rows = cursor.fetchall()
        data = [dict(zip(columns, row)) for row in rows]
        print(f"  ✓ {table_name}: {len(data)} kayıt")
        return data
    except Exception as e:
        print(f"  ✗ {table_name}: {e}")
        return []
    finally:
        conn.close()


def migrate_users():
    """Kullanıcıları aktar"""
    print("\n📦 Kullanıcılar aktarılıyor...")
    users = get_sqlite_data('auth_user')
    
    for user_data in users:
        if not User.objects.filter(username=user_data['username']).exists():
            user = User(
                id=user_data['id'],
                username=user_data['username'],
                email=user_data.get('email', ''),
                first_name=user_data.get('first_name', ''),
                last_name=user_data.get('last_name', ''),
                is_staff=bool(user_data.get('is_staff', False)),
                is_superuser=bool(user_data.get('is_superuser', False)),
                is_active=bool(user_data.get('is_active', True)),
            )
            user.password = user_data['password']  # Hashed password
            user.save()
            print(f"    + Kullanıcı eklendi: {user.username}")
        else:
            print(f"    = Kullanıcı mevcut: {user_data['username']}")


def migrate_table_metadata():
    """TableMetadata aktarımı"""
    print("\n📦 TableMetadata aktarılıyor...")
    data = get_sqlite_data('table_metadata')
    
    for item in data:
        try:
            # Mevcut kontrolü
            if TableMetadata.objects.filter(table_name=item['table_name']).exists():
                print(f"    = Tablo mevcut: {item['table_name']}")
                continue
            
            obj = TableMetadata(
                id=item['id'],
                table_name=item['table_name'],
                display_name=item.get('display_name', item['table_name']),
                description=item.get('description', ''),
                database_alias=item.get('database_alias', 'default'),
                icon=item.get('icon', '📋'),
                default_page_size=item.get('default_page_size', 25),
                allow_export_pdf=bool(item.get('allow_export_pdf', True)),
                allow_export_excel=bool(item.get('allow_export_excel', True)),
                integration_id=item.get('integration_id', ''),
                default_sort_column=item.get('default_sort_column'),
                default_sort_order=item.get('default_sort_order', 'desc'),
                display_days_limit=item.get('display_days_limit'),
                display_location=item.get('display_location', 'page'),
                table_description=item.get('table_description', ''),
                is_child=bool(item.get('is_child', False)),
                is_parent=bool(item.get('is_parent', False)),
                parent_visibility=item.get('parent_visibility', 'sidebar'),
            )
            obj.save()
            print(f"    + Tablo eklendi: {item['table_name']}")
        except Exception as e:
            print(f"    ✗ Tablo hatası ({item['table_name']}): {e}")


def migrate_column_metadata():
    """ColumnMetadata aktarımı"""
    print("\n📦 ColumnMetadata aktarılıyor...")
    data = get_sqlite_data('column_metadata')
    
    # Önce table_id -> table_name mapping oluştur
    table_mapping = {}
    for table in get_sqlite_data('table_metadata'):
        table_mapping[table['id']] = table['table_name']
    
    for item in data:
        try:
            table_name = table_mapping.get(item['table_id'])
            if not table_name:
                print(f"    ✗ Tablo bulunamadı (ID: {item['table_id']})")
                continue
            
            table = TableMetadata.objects.filter(table_name=table_name).first()
            if not table:
                print(f"    ✗ Tablo PostgreSQL'de yok: {table_name}")
                continue
            
            # Mevcut kontrolü
            if ColumnMetadata.objects.filter(table=table, column_name=item['column_name']).exists():
                print(f"    = Kolon mevcut: {table_name}.{item['column_name']}")
                continue
            
            obj = ColumnMetadata(
                table=table,
                column_name=item['column_name'],
                display_name=item.get('display_name', item['column_name']),
                data_type=item.get('data_type', 'text'),
                is_required=bool(item.get('is_required', False)),
                is_visible=bool(item.get('is_visible', True)),
                is_editable=bool(item.get('is_editable', True)),
                is_searchable=bool(item.get('is_searchable', False)),
                is_sortable=bool(item.get('is_sortable', True)),
                display_order=item.get('display_order', 0),
                default_value=item.get('default_value'),
                validation_regex=item.get('validation_regex'),
                options=item.get('options'),
                integration_id=item.get('integration_id', ''),
                data_source=item.get('data_source', 'manual'),
                source_function=item.get('source_function'),
                options_source=item.get('options_source'),
                column_width=item.get('column_width'),
                text_alignment=item.get('text_alignment', 'left'),
            )
            obj.save()
            print(f"    + Kolon eklendi: {table_name}.{item['column_name']}")
        except Exception as e:
            print(f"    ✗ Kolon hatası: {e}")


def migrate_button_metadata():
    """ButtonMetadata aktarımı"""
    print("\n📦 ButtonMetadata aktarılıyor...")
    data = get_sqlite_data('button_metadata')
    
    # Önce table_id -> table_name mapping oluştur
    table_mapping = {}
    for table in get_sqlite_data('table_metadata'):
        table_mapping[table['id']] = table['table_name']
    
    for item in data:
        try:
            table_name = table_mapping.get(item['table_id'])
            if not table_name:
                print(f"    ✗ Tablo bulunamadı (ID: {item['table_id']})")
                continue
            
            table = TableMetadata.objects.filter(table_name=table_name).first()
            if not table:
                print(f"    ✗ Tablo PostgreSQL'de yok: {table_name}")
                continue
            
            # Mevcut kontrolü
            if ButtonMetadata.objects.filter(table=table, button_name=item['button_name']).exists():
                print(f"    = Buton mevcut: {table_name}.{item['button_name']}")
                continue
            
            obj = ButtonMetadata(
                table=table,
                button_name=item['button_name'],
                display_name=item.get('display_name', item['button_name']),
                button_type=item.get('button_type', 'action'),
                action_type=item.get('action_type', 'custom'),
                action_url=item.get('action_url'),
                function_name=item.get('function_name'),
                icon=item.get('icon', '▶️'),
                color=item.get('color', 'primary'),
                show_condition=item.get('show_condition'),
                display_order=item.get('display_order', 0),
                confirm_message=item.get('confirm_message'),
                is_active=bool(item.get('is_active', True)),
                integration_id=item.get('integration_id', ''),
            )
            
            # visibility_rules JSON field
            if item.get('visibility_rules'):
                try:
                    obj.visibility_rules = json.loads(item['visibility_rules']) if isinstance(item['visibility_rules'], str) else item['visibility_rules']
                except:
                    pass
            
            obj.save()
            print(f"    + Buton eklendi: {table_name}.{item['button_name']}")
        except Exception as e:
            print(f"    ✗ Buton hatası: {e}")


def migrate_dialog_metadata():
    """DialogMetadata aktarımı"""
    print("\n📦 DialogMetadata aktarılıyor...")
    data = get_sqlite_data('dialog_metadata')
    
    for item in data:
        try:
            # Mevcut kontrolü
            if DialogMetadata.objects.filter(dialog_name=item['dialog_name']).exists():
                print(f"    = Dialog mevcut: {item['dialog_name']}")
                continue
            
            obj = DialogMetadata(
                id=item['id'],
                dialog_name=item['dialog_name'],
                display_name=item.get('display_name', item['dialog_name']),
                description=item.get('description', ''),
                dialog_type=item.get('dialog_type', 'form'),
                width=item.get('width', 'md'),
                is_active=bool(item.get('is_active', True)),
                integration_id=item.get('integration_id', ''),
            )
            obj.save()
            print(f"    + Dialog eklendi: {item['dialog_name']}")
        except Exception as e:
            print(f"    ✗ Dialog hatası: {e}")


def migrate_field_metadata():
    """FieldMetadata aktarımı"""
    print("\n📦 FieldMetadata aktarılıyor...")
    data = get_sqlite_data('field_metadata')
    
    # Dialog mapping
    dialog_mapping = {}
    for dialog in get_sqlite_data('dialog_metadata'):
        dialog_mapping[dialog['id']] = dialog['dialog_name']
    
    for item in data:
        try:
            dialog_name = dialog_mapping.get(item['dialog_id'])
            if not dialog_name:
                continue
            
            dialog = DialogMetadata.objects.filter(dialog_name=dialog_name).first()
            if not dialog:
                continue
            
            # Mevcut kontrolü
            if FieldMetadata.objects.filter(dialog=dialog, field_name=item['field_name']).exists():
                print(f"    = Field mevcut: {dialog_name}.{item['field_name']}")
                continue
            
            obj = FieldMetadata(
                dialog=dialog,
                field_name=item['field_name'],
                display_name=item.get('display_name', item['field_name']),
                field_type=item.get('field_type', 'text'),
                is_required=bool(item.get('is_required', False)),
                display_order=item.get('display_order', 0),
                default_value=item.get('default_value'),
                options=item.get('options'),
                integration_id=item.get('integration_id', ''),
            )
            obj.save()
            print(f"    + Field eklendi: {dialog_name}.{item['field_name']}")
        except Exception as e:
            print(f"    ✗ Field hatası: {e}")


def reset_sequences():
    """PostgreSQL sequence değerlerini düzelt"""
    print("\n🔧 Sequence değerleri düzeltiliyor...")
    
    tables = [
        ('table_metadata', 'id'),
        ('column_metadata', 'id'),
        ('button_metadata', 'id'),
        ('dialog_metadata', 'id'),
        ('field_metadata', 'id'),
        ('auth_user', 'id'),
    ]
    
    with connection.cursor() as cursor:
        for table, pk in tables:
            try:
                cursor.execute(f"""
                    SELECT setval(pg_get_serial_sequence('{table}', '{pk}'), 
                           COALESCE((SELECT MAX({pk}) FROM {table}), 1))
                """)
                print(f"    ✓ {table} sequence düzeltildi")
            except Exception as e:
                print(f"    ✗ {table}: {e}")


def main():
    print("=" * 60)
    print("🚀 SQLite → PostgreSQL Veri Aktarımı")
    print("=" * 60)
    
    # Bağlantı kontrolü
    print("\n📡 PostgreSQL bağlantısı kontrol ediliyor...")
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT version()")
            version = cursor.fetchone()[0]
            print(f"  ✓ Bağlantı başarılı: {version[:50]}...")
    except Exception as e:
        print(f"  ✗ Bağlantı hatası: {e}")
        return 1
    
    # Verileri aktar
    migrate_users()
    migrate_table_metadata()
    migrate_column_metadata()
    migrate_button_metadata()
    migrate_dialog_metadata()
    migrate_field_metadata()
    
    # Sequence'ları düzelt
    reset_sequences()
    
    print("\n" + "=" * 60)
    print("✅ Veri aktarımı tamamlandı!")
    print("=" * 60)
    
    return 0


if __name__ == '__main__':
    sys.exit(main())
