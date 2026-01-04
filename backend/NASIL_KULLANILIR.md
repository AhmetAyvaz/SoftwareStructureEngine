# 🚀 Yeni Sayfa (Tablo) Ekleme Rehberi

## Hızlı Başlangıç (3 Adımda)

### 📋 ADIM 1: Veritabanında Tablo Oluştur

Zaten mevcut bir tablo varsa bu adımı atlayın. Yeni tablo oluşturmak için:

```bash
# SQLite kullanıyorsanız:
sqlite3 db.sqlite3 < create_sample_table.sql

# Veya Django shell ile:
python3 manage.py dbshell
# Sonra SQL komutlarını yapıştırın
```

---

### ⚙️ ADIM 2: Metadata Script'ini Özelleştir

`add_table_metadata.py` dosyasını açın ve aşağıdaki bölümleri düzenleyin:

#### A) Tablo Bilgileri
```python
TABLE_INFO = {
    'table_name': 'employees',        # ← Veritabanı tablo adı
    'display_name': 'Çalışanlar',     # ← Ekranda görünecek
    'database_alias': 'default',      # ← 'default' veya 'komplo' vb.
    'icon': '👥',                      # ← Emoji ikon
}
```

#### B) Sütunlar
```python
COLUMNS = [
    {
        'column_name': 'id',          # ← Veritabanı sütun adı
        'display_name': 'ID',         # ← Ekranda görünecek
        'data_type': 'number',        # ← string, number, date, email, vb.
        'input_type': 'number',       # ← text, select, date, checkbox, vb.
        'is_visible_in_table': True,  # ← Tabloda göster
        'is_visible_in_form': False,  # ← Formda göster
        'order': 1                    # ← Sıra numarası
    },
    # ... diğer sütunlar
]
```

#### C) Butonlar (Opsiyonel)
```python
BUTTONS = [
    {
        'button_name': 'approve',           # ← Benzersiz isim
        'display_text': 'Onayla',           # ← Buton yazısı
        'button_type': 'row',               # ← 'row', 'global', 'bulk'
        'button_style': 'success',          # ← 'primary', 'success', 'danger'
        'function_name': 'approve_employee',# ← ozelbutonolustur.py'deki fonksiyon
    }
]
```

---

### 🎯 ADIM 3: Script'i Çalıştır

```bash
cd /home/ahmetayvaz/Documents/MegaYapı/backend
python3 manage.py shell < add_table_metadata.py
```

**Çıktı örneği:**
```
============================================================
📋 TABLO METADATA OLUŞTURULUYOR...
============================================================
✅ Tablo oluşturuldu: Çalışanlar

📊 SÜTUNLAR OLUŞTURULUYOR...
   ✅ Oluşturuldu: ID (id)
   ✅ Oluşturuldu: Ad Soyad (name)
   ✅ Oluşturuldu: E-posta (email)
   ...

🎉 TAMAMLANDI!
============================================================
📊 Tablo: Çalışanlar (employees)
📂 Sütun sayısı: 7
🔘 Buton sayısı: 2
🌐 Frontend URL: http://localhost:5173/table/employees
============================================================
```

---

### ✅ ADIM 4: Tarayıcıda Görüntüle

Şu adrese gidin:
```
http://localhost:5173/table/employees
```

Sayfa otomatik oluşturulacak! 🎉

---

## 📚 Veri Tipleri Listesi

| data_type | Açıklama | Örnek |
|-----------|----------|-------|
| `string` | Metin | "Ahmet Yılmaz" |
| `number` | Sayı | 15000 |
| `boolean` | Evet/Hayır | true/false |
| `date` | Tarih | "2024-01-15" |
| `datetime` | Tarih+Saat | "2024-01-15 14:30:00" |
| `email` | E-posta | "ahmet@email.com" |
| `url` | Web adresi | "https://..." |
| `phone` | Telefon | "+90 555 123 4567" |
| `json` | JSON veri | {"key": "value"} |

## 🎨 Input Tipleri Listesi

| input_type | Görünüm | Ne zaman kullan? |
|-----------|---------|------------------|
| `text` | Tek satır metin kutusu | Ad, başlık, kısa metinler |
| `textarea` | Çok satırlı metin | Açıklama, not, uzun metinler |
| `number` | Sayı girişi | Fiyat, miktar, yaş |
| `email` | E-posta girişi | E-posta adresi |
| `password` | Şifre girişi | Şifre alanları |
| `date` | Tarih seçici | Doğum tarihi, işe giriş tarihi |
| `datetime` | Tarih+saat seçici | Randevu, olay zamanı |
| `select` | Açılır liste | Departman, şehir, statü |
| `multiselect` | Çoklu seçim listesi | Yetkiler, etiketler |
| `checkbox` | Onay kutusu | Aktif mi?, Onaylı mı? |
| `radio` | Radyo butonlar | Cinsiyet, tip seçimi |
| `file` | Dosya yükleme | Döküman, PDF |
| `color` | Renk seçici | Renk kodu |
| `richtext` | Zengin metin editörü | Blog yazısı, HTML içerik |

