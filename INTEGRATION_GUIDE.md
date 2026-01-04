# 🔗 Dynamic Data Mapping & Integration Engine
## Kullanım Kılavuzu

## 📋 İçindekiler
1. [Genel Bakış](#genel-bakış)
2. [Veri Kaynağı Tipleri](#veri-kaynağı-tipleri)
3. [Backend Kurulumu](#backend-kurulumu)
4. [Frontend Kullanımı](#frontend-kullanımı)
5. [Örnek Senaryolar](#örnek-senaryolar)
6. [API Referansı](#api-referansı)

---

## 🎯 Genel Bakış

Dynamic Data Mapping & Integration Engine, tablo kolonlarının farklı veri kaynaklarından beslenmesini sağlar. Bu sistem ile:

- ✅ Manuel kullanıcı girişi
- ⚙️ Python fonksiyonlarından otomatik veri
- 🌐 Harici API/IoT servislerinden veri
- 🔍 Dinamik seçim listeleri (searchable dropdowns)

desteklenmektedir.

---

## 🔧 Veri Kaynağı Tipleri

### 1. **MANUAL** (Manuel Giriş) 📝
Kullanıcı bu alanı formdan manuel olarak doldurur.

**Ne zaman kullanılır?**
- Kullanıcı adı, açıklama, notlar gibi özgün veriler
- Kullanıcının girdiği her kayıt için farklı olacak bilgiler

**Örnek:**
```
Kolon: "musteri_adi"
Data Source: manual
→ Kullanıcı formda "Ahmet Yılmaz" yazar
```

---

### 2. **AUTO_FUNC** (Otomatik Fonksiyon) ⚙️
Arka planda Python fonksiyonu çalıştırılarak otomatik doldurulur.

**Ne zaman kullanılır?**
- Hesaplanan değerler (indirimli fiyat, KDV hesabı)
- Timestamp, kayıt zamanı
- Kullanıcıdan gelen diğer verilere bağlı hesaplamalar

**Örnek:**
```
Kolon: "created_at"
Data Source: auto_func
Source Function: get_current_timestamp
→ Kayıt anında otomatik dolar
```

**Frontend Davranışı:**
- Form'da **disabled** (salt okunur) olarak gösterilir
- "⚙️ Otomatik" etiketi ile işaretlenir
- Kullanıcı değiştiremez

---

### 3. **EXTERNAL_READONLY** (Harici API - Salt Okunur) 🌐
Harici API veya IoT servislerinden gelir, kullanıcı değiştiremez.

**Ne zaman kullanılır?**
- IoT sensör verileri (sıcaklık, nem, basınç)
- Harici ERP sisteminden gelen veriler
- IP bazlı konum bilgisi
- Döviz kurları

**Örnek:**
```
Kolon: "sicaklik"
Data Source: external_readonly
Source Function: get_iot_sensor_data
Field Mapping: {"temperature": "sicaklik"}
→ IoT cihazından anlık sıcaklık değeri çekilir
```

**Frontend Davranışı:**
- Form'da **disabled** olarak gösterilir
- "🌐 Harici" etiketi ile işaretlenir
- Kullanıcı değiştiremez

---

### 4. **DYNAMIC_SELECT** (Dinamik Seçim) 🔍
Fonksiyondan gelen veriler searchable dropdown olarak gösterilir.

**Ne zaman kullanılır?**
- Ürün seçimi (binlerce ürün arasından arama)
- Müşteri seçimi
- Kategori, departman seçimi
- Harici sistemden gelen seçim listeleri

**Örnek:**
```
Kolon: "urun_id"
Data Source: dynamic_select
Source Function: search_products
→ Kullanıcı dropdown'da arama yapar, sonuçlar API'den gelir
```

**Frontend Davranışı:**
- Searchable dropdown olarak render edilir
- Kullanıcı yazarken API'den sonuç çekilir

---

## 🛠️ Backend Kurulumu

### Adım 1: Kolon Oluşturma

Admin panelde **Sütunlar** sekmesinden yeni kolon eklerken:

```
📝 Temel Bilgiler:
- Sütun Adı: created_at
- Görünüm Adı: Kayıt Zamanı
- Veri Tipi: datetime

🔗 Entegrasyon Ayarları:
- Veri Kaynağı: ⚙️ Otomatik Fonksiyon
- Fonksiyon Adı: get_current_timestamp
- Yenileme Sıklığı: 0 (sadece kayıtta)
```

### Adım 2: Python Fonksiyonu Yazma

`ozelbutonolustur.py` veya `entegrasyon.py` dosyasına fonksiyon ekleyin:

```python
def get_current_timestamp(row_id, request_data, db_alias='default'):
    """
    Mevcut timestamp'i döndürür
    """
    from datetime import datetime

    return {
        'status': 'success',
        'data': {
            'timestamp': datetime.now().isoformat(),
            'date': datetime.now().strftime('%Y-%m-%d'),
            'time': datetime.now().strftime('%H:%M:%S')
        }
    }
```

### Adım 3: Field Mapping Yapılandırma

Fonksiyondan dönen JSON'ı kolonlara eşleştirin:

```json
{
    "timestamp": "created_at",
    "date": "kayit_tarihi",
    "time": "kayit_saati"
}
```

Bu konfigürasyon sütun metadata'sında `field_mapping` alanına kaydedilir.

---

## 💻 Frontend Kullanımı

### Kolon Oluşturma Formu

1. Admin Panel → **Sütunlar** sekmesi
2. Yeni kolon ekle
3. **🔗 Entegrasyon Ayarları** bölümünde:
   - Veri Kaynağı seçin
   - Fonksiyon adını girin
   - (Opsiyonel) Yenileme sıklığı belirtin

### Form Davranışı

**Manuel Kolon:**
```html
<input type="text" name="musteri_adi" />
```

**Auto_Func Kolon:**
```html
<input
    type="text"
    value="2025-12-22T13:45:00"
    disabled
    class="bg-gray-100 cursor-not-allowed"
/>
<span class="badge">⚙️ Otomatik</span>
```

**External_Readonly Kolon:**
```html
<input
    type="text"
    value="Istanbul"
    disabled
    class="bg-gray-100 cursor-not-allowed"
/>
<span class="badge">🌐 Harici</span>
```

**Dynamic_Select Kolon:**
```html
<select name="urun_id">
    <option>Aranıyor...</option>
    <!-- API'den gelen sonuçlar -->
</select>
```

---

## 📚 Örnek Senaryolar

### Senaryo 1: IoT Sensör Verisi

**Hedef:** Sıcaklık verisi IoT cihazından otomatik çekilsin

**1. Kolon Yapılandırması:**
```
Sütun Adı: sicaklik
Veri Kaynağı: external_readonly
Fonksiyon: get_iot_sensor_data
```

**2. Python Fonksiyonu:**
```python
def get_iot_sensor_data(row_id, request_data, db_alias='default'):
    # IoT API'sine istek at
    response = requests.get('http://iot-device.local/sensors/temp')
    data = response.json()

    return {
        'status': 'success',
        'data': {
            'temperature': data['temp'],
            'humidity': data['hum'],
            'sensor_id': data['id']
        }
    }
```

**3. Field Mapping:**
```json
{
    "temperature": "sicaklik",
    "humidity": "nem",
    "sensor_id": "cihaz_id"
}
```

**4. Sonuç:**
- Kullanıcı yeni kayıt eklerken
- Sistem otomatik olarak IoT cihazından veri çeker
- `sicaklik` kolonuna 25.5 gibi değer otomatik dolar
- Kullanıcı bu değeri değiştiremez

---

### Senaryo 2: İndirimli Fiyat Hesaplama

**Hedef:** Kullanıcı fiyat ve indirim oranı girince, indirimli fiyat otomatik hesaplansın

**1. Kolonlar:**
```
- fiyat (manual)
- indirim_orani (manual)
- indirimli_fiyat (auto_func)
```

**2. Python Fonksiyonu:**
```python
def calculate_discount_price(row_id, request_data, db_alias='default'):
    user_data = request_data.get('user_data', {})
    price = float(user_data.get('fiyat', 0))
    discount = float(user_data.get('indirim_orani', 0))

    discounted = price * (1 - discount/100)

    return {
        'status': 'success',
        'data': {
            'discounted_price': round(discounted, 2),
            'saved_amount': round(price - discounted, 2)
        }
    }
```

**3. Field Mapping:**
```json
{
    "discounted_price": "indirimli_fiyat",
    "saved_amount": "tasarruf"
}
```

**4. Akış:**
1. Kullanıcı fiyat: 1000 TL yazar
2. Kullanıcı indirim oranı: 20 yazar
3. Sistem otomatik hesaplar
4. `indirimli_fiyat` = 800 TL (disabled)

---

### Senaryo 3: Dinamik Ürün Seçimi

**Hedef:** Binlerce ürün arasından arama yapılabilsin

**1. Kolon Yapılandırması:**
```
Sütun Adı: urun_id
Veri Kaynağı: dynamic_select
Fonksiyon: search_products
```

**2. Python Fonksiyonu:**
```python
def search_products(row_id, request_data, db_alias='default'):
    search = request_data.get('user_data', {}).get('search', '')

    # Database'den arama
    products = Product.objects.filter(
        name__icontains=search
    )[:20]

    options = [
        {'value': p.id, 'label': f'{p.name} - {p.code}'}
        for p in products
    ]

    return {
        'status': 'success',
        'data': {'options': options}
    }
```

**3. Frontend:**
- Kullanıcı "laptop" yazar
- Sistem API'ye istek atar
- Sonuçlar dropdown'da listelenir

---

## 🔌 API Referansı

### GET Integration Config
```http
GET /api/metadata/tables/{table_name}/integration_config/
```

**Response:**
```json
{
    "table_name": "orders",
    "columns": {
        "manual": [...],
        "auto_func": [...],
        "external_readonly": [...],
        "dynamic_select": [...]
    }
}
```

---

### POST Create Record (with Integration)
```http
POST /api/metadata/tables/{table_name}/create_record/
Content-Type: application/json

{
    "musteri_adi": "Ahmet Yılmaz",
    "fiyat": 1000,
    "indirim_orani": 20
}
```

**Backend İşlem:**
1. User data alınır
2. IntegrationService.merge_data() çağrılır
3. auto_func ve external_readonly kolonlar doldurulur
4. Merge edilen veri database'e kaydedilir

**Response:**
```json
{
    "status": "success",
    "id": 123,
    "data": {
        "musteri_adi": "Ahmet Yılmaz",
        "fiyat": 1000,
        "indirim_orani": 20,
        "indirimli_fiyat": 800,    // ⚙️ AUTO
        "created_at": "2025-12-22T13:45:00",  // ⚙️ AUTO
        "kullanici_sehir": "Istanbul"  // 🌐 EXTERNAL
    }
}
```

---

### GET Dynamic Select Options
```http
GET /api/metadata/tables/{table_name}/dynamic_select_options/?column=urun_id&search=laptop
```

**Response:**
```json
{
    "column": "urun_id",
    "options": [
        {"value": "PROD001", "label": "Laptop - Dell XPS 13"},
        {"value": "PROD002", "label": "Laptop - MacBook Pro"}
    ]
}
```

---

## 📝 Fonksiyon Yazma Kuralları

### Standart Fonksiyon İmzası

```python
def my_integration_function(row_id, request_data, db_alias='default'):
    """
    Açıklama buraya yazılır

    Args:
        row_id: Güncellenen kayıt ID (create için None)
        request_data: {
            'table_name': 'orders',
            'row_id': 123,
            'user_data': {...},  # Kullanıcının girdiği veriler
            'db_alias': 'default'
        }
        db_alias: Database alias

    Returns:
        {
            'status': 'success',
            'data': {
                'field1': 'value1',
                'field2': 'value2'
            }
        }
    """
    pass
```

### Başarılı Response

```python
return {
    'status': 'success',
    'data': {
        'temperature': 25.5,
        'humidity': 60
    }
}
```

### Hata Durumu

```python
return {
    'status': 'error',
    'message': 'API bağlantı hatası',
    'data': {}
}
```

---

## ⚡ Performance İpuçları

### 1. Refresh Interval Kullanımı

```
0 = Sadece kayıt/güncelleme sırasında çalışır (önerilen)
>0 = Belirtilen saniyede bir otomatik yenilenir (dikkatli kullanın!)
```

### 2. Cache Kullanımı

```python
from django.core.cache import cache

def get_currency_rates(row_id, request_data, db_alias='default'):
    # Cache'den kontrol et
    cached = cache.get('currency_rates')
    if cached:
        return {'status': 'success', 'data': cached}

    # API'den çek
    data = fetch_from_api()

    # 1 saatlik cache
    cache.set('currency_rates', data, 3600)

    return {'status': 'success', 'data': data}
```

### 3. Async İşlemler

Yavaş API'ler için Celery task kullanın:

```python
from celery import shared_task

@shared_task
def fetch_external_data_async(row_id):
    # Uzun süren işlem
    pass

def get_external_data(row_id, request_data, db_alias='default'):
    # Task'ı başlat
    fetch_external_data_async.delay(row_id)

    # Placeholder değer dön
    return {
        'status': 'success',
        'data': {'status': 'processing'}
    }
```

---

## 🔒 Güvenlik

### 1. API Key Yönetimi

```python
import os

def get_external_api_data(row_id, request_data, db_alias='default'):
    api_key = os.environ.get('EXTERNAL_API_KEY')

    headers = {'Authorization': f'Bearer {api_key}'}
    response = requests.get('https://api.example.com/data', headers=headers)

    return {'status': 'success', 'data': response.json()}
```

### 2. Input Validation

```python
def calculate_price(row_id, request_data, db_alias='default'):
    user_data = request_data.get('user_data', {})

    try:
        price = float(user_data.get('price', 0))
        if price < 0:
            raise ValueError("Fiyat negatif olamaz")
    except ValueError as e:
        return {
            'status': 'error',
            'message': str(e)
        }
```

---

## 📞 Destek

Sorunuz mu var? Aşağıdaki kaynaklara göz atın:

- 📖 **Backend Kod:** `/backend/apps/metadata/services.py`
- 🎨 **Frontend Kod:** `/frontend/src/components/settings/CreateColumnForm.tsx`
- 🧪 **Örnek Fonksiyonlar:** `/backend/ozelbutonolustur.py` (alt kısım)
- 📋 **API Endpoints:** `/backend/apps/metadata/views.py`

---

**✅ Dynamic Data Mapping & Integration Engine Hazır!**

Artık kolonlarınız manuel girişten, otomatik fonksiyonlardan, harici API'lerden ve dinamik seçimlerden veri alabilir. Sistemin tüm özellikleri aktif ve test edilmeye hazır.
