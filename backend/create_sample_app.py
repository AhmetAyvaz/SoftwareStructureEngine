#!/usr/bin/env python3
"""
Örnek Uygulama Oluşturucu
Kullanım: python3 manage.py shell < create_sample_app.py

Bu script şu tablolarla tam çalışır bir örnek uygulama oluşturur:
1. Customers (Müşteriler)
2. Products (Ürünler)
3. Orders (Siparişler)
4. Invoices (Faturalar)
5. Employees (Çalışanlar)
"""

from apps.metadata.models import TableMetadata, ColumnMetadata, ButtonMetadata
from django.db import connection

print("=" * 80)
print("🚀 ÖRNEK UYGULAMA OLUŞTURULUYOR...")
print("=" * 80)

# ============================================================================
# 1. CUSTOMERS (Müşteriler) Tablosu
# ============================================================================
print("\n📊 1/5 - Müşteriler tablosu oluşturuluyor...")

table_customers, _ = TableMetadata.objects.update_or_create(
    table_name='customers',
    defaults={
        'display_name': 'Müşteriler',
        'description': 'Müşteri yönetim sistemi - Firma ve bireysel müşteriler',
        'database_alias': 'default',
        'icon': '👥',
        'default_page_size': 25,
        'allow_export_pdf': True,
        'allow_export_excel': True,
        'form_mode': 'dialog'
    }
)

# Müşteri sütunları
customer_columns = [
    {'column_name': 'id', 'display_name': 'ID', 'data_type': 'number', 'input_type': 'number', 'is_visible_in_table': True, 'is_visible_in_form': False, 'is_sortable': True, 'order': 1},
    {'column_name': 'company_name', 'display_name': 'Şirket Adı', 'data_type': 'string', 'input_type': 'text', 'is_visible_in_table': True, 'is_visible_in_form': True, 'is_required': True, 'is_sortable': True, 'order': 2},
    {'column_name': 'contact_person', 'display_name': 'Yetkili Kişi', 'data_type': 'string', 'input_type': 'text', 'is_visible_in_table': True, 'is_visible_in_form': True, 'order': 3},
    {'column_name': 'email', 'display_name': 'E-posta', 'data_type': 'email', 'input_type': 'email', 'is_visible_in_table': True, 'is_visible_in_form': True, 'is_required': True, 'order': 4},
    {'column_name': 'phone', 'display_name': 'Telefon', 'data_type': 'phone', 'input_type': 'text', 'is_visible_in_table': True, 'is_visible_in_form': True, 'order': 5},
    {'column_name': 'address', 'display_name': 'Adres', 'data_type': 'string', 'input_type': 'textarea', 'is_visible_in_table': False, 'is_visible_in_form': True, 'order': 6},
    {'column_name': 'city', 'display_name': 'Şehir', 'data_type': 'string', 'input_type': 'select', 'is_visible_in_table': True, 'is_visible_in_form': True, 'order': 7, 'options': [
        {'value': 'Istanbul', 'label': 'İstanbul'},
        {'value': 'Ankara', 'label': 'Ankara'},
        {'value': 'Izmir', 'label': 'İzmir'},
        {'value': 'Bursa', 'label': 'Bursa'}
    ]},
    {'column_name': 'status', 'display_name': 'Durum', 'data_type': 'string', 'input_type': 'select', 'is_visible_in_table': True, 'is_visible_in_form': True, 'order': 8, 'options': [
        {'value': 'active', 'label': 'Aktif'},
        {'value': 'inactive', 'label': 'Pasif'},
        {'value': 'pending', 'label': 'Beklemede'}
    ]},
    {'column_name': 'created_at', 'display_name': 'Kayıt Tarihi', 'data_type': 'datetime', 'input_type': 'datetime', 'is_visible_in_table': True, 'is_visible_in_form': False, 'order': 9},
]

for col in customer_columns:
    ColumnMetadata.objects.update_or_create(
        table=table_customers,
        column_name=col['column_name'],
        defaults=col
    )

