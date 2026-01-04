# 🎯 Inline Button Management & Export Features

## 🎉 YENİ ÖZELLİKLER

### ✅ 1. Sayfa Üzerinde Buton Ekleme/Silme
Artık Admin panele gitmeden, direkt sayfa üzerinde buton ekleyip silebilirsiniz!

#### Buton Ekleme:
1. Herhangi bir tabloya gidin
2. "İşlemler" kolonunda **+ (Plus)** ikonuna tıklayın
3. Açılan formda buton bilgilerini doldurun:
   - **Buton Adı**: Teknik isim (örn: `onay_ver`)
   - **Görünen Metin**: Kullanıcının göreceği metin (örn: `Onayla`)
   - **Fonksiyon Adı**: `ozelbutonolustur.py`'deki fonksiyon (örn: `onay_ver_fonksiyon`)
   - **Buton Tipi**: Satır butonu / Global buton
   - **Buton Stili**: Renk seçimi (Mavi, Yeşil, Kırmızı, vb.)
   - **İkon**: Opsiyonel emoji (örn: `✅`)
   - **Onay İste**: Checkbox (aktifse kullanıcıya onay sorar)
   - **Görünürlük Koşulu**: Opsiyonel Python ifadesi (örn: `row.status == 'pending'`)
4. **Oluştur** butonuna tıklayın
5. ✅ Buton anında tüm satırlarda görünür!

#### Buton Silme:
1. Herhangi bir tabloya gidin
2. Bir butonun üzerine **mouse ile gelin** (hover)
3. Sağ üst köşede kırmızı **X** ikonu belirir
4. **X** ikonuna tıklayın
5. Onay verin
6. ✅ Buton anında silinir!

### ✅ 2. PDF & Excel Export (Tüm Tablolarda Aktif)
Artık her tabloda **PDF** ve **Excel** export butonları varsayılan olarak açık!

#### Nasıl Kullanılır:
1. Herhangi bir tabloya gidin
2. "İşlemler" kolonunda:
   - **📄 (FileText)** ikonu → PDF indir
   - **⬇️ (Download)** ikonu → Excel indir
3. Tıklayın
4. Dosya otomatik olarak indirilir!

#### Özellikler:
- **Filtreleme desteği**: Tabloda aktif filtreler PDF/Excel'e uygulanır
- **Otomatik formatlama**: Tarih, sayı, boolean değerler düzgün formatlanır
- **Görünür kolonlar**: Sadece tabloda görünür olan kolonlar export edilir
- **Türkçe karakter desteği**: Tüm Türkçe karakterler doğru şekilde export edilir
- **Dosya adı**: `{tablo_adi}_{tarih}.pdf/xlsx` formatında

---

## 🎨 KULLANICI ARAYÜZÜ

### İşlemler Kolonu (Actions Column):

```
+--------------------------------------------------+
| İşlemler                                         |
| [+] [📄] [⬇️] [⚙️]  [Buton1] [Buton2] [Buton3] |
+--------------------------------------------------+
 ↑    ↑    ↑    ↑       ↑
 │    │    │    │       └─ Satır butonları (hover → X ikonu)
 │    │    │    └─ Görünüm ayarları
 │    │    └─ Excel export
 │    └─ PDF export
 └─ Buton ekle (modal açar)
```

### Buton Ekleme Modalı:

```
╔═══════════════════════════════════════════╗
║  Yeni Buton Ekle                      [X] ║
╠═══════════════════════════════════════════╣
║                                           ║
║  Buton Adı (Teknik) *                    ║
║  [ornek_buton__________________]          ║
║                                           ║
║  Görünen Metin *                         ║
║  [Örnek Buton__________________]          ║
║                                           ║
║  Fonksiyon Adı *                         ║
║  [ornek_fonksiyon______________]          ║
║  ozelbutonolustur.py içindeki fonksiyon   ║
║                                           ║
║  Buton Tipi: [Satır Butonu ▼]            ║
║  Buton Stili: [Mavi (Primary) ▼]         ║
║  İkon: [📄_________________]              ║
║                                           ║
║  [✓] Onay İste                           ║
║  Onay Mesajı: [Emin misiniz?____]        ║
║                                           ║
║  Görünürlük Koşulu:                      ║
║  [row.status == 'pending'_____]          ║
║                                           ║
║  [ Oluştur ]  [ İptal ]                  ║
╚═══════════════════════════════════════════╝
```

---

## 📝 ÖRNEK SENARYOLAR

### Senaryo 1: "Onayla" Butonu Ekleme

**İhtiyaç:** Bekleyen siparişlerde "Onayla" butonu

**Adımlar:**
1. `/table/orders` sayfasına git
2. İşlemler kolonunda **+** ikonuna tıkla
3. Form doldur:
   ```
   Buton Adı: siparis_onayla
   Görünen Metin: ✅ Onayla
   Fonksiyon Adı: siparis_onayla
   Buton Tipi: Satır Butonu
   Buton Stili: Yeşil (Success)
   Onay İste: ✓
   Onay Mesajı: Siparişi onaylamak istediğinizden emin misiniz?
   Görünürlük Koşulu: row.status == 'pending'
   ```
4. **Oluştur** tıkla
5. Artık sadece `status='pending'` olan satırlarda "✅ Onayla" butonu görünür!

**Backend (ozelbutonolustur.py):**
```python
def siparis_onayla(row_id, request_data, db_alias='default'):
    from django.db import connections

    with connections[db_alias].cursor() as cursor:
        cursor.execute(
            "UPDATE orders SET status = 'approved', approved_at = NOW() WHERE id = %s",
            [row_id]
        )

    return {
        'status': 'success',
        'message': 'Sipariş onaylandı!'
    }
```

### Senaryo 2: Gereksiz Butonu Silme

