# 🆔 UI ID Sistemi - Kurulum Tamamlandı

## ✅ Yapılan İşlemler

### 1. Backend Değişiklikleri

#### Models (/backend/apps/metadata/models.py)
- ✅ `ColumnMetadata` modeline `ui_id` alanı eklendi
- ✅ `ColumnMetadata` modeline `input_field_id` alanı eklendi (manuel giriş için)
- ✅ `ButtonMetadata` modeline `ui_id` alanı eklendi

```python
# ColumnMetadata
ui_id = models.CharField(
    max_length=100,
    unique=True,
    blank=True,
    null=True,
    verbose_name=_("UI ID"),
    help_text=_("Unique ID for connecting UI elements (auto-generated)")
)

input_field_id = models.CharField(
    max_length=100,
    blank=True,
    verbose_name=_("Input Field ID"),
    help_text=_("For manual input: which input field to get data from")
)

# ButtonMetadata
ui_id = models.CharField(
    max_length=100,
    unique=True,
    blank=True,
    null=True,
    verbose_name=_("UI ID"),
    help_text=_("Unique ID for connecting UI elements (auto-generated)")
)
```

#### Signals (/backend/apps/metadata/signals.py)
- ✅ `generate_column_ids` signal güncellendi - hem `ui_id` hem `integration_id` otomatik oluşturuluyor
- ✅ `generate_button_ui_id` signal eklendi - butonlar için `ui_id` otomatik oluşturuluyor

**Format:**
- Kolonlar: `COL_{table_name}_{column_name}`
- Butonlar: `BTN_{table_name}_{button_name}`
- Çakışma durumunda: `COL_test_column_a3f4b8` (6 haneli random suffix)

#### Serializers (/backend/apps/metadata/serializers.py)
- ✅ `ColumnMetadataSerializer`'a `ui_id` ve `input_field_id` alanları eklendi
- ✅ `ButtonMetadataSerializer`'a `ui_id` alanı eklendi

#### Migration
- ✅ Migration 0006 oluşturuldu ve başarıyla çalıştırıldı
- ✅ Mevcut kayıtlar için `ui_id = null` (yeni kayıtlar için otomatik oluşacak)

---

### 2. Frontend Değişiklikleri

#### 3 Aşamalı Sayfa Oluşturma Sihirbazı
✅ **CreateTableWizard.tsx** - Tamamen yeni component oluşturuldu

**Aşamalar:**
1. **Sayfa Bilgileri**: Tablo metadata (isim, icon, açıklama, vb.)
2. **Buton Ayarları**: Genel butonları ekleme
3. **Sütun Ayarları**: Sütunları entegrasyon ayarları ile ekleme

**Entegrasyon Ayarları:**
- **Manuel Giriş**: `input_field_id` - Hangi input alanından veri alacak
- **Otomatik Fonksiyon**: `source_function` + `refresh_interval` (saniye)
- **Salt Okunur**: `source_function`

#### Settings Page Entegrasyonu
✅ **SettingsPage.tsx** güncellendi
- `CreateTableForm` yerine `CreateTableWizard` kullanılıyor
- "Yeni Tablo" butonu artık 3 aşamalı sihirbazı açıyor

#### Sütun Listesi
✅ **ColumnList.tsx** güncellendi
- ✅ "Sıra" kolonu → "Entegrasyon" kolonu olarak değiştirildi
- ✅ Entegrasyon tipi görsel gösterge ile gösteriliyor:
  - 📝 Manuel
  - ⚙️ Otomatik
  - 🌐 Salt Okunur
  - 🔍 Dinamik
- ✅ `ui_id` gösteriliyor (mor renk: `UI: COL_test_column`)
- ✅ `integration_id` gösteriliyor (mavi renk: `INT: column_external_readonly`)

#### Buton Listesi
✅ **ButtonList.tsx** güncellendi
- ✅ Buton detaylarında `ui_id` gösteriliyor
- ✅ Mor renk ile vurgulanıyor: `BTN_test_button`

---

## 🧪 Test Sonuçları

### UI ID Otomatik Oluşturma Testi

**Test 1: Kolon Oluşturma**
```bash
curl -X POST http://localhost:8000/api/metadata/columns/ \
  -d '{
    "table": 1,
    "column_name": "test_ui_id_column",
    "data_source": "external_readonly",
    "source_function": "get_iot_temperature_with_integration_id"
  }'
```

**Sonuç:**
```json
{
  "id": 16,
  "ui_id": "COL_test_test_ui_id_column",
  "integration_id": "test_ui_id_column_external_readonly",
  ...
}
```
✅ **Başarılı** - Hem ui_id hem integration_id otomatik oluşturuldu!

---

