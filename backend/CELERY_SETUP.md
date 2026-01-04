# Celery ve Integration Execution Kurulumu

## Yapılan Değişiklikler

### 1. Celery Konfigürasyonu
- ✅ `backend/core/celery.py` - Celery app yapılandırması
- ✅ `backend/core/__init__.py` - Celery otomatik import
- ✅ `backend/core/settings.py` - Celery ayarları eklendi

### 2. Integration Tasks
- ✅ `backend/apps/metadata/tasks.py` - Periodic integration executor task'ları
  - `execute_interval_integrations()` - Her 10 saniyede çalışır, interval-based entegrasyonları execute eder
  - `execute_integration_for_record()` - Tek kayıt için entegrasyon
  - `refresh_all_integrations()` - Tüm entegrasyonları manuel refresh

### 3. Bağımlılıklar
- ✅ `requirements.txt` - Celery, django-celery-beat, redis eklendi

### 4. Test Sayfa Silme
- ✅ Management command: `python manage.py delete_test_pages`

## Kurulum Adımları

### Adım 1: Bağımlılıkları Yükle
```bash
cd backend
pip install -r requirements.txt
```

### Adım 2: Django Celery Beat Migration
```bash
python manage.py migrate
```

### Adım 3: Test Sayfasını Sil (Opsiyonel)
```bash
# Önce hangi sayfaların silineceğini görmek için (dry-run):
python manage.py delete_test_pages --dry-run

# Gerçekten silmek için:
python manage.py delete_test_pages
```

### Adım 4: Redis'i Başlat (Opsiyonel - Production için)
Development için in-memory broker kullanılıyor, Redis gerekmez.

Production için Redis kurulumu:
```bash
# Ubuntu/Debian
sudo apt-get install redis-server
sudo systemctl start redis

# macOS
brew install redis
brew services start redis
```

### Adım 5: Celery Worker'ı Başlat
Yeni bir terminal penceresi açın:
```bash
cd backend
celery -A core worker --loglevel=info
```

### Adım 6: Celery Beat'i Başlat (Scheduler)
Başka bir terminal penceresi açın:
```bash
cd backend
celery -A core beat --loglevel=info --scheduler django_celery_beat.schedulers:DatabaseScheduler
```

## Entegrasyon Nasıl Çalışır?

### Mevcut Entegrasyonunuz
- **Tablo**: test
- **Kolon**: kolon6
- **Fonksiyon**: get_test_entegrasyon
- **Key Path**: ahmet
- **Trigger**: on_interval
- **Refresh Interval**: 45 saniye

### Execution Akışı
1. Celery Beat her 10 saniyede bir `execute_interval_integrations` task'ını çalıştırır
2. Task, aktif ve `trigger='on_interval'` olan tüm entegrasyonları bulur
3. Her entegrasyon için son execution'dan bu yana geçen süreyi kontrol eder
4. Eğer `refresh_interval` (45 saniye) geçmişse:
   - `kolonentegrasyonlari.py`'den `get_test_entegrasyon()` fonksiyonunu çağırır
   - Fonksiyon `{"ahmet": "ahmetneyapıyorsun", ...}` döner
   - `key_path="ahmet"` ile değer extract edilir → "ahmetneyapıyorsun"
   - `test` tablosundaki tüm kayıtların `kolon6` kolonuna bu değer yazılır

### Python Dosyasındaki Değeri Değiştirme Testi
1. `backend/kolonentegrasyonlari.py` dosyasını açın
2. `get_test_entegrasyon` fonksiyonunda 1036. satırı değiştirin:
   ```python
   'ahmet': 'YENİ DEĞER BURAYA',
   ```
3. 45 saniye bekleyin
4. Test tablosundaki kolon6'ya bakın - değer güncellenmiş olmalı

## Sorun Giderme

### Entegrasyon Çalışmıyor mu?
1. Celery worker çalışıyor mu? → Terminal loglarını kontrol edin
2. Celery beat çalışıyor mu? → "🔄 Starting interval integration execution check..." logunu görüyor musunuz?
3. Integration aktif mi? → Admin panelde `is_active=True` olmalı
4. Integration logları:
   ```bash
   # Worker loglarında şunu aramalısınız:
   ⏰ Executing integration: <entegrasyon_adı>
   ✓ Updated test.kolon6 (row X): ahmetneyapıyorsun
   ```

### Common Errors
- `ModuleNotFoundError: No module named 'celery'` → `pip install -r requirements.txt` çalıştırın
- `Connection refused` → Redis gerekiyorsa başlatın (dev'de gerekmez)
- Entegrasyon execute edilmiyor → `refresh_interval` ve `last_execution` kontrol edin

## Development vs Production

### Development (Şu anki)
- Broker: `memory://` (in-memory, restart'ta kaybolur)
- Redis: Gerekmez
- Celery worker ve beat'i manuel başlatın

### Production
1. `core/settings.py`'de Redis broker'ı etkinleştirin:
   ```python
   CELERY_BROKER_URL = 'redis://localhost:6379/0'
   CELERY_RESULT_BACKEND = 'redis://localhost:6379/0'
   ```

2. Systemd service ile otomatik başlatma:
   ```bash
   # /etc/systemd/system/celery-worker.service
   # /etc/systemd/system/celery-beat.service
   ```

## Test Komutu
Entegrasyonları manuel çalıştırmak için Django shell:
```python
from apps.metadata.tasks import execute_interval_integrations
execute_interval_integrations()
```
