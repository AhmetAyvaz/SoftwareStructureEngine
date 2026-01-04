# 🌍 Universal Functions - Tüm Tablolarda Çalışan Fonksiyonlar

## 🎉 YENİ: METADATA-DRIVEN UNIVERSAL FONKSİYONLAR

Artık **her tabloda çalışabilen** evrensel fonksiyonlar var! Tek bir fonksiyon, metadata sayesinde tüm tablolarda otomatik çalışır.

---

## 📋 MEVCUT UNIVERSAL FONKSİYONLAR

### 1️⃣ **universal_update** - Herhangi Bir Alanı Güncelle

**Ne yapar:** Herhangi bir tabloda herhangi bir alanı günceller

**Kullanım:**
```
Buton Adı: guncelle
Fonksiyon: universal_update
Parametreler: field=status, value=approved
```

**Örnek Senaryolar:**
- Status güncelle
- Fiyat değiştir
- Stok güncelle
- Email değiştir

**Buton Ekleme:**
```
+ Buton Ekle:
  Buton Adı: status_approved
  Görünen Metin: ✅ Onayla
  Fonksiyon: universal_update
  Buton Tipi: Satır Butonu
  Stil: Yeşil
```

**⚠️ Not:** Bu fonksiyon dinamik parametreler gerektirir. Şu an statik kullanım için `universal_approve` kullanın.

---

### 2️⃣ **universal_delete** - Satır Sil (Hard Delete)

**Ne yapar:** Satırı veritabanından **kalıcı olarak** siler

**UYARI:** ⚠️ Bu işlem GERİ ALINAMAZ! Soft delete için `universal_archive` kullanın.

**Kullanım:**
```
Buton Adı: sil
Fonksiyon: universal_delete
Onay İste: ✓
Onay Mesajı: Bu kaydı kalıcı olarak silmek istediğinizden emin misiniz?
```

**Buton Ekleme:**
```
+ Buton Ekle:
  Buton Adı: hard_delete
  Görünen Metin: 🗑️ Sil
  Fonksiyon: universal_delete
  Buton Tipi: Satır Butonu
  Stil: Kırmızı (Danger)
  Onay İste: ✓
  İkon: 🗑️
```

**Örnek Kullanım:**
- Test verilerini temizleme
- Yanlış kayıtları silme
- Mükerrer kayıtları temizleme

---

### 3️⃣ **universal_archive** - Arşivle (Soft Delete)

**Ne yapar:** Satırı `is_archived=1` yaparak arşivler (geri getirilebilir)

**Gereksinim:** Tabloda `is_archived` veya `archived` kolonu olmalı

**Kullanım:**
```
Buton Adı: arsivle
Fonksiyon: universal_archive
```

**Buton Ekleme:**
```
+ Buton Ekle:
  Buton Adı: archive
  Görünen Metin: 📦 Arşivle
  Fonksiyon: universal_archive
  Buton Tipi: Satır Butonu
  Stil: Warning (Sarı)
  İkon: 📦
```

**Kullanım Senaryoları:**
- Eski siparişleri arşivle
- Pasif müşterileri arşivle
- Tamamlanan projeleri arşivle

**Geri Getirme:**
```sql
UPDATE tablename SET is_archived = 0 WHERE id = X;
```

---

### 4️⃣ **universal_email** - Email Gönder

**Ne yapar:** Kayıt için email gönderir

**Kullanım:**
```
Buton Adı: email_gonder
Fonksiyon: universal_email
```

**Buton Ekleme:**
```
+ Buton Ekle:
  Buton Adı: send_email
  Görünen Metin: 📧 Email Gönder
  Fonksiyon: universal_email
  Buton Tipi: Satır Butonu
  Stil: Info (Cyan)
  İkon: 📧
```

**Özellikler:**
- ✅ Tabloda `email` kolonu varsa otomatik bulur
- ✅ Yoksa parametreden alır
- ✅ Özel subject belirtebilirsiniz

