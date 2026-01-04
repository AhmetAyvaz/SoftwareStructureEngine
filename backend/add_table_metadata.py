#!/usr/bin/env python
"""
Yeni Tablo Metadata Ekleme Script'i
Kullanım: python manage.py shell < add_table_metadata.py
"""
from apps.metadata.models import TableMetadata, ColumnMetadata, ButtonMetadata

# 1. TABLO BİLGİLERİ - Buraya kendi tablonuzun bilgilerini girin
TABLE_INFO = {
    'table_name': 'employees',  # Veritabanı tablo adı
    'display_name': 'Çalışanlar',  # Ekranda görünecek isim
    'description': 'Çalışan yönetim sistemi',
    'database_alias': 'default',  # veya 'komplo' gibi
    'icon': '👥',
    'default_page_size': 25,
}

# 2. SÜTUN BİLGİLERİ - Tüm sütunları buraya ekleyin
COLUMNS = [
    {
        'column_name': 'id',
        'display_name': 'ID',
        'data_type': 'number',
        'input_type': 'number',
        'is_visible_in_table': True,
        'is_visible_in_form': False,
        'is_sortable': True,
        'order': 1
    },
    {
        'column_name': 'name',
        'display_name': 'Ad Soyad',
        'data_type': 'string',
        'input_type': 'text',
        'is_visible_in_table': True,
        'is_visible_in_form': True,
        'is_required': True,
        'is_sortable': True,
        'order': 2
    },
    {
        'column_name': 'email',
        'display_name': 'E-posta',
        'data_type': 'email',
        'input_type': 'email',
        'is_visible_in_table': True,
        'is_visible_in_form': True,
        'is_required': True,
        'order': 3
    },
    {
        'column_name': 'department',
        'display_name': 'Departman',
        'data_type': 'string',
        'input_type': 'select',
        'options': [
            {'value': 'IT', 'label': 'Bilgi İşlem'},
            {'value': 'HR', 'label': 'İnsan Kaynakları'},
            {'value': 'Sales', 'label': 'Satış'},
            {'value': 'Finance', 'label': 'Finans'}
        ],
        'is_visible_in_table': True,
        'is_visible_in_form': True,
        'is_required': True,
        'order': 4
    },
    {
        'column_name': 'salary',
        'display_name': 'Maaş',
        'data_type': 'number',
        'input_type': 'number',
        'is_visible_in_table': True,
        'is_visible_in_form': True,
        'order': 5
    },
    {
        'column_name': 'hire_date',
        'display_name': 'İşe Giriş Tarihi',
        'data_type': 'date',
        'input_type': 'date',
        'is_visible_in_table': True,
        'is_visible_in_form': True,
        'order': 6
    },
    {
        'column_name': 'is_active',
        'display_name': 'Aktif mi?',
        'data_type': 'boolean',
        'input_type': 'checkbox',
        'is_visible_in_table': True,
        'is_visible_in_form': True,
        'default_value': 'true',
        'order': 7
    }
]

# 3. BUTONLAR (OPSİYONEL) - Özel aksiyonlar için
BUTTONS = [
    {
        'button_name': 'approve',
        'display_text': 'Onayla',
        'button_type': 'row',
        'button_style': 'success',
        'icon': 'check',
        'function_name': 'approve_employee',
        'requires_confirmation': True,
        'confirmation_message': 'Bu çalışanı onaylamak istediğinize emin misiniz?',
        'order': 1
    },
    {
        'button_name': 'send_email',
        'display_text': 'E-posta Gönder',
        'button_type': 'row',
        'button_style': 'primary',
        'icon': 'mail',
        'function_name': 'send_employee_email',
        'order': 2
    }
]

# ============ SCRIPT ÇALIŞTIR ============
print("=" * 60)
print("📋 TABLO METADATA OLUŞTURULUYOR...")
print("=" * 60)

# Tablo oluştur
try:
    table = TableMetadata.objects.get(table_name=TABLE_INFO['table_name'])
    print(f"⚠️  Tablo zaten mevcut: {TABLE_INFO['table_name']}")
    print("   Sütunlar ve butonlar güncellenecek...")
except TableMetadata.DoesNotExist:
    table = TableMetadata.objects.create(**TABLE_INFO)
    print(f"✅ Tablo oluşturuldu: {TABLE_INFO['display_name']}")

# Sütunları oluştur
print("\n📊 SÜTUNLAR OLUŞTURULUYOR...")
for col_data in COLUMNS:
    col, created = ColumnMetadata.objects.update_or_create(
        table=table,
        column_name=col_data['column_name'],
        defaults=col_data
    )
    status = "✅ Oluşturuldu" if created else "🔄 Güncellendi"
    print(f"   {status}: {col_data['display_name']} ({col_data['column_name']})")

# Butonları oluştur (eğer varsa)
if BUTTONS:
    print("\n🔘 BUTONLAR OLUŞTURULUYOR...")
    for btn_data in BUTTONS:
        btn, created = ButtonMetadata.objects.update_or_create(
            table=table,
            button_name=btn_data['button_name'],
            defaults=btn_data
        )
        status = "✅ Oluşturuldu" if created else "🔄 Güncellendi"
        print(f"   {status}: {btn_data['display_text']} ({btn_data['button_name']})")

# Özet
print("\n" + "=" * 60)
print("🎉 TAMAMLANDI!")
print("=" * 60)
print(f"📊 Tablo: {table.display_name} ({table.table_name})")
print(f"📂 Sütun sayısı: {table.columns.count()}")
print(f"🔘 Buton sayısı: {table.buttons.count()}")
print(f"🌐 Frontend URL: http://localhost:5173/table/{table.table_name}")
print("=" * 60)
