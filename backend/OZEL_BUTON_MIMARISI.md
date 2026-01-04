# 🔧 Özel Buton ve Entegrasyon Mimarisi

## 📋 İçindekiler
1. [Genel Bakış](#genel-bakış)
2. [Basit Butonlar - UI İle](#basit-butonlar)
3. [Özel Butonlar - Kod İle](#özel-butonlar)
4. [Entegrasyonlar](#entegrasyonlar)

---

## Genel Bakış

Sistemde **2 tip buton** vardır:

### 1. **Basit Butonlar** (UI ile - Kodsuz)
- Admin panelden oluşturulur
- Basit işlemler için
- Örnek: Durum değiştirme, email gönderme

### 2. **Özel Butonlar** (Kod ile - Gelişmiş)
- `ozelbutonolustur.py` dosyasında tanımlanır
- Karmaşık iş mantığı için
- Örnek: PDF oluşturma, dış API çağrıları, karmaşık hesaplamalar

---

## Basit Butonlar - UI İle

### Ne Zaman Kullanılır?
✅ Durum değiştirme (pending → approved)
✅ Basit veri güncelleme
✅ Kayıt silme
✅ Email/SMS gönderme (template ile)

### Nasıl Oluşturulur?

1. **Admin Panel** → **Butonlar** sekmesine git
2. **"+ Yeni Buton"** tıkla
3. Formu doldur:
   ```
   Tablo: invoices
   Buton Adı: approve_simple
   Görünen İsim: Onayla
   Buton Tipi: row (satır butonu)
   Buton Stili: success (yeşil)
   Fonksiyon: approve_invoice  ← ozelbutonolustur.py'deki fonksiyon
   ```

4. **Kaydet**

### Basit Fonksiyon Örneği

`backend/ozelbutonolustur.py`:

```python
def approve_invoice(row_id, request_data, db_alias='default'):
    """Basit onaylama fonksiyonu"""
    from django.db import connections

    with connections[db_alias].cursor() as cursor:
        cursor.execute(
            "UPDATE invoices SET status = 'approved' WHERE id = %s",
            [row_id]
        )

    return {
        'status': 'success',
        'message': 'Fatura onaylandı'
    }
```

---

## Özel Butonlar - Kod İle

### Ne Zaman Kullanılır?
✅ PDF/Excel oluşturma
✅ Dış API çağrıları (ödeme, kargo, vb.)
✅ Karmaşık hesaplamalar
✅ Multi-step işlemler
✅ Transaction gerektiren işlemler

### Adım 1: Fonksiyonu Yaz

`backend/ozelbutonolustur.py` dosyasına ekle:

```python
def pdf_fatura_olustur(row_id, request_data, db_alias='default'):
    """
    Fatura için PDF oluştur

    Args:
        row_id: Satır ID'si
        request_data: {
            'user': User object (None olabilir),
            'params': Butondan gelen parametreler,
            'table_name': Tablo adı,
            'button_name': Buton adı
        }
        db_alias: Veritabanı alias'ı

    Returns:
        {
            'status': 'success' | 'error',
            'message': 'Mesaj',
            'data': {...}  # Opsiyonel
        }
    """
    import os
    from django.db import connections
    from django.conf import settings

    try:
        # 1. Veriyi çek
        with connections[db_alias].cursor() as cursor:
            cursor.execute(
                "SELECT invoice_no, customer_name, total_amount FROM invoices WHERE id = %s",
                [row_id]
            )
            row = cursor.fetchone()

            if not row:
                return {
                    'status': 'error',
                    'message': 'Fatura bulunamadı'
                }

        invoice_no, customer_name, total_amount = row

        # 2. PDF oluştur (örnek - gerçekte ReportLab kullanın)
        pdf_filename = f"fatura_{invoice_no}.pdf"
        pdf_path = os.path.join(settings.PDF_ROOT, pdf_filename)

        # TODO: ReportLab ile PDF oluştur
        with open(pdf_path, 'w') as f:
            f.write(f"FATURA\n{invoice_no}\n{customer_name}\n{total_amount}")

        # 3. Başarı döndür
        return {
            'status': 'success',
            'message': f'PDF oluşturuldu: {pdf_filename}',
            'data': {
                'pdf_url': f'/pdfs/{pdf_filename}',
                'invoice_no': invoice_no
            }
        }

    except Exception as e:
        return {
            'status': 'error',
            'message': f'PDF oluşturulamadı: {str(e)}'
        }
```

### Adım 2: Admin Panelden Butonu Ekle

1. **Admin** → **Butonlar** → **+ Yeni Buton**
2. Formu doldur:
   ```
   Tablo: invoices
   Buton Adı: pdf_olustur
   Görünen İsim: 📄 PDF Al
   Buton Tipi: row
   Buton Stili: primary
   Fonksiyon: pdf_fatura_olustur  ← ozelbutonolustur.py'deki fonksiyon adı
   İkon: 📄
   Onay Gerekli: false
   ```

### Adım 3: Test Et!

1. Tabloya git (örn: `/table/invoices`)
2. Butonu gör
3. Tıkla
4. PDF oluşsun!

---

## Gelişmiş Örnekler

### 1. Dış API Çağrısı

```python
def kargo_gonder(row_id, request_data, db_alias='default'):
    """Kargoya gönder - Aras Kargo API"""
    import requests
    from django.db import connections

    # Sipariş bilgilerini al
    with connections[db_alias].cursor() as cursor:
        cursor.execute(
            "SELECT customer_address, product_id FROM orders WHERE id = %s",
            [row_id]
        )
        address, product_id = cursor.fetchone()

    # Aras Kargo API'ye istek at
    response = requests.post(
        'https://api.araskargo.com.tr/send',
        json={
            'address': address,
            'product': product_id
        },
        headers={'Authorization': 'Bearer YOUR_TOKEN'}
    )

    if response.status_code == 200:
        tracking_no = response.json()['tracking_no']

        # Veritabanını güncelle
        with connections[db_alias].cursor() as cursor:
            cursor.execute(
                "UPDATE orders SET status = 'shipped', tracking_no = %s WHERE id = %s",
                [tracking_no, row_id]
            )

        return {
            'status': 'success',
            'message': f'Kargoya verildi. Takip No: {tracking_no}',
            'data': {'tracking_no': tracking_no}
        }
    else:
        return {
            'status': 'error',
            'message': 'Kargo API hatası'
        }
```

### 2. Multi-Step İşlem

```python
def fatura_onayla_ve_mail_gonder(row_id, request_data, db_alias='default'):
    """Faturayı onayla VE email gönder"""
    from django.core.mail import send_mail
    from django.db import connections, transaction

    try:
        with transaction.atomic():
            # 1. Faturayı onayla
            with connections[db_alias].cursor() as cursor:
                cursor.execute(
                    "UPDATE invoices SET status = 'approved' WHERE id = %s RETURNING customer_email, invoice_no",
                    [row_id]
                )
                customer_email, invoice_no = cursor.fetchone()

            # 2. Email gönder
            send_mail(
                subject=f'Fatura Onaylandı - {invoice_no}',
                message='Faturanız onaylanmıştır.',
                from_email='noreply@megayapi.com',
                recipient_list=[customer_email]
            )

            return {
                'status': 'success',
                'message': f'Fatura onaylandı ve {customer_email} adresine email gönderildi'
            }

    except Exception as e:
        return {
            'status': 'error',
            'message': f'İşlem başarısız: {str(e)}'
        }
```

### 3. Bulk (Toplu) İşlem

```python
def toplu_onayla(row_ids, request_data, db_alias='default'):
    """Birden fazla satırı onayla"""
    from django.db import connections

    # row_ids bir liste olabilir: [1, 2, 3, 4, 5]
    if not isinstance(row_ids, list):
        row_ids = [row_ids]

    with connections[db_alias].cursor() as cursor:
        placeholders = ','.join(['%s'] * len(row_ids))
        cursor.execute(
            f"UPDATE invoices SET status = 'approved' WHERE id IN ({placeholders})",
            row_ids
        )
        count = cursor.rowcount

    return {
        'status': 'success',
        'message': f'{count} fatura onaylandı'
    }
```

---

## Entegrasyonlar

### Ödeme Entegrasyonu Örneği

```python
def iyzico_odeme_al(row_id, request_data, db_alias='default'):
    """Iyzico ile ödeme al"""
    import iyzipay
    from django.db import connections

    # Sipariş bilgilerini al
    with connections[db_alias].cursor() as cursor:
        cursor.execute(
            "SELECT total_amount, customer_name, customer_email FROM orders WHERE id = %s",
            [row_id]
        )
        amount, name, email = cursor.fetchone()

    # Iyzico isteği
    options = {
        'api_key': 'YOUR_API_KEY',
        'secret_key': 'YOUR_SECRET_KEY',
        'base_url': iyzipay.IyziPayConfiguration.SANDBOX_URL
    }

    payment = iyzipay.Payment().create({
        'price': str(amount),
        'paidPrice': str(amount),
        'currency': iyzipay.Currency.TRY,
        'buyer': {
            'name': name,
            'email': email
        }
    }, options)

    if payment.status == 'success':
        return {
            'status': 'success',
            'message': 'Ödeme başarılı',
            'data': {'payment_id': payment.paymentId}
        }
    else:
        return {
            'status': 'error',
            'message': payment.errorMessage
        }
```

---

## Best Practices

### ✅ YAPILMASI GEREKENLER

1. **Her zaman try-except kullan**
   ```python
   try:
       # İşlem
       return {'status': 'success', ...}
   except Exception as e:
       return {'status': 'error', 'message': str(e)}
   ```

2. **Anlamlı mesajlar döndür**
   ```python
   return {
       'status': 'success',
       'message': 'Fatura #12345 onaylandı ve müşteriye email gönderildi'
   }
   ```

3. **Transaction kullan (önemli işlemlerde)**
   ```python
   from django.db import transaction

   with transaction.atomic():
       # İşlemler
   ```

4. **Logging yap**
   ```python
   import logging
   logger = logging.getLogger(__name__)

   logger.info(f"PDF oluşturuluyor: {invoice_no}")
   ```

### ❌ YAPILMAMASI GEREKENLER

1. **Senkron uzun işlemler yapma** → Celery kullan
2. **Hata mesajlarını gizleme** → Kullanıcıya bilgi ver
3. **SQL injection riski oluşturma** → Parameterized queries kullan
4. **Hassas bilgileri loglama** → Şifre, kredi kartı vb.

---

## Dosya Yapısı

```
backend/
├── ozelbutonolustur.py          ← Buraya fonksiyonları yaz
├── apps/
│   ├── action_dispatcher/
│   │   └── views.py              ← Otomatik dispatch (dokunma!)
│   └── metadata/
│       └── models.py             ← Button metadata (UI'dan yönetilir)
└── core/
    └── settings.py               ← Ayarlar
```

---

## Özet

| Özellik | Basit Buton | Özel Buton |
|---------|-------------|------------|
| **Oluşturma** | UI'dan | Kod + UI |
| **Kullanım** | Basit işlemler | Karmaşık işlemler |
| **Dosya** | - | ozelbutonolustur.py |
| **Örnek** | Durum değiştirme | PDF, API, Email |
| **Kod Bilgisi** | Gerekli değil | Python gerekli |

---

## Hızlı Başlangıç

1. ✅ Basit işlem mi? → **Admin panelden** buton ekle
2. ✅ Karmaşık işlem mi? → **ozelbutonolustur.py**'ye fonksiyon yaz + Admin'den buton ekle
3. ✅ Test et!
4. ✅ Çalışıyorsa production'a al

**Sorularınız için:** [GitHub Issues](https://github.com/...)