**İhtiyaç:** "Test Butonu" artık gereksiz, silinmeli

**Adımlar:**
1. Tabloya git
2. "Test Butonu"nun üzerine mouse'u getir (hover)
3. Sağ üst köşede kırmızı **X** ikonu belirdi
4. **X** tıkla
5. Onay ver
6. ✅ Buton tüm satırlardan anında silindi!

### Senaryo 3: Fatura PDF Export

**İhtiyaç:** Aylık faturaları PDF olarak indirmek

**Adımlar:**
1. `/table/invoices` sayfasına git
2. Tarih filtresini ayarla: `created_at >= 2024-12-01`
3. İşlemler kolonunda **📄 (PDF)** ikonuna tıkla
4. `invoices_2024-12-20.pdf` otomatik indirilir
5. PDF'de sadece filtrelenmiş kayıtlar var!

### Senaryo 4: Müşteri Listesi Excel Export

**İhtiyaç:** Tüm müşteri listesini Excel'e aktarmak

**Adımlar:**
1. `/table/customers` sayfasına git
2. İşlemler kolonunda **⬇️ (Excel)** ikonuna tıkla
3. `customers_2024-12-20.xlsx` otomatik indirilir
4. Excel'de renkli başlık, frozen panel, alternating rows var!

---

## 🔧 TEKNİK DETAYLAR

### API Endpoints (Yeni)

#### Buton Yönetimi:
```bash
# Buton oluştur
POST /api/metadata/buttons/
{
  "table": 1,
  "button_name": "onay_ver",
  "display_text": "Onayla",
  "button_type": "row",
  "button_style": "success",
  "function_name": "onay_ver_fonksiyon",
  "requires_confirmation": true,
  "confirmation_message": "Emin misiniz?",
  "show_condition": "row.status == 'pending'"
}

# Buton sil
DELETE /api/metadata/buttons/{button_id}/

# Tablo butonlarını listele
GET /api/metadata/buttons/?table={table_id}
```

#### Export:
```bash
# PDF export
POST /api/metadata/tables/{table_name}/export_pdf/
{
  "filters": {
    "status": "active",
    "created_at__gte": "2024-01-01"
  }
}

# Excel export
POST /api/metadata/tables/{table_name}/export_excel/
{
  "filters": {
    "customer_type": "VIP"
  }
}
```

### Frontend Değişiklikleri

**DynamicTable.tsx:**
- ✅ `AddButtonModal` komponenti eklendi
- ✅ `RowActionButton` komponenti güncellendi (X ikonu + hover state)
- ✅ `handleExport` fonksiyonu implement edildi
- ✅ Plus (+) butonu eklendi (İşlemler kolonunda)
- ✅ Export butonları aktif (PDF, Excel)

**api.ts:**
- ✅ `createButton()` eklendi
- ✅ `deleteButton()` eklendi
- ✅ `exportTableToPdf()` endpoint güncellendi
- ✅ `exportTableToExcel()` endpoint güncellendi

### Backend (Zaten Mevcut)

**export.py:**
- ✅ `export_table_to_pdf()` - ReportLab ile PDF oluşturma
- ✅ `export_table_to_excel()` - openpyxl ile Excel oluşturma
- ✅ `format_cell_value_for_export()` - Veri formatlama

**views.py:**
- ✅ `TableMetadataViewSet.export_pdf()` action
- ✅ `TableMetadataViewSet.export_excel()` action
- ✅ `ButtonMetadataViewSet` - Full CRUD

---

## 🎯 AVANTAJLAR

### Kullanıcı Perspektifi:
✅ **Hız:** Admin panele gitmeden anında buton ekle/sil
✅ **Kolay:** Formu doldur → Oluştur → Bitti!
✅ **Görsel:** Buton rengi, icon direkt seçilebilir
✅ **Güvenli:** Onay mesajları ile yanlış silmeleri önle
✅ **Export:** Tek tıkla PDF/Excel indir

### Developer Perspektifi:
✅ **Temiz kod:** Modal components, reusable
✅ **Type-safe:** TypeScript ile tam tip güvenliği
✅ **Performans:** Optimistic updates, cache invalidation
✅ **Animations:** Framer Motion ile smooth transitions
✅ **Scalable:** Kolay genişletilebilir yapı

---

## 🚨 ÖNEMLI NOTLAR

### Buton Silme Güvenliği:
⚠️ **Buton silme işlemi GERİ ALINAMAZ!**
- Silmeden önce onay soruluyor
- Buton metadata'sı siliniyor
- Buton fonksiyonu (`ozelbutonolustur.py`) SİLİNMİYOR (güvenlik için)
- Tüm sayfalarda ilgili buton anında kaldırılıyor

### Export Limitleri:
⚠️ **Büyük tablolarda:**
- PDF: Max ~1000 satır (sayfa boyutu nedeniyle)
- Excel: Max ~100,000 satır (bellek nedeniyle)
- Daha fazlası için pagination veya server-side export gerekli

### Fonksiyon Uyumu:
⚠️ **Buton ekleme sırasında:**
- Fonksiyon adı `ozelbutonolustur.py`'de MUTLAKA olmalı
- Yoksa buton tıklanınca hata verir
- Fonksiyon imzası şöyle olmalı:
  ```python
  def fonksiyon_adi(row_id, request_data, db_alias='default'):
      # İşlemler...
      return {'status': 'success', 'message': '...'}
  ```

---

## 📚 SONUÇ

Artık:
✅ Sayfa üzerinde buton ekleyip silebilirsiniz
✅ PDF ve Excel export her tabloda aktif
✅ Tek tıkla dosya indirebilirsiniz
✅ Admin panele gerek kalmadan buton yönetimi yapabilirsiniz

**Keyifli kullanımlar!** 🎉
