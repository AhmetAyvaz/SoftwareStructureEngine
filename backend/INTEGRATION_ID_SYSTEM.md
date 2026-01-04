# 🆔 integration_id Sistemi Kullanım Kılavuzu

## 🎯 Sistem Nedir?

**integration_id** sistemi, kolon entegrasyonlarında veri eşleştirmesini otomatikleştiren yeni bir yapıdır. Her kolon için benzersiz bir ID oluşturulur ve bu ID ile fonksiyonlardan gelen veriler direkt eşleştirilir.

---

## 📋 Nasıl Çalışır?

### 1️⃣ Kolon Oluşturma

Admin panelde yeni bir kolon oluştururken:

```
✅ Sütun Adı: sicaklik
✅ Veri Kaynağı Tipi: Salt Okunur (external_readonly)
✅ Fonksiyon: get_iot_temperature_with_integration_id
```

**Otomatik Oluşan:**
```
integration_id: "sicaklik_external_readonly"
```

### 2️⃣ Fonksiyon Yazma

`kolonentegrasyonlari.py` içinde:

```python
def get_iot_temperature_with_integration_id(row_id, request_data, db_alias='default'):
    # IoT'den veri al
    sensor_data = {
        'temperature': 25.5,
        'humidity': 60.2,
        'pressure': 1013.25
    }

    return {
        'status': 'success',
        'integration_mapping': {
            # integration_id → değer
            'sicaklik_external_readonly': sensor_data['temperature'],
            'nem_external_readonly': sensor_data['humidity'],
            'basinc_external_readonly': sensor_data['pressure'],
        }
    }
```

### 3️⃣ Otomatik Eşleştirme

Backend `IntegrationService` otomatik olarak:
- `integration_id`'yi bulur
- `integration_mapping`'den karşılık gelen değeri alır
- Kolona atar

---

## 💡 Örnekler

### Örnek 1: IoT Sensör Verisi

**Senario:** Depo sıcaklık ve nem takibi

**Kolon 1:**
```
Sütun Adı: sicaklik
Veri Kaynağı: Salt Okunur
Fonksiyon: get_iot_temperature_with_integration_id
→ integration_id: "sicaklik_external_readonly"
```

**Kolon 2:**
```
Sütun Adı: nem
Veri Kaynağı: Salt Okunur
Fonksiyon: get_iot_temperature_with_integration_id  (aynı fonksiyon!)
→ integration_id: "nem_external_readonly"
```

**Fonksiyon:**
```python
def get_iot_temperature_with_integration_id(row_id, request_data, db_alias='default'):
    sensor_data = fetch_from_iot_device()

    return {
        'status': 'success',
        'integration_mapping': {
            'sicaklik_external_readonly': sensor_data['temp'],
            'nem_external_readonly': sensor_data['humidity'],
        }
    }
```

**Sonuç:**
- `sicaklik` kolonu → `sensor_data['temp']` değerini alır
- `nem` kolonu → `sensor_data['humidity']` değerini alır
- Tek fonksiyon, birden fazla kolon!

---

### Örnek 2: Döviz Kurları

**Kolon 1:**
```
Sütun Adı: dolar_kuru
→ integration_id: "dolar_kuru_external_readonly"
```

**Kolon 2:**
```
Sütun Adı: euro_kuru
→ integration_id: "euro_kuru_external_readonly"
```

**Kolon 3:**
```
Sütun Adı: sterlin_kuru
→ integration_id: "sterlin_kuru_external_readonly"
```

**Fonksiyon:**
```python
def get_currency_rates_with_integration_id(row_id, request_data, db_alias='default'):
    rates = fetch_currency_rates()

    return {
        'status': 'success',
        'integration_mapping': {
            'dolar_kuru_external_readonly': rates['USD'],
            'euro_kuru_external_readonly': rates['EUR'],
            'sterlin_kuru_external_readonly': rates['GBP'],
        }
    }
```

---

### Örnek 3: Otomatik Fiyat Hesaplama

**Manuel Kolonlar (kullanıcı doldurur):**
- `birim_fiyat`
- `miktar`

**Otomatik Kolonlar:**

**Kolon 1:**
```
Sütun Adı: toplam_fiyat
Veri Kaynağı: Otomatik Fonksiyon
→ integration_id: "toplam_fiyat_auto_func"
```

**Kolon 2:**
```
Sütun Adı: kdv_tutari
Veri Kaynağı: Otomatik Fonksiyon
→ integration_id: "kdv_tutari_auto_func"
```

**Kolon 3:**
```
Sütun Adı: genel_toplam
Veri Kaynağı: Otomatik Fonksiyon
→ integration_id: "genel_toplam_auto_func"
```

