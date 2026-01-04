# Integration Data Klasörü

Bu klasör JSON tabanlı entegrasyonlar için veri dosyalarını içerir.

## Kullanım

### 1. JSON Dosyası Formatı

```json
{
  "1": {
    "field1": "Kayıt 1 için değer",
    "field2": "Başka bir değer"
  },
  "2": {
    "field1": "Kayıt 2 için değer",
    "field2": "Başka bir değer"
  }
}
```

**Önemli:**
- Üst seviye key'ler kayıt ID'leridir (string olarak: "1", "2", "3"...)
- Alt seviyedeki key'ler kolon adlarına karşılık gelir

### 2. Integration Oluşturma

Admin Panel → Metadata → Integrations → Add Integration:

- **Function Name:** `get_data_from_json`
- **JSON File Path:** `integration_data/test_kolon6.json`
- **Key Path:** `ahmet` (hangi alt key kullanılacak)
- **Use Row Context:** ✓ (işaretli olmalı)

### 3. Örnek Dosyalar

- `test_kolon6.json` - Test tablosu kolon6 için örnek veri

### 4. Yeni Dosya Ekleme

1. Bu klasörde yeni JSON dosyası oluştur
2. Formatı yukarıdaki gibi yap
3. Admin panelde integration oluştururken dosya yolunu belirt

## Öncelik Sırası

1. **JSON File Path** (varsa önce bu okunur)
2. **JSON Data** (inline, admin panelden)

İkisini de ayarlarsanız dosya öncelikli olur.