## 🔘 Buton Tipleri

| button_type | Açıklama |
|-------------|----------|
| `row` | Her satırda gösterilir |
| `global` | Tablo üstünde tek buton |
| `bulk` | Seçili satırlar için toplu işlem |

## 🎨 Buton Stilleri

| button_style | Renk |
|--------------|------|
| `primary` | Mavi |
| `secondary` | Gri |
| `success` | Yeşil |
| `danger` | Kırmızı |
| `warning` | Sarı |
| `info` | Açık mavi |

---

## 💡 Örnekler

### Örnek 1: Ürünler Tablosu
```python
TABLE_INFO = {
    'table_name': 'products',
    'display_name': 'Ürünler',
    'database_alias': 'default',
    'icon': '📦',
}

COLUMNS = [
    {'column_name': 'id', 'display_name': 'ID', 'data_type': 'number', 'input_type': 'number', 'is_visible_in_table': True, 'is_visible_in_form': False, 'order': 1},
    {'column_name': 'name', 'display_name': 'Ürün Adı', 'data_type': 'string', 'input_type': 'text', 'is_visible_in_table': True, 'is_visible_in_form': True, 'is_required': True, 'order': 2},
    {'column_name': 'price', 'display_name': 'Fiyat', 'data_type': 'number', 'input_type': 'number', 'is_visible_in_table': True, 'is_visible_in_form': True, 'order': 3},
    {'column_name': 'stock', 'display_name': 'Stok', 'data_type': 'number', 'input_type': 'number', 'is_visible_in_table': True, 'is_visible_in_form': True, 'order': 4},
]
```

### Örnek 2: Müşteriler Tablosu
```python
TABLE_INFO = {
    'table_name': 'customers',
    'display_name': 'Müşteriler',
    'database_alias': 'default',
    'icon': '👥',
}

COLUMNS = [
    {'column_name': 'id', 'display_name': 'ID', 'data_type': 'number', 'input_type': 'number', 'is_visible_in_table': True, 'order': 1},
    {'column_name': 'company_name', 'display_name': 'Şirket Adı', 'data_type': 'string', 'input_type': 'text', 'is_required': True, 'order': 2},
    {'column_name': 'email', 'display_name': 'E-posta', 'data_type': 'email', 'input_type': 'email', 'is_required': True, 'order': 3},
    {'column_name': 'phone', 'display_name': 'Telefon', 'data_type': 'phone', 'input_type': 'text', 'order': 4},
]
```

---

## 🛠️ Sorun Giderme

### Hata: "Table employees not found"
➡️ Önce veritabanında tabloyu oluşturun (ADIM 1)

### Hata: "No module named 'decouple'"
➡️ Bağımlılıkları yükleyin:
```bash
pip3 install python-decouple
```

### Sayfa açılıyor ama veri görünmüyor
➡️ Veritabanında gerçekten veri var mı kontrol edin:
```bash
sqlite3 db.sqlite3 "SELECT * FROM employees LIMIT 5;"
```

### Sütunlar görünmüyor
➡️ `is_visible_in_table: True` olduğundan emin olun

---

## 📖 İleri Seviye

### Select (Dropdown) için Seçenekler
```python
{
    'column_name': 'status',
    'display_name': 'Durum',
    'input_type': 'select',
    'options': [
        {'value': 'active', 'label': 'Aktif'},
        {'value': 'inactive', 'label': 'Pasif'},
        {'value': 'pending', 'label': 'Beklemede'}
    ],
}
```

### Validasyon (Regex)
```python
{
    'column_name': 'tax_id',
    'display_name': 'Vergi No',
    'validation_regex': r'^\d{10}$',  # 10 haneli sayı
}
```

### Min/Max Değerler
```python
{
    'column_name': 'age',
    'display_name': 'Yaş',
    'data_type': 'number',
    'min_value': 18,
    'max_value': 65,
}
```

---

## ✅ Sonuç

Bu yöntemle:
- ✅ Django admin'e giriş yapmadan
- ✅ Kod yazmadan
- ✅ Sadece bir Python script'i çalıştırarak

Yeni sayfalar oluşturabilirsiniz!

**Frontend otomatik olarak:**
- 📊 Tablo görünümü oluşturur
- 📝 Form oluşturur
- 🔘 Butonları ekler
- 📄 PDF/Excel export sağlar