# Müşteri butonları
customer_buttons = [
    {'button_name': 'activate', 'display_text': 'Aktifleştir', 'button_type': 'row', 'button_style': 'success', 'icon': '✓', 'function_name': 'activate_customer', 'show_condition': 'status==inactive', 'order': 1},
    {'button_name': 'deactivate', 'display_text': 'Pasifleştir', 'button_type': 'row', 'button_style': 'warning', 'icon': '⏸', 'function_name': 'deactivate_customer', 'show_condition': 'status==active', 'requires_confirmation': True, 'confirmation_message': 'Bu müşteriyi pasifleştirmek istediğinize emin misiniz?', 'order': 2},
    {'button_name': 'send_email', 'display_text': 'E-posta Gönder', 'button_type': 'row', 'button_style': 'primary', 'icon': '✉', 'function_name': 'send_customer_email', 'order': 3},
]

for btn in customer_buttons:
    ButtonMetadata.objects.update_or_create(
        table=table_customers,
        button_name=btn['button_name'],
        defaults=btn
    )

print(f"✅ Müşteriler: {table_customers.columns.count()} sütun, {table_customers.buttons.count()} buton")

# ============================================================================
# 2. PRODUCTS (Ürünler) Tablosu
# ============================================================================
print("\n📦 2/5 - Ürünler tablosu oluşturuluyor...")

table_products, _ = TableMetadata.objects.update_or_create(
    table_name='products',
    defaults={
        'display_name': 'Ürünler',
        'description': 'Ürün katalog yönetimi',
        'database_alias': 'default',
        'icon': '📦',
        'default_page_size': 50,
        'allow_export_pdf': True,
        'allow_export_excel': True,
        'form_mode': 'dialog'
    }
)

product_columns = [
    {'column_name': 'id', 'display_name': 'ID', 'data_type': 'number', 'input_type': 'number', 'is_visible_in_table': True, 'is_visible_in_form': False, 'order': 1},
    {'column_name': 'name', 'display_name': 'Ürün Adı', 'data_type': 'string', 'input_type': 'text', 'is_visible_in_table': True, 'is_visible_in_form': True, 'is_required': True, 'order': 2},
    {'column_name': 'sku', 'display_name': 'SKU', 'data_type': 'string', 'input_type': 'text', 'is_visible_in_table': True, 'is_visible_in_form': True, 'is_unique': True, 'order': 3},
    {'column_name': 'category', 'display_name': 'Kategori', 'data_type': 'string', 'input_type': 'select', 'is_visible_in_table': True, 'is_visible_in_form': True, 'order': 4, 'options': [
        {'value': 'Electronics', 'label': 'Elektronik'},
        {'value': 'Clothing', 'label': 'Giyim'},
        {'value': 'Food', 'label': 'Gıda'},
        {'value': 'Books', 'label': 'Kitap'}
    ]},
    {'column_name': 'price', 'display_name': 'Fiyat (₺)', 'data_type': 'number', 'input_type': 'number', 'is_visible_in_table': True, 'is_visible_in_form': True, 'is_required': True, 'min_value': 0, 'order': 5},
    {'column_name': 'stock', 'display_name': 'Stok', 'data_type': 'number', 'input_type': 'number', 'is_visible_in_table': True, 'is_visible_in_form': True, 'min_value': 0, 'order': 6},
    {'column_name': 'description', 'display_name': 'Açıklama', 'data_type': 'string', 'input_type': 'textarea', 'is_visible_in_table': False, 'is_visible_in_form': True, 'order': 7},
    {'column_name': 'is_active', 'display_name': 'Aktif mi?', 'data_type': 'boolean', 'input_type': 'checkbox', 'is_visible_in_table': True, 'is_visible_in_form': True, 'default_value': 'true', 'order': 8},
]

for col in product_columns:
    ColumnMetadata.objects.update_or_create(
        table=table_products,
        column_name=col['column_name'],
        defaults=col
    )

product_buttons = [
    {'button_name': 'update_stock', 'display_text': 'Stok Güncelle', 'button_type': 'row', 'button_style': 'primary', 'icon': '📊', 'function_name': 'update_product_stock', 'order': 1},
    {'button_name': 'discount', 'display_text': 'İndirim Uygula', 'button_type': 'row', 'button_style': 'warning', 'icon': '%', 'function_name': 'apply_discount', 'show_condition': 'is_active==true', 'order': 2},
]

for btn in product_buttons:
    ButtonMetadata.objects.update_or_create(
        table=table_products,
        button_name=btn['button_name'],
        defaults=btn
    )

