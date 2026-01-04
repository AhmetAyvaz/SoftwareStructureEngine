# 🔗 Column Mapping Yapılandırma Kılavuzu

## Sorun
Dialog'dan veri kaydedince tablo güncellenmiyor çünkü **dialog alanları tablo kolonlarıyla eşleştirilmemiş**.

---

## ✅ Çözüm: Adım Adım

### 1️⃣ Dialog'u Düzenle

**Settings → Dialog List → İlgili Dialog'un Düzenle (✏️) ikonu**

### 2️⃣ Tablo Seç (Önemli!)

Dialog'un **en üstünde** bir tablo seçici var:

```
┌─────────────────────────────────────┐
│  Alan Yapısı                        │
│  [ ] Tablo Bazlı Dialog             │
└─────────────────────────────────────┘
```

**DİKKAT:** Column mapping için bu checkbox'ı işaretlemene GEREK YOK!

Sadece aşağıda "**Tablo Seç**" dropdown'ından hedef tabloyu seç (örn: `customers`)

### 3️⃣ Her Alan İçin Column Mapping Ekle

Dialog'daki her alan için:

#### Adım 3.1: Checkbox'ı İşaretle
```
[ ] 🔗 Tablo Kolonuyla Eşleştir
```
Bu kutucuğu işaretle ↑

#### Adım 3.2: Kolon Seç
Kutucuğu işaretleyince mavi bir kutu açılır:

```
┌─────────────────────────────────────┐
│  Hedef Kolon                        │
│  [Dropdown]                         │
│    ▼ Kolon seçin...                 │
│      - id                           │
│      - name                         │
│      - email                        │
│      - phone                        │
│      - ...                          │
└─────────────────────────────────────┘
```

İlgili kolonu seç (örn: `name` alanı → `name` kolonu)

#### Adım 3.3: Doğrula
Kolon seçince yeşil onay mesajı görünmeli:

```
┌─────────────────────────────────────┐
│ ✅ Bu alan name kolonunu            │
│    güncelleyecek                    │
└─────────────────────────────────────┘
```

### 4️⃣ Tüm Alanlar İçin Tekrarla

Dialog'daki **her alan** için aynı işlemi tekrarla:
- ✅ İsim alanı → `name` kolonu
- ✅ Email alanı → `email` kolonu
- ✅ Telefon alanı → `phone` kolonu
- vb.

### 5️⃣ Kaydet

Dialog'u kaydet ve kapat.

---

## 🧪 Test Et

### 1. Tabloya Git
İlgili tablonun sayfasına git (örn: Customers)

### 2. Satır Butonuna Tıkla
Bir satırda dialog açan butona tıkla

### 3. Browser Console'u Aç (F12)
Chrome/Firefox Developer Tools → Console tab

### 4. Bir Değeri Değiştir
Dialog'da bir alanı değiştir (örn: İsim → "Test 123")

### 5. Kaydet'e Bas

### 6. Console'a Bak

**✅ Başarılı Senaryo:**
```javascript
🔍 Dialog Submit Debug: {
  tableName: "customers",
  buttonName: "edit",
  rowId: 5,
  formData: {
    name: "Test 123",
    email: "test@test.com"
  },
  columnMappings: {  // ← DOLU OLMALI!
    name: "Test 123",
    email: "test@test.com"
  }
}

✅ Backend Response: {
  success: true,
  message: "İşlem başarılı - 1 satır güncellendi"
}

🔄 Table data invalidated, refetching...
```

**❌ Hatalı Senaryo:**
```javascript
🔍 Dialog Submit Debug: {
  ...
  columnMappings: {}  // ← BOŞ! İşte sorun!
}
```

Eğer `columnMappings: {}` boş ise, column mapping yapılandırması eksik demektir!

---

## 🎯 Örnek: Customers Tablosu için Dialog

### Senaryo:
`customers` tablosunda şu kolonlar var:
- id (otomatik)
- name
- email
- phone
- address

### Dialog Konfigürasyonu:

**Tablo:** `customers` seç

**Alan 1:**
- Alan Adı: `customer_name`
- Label: "Müşteri Adı"
- Tip: Text
- ✅ Tablo Kolonuyla Eşleştir
  - Hedef Kolon: `name`