**Test 2: Buton Oluşturma**
```bash
curl -X POST http://localhost:8000/api/metadata/buttons/ \
  -d '{
    "table": 1,
    "button_name": "test_ui_id_button",
    "display_text": "Test Button",
    "button_type": "row"
  }'
```

**Sonuç:**
```json
{
  "id": 8,
  "ui_id": "BTN_test_test_ui_id_button",
  ...
}
```
✅ **Başarılı** - ui_id otomatik oluşturuldu!

---

**Test 3: Veritabanı Doğrulama**
```sql
SELECT id, column_name, ui_id, integration_id
FROM column_metadata
WHERE ui_id IS NOT NULL;
```

**Sonuç:**
```
17|test_signal_output|COL_test_test_signal_output|test_signal_output_auto_func
16|test_ui_id_column|COL_test_test_ui_id_column|test_ui_id_column_external_readonly
```
✅ **Başarılı** - Veritabanında doğru şekilde saklanıyor!

---

## 📋 Kullanım Kılavuzu

### Yeni Sayfa Oluşturma (3 Aşamalı Sihirbaz)

1. **Settings → Tablolar sekmesine git**
2. **"Yeni Tablo" butonuna tıkla**
3. **Aşama 1: Sayfa Bilgileri**
   - Tablo adı, görünüm adı, icon, vb. doldur
   - "İleri" butonuna tıkla
4. **Aşama 2: Buton Ayarları**
   - İstersen genel buton ekle
   - "İleri" butonuna tıkla
5. **Aşama 3: Sütun Ayarları**
   - Sütunları ekle
   - Her sütun için entegrasyon ayarlarını doldur:
     - **Manuel**: Hangi input field'dan veri alacak → `input_field_id`
     - **Otomatik**: Fonksiyon adı + yenileme süresi (saniye)
     - **Salt Okunur**: Fonksiyon adı
   - "Tamamla" butonuna tıkla

### UI ID'leri Görüntüleme

**Sütun Listesinde:**
- Settings → Sütunlar
- "Entegrasyon" kolonunda:
  - Mor kutu: `UI: COL_table_column` (ui_id)
  - Mavi kutu: `INT: column_external_readonly` (integration_id)

**Buton Listesinde:**
- Settings → Butonlar
- Buton kartında "UI ID" satırında:
  - Mor kutu: `BTN_table_button`

### Input Field'ları Birbirine Bağlama

1. Manuel sütun oluştururken `input_field_id` alanına bağlanacak input'un ui_id'sini yaz
2. Örnek:
   - Kolon 1: `ui_id = "COL_siparis_miktar"`
   - Kolon 2: `data_source = "manual"`, `input_field_id = "COL_siparis_miktar"`
   - → Kolon 2, Kolon 1'in değerini alır

---

## 🎯 Özet

| Özellik | Durum | Açıklama |
|---------|-------|----------|
| **ui_id Otomasyonu** | ✅ | Kolonlar ve butonlar için otomatik oluşuyor |
| **integration_id Otomasyonu** | ✅ | Non-manual kolonlar için otomatik oluşuyor |
| **3 Aşamalı Sihirbaz** | ✅ | Sayfa → Buton → Sütun akışı |
| **input_field_id** | ✅ | Manuel kolonlar için input bağlantısı |
| **Entegrasyon Ayarları** | ✅ | Wizard'da her kolon için ayarlanabiliyor |
| **UI ID Görünürlüğü** | ✅ | Sütun ve buton listelerinde görünüyor |
| **Unique Constraint** | ✅ | Çakışma durumunda suffix ekleniyor |

---

## 🔗 İlgili Dosyalar

### Backend
- `/backend/apps/metadata/models.py` - ui_id ve input_field_id alanları
- `/backend/apps/metadata/signals.py` - Otomatik ID oluşturma
- `/backend/apps/metadata/serializers.py` - API fields
- `/backend/apps/metadata/migrations/0006_*.py` - Migration

### Frontend
- `/frontend/src/components/settings/CreateTableWizard.tsx` - 3 aşamalı sihirbaz (YENİ)
- `/frontend/src/components/settings/ColumnList.tsx` - ui_id gösterimi
- `/frontend/src/components/settings/ButtonList.tsx` - ui_id gösterimi
- `/frontend/src/pages/SettingsPage.tsx` - Wizard entegrasyonu

### Dokümantasyon
- `/backend/INTEGRATION_ID_SYSTEM.md` - integration_id sistemi rehberi
- `/backend/UI_ID_SYSTEM.md` - bu dosya

---

✅ **Sistem kullanıma hazır!**

Artık sütunlar ve butonlar arasında ui_id ile bağlantı kurabilir, 3 aşamalı sihirbaz ile hızlıca sayfa oluşturabilirsiniz.