print(f"✅ Ürünler: {table_products.columns.count()} sütun, {table_products.buttons.count()} buton")

# ============================================================================
# 3. ORDERS (Siparişler) Tablosu
# ============================================================================
print("\n🛒 3/5 - Siparişler tablosu oluşturuluyor...")

table_orders, _ = TableMetadata.objects.update_or_create(
    table_name='orders',
    defaults={
        'display_name': 'Siparişler',
        'description': 'Sipariş takip sistemi',
        'database_alias': 'default',
        'icon': '🛒',
        'default_page_size': 25,
        'allow_export_pdf': True,
        'allow_export_excel': True,
        'form_mode': 'dialog'
    }
)

order_columns = [
    {'column_name': 'id', 'display_name': 'Sipariş No', 'data_type': 'number', 'input_type': 'number', 'is_visible_in_table': True, 'is_visible_in_form': False, 'order': 1},
    {'column_name': 'customer_id', 'display_name': 'Müşteri ID', 'data_type': 'number', 'input_type': 'number', 'is_visible_in_table': True, 'is_visible_in_form': True, 'is_required': True, 'order': 2},
    {'column_name': 'order_date', 'display_name': 'Sipariş Tarihi', 'data_type': 'date', 'input_type': 'date', 'is_visible_in_table': True, 'is_visible_in_form': True, 'order': 3},
    {'column_name': 'status', 'display_name': 'Durum', 'data_type': 'string', 'input_type': 'select', 'is_visible_in_table': True, 'is_visible_in_form': True, 'order': 4, 'options': [
        {'value': 'pending', 'label': 'Beklemede'},
        {'value': 'processing', 'label': 'İşleniyor'},
        {'value': 'shipped', 'label': 'Kargoda'},
        {'value': 'delivered', 'label': 'Teslim Edildi'},
        {'value': 'cancelled', 'label': 'İptal'}
    ]},
    {'column_name': 'total_amount', 'display_name': 'Toplam Tutar (₺)', 'data_type': 'number', 'input_type': 'number', 'is_visible_in_table': True, 'is_visible_in_form': True, 'order': 5},
    {'column_name': 'notes', 'display_name': 'Notlar', 'data_type': 'string', 'input_type': 'textarea', 'is_visible_in_table': False, 'is_visible_in_form': True, 'order': 6},
]

for col in order_columns:
    ColumnMetadata.objects.update_or_create(
        table=table_orders,
        column_name=col['column_name'],
        defaults=col
    )

order_buttons = [
    {'button_name': 'approve', 'display_text': 'Onayla', 'button_type': 'row', 'button_style': 'success', 'icon': '✓', 'function_name': 'approve_order', 'show_condition': 'status==pending', 'requires_confirmation': True, 'confirmation_message': 'Siparişi onaylamak istediğinize emin misiniz?', 'order': 1},
    {'button_name': 'ship', 'display_text': 'Kargola', 'button_type': 'row', 'button_style': 'primary', 'icon': '📦', 'function_name': 'ship_order', 'show_condition': 'status==processing', 'order': 2},
    {'button_name': 'cancel', 'display_text': 'İptal Et', 'button_type': 'row', 'button_style': 'danger', 'icon': '✕', 'function_name': 'cancel_order', 'show_condition': 'status!=cancelled', 'requires_confirmation': True, 'confirmation_message': 'Siparişi iptal etmek istediğinize emin misiniz? Bu işlem geri alınamaz!', 'order': 3},
]

for btn in order_buttons:
    ButtonMetadata.objects.update_or_create(
        table=table_orders,
        button_name=btn['button_name'],
        defaults=btn
    )

print(f"✅ Siparişler: {table_orders.columns.count()} sütun, {table_orders.buttons.count()} buton")

# ============================================================================
# 4. INVOICES (Faturalar) Tablosu
# ============================================================================
print("\n📄 4/5 - Faturalar tablosu oluşturuluyor...")

table_invoices, _ = TableMetadata.objects.update_or_create(
    table_name='invoices',
    defaults={
        'display_name': 'Faturalar',
        'description': 'Fatura yönetim sistemi',
        'database_alias': 'default',
        'icon': '📄',
        'default_page_size': 25,
        'allow_export_pdf': True,
        'allow_export_excel': True,
        'form_mode': 'dialog'
    }
)

