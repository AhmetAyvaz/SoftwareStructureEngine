# 🔍 Dialog Güncelleme Debug Testi

## Sorun
Dialog'dan veri kaydettikten sonra tablo güncellenmiyor.

## Debug Log'ları Eklendi

### Frontend (GenelButtonDialog.tsx)
- ✅ Console'a gönderilen data loglanıyor
- ✅ Backend response loglanıyor
- ✅ Table invalidation loglanıyor

### Backend (views.py)
- ✅ Gelen request data loglanıyor
- ✅ UPDATE query loglanıyor
- ✅ Rows affected loglanıyor

---

## Test Adımları

### 1. Backend'i Başlat
```bash
cd /home/ahmetayvaz/Documents/MegaYapı/backend
python3 manage.py runserver
```

**Terminal'i açık tut** - Log'lar burada görünecek!

### 2. Frontend'i Başlat
```bash
cd /home/ahmetayvaz/Documents/MegaYapı/frontend
npm run dev
```

### 3. Browser'ı Aç
- F12 bas (Developer Tools)
- Console tab'ına geç

### 4. Test Senaryosu

**Adım 1:** Bir tabloya git (örn: Customers)

**Adım 2:** Bir satırda buton var mı kontrol et
- Eğer yoksa, önce dialog açan bir buton oluştur:
  - Settings → Button List → Yeni Buton
  - Buton Tipi: "Row" (satır butonu)
  - Dialog Ekranı Aç: ✓
  - Dialog seç
  - Kaydet

**Adım 3:** Satır butonuna tıkla
- Dialog açılmalı
- Mevcut veriler dolu gelmeli

**Adım 4:** Bir değeri değiştir
- Örnek: İsim alanını "Test 123" yap

**Adım 5:** Kaydet'e bas

**Adım 6:** Console'a bak - Şu log'lar görünmeli:
```javascript
🔍 Dialog Submit Debug: {
  tableName: "customers",
  buttonName: "edit",
  rowId: 5,  // ← Bu OLMALI!
  formData: {
    name: "Test 123",
    email: "test@test.com"
  },
  columnMappings: {  // ← Bu DOLU olmali!
    name: "Test 123",
    email: "test@test.com"
  },
  payload: {...}
}

✅ Backend Response: {
  success: true,
  message: "İşlem başarılı - 1 satır güncellendi"
}

🔄 Table data invalidated, refetching...
```

**Adım 7:** Backend terminal'e bak - Şu log'lar görünmeli:
```
🔍 Button Execute Debug:
   Table: customers
   Button: edit
   Action: row
   Row ID: 5
   Form Data: {'name': 'Test 123', 'email': 'test@test.com'}
   Column Mappings: {'name': 'Test 123', 'email': 'test@test.com'}
   Database: default

✅ Executing UPDATE Query:
   Query: UPDATE customers SET name = %s, email = %s WHERE id = %s
   Values: ['Test 123', 'test@test.com', 5]
   Rows Affected: 1
```

---

## Olası Sorunlar ve Çözümleri

### SORUN 1: `rowId: null` görünüyor

**Sebep:** Dialog açılırken row_id geçilmemiş

**Çözüm:** DynamicTable'da dialogConfig kontrol et
```typescript
const dialogConfig = {
  dialog_id: button.dialog_id,
  dialog_title: button.dialog_title,
  initial_data: rowData,
  row_id: rowData.id,  // ← Bu olmalı!
};
```

### SORUN 2: `columnMappings: {}` boş

**Sebep:** Dialog field'larında column_mapping tanımlı değil

**Çözüm:** 
1. Dialog'u düzenle (Settings → Dialog List → Edit)
2. Her alan için "Tablo Kolonuyla Eşleştir" checkbox'ını işaretle
3. Hedef kolonu seç
4. Kaydet

### SORUN 3: Backend'de `Column Mappings: {}` boş

**Sebep:** Frontend column_mapping'leri çıkartamıyor

**Kontrol Et:**
```javascript
// GenelButtonDialog.tsx satır 108-115
fields.forEach((field: any) => {
  if (field.column_mapping && formData[field.name] !== undefined) {
    columnMappings[field.column_mapping.column_name] = formData[field.name];
  }
});
```

**Olması Gereken:**
- `field.column_mapping` tanımlı mı?
- `field.column_mapping.column_name` var mı?
- `formData[field.name]` dolu mu?

### SORUN 4: `Rows Affected: 0`

**Sebep:** UPDATE query çalışıyor ama eşleşen satır yok

**Kontrol Et:**
1. `row_id` doğru mu?
2. Tabloda bu ID'ye sahip satır var mı?
3. Database alias doğru mu?

### SORUN 5: Tablo yenilenmiyor

**Sebep:** queryClient.invalidateQueries çalışmıyor

**Kontrol Et:**
1. Console'da "🔄 Table data invalidated" görünüyor mu?
2. Network tab'da yeni bir GET request yapılıyor mu?
3. React Query DevTools kullanarak query state'i kontrol et

---

## Hızlı Sorun Giderme

### Eğer hiç log görmüyorsan:
1. Browser'ı yenile (Ctrl+F5)
2. Backend'i restart et
3. Frontend'i restart et

### Eğer UPDATE çalışıyor ama tablo yenilenmiyor:
```typescript
// queryClient.invalidateQueries'i kontrol et
await queryClient.invalidateQueries({ 
  queryKey: ['table-data', tableName] 
});
```

### Eğer column_mappings boş:
1. Dialog'u düzenle
2. Tablo seç
3. Her alan için column mapping ekle
4. Kaydet
5. Tekrar test et

---

## Sonuç Beklentileri

✅ **Başarılı Senaryo:**
```
1. Butona tıkla → Dialog açılır (veriler dolu)
2. Değiştir → Kaydet
3. Backend'de UPDATE çalışır
4. "İşlem başarılı - 1 satır güncellendi"
5. Tablo otomatik yenilenir
6. Değişiklik tabloda görünür
```

❌ **Başarısız Senaryo:**
```
1. Butona tıkla → Dialog açılır
2. Değiştir → Kaydet
3. "İşlem başarılı" mesajı
4. Tablo yenilenmiyor VEYA
5. Veriler değişmemiş
```

---

## Log Sonuçlarını Paylaş

Test sonrası şunları paylaş:
1. Browser console log'ları (screenshot veya kopyala)
2. Backend terminal log'ları (kopyala)
3. Network tab'dan request/response (screenshot)

Bu bilgilerle sorunu tam olarak tespit edebiliriz!
