# 📝 Dialog Düzenleme ve Alan İlişkilendirme Kılavuzu

## 🎯 Amaç
Dialog düzenlerken mevcut alanları görüntülemek, yeni alanlar eklemek ve bu alanları veritabanı kolonlarıyla ilişkilendirmek.

---

## 📋 Adım Adım Kullanım

### 1️⃣ Dialog Düzenleme Modunu Aç

**Yol:**
```
Settings → Dialog List → İlgili Dialog'un "Düzenle" (Edit) ikonuna tıkla
```

**Ne Görürsün:**
- ✅ Dialog adı ve başlık (dolu)
- ✅ Mevcut alanlar listesi (eğer varsa)
- ✅ "Tablo Kolonuyla Eşleştirme" seçeneği
- ✅ "Alan Ekle" butonu

---

### 2️⃣ Mevcut Alanları Görüntüleme

Dialog düzenleme modunda açıldığında:

**Özel Alanlar Görünecek:**
```
┌─────────────────────────────────────────┐
│ Integration ID: FLD_MUSTERI_ADI         │
│                                          │
│ Alan Adı: musteri_adi                   │
│ Etiket: Müşteri Adı                     │
│ Tip: text                               │
│ ☑ Zorunlu                               │
│                                          │
│ 🔗 Tablo Kolonuyla Eşleştir            │
│   (Checkbox işaretliyse)                │
│   ✅ Bu alan "name" kolonunu günceller │
└─────────────────────────────────────────┘
```

