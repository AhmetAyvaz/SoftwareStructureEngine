# 📄 Sayfa Sistemi Kullanım Rehberi

## 🎉 YENİ ÖZELLİKLER

### ✅ 1. Emoji İkon Seçici
- 30 hazır emoji ikon
- Kategorilere ayrılmış (Genel, İnsan, İş, E-Ticaret, İletişim, Sistem)
- Tıkla-seç arayüzü
- Canlı önizleme

### ✅ 2. "Tablo" → "Sayfa" Dönüşümü
- Artık "Tablolar" yerine "Sayfalar" diyoruz
- Çünkü: Sayfa = Tablo + Filtreler + Özel Butonlar + Ayarlar

### ✅ 3. Sayfa Modeli (Backend)
```python
Page {
    title: "Aktif Müşteriler"
    base_table: "customers"
    default_filters: {"status": "active"}
    custom_buttons: [...]
    visible_columns: ["id", "name", "email"]
}
```

### ✅ 4. Floating Süper Admin Toolbar
- Sayfa açıkken sağ alt köşede 🔧 butonu
- Sadece Süper Admin görür
- İşlemler:
  - ✏️ Sayfayı Düzenle
  - ➕ Buton Ekle
  - 📋 Kopyala
  - 🗑️ Sayfayı Sil

### ✅ 5. Çoklu Sayfa Desteği
Artık **aynı tablodan farklı sayfalar** oluşturabilirsiniz!

---

## 📚 KULLANIM SENARYOLARI

### Senaryo 1: Aynı Tablo - Farklı Filtreler

**Veritabanı:** `customers` tablosu

**Sayfa 1:** "Aktif Müşteriler"
```javascript
{
  title: "Aktif Müşteriler",
  base_table: "customers",
  default_filters: { status: "active" },
  custom_buttons: [
    { name: "pasife_al", label: "Pasife Al" }
  ]
}
```

**Sayfa 2:** "VIP Müşteriler"
```javascript
{
  title: "VIP Müşteriler",
  base_table: "customers",
  default_filters: { is_vip: true },
  custom_buttons: [
    { name: "vip_indirimi", label: "VIP İndirimi Ver" }
  ]
}
```

**Sayfa 3:** "Pasif Müşteriler"
```javascript
{
  title: "Pasif Müşteriler",
  base_table: "customers",
  default_filters: { status: "inactive" },
  visible_columns: ["id", "name", "last_seen"],
  custom_buttons: [
    { name: "aktifestir", label: "Tekrar Aktifleştir" }
  ]
}
```

**Sonuç:**
- 1 tablo → 3 farklı sayfa
- Her biri farklı filtre
- Her biri farklı butonlar
- Her biri farklı kolonlar gösterir

---

## 🚀 NASIL KULLANILIR?

### ADIM 1: Sayfa Oluştur

**Yöntem A: UI'dan (Basit)**

1. **Admin Panel** → **"Sayfa Oluştur"** sekmesi
2. Formu doldur:
   ```
   Başlık: Aktif Müşteriler
   İkon: 👤 (seç)
   Tablo: customers
   ```
3. Kolonları ekle
4. **Oluştur** tıkla
5. ✅ TAMAM! Sayfa hazır.

**Yöntem B: Django Admin (Gelişmiş)**

```python
# Django Admin'den Page oluştur
Page.objects.create(
    title="VIP Müşteriler",
    slug="vip-musteriler",
    base_table=customers_table,
    default_filters={"is_vip": True},
    icon="⭐"
)
```

---

### ADIM 2: Sayfa Özel Buton Ekle

**Backend:** `ozelbutonolustur.py`

```python
def vip_indirimi_ver(row_id, request_data, db_alias='default'):
    """VIP müşteriye %20 indirim ver"""
    from django.db import connections

    with connections[db_alias].cursor() as cursor:
        cursor.execute(
            "UPDATE customers SET discount = 20 WHERE id = %s",
            [row_id]
        )

    return {
        'status': 'success',
        'message': '%20 VIP indirimi uygulandı'
    }
```

**Django Admin:** PageButton oluştur

```python
PageButton.objects.create(
    page=vip_page,
    button_name="vip_indirimi",
    display_text="💎 VIP İndirimi Ver",
    button_type="row",
    function_name="vip_indirimi_ver"
)
```

---

### ADIM 3: Sayfayı Kullan

1. **Sidebar** → "Sayfalarım" → "VIP Müşteriler" tıkla
2. Sadece VIP müşteriler listelenir (otomatik filtrelenmiş)
3. Her satırda "💎 VIP İndirimi Ver" butonu görünür
4. Tıkla → İndirim uygulanır!

---

### ADIM 4: Süper Admin Olarak Düzenle

1. Sayfaya git
2. Sağ alt köşede 🔧 butonu görünür (sadece süper admin için)
3. Tıkla → Menü açılır:
   - ✏️ **Düzenle** → Modal açılır, sayfa ayarlarını değiştir
   - ➕ **Buton Ekle** → Yeni sayfa butonu ekle
   - 📋 **Kopyala** → Aynı sayfadan kopya oluştur
   - 🗑️ **Sil** → Sayfayı sil