**Email Kolonu Gereksinimleri:**
- Kolon adı: `email`, `customer_email`, `user_email` vb.
- Veya params ile email belirt

---

### 5️⃣ **pdf_olustur** - Satır PDF'i

**Ne yapar:** Tek satır için profesyonel PDF oluşturur

**Kullanım:**
```
Buton Adı: pdf
Fonksiyon: pdf_olustur
```

**Buton Ekleme:**
```
+ Buton Ekle:
  Buton Adı: pdf_download
  Görünen Metin: 📄 PDF İndir
  Fonksiyon: pdf_olustur
  Buton Tipi: Satır Butonu
  Stil: Mavi (Primary)
  İkon: 📄
```

**Özellikler:**
- ✅ Metadata-driven (her tabloda çalışır)
- ✅ ReportLab ile profesyonel görünüm
- ✅ Otomatik formatlama (tarih, boolean, sayı)
- ✅ Base64 transfer → Otomatik indirme

**PDF İçeriği:**
```
{Tablo Adı} - Detay Rapor
Oluşturulma: 20.12.2024 18:45

+------------------+---------------------------+
| ID               | 1                         |
| Müşteri          | Acme Corp                 |
| Tutar            | 1,250.50 TL               |
| Tarih            | 20.12.2024                |
+------------------+---------------------------+
```

---

### 6️⃣ **universal_excel** - Satır Excel'i