**Fonksiyon:**
```python
def calculate_price_with_integration_id(row_id, request_data, db_alias='default'):
    user_data = request_data.get('user_data', {})

    birim_fiyat = float(user_data.get('birim_fiyat', 0))
    miktar = float(user_data.get('miktar', 0))

    toplam = birim_fiyat * miktar
    kdv = toplam * 0.20
    genel_toplam = toplam + kdv

    return {
        'status': 'success',
        'integration_mapping': {
            'toplam_fiyat_auto_func': round(toplam, 2),
            'kdv_tutari_auto_func': round(kdv, 2),
            'genel_toplam_auto_func': round(genel_toplam, 2),
        }
    }
```

---

## 🔄 Eski Sistem vs Yeni Sistem

### ❌ Eski Sistem (field_mapping)

```python
# Fonksiyon
def get_temperature():
    return {
        'status': 'success',
        'data': {
            'temp': 25.5,
            'humidity': 60
        }
    }

# field_mapping (her kolon için ayrı tanımlanmalı)
{
    "temp": "sicaklik",
    "humidity": "nem"
}
```

**Sorun:** Her kolon için ayrı field_mapping tanımlamak gerekiyordu.

### ✅ Yeni Sistem (integration_id)

```python
# Fonksiyon
def get_temperature():
    return {
        'status': 'success',
        'integration_mapping': {
            'sicaklik_external_readonly': 25.5,
            'nem_external_readonly': 60
        }
    }
```

**Avantaj:** integration_id otomatik oluşuyor, direkt eşleştirme yapılıyor!

---

## 🛠️ Teknik Detaylar

### integration_id Format

```
{column_name}_{data_source}
```

**Örnekler:**
- `sicaklik_external_readonly`
- `dolar_kuru_external_readonly`
- `toplam_fiyat_auto_func`
- `urun_id_dynamic_select`

### Unique Kontrolü

Aynı integration_id varsa otomatik suffix eklenir:
```
sicaklik_external_readonly → sicaklik_external_readonly_a3f4b8c2
```

### Backend İşleyişi

1. `pre_save` signal ile integration_id otomatik oluşturulur
2. `IntegrationService.merge_data()` fonksiyonu çağrılır
3. Fonksiyon çalıştırılır
4. `integration_mapping` kontrolü yapılır
5. integration_id ile eşleştirme yapılır
6. Veri kolona atanır

---

## 📝 Fonksiyon Yazma Kuralları

### ✅ Doğru Format

```python
def my_function(row_id, request_data, db_alias='default'):
    # Veri al/hesapla
    data = get_or_calculate_data()

    return {
        'status': 'success',
        'integration_mapping': {
            'kolon1_external_readonly': data['value1'],
            'kolon2_external_readonly': data['value2'],
        },
        # Opsiyonel metadata
        'metadata': {
            'source': 'API',
            'timestamp': '2025-01-23'
        }
    }
```

### ✅ Hata Yönetimi

```python
def my_function(row_id, request_data, db_alias='default'):
    try:
        data = risky_operation()
        return {
            'status': 'success',
            'integration_mapping': {
                'kolon_external_readonly': data['value']
            }
        }
    except Exception as e:
        return {
            'status': 'error',
            'message': str(e),
            'integration_mapping': {}
        }
```

---

## 🚀 Kullanım Adımları

### 1. Kolon Oluştur

```
Admin Panel → Sütunlar → Yeni Kolon

Sütun Adı: sicaklik
Veri Kaynağı: 🌐 Salt Okunur
Fonksiyon: get_iot_temperature_with_integration_id
```

### 2. integration_id Kontrol Et

Kolon listesinde "Entegrasyon" sütununda görünecek:
```
🌐 Salt Okunur
sicaklik_external_readonly
```

### 3. Fonksiyon Yaz

```python
def get_iot_temperature_with_integration_id(row_id, request_data, db_alias='default'):
    return {
        'status': 'success',
        'integration_mapping': {
            'sicaklik_external_readonly': 25.5
        }
    }
```

### 4. Test Et

Tabloya yeni kayıt ekle → Otomatik doldurulacak!

---

## 🎓 Özet

| Özellik | Açıklama |
|---------|----------|
| **Otomatik ID** | integration_id otomatik oluşturulur |
| **Tek Fonksiyon** | Birden fazla kolon için aynı fonksiyon kullanılabilir |
| **Direkt Eşleştirme** | field_mapping gerekmez |
| **Kolay Bakım** | ID'ler anlaşılır ve düzenli |
| **Performans** | Fonksiyon sadece 1 kez çalışır, tüm kolonlar doldurulur |

---

## 📞 Hazır Fonksiyonlar

`kolonentegrasyonlari.py` dosyasında 3 adet yeni integration_id sistemi fonksiyonu var:

1. **get_iot_temperature_with_integration_id** - IoT sensör verisi
2. **get_currency_rates_with_integration_id** - Döviz kurları
3. **calculate_price_with_integration_id** - Otomatik fiyat hesaplama

Bu fonksiyonları örnek alarak kendi fonksiyonlarınızı yazabilirsiniz!

---

✅ **integration_id Sistemi ile Hızlı, Kolay ve Güvenli Entegrasyon!**
