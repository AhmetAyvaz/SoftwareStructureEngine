# 🚀 MegaYapı - Metadata-Driven Dynamic Application Engine

## Kullanım Kılavuzu v1.0

---

## 📋 İçindekiler

1. [Hızlı Başlangıç](#hızlı-başlangıç)
2. [Sistem Özellikleri](#sistem-özellikleri)
3. [Yönetim Paneli](#yönetim-paneli)
4. [Sayfa Oluşturma](#sayfa-oluşturma)
5. [Buton Oluşturma](#buton-oluşturma)
6. [Örnek Uygulama](#örnek-uygulama)
7. [SSS](#sss)

---

## 🎯 Hızlı Başlangıç

### 1. Sunucuları Başlat

```bash
# Backend (Terminal 1)
cd backend
python3 manage.py runserver 0.0.0.0:8001

# Frontend (Terminal 2)
cd frontend
npm run dev
```

**Erişim URL'leri:**
- Frontend: http://localhost:5174
- Backend Admin: http://localhost:8001/admin
- API Docs: http://localhost:8001/api/

### 2. Örnek Uygulamayı Yükle

```bash
cd backend
python3 manage.py shell < create_sample_app.py
```

Bu komut şu tabloları otomatik oluşturur:
- ✅ Müşteriler (customers)
- ✅ Ürünler (products)
- ✅ Siparişler (orders)
- ✅ Faturalar (invoices)
- ✅ Çalışanlar (employees)

### 3. Uygulamayı Keşfedin

**Yönetim Paneli:**
```
http://localhost:5174/admin
```

**Örnek Sayfalar:**
```
http://localhost:5174/table/customers
http://localhost:5174/table/products
http://localhost:5174/table/orders
http://localhost:5174/table/invoices
http://localhost:5174/table/employees
```

---

## 💎 Sistem Özellikleri

### ✨ Frontend Özellikleri

#### 1. **Dinamik Tablo Görünümü**
- 🔍 Kolon başlıklarında hover ile aktif olan filtreler
- 🔄 Sıralama (tıklamayla A-Z veya Z-A)
- 👁️ Görünüm ayarları (sütunları gizle/göster)
- 📄 Sayfalama (özelleştirilebilir sayfa boyutu)
- 🎨 Framer Motion animasyonları

#### 2. **Global İşlemler**
Tablo başlığında (İşlemler kolonunun yanında):
- 📥 **PDF Export** - Tabloyu PDF'e aktar
- 📊 **Excel Export** - Tabloyu Excel'e aktar
- ⚙️ **Görünüm Ayarları** - Sütunları gizle/göster (session bazlı)

#### 3. **Satır Bazlı İşlemler**
Her satırın sonunda:
- 🔘 **Dinamik Butonlar** - Metadata'dan gelen butonlar
- 🎯 **Koşullu Görünüm** - Satır verilerine göre buton göster/gizle
- ⚡ **State-Machine** - Durum değişimine göre buton değişimi
- 🎬 **Animasyonlu Geçişler** - Framer Motion ile yumuşak geçişler

#### 4. **Özel Özellikler**
- 💾 Session-based sütun görünürlüğü (tarayıcı kapatılana kadar kalır)
- 🎨 Özelleştirilebilir buton stilleri (primary, success, danger, vb.)
- ✅ Onay diyalogları (tehlikeli işlemler için)
- 🔔 Toast bildirimleri (başarılı/hatalı işlem mesajları)

### 🔧 Backend Özellikleri

#### 1. **Metadata Engine**
- Tablo yapılarını JSON olarak tanımla
- Sütun özelliklerini metadata'dan yönet
- Buton davranışlarını merkezi olarak kontrol et

#### 2. **Multi-Database Support**
- Her firma için ayrı veritabanı
- Veya mevcut harici veritabanına bağlan
- Dynamic database routing

#### 3. **Action Dispatcher**
- Buton tıklamalarını Python fonksiyonlarına yönlendir
- Merkezi hata yönetimi
- Action logging (kim, ne zaman, ne yaptı)

#### 4. **ozelbutonolustur.py**
- Tüm özel fonksiyonlar tek dosyada
- `getattr()` ile dinamik fonksiyon çağırma
- Standart fonksiyon imzası

---

## 🎛️ Yönetim Paneli

### Erişim
```
http://localhost:5174/admin
```

### Sekmeler

#### 1️⃣ **Tablolar Sekmesi**
Tüm tabloları görüntüle ve yönet.

**Görüntülenen Bilgiler:**
- Tablo adı ve görünüm adı
- İkon
- Veritabanı alias'ı
- Sayfa başına kayıt sayısı
- Oluşturulma tarihi

**İşlemler:**
- ✏️ Düzenle
- 🗑️ Sil
- 🔗 Sayfayı Aç

#### 2️⃣ **Sütunlar Sekmesi**
Tablolara ait tüm sütunları yönet.

**Tablo Görünümü:**
| Tablo | Sütun Adı | Görünüm Adı | Tip | Tabloda | Formda | Zorunlu | Sıra |
|-------|-----------|-------------|-----|---------|--------|---------|------|
| Müşteriler | company_name | Şirket Adı | string (text) | ✓ | ✓ | * | 2 |

**Filtreler:**
- Tablo bazlı filtreleme
- Toplam sütun sayısı gösterimi

#### 3️⃣ **Butonlar Sekmesi**
Tüm butonları card görünümünde listele.

**Her Kartta:**
- Buton önizlemesi (gerçek renkler ve stil)
- Tablo adı
- Buton ID'si ve fonksiyon adı
- Buton tipi (Satır/Global/Toplu)
- Koşul (varsa)
- Onay gerekliliği

---

## 📝 Sayfa Oluşturma

### Yöntem 1: Yönetim Paneli (Önerilen)

#### Adım 1: Yönetim Paneline Git
```
http://localhost:5174/admin
```

#### Adım 2: "Yeni Tablo" Butonuna Tıkla

#### Adım 3: Formu Doldur

```
┌─────────────────────────────────────────┐
│  Yeni Tablo Oluştur                     │
├─────────────────────────────────────────┤
│                                         │
│  Tablo Adı: *                           │
│  ┌─────────────────────────────────┐   │
│  │ products                         │   │
│  └─────────────────────────────────┘   │
│  → Veritabanı tablo adı                │
│                                         │
│  Görünüm Adı: *                        │
│  ┌─────────────────────────────────┐   │
│  │ Ürünler                          │   │
│  └─────────────────────────────────┘   │
│  → Kullanıcıya gösterilecek           │
│                                         │
│  Açıklama:                             │
│  ┌─────────────────────────────────┐   │
│  │ Ürün katalog yönetimi           │   │
│  └─────────────────────────────────┘   │
│                                         │
│  Veritabanı: default ▼  İkon: 📦       │
│  Sayfa Başına: 25      Form: Dialog ▼  │
│                                         │
│  ☑ PDF Export İzin Ver                 │
│  ☑ Excel Export İzin Ver               │
│                                         │
│  [ İptal ]        [ ✓ Oluştur ]        │
└─────────────────────────────────────────┘
```

#### Adım 4: Sütunları Ekle

**"Sütunlar" sekmesine geç → "Yeni Sütun"**

```
Tablo: Ürünler ▼

Sütun Adı:    name          | Görünüm Adı:  Ürün Adı
Veri Tipi:    string ▼      | Input Tipi:   text ▼

☑ Tabloda Göster    ☑ Formda Göster    ☑ Sıralanabilir
☑ Filtrelenebilir   ☑ Zorunlu           ☐ Benzersiz

Sıra Numarası: 2
```

**Tüm sütunlar için tekrarla:**
- id (number, tabloda göster)
- name (string, zorunlu)
- sku (string, benzersiz)
- category (select, options ile)
- price (number, min_value: 0)
- stock (number)
- description (textarea, sadece formda)
- is_active (boolean, checkbox)

#### Adım 5: Butonları Ekle

**"Butonlar" sekmesine geç → "Yeni Buton"**

```
Tablo: Ürünler ▼

Buton Adı:      update_stock
Buton Yazısı:   Stok Güncelle

Buton Tipi:   Satır ▼       | Buton Stili:  Primary ▼
İkon:         📊             | Fonksiyon:    update_product_stock

Gösterim Koşulu: (opsiyonel)
┌────────────────────────────┐
│ is_active==true            │
└────────────────────────────┘

☐ Onay İste

Sıra Numarası: 1
```

#### Adım 6: Sayfayı Görüntüle

```
http://localhost:5174/table/products
```

✅ Sayfa otomatik oluşturuldu!

---

### Yöntem 2: Script ile (Hızlı Toplu Ekleme)

#### 1. `create_sample_app.py` dosyasını örnek alın

#### 2. Kendi tablonuz için düzenleyin:

```python
table_myproducts, _ = TableMetadata.objects.update_or_create(
    table_name='myproducts',
    defaults={
        'display_name': 'Benim Ürünlerim',
        'description': '...',
        'database_alias': 'default',
        'icon': '🎁',
        'default_page_size': 25,
    }
)

my_columns = [
    {'column_name': 'id', 'display_name': 'ID', ...},
    {'column_name': 'title', 'display_name': 'Başlık', ...},
    # ... diğer sütunlar
]

for col in my_columns:
    ColumnMetadata.objects.update_or_create(
        table=table_myproducts,
        column_name=col['column_name'],
        defaults=col
    )
```

#### 3. Script'i çalıştırın:

```bash
python3 manage.py shell < my_custom_script.py
```

---

## 🔘 Buton Oluşturma

### Buton Tipleri

#### 1. **Row (Satır) Butonu**
Her satırın sonunda görünür.

```python
{
    'button_name': 'approve',
    'button_type': 'row',
    'function_name': 'approve_order',
    'show_condition': 'status==pending',  # Sadece pending olanlar için göster
}
```

**Kullanım Örneği:**
- Satırı onayla
- Satırı sil
- Detayları görüntüle
- E-posta gönder

#### 2. **Global Butonu**
Tablo üstünde tek buton olarak görünür.

```python
{
    'button_name': 'add_new',
    'button_type': 'global',
    'function_name': 'create_new_record',
}
```

**Kullanım Örneği:**
- Yeni kayıt ekle
- Toplu import
- Ayarları aç

#### 3. **Bulk (Toplu) Butonu**
Seçili satırlar için işlem yapar.

```python
{
    'button_name': 'bulk_delete',
    'button_type': 'bulk',
    'function_name': 'delete_multiple_records',
}
```

**Kullanım Örneği:**
- Seçilileri sil
- Toplu onay
- Toplu e-posta gönder

### Buton Stilleri

| Stil | Renk | Ne Zaman Kullan? |
|------|------|------------------|
| `primary` | Mavi | Ana işlemler (Kaydet, Güncelle) |
| `secondary` | Gri | İkincil işlemler (İptal, Geri) |
| `success` | Yeşil | Onay işlemleri (Onayla, Başarılı) |
| `danger` | Kırmızı | Tehlikeli işlemler (Sil, İptal Et) |
| `warning` | Sarı | Uyarı işlemleri (Durdur, Askıya Al) |
| `info` | Açık Mavi | Bilgi işlemleri (Detaylar, Görüntüle) |

### Koşullu Butonlar (Show Condition)

Butonlar, satır verileri ne göre gösterilir veya gizlenir.

**Örnekler:**

```javascript
// Sadece aktif kayıtlar için göster
show_condition: "status==active"

// Sadece onaylanmamışlar için
show_condition: "is_approved==false"

// Sadece stok 10'dan az olanlar için
show_condition: "stock<10"

// Birden fazla koşul (AND)
show_condition: "status==pending&&priority==high"

// Birden fazla koşul (OR)
show_condition: "status==pending||status==review"
```

### Onay Diyaloğu

Tehlikeli işlemler için kullanıcıdan onay iste:

```python
{
    'button_name': 'delete',
    'requires_confirmation': True,
    'confirmation_message': 'Bu kaydı silmek istediğinize emin misiniz? Bu işlem geri alınamaz!',
}
```

### Fonksiyon Yazma

#### 1. `ozelbutonolustur.py` dosyasını açın

#### 2. Yeni fonksiyon ekleyin:

```python
def my_custom_function(row_id, request_data, db_alias='default'):
    """
    Kısa açıklama
    """
    from django.db import connections

    try:
        # Satır verisini al
        with connections[db_alias].cursor() as cursor:
            cursor.execute(
                "SELECT * FROM my_table WHERE id = %s",
                [row_id]
            )
            row = cursor.fetchone()

        # İşlemini yap
        # ...

        # Veritabanını güncelle
        with connections[db_alias].cursor() as cursor:
            cursor.execute(
                "UPDATE my_table SET field = %s WHERE id = %s",
                ['new_value', row_id]
            )

        # Başarılı dön
        return {
            'status': 'success',
            'message': 'İşlem başarılı!',
            'data': {'key': 'value'}  # Opsiyonel
        }

    except Exception as e:
        # Hata dön
        return {
            'status': 'error',
            'message': f'Hata: {str(e)}'
        }
```

#### 3. Butonu oluştur ve fonksiyon adını gir:

```python
{
    'function_name': 'my_custom_function',  # ← Fonksiyon adı
}
```

✅ Buton tıklandığında fonksiyon otomatik çağrılır!

---

## 🎁 Örnek Uygulama

### Yükleme

```bash
cd backend
python3 manage.py shell < create_sample_app.py
```

### Oluşturulan Tablolar

#### 1. **Müşteriler (customers)**
```
http://localhost:5174/table/customers
```

**Sütunlar:**
- Şirket Adı (zorunlu)
- Yetkili Kişi
- E-posta (zorunlu)
- Telefon
- Adres
- Şehir (dropdown)
- Durum (aktif/pasif/beklemede)
- Kayıt Tarihi

**Butonlar:**
- ✓ Aktifleştir (sadece pasif olanlar için)
- ⏸ Pasifleştir (sadece aktif olanlar için, onay ister)
- ✉ E-posta Gönder

#### 2. **Ürünler (products)**
```
http://localhost:5174/table/products
```

**Sütunlar:**
- Ürün Adı (zorunlu)
- SKU (benzersiz)
- Kategori (dropdown)
- Fiyat (₺)
- Stok
- Açıklama
- Aktif mi?

**Butonlar:**
- 📊 Stok Güncelle
- % İndirim Uygula (sadece aktif ürünler için)

#### 3. **Siparişler (orders)**
```
http://localhost:5174/table/orders
```

**Sütunlar:**
- Sipariş No
- Müşteri ID
- Sipariş Tarihi
- Durum (beklemede/işleniyor/kargoda/teslim edildi/iptal)
- Toplam Tutar (₺)
- Notlar

**Butonlar:**
- ✓ Onayla (sadece beklemede olanlar için, onay ister)
- 📦 Kargola (sadece işleniyor olanlar için)
- ✕ İptal Et (iptal edilmemişler için, onay ister)

#### 4. **Faturalar (invoices)**
```
http://localhost:5174/table/invoices
```

**Sütunlar:**
- Fatura No
- Sipariş No
- Fatura Tarihi
- Vade Tarihi
- Tutar (₺)
- KDV (₺)
- Durum (taslak/gönderildi/ödendi/vadesi geçti/iptal)

**Butonlar:**
- ✉ Gönder (sadece taslak olanlar için)
- ₺ Ödendi İşaretle (sadece gönderilmiş olanlar için)
- 📥 PDF İndir

#### 5. **Çalışanlar (employees)**
```
http://localhost:5174/table/employees
```

**Sütunlar:**
- Ad (zorunlu)
- Soyad (zorunlu)
- E-posta (benzersiz)
- Departman (dropdown)
- Pozisyon
- Maaş (₺) (sadece formda)
- İşe Giriş Tarihi
- Aktif mi?

**Butonlar:**
- ⬆ Terfi Ettir (sadece aktif olanlar için)
- 🚪 İşten Çıkar (sadece aktif olanlar için, onay ister)

---

## 🎨 UI Özellikleri Detayları

### 1. Hover Filtreleme

Kolon başlığına fare götürdüğünüzde:

```
┌─────────────────────────┐
│ Şirket Adı  ▼  🔍      │ ← Başlık
├─────────────────────────┤
│ ┌─────────────────────┐ │ ← Hover ile açılır
│ │ Filter Şirket Adı   │ │
│ │ [_____________]     │ │
│ └─────────────────────┘ │
└─────────────────────────┘
```

- Yazarken anlık filtreleme
- Enter'a basınca backend'den yeni veri çek
- Filtre aktifken 🔍 ikonu mavi olur

### 2. Sıralama

Kolon başlığına tıkladığınızda:

```
┌─────────────────────────┐
│ Fiyat (₺)  ▲           │ ← Artan sıra
└─────────────────────────┘

┌─────────────────────────┐
│ Fiyat (₺)  ▼           │ ← Azalan sıra
└─────────────────────────┘
```

### 3. Görünüm Ayarları

İşlemler kolonunun başlığındaki ⚙️ ikonu:

```
┌────────────────────────────┐
│  Görünüm Ayarları          │
├────────────────────────────┤
│  ☑ ID               👁     │
│  ☑ Şirket Adı       👁     │
│  ☑ E-posta          👁     │
│  ☐ Adres           👁‍🗨   │ ← Gizli
│  ☑ Şehir            👁     │
└────────────────────────────┘
```

- Değişiklikler anında uygulanır
- Session'da saklanır (tarayıcı kapanana kadar)
- Sayfa yenilendiğinde ayarlar korunur

### 4. State-Machine Butonları

Satırın durumuna göre butonlar değişir:

```
Durum: pending
[ ✓ Onayla ]  [ ✕ İptal Et ]

            ↓ (Onay butonuna tıkla)

Durum: processing
[ 📦 Kargola ]  [ ✕ İptal Et ]

            ↓ (Kargola butonuna tıkla)

Durum: shipped
[ ✕ İptal Et ]

            ↓ (Kargola butonuna tıkla)

Durum: delivered
(Buton yok - işlem tamamlandı)
```

**Framer Motion ile:**
- Butonlar fade-in/fade-out ile geçiş yapar
- Smooth animations (0.3s)
- Hiç "sıçrama" yok

### 5. Global İşlemler

```
┌──────────────────────────────────────────────┐
│              İşlemler  📄 📊 ⚙️              │
│                        └┬┘ └┬┘ └┬┘           │
│                         │   │   │            │
│                    PDF  │   │   │Ayarlar     │
│                      Excel │                 │
└──────────────────────────────────────────────┘
```

---

## 🔧 Gelişmiş Özellikler

### Çoklu Veritabanı Desteği

Her firma için ayrı veritabanı:

```python
{
    'table_name': 'products',
    'database_alias': 'firma_abc',  # ← Firma kodunu kullan
}
```

**Backend'de:**
```python
DATABASES = {
    'default': {...},
    'firma_abc': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': 'firma_abc_db',
        'USER': 'user',
        'PASSWORD': 'pass',
        'HOST': 'localhost',
        'PORT': '5432',
    }
}
```

### Hata Yönetimi

**Frontend:**
- Kullanıcıya friendly mesaj
- Toast bildirimi

**Backend:**
- Detaylı hata logu
- ErrorLog tablosuna kayıt
- Süper Admin'e detaylı bilgi

### Action Logging

Her buton tıklaması kaydedilir:

```sql
SELECT * FROM action_logs;

id | user_id | function_name   | table_name | row_id | status  | execution_time | created_at
---|---------|-----------------|------------|--------|---------|----------------|------------
1  | 1       | approve_order   | orders     | 123    | success | 0.045s         | 2025-12-20
2  | 2       | cancel_order    | orders     | 124    | error   | 0.012s         | 2025-12-20
```

---

## 🆘 SSS

### S: Yeni bir sayfa eklemek için kod yazmam gerekiyor mu?
**C:** Hayır! Sadece:
1. Yönetim panelinden tablo oluştur
2. Sütunları ekle
3. Butonları ekle (opsiyonel)

Frontend otomatik oluşturulur.

### S: Buton fonksiyonlarını nerede yazıyorum?
**C:** `backend/ozelbutonolustur.py` dosyasında. Tüm fonksiyonlar bu dosyada toplanır.

### S: Hover filtreleme çalışmıyor, neden?
**C:** Sütunun `is_filterable` özelliği `True` olmalı.

### S: Buton görünmüyor, neden?
**C:** İki sebep olabilir:
1. `show_condition` koşulu sağlanmıyor
2. `button_type` yanlış (row/global/bulk)

### S: PDF export nasıl çalışıyor?
**C:** Şu anda placeholder. Gerçek uygulamada:
- ReportLab veya WeasyPrint kullan
- `/pdfs/` klasörüne kaydet
- Frontend'den direkt aç

### S: Excel export nasıl çalışıyor?
**C:** Şu anda placeholder. Gerçek uygulamada:
- openpyxl veya pandas kullan
- `/exports/` klasörüne kaydet
- İndirme linki dön

### S: Sütunları başka sırayla göstermek istiyorum?
**C:** `order` değerini değiştir. Küçük sayılar önce gelir.

### S: Birden fazla veritabanı nasıl kullanabilirim?
**C:** `database_alias` değerini değiştir ve `settings.py`'de veritabanını tanımla.

### S: Toplu işlem (bulk) nasıl yaparım?
**C:** `button_type='bulk'` yap. Fonksiyon `row_id` parametresini liste olarak alır.

---

## 📚 Ek Kaynaklar

### Dosya Yapısı

```
MegaYapı/
├── backend/
│   ├── apps/
│   │   ├── metadata/       # Metadata engine
│   │   ├── action_dispatcher/  # Buton dispatcher
│   │   └── database_manager/   # Multi-DB router
│   ├── ozelbutonolustur.py     # ⭐ Özel fonksiyonlar
│   ├── create_sample_app.py    # Örnek uygulama script'i
│   └── manage.py
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── DynamicTable.tsx    # ⭐ Ana tablo komponenti
│   │   │   ├── Layout.tsx
│   │   │   └── settings/           # Yönetim paneli
│   │   ├── pages/
│   │   │   └── SettingsPage.tsx
│   │   └── App.tsx
│   └── vite.config.ts
│
└── KULLANIM_KILAVUZU.md  # Bu dosya
```

### Teknolojiler

**Frontend:**
- React + TypeScript
- TanStack Table (tablo yönetimi)
- TanStack Query (veri fetch)
- Framer Motion (animasyonlar)
- Tailwind CSS (styling)

**Backend:**
- Django 5.0
- Django REST Framework
- PostgreSQL/MySQL/SQLite
- Multi-database routing

---

## ✅ Sonuç

Artık tamamen metadata-driven bir uygulamanız var!

**Yapabilecekleriniz:**
- ✅ Hiç kod yazmadan yeni sayfalar ekleyin
- ✅ Butonlarla dinamik işlemler yapın
- ✅ Koşullu buton görünürlüğü kullanın
- ✅ Her firma için ayrı veritabanı yönetin
- ✅ Tüm işlemleri loglayın
- ✅ Modern ve hızlı bir UI kullanın

**İletişim:**
Sorular için: support@megayapi.com

---

**© 2025 MegaYapı - Metadata-Driven Application Engine**