**Ne yapar:** Tek satır için Excel oluşturur (PDF'in Excel versiyonu)

**Kullanım:**
```
Buton Adı: excel
Fonksiyon: universal_excel
```

**Buton Ekleme:**
```
+ Buton Ekle:
  Buton Adı: excel_download
  Görünen Metin: 📊 Excel İndir
  Fonksiyon: universal_excel
  Buton Tipi: Satır Butonu
  Stil: Yeşil (Success)
  İkon: 📊
```

**Özellikler:**
- ✅ openpyxl ile profesyonel Excel
- ✅ Başlık + tarih satırları
- ✅ Mavi başlıklar, beyaz değerler
- ✅ Otomatik kolon genişliği
- ✅ Base64 transfer → Otomatik indirme

---

### 7️⃣ **universal_copy_row** - Satır Kopyala

**Ne yapar:** Satırı ID hariç tüm verileriyle kopyalar

**Kullanım:**
```
Buton Adı: kopyala
Fonksiyon: universal_copy_row
```

**Buton Ekleme:**
```
+ Buton Ekle:
  Buton Adı: copy_row
  Görünen Metin: 📋 Kopyala
  Fonksiyon: universal_copy_row
  Buton Tipi: Satır Butonu
  Stil: Info (Cyan)
  İkon: 📋
```

**Kullanım Senaryoları:**
- Şablondan yeni kayıt oluştur
- Benzer siparişleri çoğalt
- Test verileri oluştur

**Sonuç:**
```
Kayıt kopyalandı (Yeni ID: 456)
```

---

### 8️⃣ **universal_toggle_status** - Status Toggle

**Ne yapar:** Status'ü aktif ↔ pasif arasında değiştirir

**Kullanım:**
```
Buton Adı: toggle
Fonksiyon: universal_toggle_status
```

**Buton Ekleme:**
```
+ Buton Ekle:
  Buton Adı: toggle_status
  Görünen Metin: 🔄 Aktif/Pasif
  Fonksiyon: universal_toggle_status
  Buton Tipi: Satır Butonu
  Stil: Warning (Sarı)
  İkon: 🔄
  Görünürlük: row.status == 'active' || row.status == 'inactive'
```

**Varsayılan Değerler:**
- Status Field: `status`
- Active Value: `active`
- Inactive Value: `inactive`

**Kullanım Senaryoları:**
- Müşteriyi aktif/pasif yap
- Ürünü satışa aç/kapa
- Kullanıcıyı etkinleştir/devre dışı bırak

---

### 9️⃣ **universal_approve** - Onayla

**Ne yapar:** Kaydı onaylar (status = approved)

**Kullanım:**
```
Buton Adı: onayla
Fonksiyon: universal_approve
```

**Buton Ekleme:**
```
+ Buton Ekle:
  Buton Adı: approve
  Görünen Metin: ✅ Onayla
  Fonksiyon: universal_approve
  Buton Tipi: Satır Butonu
  Stil: Yeşil (Success)
  İkon: ✅
  Görünürlük: row.status == 'pending'
```

**Otomatik Alanlar (varsa):**
- `status` → `'approved'`
- `approved_at` → Şimdiki zaman
- `approved_by` → Giriş yapan kullanıcı ID

---

### 🔟 **universal_reject** - Reddet

**Ne yapar:** Kaydı reddeder (status = rejected)

**Kullanım:**
```
Buton Adı: reddet
Fonksiyon: universal_reject
```

**Buton Ekleme:**
```
+ Buton Ekle:
  Buton Adı: reject
  Görünen Metin: ❌ Reddet
  Fonksiyon: universal_reject
  Buton Tipi: Satır Butonu
  Stil: Kırmızı (Danger)
  İkon: ❌
  Görünürlük: row.status == 'pending'
  Onay İste: ✓
```

**Otomatik Alanlar (varsa):**
- `status` → `'rejected'`
- `rejected_at` → Şimdiki zaman
- `rejected_by` → Giriş yapan kullanıcı ID
- `rejection_reason` → Parametreden alınır

---

## 🎯 ÖRNEK KULLANIM SENARYOLARI

### Senaryo 1: Tam Özellikli Sipariş Yönetimi

**Tablo:** `orders`

**Butonlar:**
1. ✅ Onayla (`universal_approve`) - Pending siparişlerde
2. ❌ Reddet (`universal_reject`) - Pending siparişlerde
3. 📄 PDF İndir (`pdf_olustur`) - Tüm siparişlerde
4. 📧 Müşteriye Email (`universal_email`) - Approved siparişlerde
5. 🗑️ Sil (`universal_delete`) - Cancelled siparişlerde

**Sonuç:** Kod yazmadan tam sipariş yönetimi!

---

### Senaryo 2: Müşteri Yönetimi

**Tablo:** `customers`

**Butonlar:**
1. 🔄 Aktif/Pasif (`universal_toggle_status`)
2. 📧 Email Gönder (`universal_email`)
3. 📄 Müşteri Raporu (`pdf_olustur`)
4. 📋 Kopyala (`universal_copy_row`) - Şablon müşteri
5. 📦 Arşivle (`universal_archive`) - Eski müşteriler

---

### Senaryo 3: Ürün Kataloğu

**Tablo:** `products`

**Butonlar:**
1. 🔄 Satışa Aç/Kapat (`universal_toggle_status`)
2. 📊 Ürün Bilgileri Excel (`universal_excel`)
3. 📋 Ürün Kopyala (`universal_copy_row`)
4. 📦 Arşivle (`universal_archive`) - Eski ürünler

---

## 📊 FONKSİYON KARŞILAŞTIRMA

| Fonksiyon | Her Tabloda Çalışır? | Geri Alınabilir? | Parametre Gerekir? |
|-----------|---------------------|------------------|-------------------|
| universal_delete | ✅ | ❌ | ❌ |
| universal_archive | ✅ | ✅ | ❌ |
| universal_approve | ✅ | ✅ | ❌ |
| universal_reject | ✅ | ✅ | ⚠️ (reason opsiyonel) |
| universal_email | ✅ | - | ⚠️ (email field opsiyonel) |
| pdf_olustur | ✅ | - | ❌ |
| universal_excel | ✅ | - | ❌ |
| universal_copy_row | ✅ | ✅ | ❌ |
| universal_toggle_status | ✅ | ✅ | ⚠️ (varsayılan değerler var) |
| universal_update | ✅ | ✅ | ✅ (field, value) |

---

## 🔧 ADVANCED: PARAMETRELERLE KULLANIM

### universal_update ile Dinamik Güncelleme

**Gelecek Özellik:** Buton ekleme dialogunda parametreler belirtebileceksiniz.

**Örnek:**
```json
{
  "params": {
    "field": "discount",
    "value": 10
  }
}
```

Şimdilik statik fonksiyonlar kullanın veya özel fonksiyon yazın.

---

## 💡 BEST PRACTICES

### 1. Onay Mesajları Kullanın

✅ **İyi:**
```
Fonksiyon: universal_delete
Onay İste: ✓
Onay Mesajı: Bu kaydı kalıcı olarak silmek istediğinizden emin misiniz? Bu işlem geri alınamaz!
```

❌ **Kötü:**
```
Fonksiyon: universal_delete
Onay İste: ❌
```

### 2. Görünürlük Koşulları Kullanın

✅ **İyi:**
```
Fonksiyon: universal_approve
Görünürlük: row.status == 'pending'
```

❌ **Kötü:**
```
Fonksiyon: universal_approve
Görünürlük: (boş - her zaman görünür)
```

### 3. Doğru İkonlar Seçin

✅ **İyi:**
- Onayla: ✅
- Reddet: ❌
- Sil: 🗑️
- Email: 📧
- PDF: 📄

❌ **Kötü:**
- Onayla: 🎉
- Reddet: 😊
- Sil: 🌟

### 4. Anlamlı Buton İsimleri

✅ **İyi:**
```
approve_order
reject_with_reason
delete_permanently
```

❌ **Kötü:**
```
btn1
action
do_it
```

---

## 🚨 SORUN GİDERME

### Fonksiyon Çalışmıyor?

**Kontrol 1:** Fonksiyon adı doğru mu?
```python
# ozelbutonolustur.py'de kontrol edin
def universal_approve(...):  # Bu isim tam olarak buton fonksiyonunda olmalı
```

**Kontrol 2:** Backend console hata veriyor mu?
```bash
tail -f /tmp/claude/tasks/b7ac0bf.output
```

**Kontrol 3:** Gerekli kolonlar var mı?
```sql
-- Örnek: universal_archive için
PRAGMA table_info(tablename);
-- 'is_archived' veya 'archived' kolonu olmalı
```

### Arşivleme Çalışmıyor?

**Sebep:** Tabloda `is_archived` kolonu yok

**Çözüm:**
```sql
ALTER TABLE tablename ADD COLUMN is_archived INTEGER DEFAULT 0;
```

### Email Gönderilmiyor?

**Sebep:** Email kolonu bulunamıyor

**Çözüm 1:** Tabloda `email` kolonu ekleyin
**Çözüm 2:** Params ile email belirtin (gelecek özellik)

---

## 📈 İSTATİSTİKLER

### Kod Tasarrufu

**Eski Yöntem:**
```python
def approve_order(...):
    # 50 satır kod
def approve_invoice(...):
    # 50 satır kod
def approve_customer(...):
    # 50 satır kod
# Toplam: 150 satır kod, 3 fonksiyon
```

**Yeni Yöntem:**
```python
def universal_approve(...):
    # 35 satır kod
# Toplam: 35 satır kod, 1 fonksiyon
# 3 tablo için kullanılır!
```

**Tasarruf:** %77 daha az kod! 🎉

---

## 🎓 SONUÇ

Artık:
- ✅ 10 universal fonksiyon
- ✅ Her tabloda çalışır
- ✅ Metadata-driven
- ✅ Kod yazmaya gerek yok
- ✅ Tek tıkla buton ekle

**Kullanmaya başlayın!** 🚀

---

## 📚 KAYNAKLAR

- `ozelbutonolustur.py` - Tüm universal fonksiyonlar burada
- `INLINE_BUTTON_MANAGEMENT.md` - Buton ekleme rehberi
- `PDF_BUTTON_TEST.md` - PDF fonksiyonu detayları
- `SAYFA_SISTEMI_REHBER.md` - Sayfa sistemi genel bakış
