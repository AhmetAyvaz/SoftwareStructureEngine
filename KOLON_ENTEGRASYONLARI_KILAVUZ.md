# 📚 Kolon Entegrasyonları Kullanım Kılavuzu

## 🎯 Dosya Organizasyonu

### **kolonentegrasyonlari.py** → Kolon Entegrasyonları ✅
Sadece kolon veri kaynağı fonksiyonları

**Kullanım:**
- AUTO_FUNC kolonlar için
- EXTERNAL_READONLY kolonlar için
- DYNAMIC_SELECT kolonlar için

### **ozelbutonolustur.py** → Buton Fonksiyonları ✅
Sadece buton aksiyonları

**Kullanım:**
- PDF oluşturma
- Excel export
- Dialog açma
- Özel buton işlemleri

---

## 📋 kolonentegrasyonlari.py - Fonksiyon Listesi

### 🕐 Tarih & Zaman (5 fonksiyon)

#### 1. `get_current_timestamp()`
**Ne yapar:** Mevcut zaman damgası
**Kullanım:** created_at, updated_at kolonları

```python
Field Mapping:
{
    "timestamp": "created_at",
    "date": "kayit_tarihi",
    "time": "kayit_saati",
    "weekday_tr": "gun_adi"
}
```

**Dönen Veri:**
```json
{
    "timestamp": "2025-12-22T17:34:08",
    "date": "2025-12-22",
    "time": "17:34:08",
    "datetime_tr": "22.12.2025 17:34",
    "weekday_tr": "Pazar"
}
```

---

#### 2. `get_month_start_end()`
**Ne yapar:** Ay başı ve sonu tarihleri
**Kullanım:** Raporlarda dönem belirleme

```python
Field Mapping:
{
    "month_start": "donem_baslangic",
    "month_end": "donem_bitis",
    "month_name_tr": "ay_adi"
}
```

---

### 👤 Kullanıcı & Session (2 fonksiyon)

#### 3. `get_current_user_info()`
**Ne yapar:** Kayıt ekleyen kullanıcı bilgisi
**Kullanım:** created_by, user_id kolonları

```python
Field Mapping:
{
    "user_id": "created_by_id",
    "username": "created_by_username",
    "email": "created_by_email"
}
```

---

#### 4. `get_user_ip_location()`
**Ne yapar:** Kullanıcının IP'sinden konum
**Kullanım:** Güvenlik logları, lokasyon tracking

```python
Field Mapping:
{
    "ip": "kullanici_ip",
    "city": "sehir",
    "country": "ulke"
}
```

---

### 🧮 Hesaplamalar (3 fonksiyon)

#### 5. `calculate_discount_price()`
**Ne yapar:** İndirimli fiyat hesaplar
**Gerekli Input:** price, discount_percent

```python
# Kolon Konfigürasyonu
Sütun Adı: indirimli_fiyat
Data Source: auto_func
Function: calculate_discount_price

Field Mapping:
{
    "discounted_price": "indirimli_fiyat",
    "discount_amount": "indirim_tutari",
    "final_price_with_vat": "kdv_dahil_fiyat"
}
```

**Kullanım Senaryosu:**
```
Kullanıcı girişi:
- fiyat: 1000 TL
- indirim_orani: 20

Otomatik hesaplanan:
- indirimli_fiyat: 800 TL
- indirim_tutari: 200 TL
- kdv_dahil_fiyat: 960 TL
```

---

#### 6. `calculate_vat()`
**Ne yapar:** KDV hesaplaması
**Gerekli Input:** amount, vat_rate (opsiyonel)

---

#### 7. `calculate_total_from_items()`
**Ne yapar:** Miktar × Fiyat = Toplam
**Gerekli Input:** quantity, unit_price

---

### 🌐 Harici API (3 fonksiyon)

#### 8. `get_currency_rates()`
**Ne yapar:** Güncel döviz kurları
**Kullanım:** Fiyat listeleri, faturalama

```python
Field Mapping:
{
    "USD": "dolar_kuru",
    "EUR": "euro_kuru",
    "GBP": "sterlin_kuru"
}
```

**Gerçek API için:**
```python
import requests
response = requests.get('https://api.exchangerate-api.com/v4/latest/TRY')
rates = response.json()['rates']
```

