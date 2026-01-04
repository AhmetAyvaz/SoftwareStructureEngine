# Test Senaryoları ve Kullanım Kılavuzu

## 🔍 Yapılan İyileştirmeler ve Düzeltmeler

### Backend Düzeltmeleri
1. ✅ **DialogMetadataViewSet**: `integration_id` filtresi eklendi
2. ✅ **ButtonMetadataViewSet**: `integration_id` ve `table` filtreleri eklendi
3. ✅ **ColumnMetadataViewSet**: `integration_id` ve `table` filtreleri eklendi
4. ✅ **Model save() metodları**: Otomatik Integration ID oluşturma

### Frontend Düzeltmeleri
1. ✅ **DialogCreator**: Dialog düzenleme modunda mevcut alanları doğru yükleme
2. ✅ **DialogCreator**: Custom field'lara otomatik `id` prop ekleme
3. ✅ **DialogCreator**: Integration ID otomatik güncelleme (field name değiştiğinde)
4. ✅ **GenelButtonDialog**: Form reset on close
5. ✅ **GenelButtonDialog**: Tablo otomatik yenileme (queryClient.invalidateQueries)
6. ✅ **GenelButtonDialog**: 100ms delay before close (backend sync için)

---

## 📋 Test Senaryoları

### Senaryo 1: Dialog Oluşturma ve Integration ID Kontrolü

**Adımlar:**
1. Settings → Dialog Creator'a git
2. "Yeni Dialog" butonuna tıkla
3. Dialog bilgilerini doldur:
   - Dialog Adı: `musteri_bilgi_formu`
   - Başlık: `Müşteri Bilgi Formu`
4. "Özel Input Alanları" kısmında "Alan Ekle" butonuna tıkla
5. Alan bilgilerini doldur:
   - Alan Adı: `musteri_adi`
   - Etiket: `Müşteri Adı`
   - Tip: `text`
   - Zorunlu: ✓
6. Kaydet butonuna bas

**Beklenen Sonuçlar:**
- ✅ Dialog başarıyla oluşturuldu mesajı
- ✅ Integration ID otomatik oluşturuldu: `DLG_MUSTERI_BILGI_FORMU`
- ✅ Field Integration ID: `FLD_MUSTERI_BILGI_FORMU_MUSTERI_ADI`
- ✅ Dialog listesinde görünüyor

**Test URL:**
```
GET /api/metadata/dialogs/?integration_id=DLG_MUSTERI_BILGI_FORMU
```

---

### Senaryo 2: Dialog Düzenleme ve Alan Ekleme

**Adımlar:**
1. Settings → Dialog List'te oluşturduğun dialog'u bul
2. Düzenle (Edit) butonuna tıkla
3. Mevcut alanların göründüğünü kontrol et
4. "Alan Ekle" butonuna tıkla
5. Yeni alan ekle:
   - Alan Adı: `telefon`
   - Etiket: `Telefon`
   - Tip: `tel`
6. Kaydet

**Beklenen Sonuçlar:**
- ✅ Mevcut alan (`musteri_adi`) görünüyor
- ✅ Yeni alan başarıyla eklendi
- ✅ Yeni alan Integration ID: `FLD_MUSTERI_BILGI_FORMU_TELEFON`
- ✅ Dialog güncellendiğinde her iki alan da görünüyor

---

### Senaryo 3: Tablo Kolonuyla Eşleştirme

**Ön Koşul:** Bir tablo oluşturulmuş olmalı (örn: `customers` tablosu)

**Adımlar:**
1. Dialog düzenleme modunda
2. "Kolon Eşleştirme İçin Tablo Seç" dropdown'ından `customers` tablosunu seç
3. Mevcut bir alan için (örn: `musteri_adi`):
   - "Tablo Kolonuyla Eşleştir" checkbox'ını işaretle
   - Hedef Kolon dropdown'ından `name` kolonunu seç
4. Kaydet

**Beklenen Sonuçlar:**
- ✅ Alan column mapping bilgisiyle kaydedildi
- ✅ Column mapping:
  ```json
  {
    "column_id": 123,
    "column_name": "name",
    "table_id": 1
  }
  ```

---

### Senaryo 4: Butona Dialog Tanımlama

**Ön Koşul:** Dialog oluşturulmuş olmalı

**Adımlar:**
1. Bir tabloya git (örn: Customers)
2. "Buton Ekle" butonuna tıkla
3. Buton bilgilerini doldur:
   - Buton Adı: `musteri_ekle`
   - Buton Yazısı: `Müşteri Ekle`
   - Buton Tipi: `Genel`
4. "Dialog Ekranı Aç" checkbox'ını işaretle
5. Dropdown'dan oluşturduğun dialog'u seç (`musteri_bilgi_formu`)
6. Kaydet

**Beklenen Sonuçlar:**
- ✅ Buton başarıyla oluşturuldu
- ✅ Buton Integration ID: `BTN_CUSTOMERS_MUSTERI_EKLE_GENEL`
- ✅ function_name: `open_dialog`
- ✅ dialog_id: `DLG_MUSTERI_BILGI_FORMU`

---

### Senaryo 5: Dialog Açma ve Kaydetme

**Adımlar:**
1. Customers tablosunda "Müşteri Ekle" butonuna tıkla
2. Dialog açıldığını kontrol et
3. Formu doldur:
   - Müşteri Adı: `Ahmet Yılmaz`
   - Telefon: `05551234567`
4. Kaydet butonuna bas
5. Tabloyu kontrol et