**Tablo Bazlı Alanlar Görünecek:**
- Seçili kolonların listesi (checkbox'lar işaretli)

---

### 3️⃣ Hedef Tablo Seçimi (İlişkilendirme İçin)

**Nerede:** "Tablo Kolonuyla Eşleştirme" başlıklı mavi-mor gradient kutu

**Nasıl:**
```
┌──────────────────────────────────────────────┐
│ 📊 Tablo Kolonuyla Eşleştirme               │
│                                              │
│ [Dropdown: Hedef tablo seçin...]            │
│   ├─ Customers (TBL_CUSTOMERS)              │
│   ├─ Products (TBL_PRODUCTS)                │
│   └─ Orders (TBL_ORDERS)                    │
│                                              │
│ ✅ Tablo seçildi! Artık alanları           │
│    kolonlarla eşleştirebilirsiniz           │
└──────────────────────────────────────────────┘
```

**Adımlar:**
1. Dropdown'a tıkla
2. Hedef tabloyu seç (örn: `Customers`)
3. ✅ Yeşil onay mesajı görünecek
4. Artık kolonlar yüklendi, alan ekleyebilirsin!

---

### 4️⃣ Yeni Alan Ekleme

**Buton:** "Alan Ekle" (mavi buton, sağ üstte)

**Tıkladığında:**
```
┌─────────────────────────────────────────┐
│ Integration ID: FLD_DIALOG_FIELD_2      │
│                                          │
│ Alan Adı: field_2                       │
│ Etiket: Yeni Alan 2                     │
│ Tip: [text ▼]                           │
│ ☐ Zorunlu                               │
│                                          │
│ ─────────────────────────────────────   │
│ ☐ 🔗 Tablo Kolonuyla Eşleştir          │
│   (Tablo seçiliyse aktif olur)          │
└─────────────────────────────────────────┘
```

**Alan Düzenle:**
1. Alan Adı değiştir (örn: `telefon`)
2. Etiket değiştir (örn: `Telefon Numarası`)
3. Tip seç (örn: `tel`)
4. Zorunlu mu? ☑

**Integration ID Otomatik Güncellenir:**
- Alan adı: `telefon` → Integration ID: `FLD_DIALOG_TELEFON`

---

### 5️⃣ Alan ile Kolon İlişkilendirme

**Gereksinimler:**
- ✅ Hedef tablo seçilmiş olmalı
- ✅ Alan oluşturulmuş olmalı

**Adımlar:**

1. **"Tablo Kolonuyla Eşleştir" Checkbox'ını İşaretle**
   ```
   ☑ 🔗 Tablo Kolonuyla Eşleştir
   ```

2. **Mavi Kutu Açılır:**
   ```
   ┌─────────────────────────────────────┐
   │ Hedef Kolon:                        │
   │ [Dropdown: Kolon seçin...]          │
   │   ├─ Müşteri Adı (name)            │
   │   ├─ Email (email)                 │
   │   └─ Telefon (phone)               │
   │                                     │
   │ 👆 Yukarıdan hedef kolonu seçin    │
   └─────────────────────────────────────┘
   ```

3. **Kolon Seç (örn: `phone`)**
   ```
   ┌─────────────────────────────────────┐
   │ Hedef Kolon:                        │
   │ [Telefon (phone) ▼]                │
   │                                     │
   │ ✅ Bu alan phone kolonunu          │
   │    güncelleyecek                    │
   └─────────────────────────────────────┘
   ```

4. **Kaydet!**

---

## ✨ Örnek: Müşteri Dialog'u Düzenleme

### Başlangıç Durumu:
- Dialog: `musteri_bilgi_formu`
- Mevcut Alan: `musteri_adi` (name kolonuyla eşleşmiş)

### İstenen:
- Yeni alan ekle: `telefon`
- Bu alanı `phone` kolonuyla eşleştir

### Adımlar:

1. **Dialog Düzenle:**
   - Settings → Dialog List
   - "musteri_bilgi_formu" → Edit (✏️)

2. **Mevcut Alan Görünüyor:**
   ```
   ✅ musteri_adi
      └─ name kolonuyla eşleşmiş
   ```

3. **Tablo Seç (eğer seçili değilse):**
   - "Tablo Kolonuyla Eşleştirme" → `Customers` seç
   - ✅ Yeşil onay mesajı

4. **Yeni Alan Ekle:**
   - "Alan Ekle" butonuna tıkla
   - Alan Adı: `telefon`
   - Etiket: `Telefon Numarası`
   - Tip: `tel`
   - ☑ Zorunlu

5. **İlişkilendir:**
   - ☑ "Tablo Kolonuyla Eşleştir"
   - Hedef Kolon: `phone` seç
   - ✅ Yeşil onay: "Bu alan phone kolonunu güncelleyecek"

6. **Kaydet:**
   - "Dialog Güncelle" butonuna bas
   - ✅ "Dialog başarıyla güncellendi!"

---

## 🎨 Görsel İpuçları

### Renkler ve Anlamları:

| Renk | Anlam |
|------|-------|
| 🟦 Mavi-Mor Gradient | Tablo seçimi (önemli alan) |
| 🟦 Mavi Kutu | Column mapping aktif |
| 🟩 Yeşil | Başarılı / Onaylanmış |
| 🟨 Sarı | Yükleniyor / Bekliyor |
| ⬜ Gri | Devre dışı |

### İkonlar:

| İkon | Anlam |
|------|-------|
| 🔗 | İlişkilendirme |
| ✅ | Başarılı |
| ⏳ | Yükleniyor |
| 💡 | İpucu |
| 👆 | Yukarı bak / Seç |
| 📋 | Tablo |

---

## ❓ Sık Sorulan Sorular

### S: Dialog düzenlerken mevcut alanlar görünmüyor!
**C:** Bu düzeltildi! Eğer hala görmüyorsan:
1. Sayfayı yenile (F5)
2. Browser console'da hata var mı kontrol et
3. Backend'in çalıştığından emin ol

### S: "Tablo Kolonuyla Eşleştir" checkbox'ı devre dışı!
**C:** Önce hedef tablo seçmelisin:
1. "Tablo Kolonuyla Eşleştirme" kutusundan tablo seç
2. Yeşil onay mesajını bekle
3. Checkbox aktif olacak

### S: Kolon dropdown'ı boş!
**C:** İki olasılık:
1. Kolonlar yükleniyor (⏳ sarı mesaj görünüyor)
2. Seçtiğin tabloda kolon yok

### S: Güncelleme sonrası değişiklikler kayboldu!
**C:** Backend'e kaydetme başarısız olmuş olabilir:
1. Network tab'ı kontrol et (F12)
2. PUT request başarılı mı? (200 OK)
3. Response'da hata var mı?

### S: Yeni alan ekledim ama Integration ID değişmiyor!
**C:** Integration ID alan adına göre otomatik oluşur:
1. Alan adını değiştir (örn: `telefon`)
2. Integration ID otomatik güncellenir: `FLD_DIALOG_TELEFON`

---

## 🔧 Yapılan İyileştirmeler

### Backend:
✅ Dialog düzenlerken column_mapping'li alanlar için tablo otomatik seçiliyor

### Frontend:
✅ UI iyileştirmeleri:
- Gradient renkli tablo seçim kutusu
- Column mapping mavi kutu ile vurgulanıyor
- Yeşil onay mesajları
- Emoji'li görsel ipuçları
- Daha net feedback

---

## 🎯 Özet

Artık dialog düzenlerken:
1. ✅ **Mevcut alanları görebiliyorsun**
2. ✅ **Yeni alan ekleyebiliyorsun**
3. ✅ **Tablo seçip kolonlarla ilişkilendirebiliyorsun**
4. ✅ **Görsel feedback alıyorsun**

Tüm sistem çalışıyor! 🎉
