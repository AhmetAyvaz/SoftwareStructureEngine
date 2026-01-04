# 🔄 Güncelleme Sistemi - Tüm Formlar Birleştirildi

## 🎯 Yapılan Değişiklikler

Tüm "Ekle" formları artık hem ekleme hem güncelleme için kullanılıyor!

### ✅ Birleştirilen Formlar:

| Eski Sistem | Yeni Sistem |
|-------------|-------------|
| CreateButtonForm + EditButtonForm | ✅ CreateButtonForm (hem ekle hem güncelle) |
| CreateColumnForm + EditColumnForm | ✅ CreateColumnForm (hem ekle hem güncelle) |
| DialogCreator | ✅ Zaten birleşikti |

---

## 🎨 Nasıl Çalışıyor?

### 1️⃣ CreateButtonForm

**Ekleme Modu:**
```tsx
<CreateButtonForm 
  onClose={handleClose}
  tableId={selectedTableId} // opsiyonel
/>
```
- Başlık: "Yeni Buton Ekle"
- Tüm alanlar boş
- Submit: POST /api/metadata/buttons/
- Buton: "Ekle"

**Güncelleme Modu:**
```tsx
<CreateButtonForm 
  buttonId={123}  // ← ID varsa güncelleme modu!
  onClose={handleClose}
/>
```
- Başlık: "Buton Güncelle"
- Tüm alanlar dolu (mevcut değerler)
- Submit: PUT /api/metadata/buttons/123/
- Buton: "Güncelle"

---

### 2️⃣ CreateColumnForm

**Ekleme Modu:**
```tsx
<CreateColumnForm 
  onClose={handleClose}
/>
```
- Başlık: "Yeni Sütun Ekle"
- Boş form
- Submit: POST /api/metadata/columns/
- Buton: "Ekle"

**Güncelleme Modu:**
```tsx
<CreateColumnForm 
  columnId={456}  // ← ID varsa güncelleme modu!
  onClose={handleClose}
/>
```
- Başlık: "Sütun Güncelle"
- Dolu form
- Submit: PUT /api/metadata/columns/456/
- Buton: "Güncelle"

---

### 3️⃣ DialogCreator

**Zaten birleşikti! Aynı mantık:**
```tsx
// Ekleme
<DialogCreator onClose={handleClose} />

// Güncelleme
<DialogCreator dialogId={789} onClose={handleClose} />
```

---

## 📂 Değişen Dosyalar

### Frontend:

#### CreateButtonForm.tsx
**Değişiklikler:**
```typescript
// Props'a eklendi
interface CreateButtonFormProps {
  onClose: () => void;
  tableId?: number;
  buttonId?: number;  // ← YENİ!
}

// State eklendi
const [fetchingButton, setFetchingButton] = useState(false);

// Fetch fonksiyonu eklendi
const fetchButtonData = async (id: number) => {
  const response = await fetch(`/api/metadata/buttons/${id}/`);
  const data = await response.json();
  setFormData({ ...data });
}

// useEffect güncellendi
useEffect(() => {
  if (buttonId) {
    fetchButtonData(buttonId);
  }
}, [buttonId]);

// Submit güncellendi
const url = buttonId 
  ? `/api/metadata/buttons/${buttonId}/`
  : '/api/metadata/buttons/';
const method = buttonId ? 'PUT' : 'POST';

// Başlık dinamik
<h3>{buttonId ? 'Buton Güncelle' : 'Yeni Buton Ekle'}</h3>

// Buton dinamik
{buttonId ? 'Güncelle' : 'Ekle'}
```

#### CreateColumnForm.tsx
**Aynı değişiklikler:**
- `columnId` prop eklendi
- `fetchColumnData()` fonksiyonu eklendi
- Dynamic başlık ve buton

#### ButtonList.tsx
```typescript
// Import değişti
- import EditButtonForm from './EditButtonForm';
+ import CreateButtonForm from './CreateButtonForm';

// Kullanım
<CreateButtonForm
  buttonId={editingButtonId}
  onClose={() => {
    setEditingButtonId(null);
    fetchData(); // Listeyi yenile
  }}
/>
```

#### ColumnList.tsx
```typescript
// Import değişti
- import EditColumnForm from './EditColumnForm';
+ import CreateColumnForm from './CreateColumnForm';

// Kullanım
<CreateColumnForm
  columnId={editingColumnId}
  onClose={() => {
    setEditingColumnId(null);
    fetchData();
  }}
/>
```

---