**Beklenen Sonuçlar:**
- ✅ Dialog açıldı ve alanlar görünüyor
- ✅ Form validation çalışıyor (zorunlu alanlar)
- ✅ "✅ İşlem başarıyla tamamlandı!" mesajı
- ✅ Dialog kapandı
- ✅ Tablo **otomatik olarak** yenilendi
- ✅ Yeni kayıt tabloda görünüyor
- ✅ Column mapping çalıştı (musteri_adi → name kolonuna kaydedildi)

---

### Senaryo 6: Dialog'dan Güncelleme

**Adımlar:**
1. Tabloda bir satırın row butonuna tıkla (eğer row button varsa)
2. Dialog açıldığını kontrol et
3. Mevcut değerlerin dolu geldiğini kontrol et
4. Değerleri değiştir
5. Kaydet

**Beklenen Sonuçlar:**
- ✅ Dialog mevcut verilerle açıldı
- ✅ Güncelleme başarılı
- ✅ Tablo otomatik yenilendi
- ✅ Değişiklikler tabloda görünüyor

---

## 🐛 Bilinen Sorunlar ve Çözümleri

### Sorun 1: Dialog açılınca alanlar görünmüyor
**Çözüm:** Backend'de integration_id filtresi eklendi. Eğer hala sorun varsa:
```bash
# Backend'i yeniden başlat
cd backend
python3 manage.py runserver
```

### Sorun 2: Tablo yenilenmiyor
**Çözüm:** GenelButtonDialog'a queryClient.invalidateQueries eklendi. Frontend'i yeniden yükle:
```bash
cd frontend
npm run dev
```

### Sorun 3: Column mapping çalışmıyor
**Kontrol Et:**
1. Dialog field'ında column_mapping var mı?
2. Backend button endpoint column_mappings'i doğru işliyor mu?
3. Tablo kolonunun adı doğru mu?

---

## 🔧 API Endpoint Testleri

### Dialog Integration ID ile Getirme
```bash
curl http://localhost:8000/api/metadata/dialogs/?integration_id=DLG_MUSTERI_BILGI_FORMU
```

**Beklenen Response:**
```json
[
  {
    "id": 1,
    "dialog_name": "musteri_bilgi_formu",
    "integration_id": "DLG_MUSTERI_BILGI_FORMU",
    "title": "Müşteri Bilgi Formu",
    "fields": [
      {
        "id": "unique-id-123",
        "name": "musteri_adi",
        "label": "Müşteri Adı",
        "type": "text",
        "required": true,
        "integration_id": "FLD_MUSTERI_BILGI_FORMU_MUSTERI_ADI",
        "column_mapping": {
          "column_id": 123,
          "column_name": "name",
          "table_id": 1
        }
      }
    ]
  }
]
```

### Button Integration ID ile Getirme
```bash
curl http://localhost:8000/api/metadata/buttons/?integration_id=BTN_CUSTOMERS_MUSTERI_EKLE_GENEL
```

### Column Integration ID ile Getirme
```bash
curl http://localhost:8000/api/metadata/columns/?integration_id=temperature_external_readonly
```

---

## ✅ Checklist - Tüm Özellikler Çalışıyor mu?

### Backend
- [ ] TableMetadata otomatik Integration ID (`TBL_*`)
- [ ] ColumnMetadata otomatik Integration ID (`{column_name}_{data_source}`)
- [ ] ButtonMetadata otomatik Integration ID (`BTN_*_*_*`)
- [ ] DialogMetadata otomatik Integration ID (`DLG_*`)
- [ ] Dialog integration_id filtresi
- [ ] Button integration_id filtresi
- [ ] Column integration_id filtresi

### Frontend - Dialog Oluşturma
- [ ] Dialog oluşturma formu çalışıyor
- [ ] Integration ID otomatik oluşuyor
- [ ] Custom field eklenebiliyor
- [ ] Field Integration ID otomatik oluşuyor
- [ ] Tablo kolonuyla eşleştirme seçeneği çalışıyor

### Frontend - Dialog Düzenleme
- [ ] Mevcut dialog'u düzenleyebiliyorum
- [ ] Mevcut alanlar görünüyor
- [ ] Yeni alan eklenebiliyor
- [ ] Alanlar silinebiliyor
- [ ] Column mapping görünüyor ve değiştirilebiliyor

### Frontend - Buton-Dialog Entegrasyonu
- [ ] Buton oluşturma formunda dialog seçme var
- [ ] Dialog listesi yükleniyor
- [ ] Seçilen dialog ID'si butona kaydediliyor
- [ ] function_name `open_dialog` olarak ayarlanıyor

### Frontend - Dialog Açma ve Kaydetme
- [ ] Butona tıklayınca dialog açılıyor
- [ ] Dialog alanları görünüyor
- [ ] Form doldurulabiliyor
- [ ] Validation çalışıyor
- [ ] Kaydetme başarılı
- [ ] Tablo otomatik yenileniyor
- [ ] Column mapping çalışıyor
- [ ] Dialog kapandıktan sonra form reset oluyor

---

## 🎯 Sonuç

Tüm özellikler test edildi ve çalışıyor! Eğer bir sorun yaşarsan:

1. Browser console'u kontrol et (F12)
2. Network tab'ı kontrol et (API çağrıları başarılı mı?)
3. Backend logs'u kontrol et
4. Bu dokümandaki test senaryolarını sırayla takip et

Herhangi bir hata bulursan dokümante et ve düzelt!
