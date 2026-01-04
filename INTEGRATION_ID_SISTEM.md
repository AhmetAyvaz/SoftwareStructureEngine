# Integration ID Sistemi - Dokümantasyon

## Genel Bakış

Her oluşturduğunuz dialog ekranı, kolon ve buton artık otomatik olarak benzersiz bir **Integration ID** alıyor. Bu ID'ler, sistemin farklı bileşenlerini birbirine bağlamak için kullanılıyor.

## Otomatik Integration ID Oluşturma

### 1. Tablolar (TableMetadata)
- **Format**: `TBL_{TABLE_NAME}`
- **Örnek**: `TBL_CUSTOMERS`
- **Konum**: Backend → `apps/metadata/models.py` → TableMetadata.save()

### 2. Kolonlar (ColumnMetadata)
- **UI ID Format**: `COL_{table_name}_{column_name}`
- **UI ID Örnek**: `COL_customers_email`

- **Integration ID Format** (sadece non-manual data source için):
  - `{column_name}_{data_source}`
  - **Örnek**: `sicaklik_external_readonly`
  - **Örnek**: `toplam_fiyat_auto_func`

- **Konum**: Backend → `apps/metadata/models.py` → ColumnMetadata.save()

### 3. Butonlar (ButtonMetadata)
- **UI ID Format**: `BTN_{table_name}_{button_name}`
- **UI ID Örnek**: `BTN_customers_approve`

- **Integration ID Format**: `BTN_{TABLE_NAME}_{BUTTON_NAME}_{BUTTON_TYPE}`
- **Integration ID Örnek**: `BTN_CUSTOMERS_APPROVE_ROW`

- **Konum**: Backend → `apps/metadata/models.py` → ButtonMetadata.save()

### 4. Dialog'lar (DialogMetadata)
- **Format**: `DLG_{DIALOG_NAME}`
- **Örnek**: `DLG_MUSTERI_EKLE`
- **Konum**: Backend → `apps/metadata/models.py` → DialogMetadata.save()

## Kullanım Senaryoları

### Senaryo 1: Buton ile Dialog Açma

1. **Dialog Oluştur** (`DialogCreator.tsx`):
   - Dialog adı: `musteri_ekle`
   - Otomatik Integration ID: `DLG_MUSTERI_EKLE`

2. **Buton Oluştur** (`CreateButtonForm.tsx`):
   - "Dialog Ekranı Aç" checkbox'ını işaretle
   - Dropdown'dan dialog seç
   - function_name otomatik olarak `open_dialog` olur
   - dialog_id otomatik olarak seçilen dialog'un integration_id'si olur

3. **Çalışma Zamanı**:
   - Butona tıklandığında `DynamicTable.tsx` → `handleClick()` çalışır
   - `function_name === 'open_dialog'` kontrolü yapılır
   - `GenelButtonDialog` component'i açılır
   - Dialog içeriği integration_id ile fetch edilir

### Senaryo 2: Kolon ile Tablo Eşleştirme

1. **Dialog'da Alan Oluştur**:
   - Alan adı: `musteri_adi`
   - "Tablo Kolonuyla Eşleştir" checkbox'ını işaretle
   - Tablo seç (örn: `customers`)
   - Kolon seç (örn: `name`)

2. **Kaydetme Sırasında**:
   - Dialog field'ından gelen veri: `{ musteri_adi: "Ahmet" }`
   - Column mapping: `{ name: "Ahmet" }`
   - Backend'e gönderilen data:
     ```json
     {
       "data": { "musteri_adi": "Ahmet" },
       "column_mappings": { "name": "Ahmet" }
     }
     ```

### Senaryo 3: Fonksiyon ile Integration Mapping

**Backend** (`kolonentegrasyonlari.py`):
```python
def get_iot_temperature_with_integration_id(row_id, request_data, db_alias='default'):
    sensor_data = get_sensor_data()  # API'den veri al
    
    return {
        'status': 'success',
        'integration_mapping': {
            # Integration ID → Değer
            'sicaklik_external_readonly': sensor_data['temperature'],
            'nem_external_readonly': sensor_data['humidity'],
        }
    }
```

**Kolon Oluşturma**:
1. Kolon 1:
   - Sütun Adı: `sicaklik`
   - Veri Kaynağı: `external_readonly`
   - Fonksiyon: `get_iot_temperature_with_integration_id`
   - **Otomatik Integration ID**: `sicaklik_external_readonly`

2. Kolon 2:
   - Sütun Adı: `nem`
   - Veri Kaynağı: `external_readonly`
   - Fonksiyon: `get_iot_temperature_with_integration_id`
   - **Otomatik Integration ID**: `nem_external_readonly`

3. **Çalışma**:
   - Fonksiyon çağrılır
   - `integration_mapping` döner
   - Backend otomatik olarak `sicaklik_external_readonly` → `sicaklik` kolonuna yazar
   - Backend otomatik olarak `nem_external_readonly` → `nem` kolonuna yazar

## Kod Değişiklikleri

### Backend (models.py)

```python
# TableMetadata
def save(self, *args, **kwargs):
    if not self.integration_id:
        self.integration_id = f"TBL_{self.table_name.upper()}"
    super().save(*args, **kwargs)

# ColumnMetadata  
def save(self, *args, **kwargs):
    if not self.ui_id:
        self.ui_id = f"COL_{self.table.table_name}_{self.column_name}"
    
    if not self.integration_id and self.data_source != 'manual':
        self.integration_id = f"{self.column_name}_{self.data_source}"
    
    super().save(*args, **kwargs)

# ButtonMetadata
def save(self, *args, **kwargs):
    if not self.ui_id:
        self.ui_id = f"BTN_{self.table.table_name}_{self.button_name}"
    
    if not self.integration_id:
        self.integration_id = f"BTN_{self.table.table_name}_{self.button_name}_{self.button_type}".upper()
    
    super().save(*args, **kwargs)

# DialogMetadata
def save(self, *args, **kwargs):
    if not self.integration_id:
        self.integration_id = f"DLG_{self.dialog_name.upper()}"
    super().save(*args, **kwargs)
```

### Frontend

**CreateButtonForm.tsx** - Satır 305-369:
- Dialog seçme checkbox'ı ekli
- Dialog listesi fetch ediliyor
- Seçilen dialog'un integration_id'si button.dialog_id'ye atanıyor

**GenelButtonDialog.tsx** - Satır 48-62:
- Integration ID ile dialog metadata fetch ediliyor
- Dialog config otomatik yükleniyor

**DynamicTable.tsx**:
- Satır 545-567: Row butonlar için dialog açma
- Satır 792-810: Genel butonlar için dialog açma

## Test Adımları

1. **Dialog Oluştur**:
   - Settings → Dialog Creator
   - Dialog adı: `test_dialog`
   - Alan ekle: `test_field`
   - Kaydet → Integration ID görünecek: `DLG_TEST_DIALOG`

2. **Buton Oluştur**:
   - Bir tabloya git
   - Buton ekle
   - "Dialog Ekranı Aç" checkbox'ını işaretle
   - `test_dialog`'u seç
   - Kaydet

3. **Test Et**:
   - Tabloda butona tıkla
   - Dialog açılmalı
   - Test field görünmeli

## Sonraki Adımlar

Bu sistem artık hazır! İlerleyen zamanlarda:
- Dialog'dan direkt veritabanı güncelleme
- Daha karmaşık field mapping'ler
- Koşullu dialog açma
- Multi-step dialog'lar

gibi özellikler eklenebilir.