## 🎯 Kullanım Örnekleri

### Örnek 1: Buton Ekleme
```
1. Settings → Button List → "Yeni Buton" butonu
2. CreateButtonForm açılır (buttonId yok)
3. Form boş
4. Doldur → Ekle
5. POST isteği → Yeni buton oluşturulur
```

### Örnek 2: Buton Güncelleme
```
1. Settings → Button List → Bir butonun "Edit" (✏️) ikonu
2. CreateButtonForm açılır (buttonId=123)
3. "Buton yükleniyor..." → Form doluyor
4. Değiştir → Güncelle
5. PUT isteği → Buton güncellenir
6. Liste otomatik yenilenir
```

### Örnek 3: Kolon Düzenleme
```
1. Settings → Column List → "Edit" ikonu
2. CreateColumnForm açılır (columnId=456)
3. Tüm alanlar dolu (mevcut değerler)
4. Data source: "external_readonly" → Görünüyor
5. Source function: "get_temperature" → Görünüyor
6. Değişiklikleri yap → Güncelle
7. PUT isteği → Kolon güncellenir
```

---

## ✨ Avantajlar

### 1. **Tek Kaynak** (Single Source of Truth)
- ✅ Bir form = Hem ekle hem güncelle
- ✅ Kod tekrarı yok
- ✅ Tutarlılık garantili

### 2. **Kolay Bakım**
- ✅ Yeni alan eklendiğinde tek yerden değişiklik
- ✅ Bug fix tek formda yapılır
- ✅ Daha az dosya

### 3. **Kullanıcı Dostu**
- ✅ Aynı arayüz (öğrenme kolaylığı)
- ✅ Güncelle = Ekle ekranı (tanıdık)
- ✅ Hiç sürpriz yok

---

## 🔍 Teknik Detaylar

### Loading States

**Ekleme Modu:**
```
Form açılır → Boş alanlar → Hazır
```

**Güncelleme Modu:**
```
Form açılır → Loading spinner → API fetch → Form doluyor → Hazır
```

### API Calls

**Ekleme:**
```http
POST /api/metadata/buttons/
{
  "table": 1,
  "button_name": "approve",
  ...
}
```

**Güncelleme:**
```http
PUT /api/metadata/buttons/123/
{
  "table": 1,
  "button_name": "approve_updated",
  ...
}
```

### Error Handling

```typescript
const fetchButtonData = async (id: number) => {
  try {
    setFetchingButton(true);
    const response = await fetch(`/api/metadata/buttons/${id}/`);
    const data = await response.json();
    setFormData(data);
  } catch (error) {
    console.error('Failed to fetch button:', error);
    alert('Buton yüklenirken hata oluştu');
  } finally {
    setFetchingButton(false);
  }
};
```

---

## 📋 Kontrol Listesi

Test ederken kontrol et:

### Buton Sistemi:
- [ ] Yeni buton ekleyebiliyor musun?
- [ ] Buton başlığı "Yeni Buton Ekle" mi?
- [ ] Form boş mu?
- [ ] "Ekle" butonu var mı?
- [ ] Ekleme başarılı mı?
---
- [ ] Mevcut butonu düzenleyebiliyor musun?
- [ ] Başlık "Buton Güncelle" mi?
- [ ] Form dolu mu (mevcut değerler)?
- [ ] "Güncelle" butonu var mı?
- [ ] Güncelleme başarılı mı?
- [ ] Liste otomatik yenileniyor mu?

### Kolon Sistemi:
- [ ] Yeni kolon ekleyebiliyor musun?
- [ ] Başlık "Yeni Sütun Ekle" mi?
- [ ] Form boş mu?
- [ ] "Ekle" butonu var mı?
---
- [ ] Mevcut kolonu düzenleyebiliyor musun?
- [ ] Başlık "Sütun Güncelle" mi?
- [ ] Tüm alanlar dolu mu?
- [ ] Data source ayarları görünüyor mu?
- [ ] "Güncelle" butonu var mı?

---

## 🚀 Özet

Artık **tüm sistemde** güncelleme ekranları ekleme ekranlarıyla **tamamen aynı**!

- ✅ CreateButtonForm → Hem ekle hem güncelle
- ✅ CreateColumnForm → Hem ekle hem güncelle
- ✅ DialogCreator → Zaten birleşikti

**Fark:** ID prop'u varsa → Güncelleme modu, yoksa → Ekleme modu!

**Sonuç:** Daha az kod, daha tutarlı UX, daha kolay bakım! 🎉