---

#### 9. `get_weather_data()`
**Ne yapar:** Hava durumu bilgisi
**Kullanım:** Tarım, lojistik

```python
Field Mapping:
{
    "temperature": "sicaklik",
    "humidity": "nem",
    "description": "durum"
}
```

---

#### 10. `get_iot_sensor_data()`
**Ne yapar:** IoT sensör verisi
**Kullanım:** Üretim takibi, depo kontrolü

```python
Field Mapping:
{
    "temperature": "sicaklik",
    "humidity": "nem",
    "pressure": "basinc",
    "battery_level": "pil_seviyesi"
}
```

**Gerçek IoT için:**
```python
import requests
response = requests.get(f'http://iot-device.local/api/sensor/{sensor_id}')
data = response.json()
```

---

### 📦 ERP & Stok (2 fonksiyon)

#### 11. `get_stock_quantity()`
**Ne yapar:** ERP'den stok miktarı
**Gerekli Input:** product_id

```python
Field Mapping:
{
    "quantity": "stok_miktari",
    "available": "musait_miktar",
    "warehouse": "depo"
}
```

---

#### 12. `get_product_price()`
**Ne yapar:** Ürün fiyatı (müşteri tipine göre)
**Gerekli Input:** product_id, customer_type

---

### 🔍 Dinamik Seçim (3 fonksiyon)

#### 13. `search_products()`
**Tip:** DYNAMIC_SELECT
**Ne yapar:** Ürün arama dropdown

```python
# Kolon Konfigürasyonu
Sütun Adı: urun_id
Data Source: dynamic_select
Function: search_products
```

**Dönen Format:**
```json
{
    "options": [
        {"value": "PROD001", "label": "Laptop - Dell XPS 13"},
        {"value": "PROD002", "label": "MacBook Pro M3"}
    ]
}
```

---

#### 14. `search_customers()`
**Tip:** DYNAMIC_SELECT
**Ne yapar:** Müşteri arama dropdown

---

#### 15. `get_warehouse_list()`
**Tip:** DYNAMIC_SELECT
**Ne yapar:** Depo listesi

---

### 🔢 Otomatik Numaralandırma (2 fonksiyon)

#### 16. `generate_invoice_number()`
**Ne yapar:** Otomatik fatura numarası
**Format:** INV-2025-00001

```python
Field Mapping:
{
    "invoice_number": "fatura_no",
    "formatted": "fatura_no_formatted"
}
```

---

#### 17. `generate_order_number()`
**Ne yapar:** Otomatik sipariş numarası
**Format:** ORD-20251222-00001

---

### ✅ Doğrulama (2 fonksiyon)

#### 18. `validate_turkish_phone()`
**Ne yapar:** Türk telefon formatı
**Gerekli Input:** phone

**Dönüştürme:**
```
Input:  5551234567
Output: +90 (555) 123 45 67
```

---

#### 19. `validate_tc_kimlik()`
**Ne yapar:** TC Kimlik doğrulama
**Gerekli Input:** tc_no

---

## 🚀 Kullanım Örnekleri

### Örnek 1: Otomatik Timestamp

**1. Kolon Oluştur:**
```
Admin Panel → Sütunlar → Yeni Kolon

Temel:
- Tablo: orders
- Sütun Adı: created_at
- Veri Tipi: datetime

Entegrasyon:
- Veri Kaynağı: ⚙️ Otomatik Fonksiyon
- Fonksiyon: get_current_timestamp
```

**2. Senkronize:**
```bash
python manage.py sync_columns --table orders
```

**3. Sonuç:**
- Kayıt eklendiğinde `created_at` otomatik dolar
- Kullanıcı değiştiremez (disabled)

---

### Örnek 2: İndirimli Fiyat Hesaplama

**Tabloda:**
- `fiyat` (MANUAL)
- `indirim_orani` (MANUAL)
- `indirimli_fiyat` (AUTO_FUNC → calculate_discount_price)

**Kullanım:**
1. Kullanıcı fiyat: 1000 girer
2. Kullanıcı indirim: 20 girer
3. Sistem otomatik hesaplar: 800 TL
4. Kaydet