**Alan 2:**
- Alan Adı: `customer_email`
- Label: "E-posta"
- Tip: Email
- ✅ Tablo Kolonuyla Eşleştir
  - Hedef Kolon: `email`

**Alan 3:**
- Alan Adı: `customer_phone`
- Label: "Telefon"
- Tip: Tel
- ✅ Tablo Kolonuyla Eşleştir
  - Hedef Kolon: `phone`

### Sonuç:
```javascript
columnMappings: {
  name: "değer1",    // customer_name alanından
  email: "değer2",   // customer_email alanından
  phone: "değer3"    // customer_phone alanından
}
```

---

## 🚨 Sık Yapılan Hatalar

### Hata 1: Tablo Seçilmemiş
```
❌ [ ] Tablo Bazlı Dialog (kapalı)
❌ Tablo: [Seçilmemiş]
```

**Çözüm:** Tablo dropdown'ından hedef tabloyu seç

### Hata 2: Column Mapping Checkbox'ı İşaretlenmemiş
```
❌ [ ] 🔗 Tablo Kolonuyla Eşleştir (kapalı)
```

**Çözüm:** Her alan için bu kutucuğu işaretle

### Hata 3: Kolon Seçilmemiş
```
✅ [x] 🔗 Tablo Kolonuyla Eşleştir (açık)
❌ Hedef Kolon: [Kolon seçin...]  (boş)
```

**Çözüm:** Dropdown'dan uygun kolonu seç

### Hata 4: Yanlış Kolon Seçilmiş
```
❌ İsim alanı → email kolonuna eşleştirilmiş
```

**Çözüm:** Mantıksal olarak doğru eşleştir (isim → name, email → email)

---

## 🎬 Video Gibi Adımlar

```
1. Settings'e git
   ↓
2. Dialog List'e tıkla
   ↓
3. İlgili dialog'un ✏️ ikonuna tıkla
   ↓
4. "Tablo Seç" dropdown → customers seç
   ↓
5. İlk alan (örn: name):
   [x] 🔗 Tablo Kolonuyla Eşleştir
   Hedef Kolon: name
   ✅ Bu alan name kolonunu güncelleyecek
   ↓
6. İkinci alan (örn: email):
   [x] 🔗 Tablo Kolonuyla Eşleştir
   Hedef Kolon: email
   ✅ Bu alan email kolonunu güncelleyecek
   ↓
7. Kaydet
   ↓
8. Test et!
```

---

## 📋 Kontrol Listesi

Dialog düzenledikten sonra:

- [ ] Tablo seçtim mi? (dropdown'dan)
- [ ] Her alan için "🔗 Tablo Kolonuyla Eşleştir" işaretli mi?
- [ ] Her alanda "Hedef Kolon" seçili mi?
- [ ] Yeşil "✅ Bu alan X kolonunu güncelleyecek" mesajı görünüyor mu?
- [ ] Kaydet'e bastım mı?

Hepsi ✅ ise test edebilirsin!

---

## 🔧 Backend'de Ne Oluyor?

### Column Mapping Boş İse:
```python
# views.py satır 442
if column_mappings and row_id:  # ← False (boş dict)
    # UPDATE çalışmaz ❌
```

Backend sadece `{"success": True, "message": "İşlem başarılı"}` döner ama hiçbir şey güncellenmez!

### Column Mapping Dolu İse:
```python
# views.py satır 442-456
if column_mappings and row_id:  # ← True
    # UPDATE customers SET name = %s, email = %s WHERE id = %s
    cursor.execute(query, ['Test 123', 'test@test.com', 5])
    # ✅ 1 satır güncellendi
```

---

## 💡 Özet

**Sorun:** Dialog alanları tablo kolonlarıyla eşleştirilmemiş → `columnMappings: {}` boş → Backend UPDATE çalıştırmıyor

**Çözüm:**
1. Dialog'u düzenle
2. Tablo seç
3. Her alan için column mapping ekle
4. Kaydet
5. Test et

**Doğrulama:** Console'da `columnMappings: { name: "...", email: "..." }` DOLU görünmeli!