invoice_columns = [
    {'column_name': 'id', 'display_name': 'Fatura No', 'data_type': 'number', 'input_type': 'number', 'is_visible_in_table': True, 'is_visible_in_form': False, 'order': 1},
    {'column_name': 'order_id', 'display_name': 'Sipariş No', 'data_type': 'number', 'input_type': 'number', 'is_visible_in_table': True, 'is_visible_in_form': True, 'order': 2},
    {'column_name': 'invoice_date', 'display_name': 'Fatura Tarihi', 'data_type': 'date', 'input_type': 'date', 'is_visible_in_table': True, 'is_visible_in_form': True, 'order': 3},
    {'column_name': 'due_date', 'display_name': 'Vade Tarihi', 'data_type': 'date', 'input_type': 'date', 'is_visible_in_table': True, 'is_visible_in_form': True, 'order': 4},
    {'column_name': 'amount', 'display_name': 'Tutar (₺)', 'data_type': 'number', 'input_type': 'number', 'is_visible_in_table': True, 'is_visible_in_form': True, 'order': 5},
    {'column_name': 'tax_amount', 'display_name': 'KDV (₺)', 'data_type': 'number', 'input_type': 'number', 'is_visible_in_table': True, 'is_visible_in_form': True, 'order': 6},
    {'column_name': 'status', 'display_name': 'Durum', 'data_type': 'string', 'input_type': 'select', 'is_visible_in_table': True, 'is_visible_in_form': True, 'order': 7, 'options': [
        {'value': 'draft', 'label': 'Taslak'},
        {'value': 'sent', 'label': 'Gönderildi'},
        {'value': 'paid', 'label': 'Ödendi'},
        {'value': 'overdue', 'label': 'Vadesi Geçti'},
        {'value': 'cancelled', 'label': 'İptal'}
    ]},
]

for col in invoice_columns:
    ColumnMetadata.objects.update_or_create(
        table=table_invoices,
        column_name=col['column_name'],
        defaults=col
    )

invoice_buttons = [
    {'button_name': 'send', 'display_text': 'Gönder', 'button_type': 'row', 'button_style': 'primary', 'icon': '✉', 'function_name': 'send_invoice', 'show_condition': 'status==draft', 'order': 1},
    {'button_name': 'mark_paid', 'display_text': 'Ödendi İşaretle', 'button_type': 'row', 'button_style': 'success', 'icon': '₺', 'function_name': 'mark_invoice_paid', 'show_condition': 'status==sent', 'order': 2},
    {'button_name': 'download_pdf', 'display_text': 'PDF İndir', 'button_type': 'row', 'button_style': 'info', 'icon': '📥', 'function_name': 'download_invoice_pdf', 'order': 3},
]

for btn in invoice_buttons:
    ButtonMetadata.objects.update_or_create(
        table=table_invoices,
        button_name=btn['button_name'],
        defaults=btn
    )

print(f"✅ Faturalar: {table_invoices.columns.count()} sütun, {table_invoices.buttons.count()} buton")

# ============================================================================
# 5. EMPLOYEES (Çalışanlar) Tablosu
# ============================================================================
print("\n👔 5/5 - Çalışanlar tablosu oluşturuluyor...")

table_employees, _ = TableMetadata.objects.update_or_create(
    table_name='employees',
    defaults={
        'display_name': 'Çalışanlar',
        'description': 'İnsan Kaynakları yönetim sistemi',
        'database_alias': 'default',
        'icon': '👔',
        'default_page_size': 25,
        'allow_export_pdf': True,
        'allow_export_excel': True,
        'form_mode': 'dialog'
    }
)