---

## 📁 DOSYA YAPISI

```
backend/
├── apps/
│   ├── pages/                    ← YENİ!
│   │   ├── models.py            # Page, PageButton modelleri
│   │   ├── serializers.py       # API serializers
│   │   ├── views.py             # CRUD endpoints
│   │   └── urls.py              # /api/pages/
│   └── ozelbutonolustur.py      ← Özel fonksiyonlar buraya
│
frontend/
├── src/
│   ├── components/
│   │   ├── IconPicker.tsx        ← YENİ! 30 emoji seçici
│   │   └── SuperAdminToolbar.tsx ← YENİ! Floating toolbar
│   └── pages/
│       └── TablesListPage.tsx    # Artık "Sayfalar" gösteriyor
```

---

## 🎯 API ENDPOINTS

### Sayfalar

```bash
# Tüm sayfaları listele
GET /api/pages/

# Belirli sayfa detayı
GET /api/pages/{slug}/

# Sayfa verilerini çek (filtreli)
GET /api/pages/{slug}/data/

# Yeni sayfa oluştur
POST /api/pages/

# Sayfayı güncelle
PATCH /api/pages/{slug}/

# Sayfayı sil
DELETE /api/pages/{slug}/
```

### Sayfa Butonları

```bash
# Sayfa butonlarını listele
GET /api/page-buttons/?page={page_id}

# Buton ekle
POST /api/page-buttons/

# Buton güncelle
PATCH /api/page-buttons/{id}/

# Buton sil
DELETE /api/page-buttons/{id}/
```

---

## 💡 BEST PRACTICES

### 1. Sayfa İsimlendirme

✅ **İyi:**
- "Aktif Siparişler"
- "Bu Ayki Faturalar"
- "Bekleyen Onaylar"

❌ **Kötü:**
- "Siparişler" (çok genel)
- "Tablo 1" (anlamsız)
- "asdfgh" (anlamsız)

### 2. Filtre Kullanımı

✅ **İyi:**
```javascript
// Belirli, anlamlı filtreler
default_filters: {
  status: "pending",
  created_at__gte: "2024-01-01"
}
```

❌ **Kötü:**
```javascript
// Çok fazla filtre = yavaş
default_filters: {
  status: "...",
  customer: "...",
  product: "...",
  // 20 farklı filtre
}
```

### 3. Özel Buton Kullanımı

**Sayfa Butonu** kullan eğer:
- Sadece bu sayfaya özel
- Diğer sayfalarda görünmemeli

**Tablo Butonu** kullan eğer:
- Tüm sayfalarda aynı
- Genel işlem (örn: "Düzenle", "Sil")

---

## 🔧 TROUBLESHOOTING

### Sayfa Görünmüyor?

1. `is_active = True` mi?
2. `is_visible_in_menu = True` mi?
3. Tarayıcıyı yenilediniz mi? (F5)

### Filtre Çalışmıyor?

1. Kolon adı doğru mu?
2. JSON formatı geçerli mi?
3. Backend console'da hata var mı?

### Buton Görünmüyor?

1. PageButton `is_active = True` mi?
2. `show_condition` koşulu sağlanıyor mu?
3. Fonksiyon `ozelbutonolustur.py`'de var mı?

---

## 🎓 ÖRNEK PROJE: E-Ticaret Sistemi

### Veritabanı Tabloları:
- `orders` (siparişler)
- `customers` (müşteriler)
- `products` (ürünler)

### Sayfalar:

**1. Bekleyen Siparişler**
```
Base: orders
Filter: status = 'pending'
Butonlar: [Onayla, Reddet]
```

**2. Kargodaki Siparişler**
```
Base: orders
Filter: status = 'shipped'
Butonlar: [Takip No Gir]
```

**3. VIP Müşteriler**
```
Base: customers
Filter: is_vip = true
Butonlar: [VIP Kampanya Gönder]
```

**4. Stokta Azalan Ürünler**
```
Base: products
Filter: stock__lt = 10
Butonlar: [Stok Siparişi Ver]
```

**Sonuç:** 4 sayfa, 3 tablo, tam kontrol!

---

## 📊 KARŞILAŞTIRMA

### ESKİ SİSTEM:
```
1 Tablo = 1 Görünüm
Değişiklik için kod yazmalısınız
Filtreler hardcoded
```

### YENİ SİSTEM:
```
1 Tablo = ∞ Sayfa
UI'dan ayarlayabilirsiniz
Filtreler dinamik
Her sayfa farklı butonlar
```

---

## 🚀 SONUÇ

Artık:
✅ Emoji ikonları seçebilirsiniz
✅ Aynı tablodan farklı sayfalar oluşturabilirsiniz
✅ Her sayfaya özel butonlar ekleyebilirsiniz
✅ Süper admin olarak sayfa üzerinde düzenleyebilirsiniz
✅ Terminoloji "Sayfalar" olarak güncellendi

**Kullanmaya başlayın!** 🎉