**Field Mapping:**
```json
{
    "discounted_price": "indirimli_fiyat"
}
```

---

### Örnek 3: Ürün Dropdown (Dynamic Select)

**1. Kolon Oluştur:**
```
Sütun Adı: urun_id
Veri Tipi: string
Input Tipi: select

Entegrasyon:
- Veri Kaynağı: 🔍 Dinamik Seçim
- Fonksiyon: search_products
```

**2. Frontend Davranışı:**
- Searchable dropdown render edilir
- Kullanıcı "laptop" yazar
- API'den ürünler gelir
- Seçim yapar

---

## 🛠️ Yeni Fonksiyon Ekleme

### 1. Fonksiyon Yaz

`/backend/kolonentegrasyonlari.py` dosyasına ekle:

```python
def my_custom_function(row_id, request_data, db_alias='default'):
    """
    Kısa açıklama

    Kullanım: Ne için kullanılır

    Gerekli User Data:
    - field1: açıklama

    Field Mapping:
    {
        "api_key": "db_column"
    }
    """
    user_data = request_data.get('user_data', {})

    # İşlemler buraya
    result = some_calculation()

    return {
        'status': 'success',
        'data': {
            'field1': result,
            'field2': 'value'
        }
    }
```

### 2. Admin Panelde Kolon Oluştur

```
Entegrasyon:
- Fonksiyon: my_custom_function
```

### 3. Senkronize

```bash
python manage.py sync_columns --table my_table
```

### 4. Test

- Yeni kayıt ekle
- Otomatik değerin dolduğunu gör

---

## 📝 Fonksiyon Yazma Kuralları

### ✅ Doğru Format

```python
def function_name(row_id, request_data, db_alias='default'):
    """Açıklama"""
    return {
        'status': 'success',  # veya 'error'
        'data': {
            'key1': 'value1',
            'key2': 'value2'
        }
    }
```

### ✅ Hata Yönetimi

```python
try:
    result = risky_operation()
    return {'status': 'success', 'data': result}
except Exception as e:
    return {
        'status': 'error',
        'message': str(e),
        'data': {}
    }
```

### ✅ User Data Okuma

```python
user_data = request_data.get('user_data', {})
price = float(user_data.get('price', 0))
```

### ✅ Database Erişimi

```python
from django.db import connections

with connections[db_alias].cursor() as cursor:
    cursor.execute("SELECT * FROM products WHERE id = %s", [product_id])
    row = cursor.fetchone()
```

---

## 🎨 Kategoriler

| Kategori | Fonksiyon Sayısı | Örnekler |
|----------|------------------|----------|
| Tarih & Zaman | 2 | get_current_timestamp |
| Kullanıcı | 2 | get_current_user_info |
| Hesaplamalar | 3 | calculate_discount_price |
| Harici API | 3 | get_currency_rates |
| ERP & Stok | 2 | get_stock_quantity |
| Dinamik Seçim | 3 | search_products |
| Numaralandırma | 2 | generate_invoice_number |
| Doğrulama | 2 | validate_turkish_phone |

**Toplam: 19 hazır fonksiyon!**

---

## 🔍 Fonksiyon Bulma

```python
# kolonentegrasyonlari.py dosyasında
result = get_available_functions()
# Tüm fonksiyonları kategorize eder
```

---

## ⚡ Best Practices

### 1. Kategori Bazlı Organizasyon
Her fonksiyon açık kategori başlıkları altında

### 2. Docstring Standartı
Her fonksiyon açıklaması, kullanım, field mapping içermeli

### 3. Mock Data
Gerçek API'ler için önce mock data, sonra gerçek entegrasyon

### 4. Error Handling
Tüm fonksiyonlar try-except ile korunmalı

### 5. Type Conversion
User input her zaman str gelir, type conversion yapın

---

## 📞 Yardım

**Fonksiyon listesi:**
```bash
grep "^def " kolonentegrasyonlari.py
```

**Fonksiyon dokümanı:**
```python
import kolonentegrasyonlari
help(kolonentegrasyonlari.get_current_timestamp)
```

---

✅ **19 Hazır Fonksiyon + Sınırsız Özelleştirme!**