employee_columns = [
    {'column_name': 'id', 'display_name': 'ID', 'data_type': 'number', 'input_type': 'number', 'is_visible_in_table': True, 'is_visible_in_form': False, 'order': 1},
    {'column_name': 'first_name', 'display_name': 'Ad', 'data_type': 'string', 'input_type': 'text', 'is_visible_in_table': True, 'is_visible_in_form': True, 'is_required': True, 'order': 2},
    {'column_name': 'last_name', 'display_name': 'Soyad', 'data_type': 'string', 'input_type': 'text', 'is_visible_in_table': True, 'is_visible_in_form': True, 'is_required': True, 'order': 3},
    {'column_name': 'email', 'display_name': 'E-posta', 'data_type': 'email', 'input_type': 'email', 'is_visible_in_table': True, 'is_visible_in_form': True, 'is_unique': True, 'order': 4},
    {'column_name': 'department', 'display_name': 'Departman', 'data_type': 'string', 'input_type': 'select', 'is_visible_in_table': True, 'is_visible_in_form': True, 'order': 5, 'options': [
        {'value': 'IT', 'label': 'Bilgi İşlem'},
        {'value': 'HR', 'label': 'İnsan Kaynakları'},
        {'value': 'Sales', 'label': 'Satış'},
        {'value': 'Finance', 'label': 'Finans'},
        {'value': 'Operations', 'label': 'Operasyon'}
    ]},
    {'column_name': 'position', 'display_name': 'Pozisyon', 'data_type': 'string', 'input_type': 'text', 'is_visible_in_table': True, 'is_visible_in_form': True, 'order': 6},
    {'column_name': 'salary', 'display_name': 'Maaş (₺)', 'data_type': 'number', 'input_type': 'number', 'is_visible_in_table': False, 'is_visible_in_form': True, 'order': 7},
    {'column_name': 'hire_date', 'display_name': 'İşe Giriş Tarihi', 'data_type': 'date', 'input_type': 'date', 'is_visible_in_table': True, 'is_visible_in_form': True, 'order': 8},
    {'column_name': 'is_active', 'display_name': 'Aktif mi?', 'data_type': 'boolean', 'input_type': 'checkbox', 'is_visible_in_table': True, 'is_visible_in_form': True, 'default_value': 'true', 'order': 9},
]

for col in employee_columns:
    ColumnMetadata.objects.update_or_create(
        table=table_employees,
        column_name=col['column_name'],
        defaults=col
    )

employee_buttons = [
    {'button_name': 'promote', 'display_text': 'Terfi Ettir', 'button_type': 'row', 'button_style': 'success', 'icon': '⬆', 'function_name': 'promote_employee', 'show_condition': 'is_active==true', 'order': 1},
    {'button_name': 'terminate', 'display_text': 'İşten Çıkar', 'button_type': 'row', 'button_style': 'danger', 'icon': '🚪', 'function_name': 'terminate_employee', 'show_condition': 'is_active==true', 'requires_confirmation': True, 'confirmation_message': 'Bu çalışanı işten çıkarmak istediğinize emin misiniz?', 'order': 2},
]

for btn in employee_buttons:
    ButtonMetadata.objects.update_or_create(
        table=table_employees,
        button_name=btn['button_name'],
        defaults=btn
    )

print(f"✅ Çalışanlar: {table_employees.columns.count()} sütun, {table_employees.buttons.count()} buton")

# ============================================================================
# ÖZET
# ============================================================================
print("\n" + "=" * 80)
print("🎉 BAŞARIYLA TAMAMLANDI!")
print("=" * 80)
print(f"\n📊 Oluşturulan Tablolar:")
print(f"   1. Müşteriler (customers) - {table_customers.columns.count()} sütun, {table_customers.buttons.count()} buton")
print(f"   2. Ürünler (products) - {table_products.columns.count()} sütun, {table_products.buttons.count()} buton")
print(f"   3. Siparişler (orders) - {table_orders.columns.count()} sütun, {table_orders.buttons.count()} buton")
print(f"   4. Faturalar (invoices) - {table_invoices.columns.count()} sütun, {table_invoices.buttons.count()} buton")
print(f"   5. Çalışanlar (employees) - {table_employees.columns.count()} sütun, {table_employees.buttons.count()} buton")
print(f"\n🌐 Frontend URL'leri:")
print(f"   • http://localhost:5174/table/customers")
print(f"   • http://localhost:5174/table/products")
print(f"   • http://localhost:5174/table/orders")
print(f"   • http://localhost:5174/table/invoices")
print(f"   • http://localhost:5174/table/employees")
print(f"\n⚙️  Yönetim Paneli:")
print(f"   • http://localhost:5174/admin")
print("\n" + "=" * 80)
print("✨ Artık uygulamanız tamamen kullanıma hazır!")
print("=" * 80)
