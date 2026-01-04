# 🔄 Reaktif Metadata-Driven Application Engine

## 📋 İçindekiler
1. [Genel Bakış](#genel-bakış)
2. [Mimari](#mimari)
3. [Temel Kavramlar](#temel-kavramlar)
4. [Backend Bileşenleri](#backend-bileşenleri)
5. [API Kullanımı](#api-kullanımı)
6. [Örnekler](#örnekler)
7. [Hata Yönetimi](#hata-yönetimi)
8. [İleri Seviye Kullanım](#ileri-seviye-kullanım)

---

## 🎯 Genel Bakış

Bu sistem, **ID tabanlı reaktif eşleştirme (mapping)** mimarisine dayanır. Frontend kodunda hiçbir değişiklik yapmadan, tamamen veritabanı üzerinden yönetilen benzersiz ID'lerin birbirleriyle eşleştirilmesi esasına göre çalışır.

### Temel Prensipler

1. **Her bileşen benzersiz bir ID'ye sahiptir** (ui_id)
2. **ID'ler birbirleriyle eşleştirilerek** tetiklemeler yapılır
3. **Reaktif güncellemeler** - bir ID değiştiğinde bağlı ID'ler otomatik güncellenir
4. **Kod yazmadan** yapılandırma ile tüm sistem yönetilir
5. **Hata yönetimi** - kullanıcı ve admin için farklı hata mesajları

---

## 🏗️ Mimari

### Katmanlar

```
┌─────────────────────────────────────────────────────────────┐
│                    FRONTEND (React)                         │
│  - ReactiveContext (Global State)                           │
│  - useReactive Hook (Reaktif Veri Bağlama)                 │
│  - ActionHandler (Event Handling)                           │
│  - Framer Motion (Animasyonlar)                            │
└──────────────────────┬──────────────────────────────────────┘
                       │ HTTP/REST
┌──────────────────────▼──────────────────────────────────────┐
│                    BACKEND (Django)                          │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │           ReactiveEngine (Ana Motor)                 │  │
│  │  - Event Triggering                                  │  │
│  │  - Action Coordination                               │  │
│  │  - Auto Calculation                                  │  │
│  │  - Error Logging                                     │  │
│  └─────┬────────────────────────────────────────────────┘  │
│        │                                                    │
│  ┌─────▼──────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │CalculationEngine│  │ConditionalEngine│ │ActionExecutor│  │
│  │  - Hesaplamalar │  │  - Koşullar   │  │  - Aksiyonlar│  │
│  │  - Custom Expr. │  │  - IF/ELSE    │  │  - Fonksiyonlar│ │
│  └────────────────┘  └──────────────┘  └──────────────┘  │
│                                                              │
│  ┌──────────────────────────────────────────────────────┐  │
│  │              Database Models                          │  │
│  │  - ActionMapping (ID Eşleştirmeleri)                 │  │
│  │  - CalculationRule (Hesaplama Kuralları)             │  │
│  │  - ConditionalRule (Koşullu Kurallar)                │  │
│  │  - ActionLog (İşlem Logları)                         │  │
│  │  - ErrorLog (Hata Logları)                           │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

---

## 💡 Temel Kavramlar

### 1. UI ID Sistemi

Her bileşen benzersiz bir ID'ye sahiptir:

- **Kolon**: `COL_{tablo_adı}_{kolon_adı}`
  Örn: `COL_siparis_fiyat`

- **Buton**: `BTN_{tablo_adı}_{buton_adı}`
  Örn: `BTN_siparis_kaydet`

- **Dialog**: `DLG_{tablo_adı}_{dialog_adı}`
  Örn: `DLG_siparis_onay`

### 2. Action Mapping (Aksiyon Eşleştirme)

Bir kaynak ID (source_id) tetiklendiğinde, hedef ID (target_id) aksiyonu alır.

**Örnek:**
```
BTN_siparis_kaydet (click) → COL_siparis_toplam (calculate)
```

### 3. Aksiyon Tipleri

#### Görsel Komutlar
- `open` - Aç (dialog, panel)
- `close` - Kapat
- `show` - Göster
- `hide` - Gizle
- `toggle` - Aç/Kapat

#### Veri Komutları
- `set_value` - Değer ata
- `get_value` - Değer al
- `refresh` - Veriyi yenile
- `submit` - Form gönder
- `clear` - Veriyi temizle

#### Mantıksal Komutlar
- `calculate` - Hesapla
- `validate` - Doğrula
- `trigger_function` - Python fonksiyonu tetikle
- `conditional` - Koşullu aksiyon

---

## 🔧 Backend Bileşenleri

### 1. ActionMapping Modeli

```python
class ActionMapping(models.Model):
    source_id = models.CharField(max_length=200)      # Kaynak ID
    source_event = models.CharField(default='click')  # Event tipi
    target_id = models.CharField(max_length=200)      # Hedef ID
    action_type = models.CharField(max_length=50)     # Aksiyon tipi
    action_config = models.JSONField()                # Ekstra parametreler
    condition = models.CharField()                    # Opsiyonel koşul
    order = models.IntegerField(default=0)           # Çalıştırma sırası
    debounce_ms = models.IntegerField(default=0)     # Gecikme
    is_active = models.BooleanField(default=True)
```

**Örnek Kayıt:**
```json
{
  "source_id": "BTN_siparis_kaydet",
  "source_event": "click",
  "target_id": "COL_siparis_toplam",
  "action_type": "calculate",
  "action_config": {
    "calculation_rule": "hesapla_siparis_toplam"
  },
  "order": 1,
  "is_active": true
}
```

### 2. CalculationRule Modeli

```python
class CalculationRule(models.Model):
    rule_name = models.CharField(unique=True)
    target_id = models.CharField()                    # Sonucun gideceği ID
    operands = models.JSONField()                     # Operandlar (ID'ler veya değerler)
    operator = models.CharField()                     # Operatör (+, -, *, /)
    expression = models.TextField()                   # Özel ifade
    decimal_places = models.IntegerField(default=2)
    auto_calculate = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True)
```

**Örnek 1: Basit Hesaplama**
```json
{
  "rule_name": "hesapla_siparis_toplam",
  "target_id": "COL_siparis_toplam",
  "operands": ["COL_siparis_fiyat", "COL_siparis_miktar"],
  "operator": "multiply",
  "decimal_places": 2,
  "auto_calculate": true
}
```

**Örnek 2: Özel İfade**
```json
{
  "rule_name": "hesapla_kdv_dahil",
  "target_id": "COL_siparis_kdv_dahil",
  "operands": [],
  "operator": "custom",
  "expression": "({COL_siparis_toplam} * 1.20)",
  "decimal_places": 2,
  "auto_calculate": true
}
```

### 3. ConditionalRule Modeli

```python
class ConditionalRule(models.Model):
    rule_name = models.CharField(unique=True)
    condition_id = models.CharField()                 # Kontrol edilecek ID
    condition_type = models.CharField()               # Koşul tipi (equals, greater, etc.)
    condition_value = models.CharField()              # Karşılaştırma değeri
    custom_condition = models.TextField()             # Özel koşul
    then_action_mapping = models.ForeignKey(ActionMapping)
    else_action_mapping = models.ForeignKey(ActionMapping)
    then_action_config = models.JSONField()
    else_action_config = models.JSONField()
    is_active = models.BooleanField(default=True)
```

**Örnek:**
```json
{
  "rule_name": "kontrol_stok",
  "condition_id": "COL_urun_stok",
  "condition_type": "greater",
  "condition_value": "0",
  "then_action_config": {
    "action_type": "show",
    "target_id": "BTN_siparis_olustur"
  },
  "else_action_config": {
    "action_type": "hide",
    "target_id": "BTN_siparis_olustur"
  }
}
```

### 4. ActionLog & ErrorLog

Tüm işlemler ve hatalar otomatik olarak loglanır:

```python
# İşlem logu
ActionLog.objects.create(
    user=request.user,
    source_id="BTN_siparis_kaydet",
    target_id="COL_siparis_toplam",
    action_type="calculate",
    input_data={...},
    output_data={...},
    execution_time_ms=45,
    success=True
)

# Hata logu
ErrorLog.objects.create(
    user=request.user,
    severity="error",
    source_id="BTN_siparis_kaydet",
    error_message="Hesaplama hatası: Bölme sıfıra yapılamaz",
    error_type="ZeroDivisionError",
    stack_trace="...",
    request_data={...}
)
```

---

## 🌐 API Kullanımı

### 1. Action Mapping CRUD

**Liste:** `GET /api/metadata/action-mappings/`
```bash
# Kaynak ID'ye göre filtrele
GET /api/metadata/action-mappings/?source_id=BTN_siparis_kaydet

# Hedef ID'ye göre filtrele
GET /api/metadata/action-mappings/?target_id=COL_siparis_toplam

# Aksiyon tipine göre filtrele
GET /api/metadata/action-mappings/?action_type=calculate
```

**Oluştur:** `POST /api/metadata/action-mappings/`
```json
{
  "source_id": "COL_siparis_fiyat",
  "source_event": "change",
  "target_id": "COL_siparis_toplam",
  "action_type": "calculate",
  "action_config": {
    "calculation_rule": "hesapla_siparis_toplam"
  },
  "order": 1
}
```

**Güncelle:** `PUT /api/metadata/action-mappings/{id}/`

**Sil:** `DELETE /api/metadata/action-mappings/{id}/`

### 2. Event Tetikleme

**Ana Endpoint:** `POST /api/metadata/action-mappings/trigger/`

```json
{
  "source_id": "BTN_siparis_kaydet",
  "event_type": "click",
  "input_data": {
    "row_id": 123,
    "user_data": {...}
  },
  "context_data": {
    "COL_siparis_fiyat": 100,
    "COL_siparis_miktar": 5,
    "COL_siparis_kdv_oran": 0.20
  }
}
```

**Yanıt:**
```json
{
  "success": true,
  "count": 3,
  "results": [
    {
      "mapping_id": 1,
      "source_id": "BTN_siparis_kaydet",
      "target_id": "COL_siparis_toplam",
      "action_type": "calculate",
      "success": true,
      "output_data": {
        "target_id": "COL_siparis_toplam",
        "value": 500
      }
    },
    {
      "mapping_id": 2,
      "source_id": "BTN_siparis_kaydet",
      "target_id": "COL_siparis_kdv_dahil",
      "action_type": "calculate",
      "success": true,
      "output_data": {
        "target_id": "COL_siparis_kdv_dahil",
        "value": 600
      }
    }
  ]
}
```

### 3. Calculation Rules

**Hesaplama Kuralı Çalıştırma:**
`POST /api/metadata/calculation-rules/{id}/execute/`

```json
{
  "context_data": {
    "COL_siparis_fiyat": 100,
    "COL_siparis_miktar": 5
  }
}
```

**Yanıt:**
```json
{
  "success": true,
  "result": 500,
  "target_id": "COL_siparis_toplam"
}
```

### 4. Conditional Rules

**Koşul Değerlendirme:**
`POST /api/metadata/conditional-rules/{id}/evaluate/`

```json
{
  "context_data": {
    "COL_urun_stok": 15
  }
}
```

**Yanıt:**
```json
{
  "success": true,
  "condition_met": true,
  "rule_name": "kontrol_stok"
}
```

### 5. Logs

**Action Logs:**
`GET /api/metadata/action-logs/?source_id=BTN_siparis_kaydet&limit=50`

**Error Logs:**
`GET /api/metadata/error-logs/?severity=error&is_resolved=false`

**Hata Çözme:**
`POST /api/metadata/error-logs/{id}/resolve/`
```json
{
  "notes": "Stok kontrol fonksiyonu düzeltildi"
}
```

---

## 📝 Örnekler

### Örnek 1: Otomatik Fiyat Hesaplama

**Senaryo:** Sipariş formunda fiyat ve miktar girildiğinde toplam otomatik hesaplansın

#### 1. Hesaplama Kuralı Oluştur

```json
POST /api/metadata/calculation-rules/
{
  "rule_name": "hesapla_siparis_toplam",
  "target_id": "COL_siparis_toplam",
  "operands": ["COL_siparis_fiyat", "COL_siparis_miktar"],
  "operator": "multiply",
  "decimal_places": 2,
  "auto_calculate": true
}
```

#### 2. Action Mapping Oluştur (Fiyat Değişince)

```json
POST /api/metadata/action-mappings/
{
  "source_id": "COL_siparis_fiyat",
  "source_event": "change",
  "target_id": "COL_siparis_toplam",
  "action_type": "calculate",
  "action_config": {
    "calculation_rule": "hesapla_siparis_toplam"
  }
}
```

#### 3. Action Mapping Oluştur (Miktar Değişince)

```json
POST /api/metadata/action-mappings/
{
  "source_id": "COL_siparis_miktar",
  "source_event": "change",
  "target_id": "COL_siparis_toplam",
  "action_type": "calculate",
  "action_config": {
    "calculation_rule": "hesapla_siparis_toplam"
  }
}
```

**Sonuç:** Fiyat veya miktar değiştiğinde toplam otomatik hesaplanır!

---

### Örnek 2: Koşullu Buton Gösterme

**Senaryo:** Stok 0'dan büyükse "Sipariş Oluştur" butonu gösterilsin

#### 1. Conditional Rule Oluştur

```json
POST /api/metadata/conditional-rules/
{
  "rule_name": "kontrol_stok_durumu",
  "condition_id": "COL_urun_stok",
  "condition_type": "greater",
  "condition_value": "0",
  "then_action_config": {
    "action_type": "show",
    "target_id": "BTN_siparis_olustur"
  },
  "else_action_config": {
    "action_type": "hide",
    "target_id": "BTN_siparis_olustur"
  }
}
```

#### 2. Action Mapping Oluştur

```json
POST /api/metadata/action-mappings/
{
  "source_id": "COL_urun_stok",
  "source_event": "change",
  "target_id": "BTN_siparis_olustur",
  "action_type": "conditional",
  "action_config": {
    "conditional_rule": "kontrol_stok_durumu"
  }
}
```

**Sonuç:** Stok değiştiğinde buton görünürlüğü otomatik ayarlanır!

---

### Örnek 3: KDV Hesaplama (Özel İfade)

**Senaryo:** Toplam + %20 KDV = KDV Dahil Fiyat

```json
POST /api/metadata/calculation-rules/
{
  "rule_name": "hesapla_kdv_dahil",
  "target_id": "COL_siparis_kdv_dahil",
  "operands": [],
  "operator": "custom",
  "expression": "({COL_siparis_toplam} * 1.20)",
  "decimal_places": 2,
  "auto_calculate": true
}
```

```json
POST /api/metadata/action-mappings/
{
  "source_id": "COL_siparis_toplam",
  "source_event": "change",
  "target_id": "COL_siparis_kdv_dahil",
  "action_type": "calculate",
  "action_config": {
    "calculation_rule": "hesapla_kdv_dahil"
  }
}
```

---

### Örnek 4: Python Fonksiyon Tetikleme

**Senaryo:** Kaydet butonuna basılınca özel bir Python fonksiyonu çalışsın

```json
POST /api/metadata/action-mappings/
{
  "source_id": "BTN_siparis_kaydet",
  "source_event": "click",
  "target_id": "COL_siparis_onay_kodu",
  "action_type": "trigger_function",
  "action_config": {
    "function_name": "generate_siparis_onay_kodu"
  }
}
```

**kolonentegrasyonlari.py:**
```python
def generate_siparis_onay_kodu(row_id, request_data, db_alias='default'):
    import random
    import string

    onay_kodu = ''.join(random.choices(string.ascii_uppercase + string.digits, k=8))

    return {
        'status': 'success',
        'data': {
            'onay_kodu': onay_kodu
        }
    }
```

---

## ⚠️ Hata Yönetimi

### Kullanıcı Hataları

Kullanıcılar sadece basit hata mesajları görür:

```json
GET /api/metadata/error-logs/

Response (Normal User):
[
  {
    "id": 1,
    "severity": "error",
    "error_message": "Hesaplama yapılamadı. Lütfen tüm alanları doldurun.",
    "created_at": "2025-01-23T10:30:00Z"
  }
]
```

### Admin Hataları

Adminler tam hata detaylarını görür:

```json
Response (Admin/Staff):
[
  {
    "id": 1,
    "user": 5,
    "username": "ahmet",
    "severity": "error",
    "page_id": "siparis_formu",
    "source_id": "BTN_siparis_kaydet",
    "error_message": "Hesaplama yapılamadı. Lütfen tüm alanları doldurun.",
    "error_type": "ValueError",
    "stack_trace": "Traceback (most recent call last):\n  File...",
    "request_data": {...},
    "is_resolved": false,
    "created_at": "2025-01-23T10:30:00Z"
  }
]
```

### Hata Çözme

```json
POST /api/metadata/error-logs/1/resolve/
{
  "notes": "Validasyon kuralı eklendi, tekrar oluşmamalı"
}
```

---

## 🚀 İleri Seviye Kullanım

### 1. Zincirleme Aksiyonlar

Bir aksiyon birden fazla hedefe tetiklenebilir:

```
BTN_siparis_kaydet (click)
  → COL_siparis_toplam (calculate)
  → COL_siparis_kdv (calculate)
  → COL_siparis_kdv_dahil (calculate)
  → DLG_siparis_onay (open)
```

Her aksiyon için ayrı ActionMapping oluşturun ve `order` field'ını kullanarak sıralamayı belirleyin.

### 2. Debounce Kullanımı

Hızlı tekrarlayan eventleri kontrol altına almak için:

```json
{
  "source_id": "COL_siparis_fiyat",
  "source_event": "change",
  "target_id": "COL_siparis_toplam",
  "action_type": "calculate",
  "debounce_ms": 500
}
```

Bu, kullanıcı yazmayı bitirdikten 500ms sonra hesaplama yapar.

### 3. Karmaşık Koşullar

Özel Python ifadeleri kullanabilirsiniz:

```json
{
  "condition_type": "custom",
  "custom_condition": "({COL_stok} > 10) and ({COL_fiyat} < 1000)"
}
```

### 4. Dinamik Hesaplamalar

Birden fazla operand ve özel formüller:

```json
{
  "operator": "custom",
  "expression": "(({COL_fiyat} * {COL_miktar}) - {COL_indirim}) * (1 + {KDV_ORAN})"
}
```

---

## 📊 Performans İpuçları

1. **Auto Calculate**: Sadece gerekli hesaplamalar için `auto_calculate=True` yapın
2. **Debounce**: Input alanları için 300-500ms debounce kullanın
3. **Index**: Source_id ve target_id index'lidir, filtreleme hızlıdır
4. **Limit Logs**: Log sorgulamalarında `limit` parametresi kullanın

---

## 🎓 Özet

Bu reaktif sistem ile:

✅ Frontend kod değişikliği **gerekmez**
✅ Tüm mantık veritabanında **yapılandırılır**
✅ ID tabanlı **eşleştirme** ile ilişkiler kurulur
✅ Otomatik **hesaplamalar** ve **koşullar**
✅ Detaylı **loglama** ve **hata yönetimi**
✅ Kullanıcı ve admin için **farklı görünümler**

**Sonuç:** Tamamen dinamik, reaktif ve yönetilebilir bir uygulama motoru!
