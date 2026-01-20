# SQLite'tan PostgreSQL'e Güvenli Geçiş

## 1️⃣ PostgreSQL Kurulumu

Terminal'de şu komutları çalıştır:

```bash
cd ~/Documents/SoftwareStructureEngine/backend

# PostgreSQL kur
sudo apt-get update
sudo apt-get install -y postgresql postgresql-contrib libpq-dev

# PostgreSQL servisini başlat
sudo systemctl start postgresql
sudo systemctl enable postgresql

# PostgreSQL versiyonunu kontrol et
psql --version
```

## 2️⃣ Veritabanı ve Kullanıcı Oluştur

```bash
# postgres kullanıcısına geç ve veritabanı oluştur
sudo -u postgres psql << 'EOF'
-- Veritabanı oluştur
CREATE DATABASE megayapi_master;

-- postgres kullanıcısının şifresini ayarla
ALTER USER postgres WITH PASSWORD 'postgres';

-- Veritabanını listele
\l

-- Çık
\q
EOF
```

## 3️⃣ .env Dosyası Oluştur

```bash
cd ~/Documents/SoftwareStructureEngine/backend

cat > .env << 'EOF'
# Django Settings
DEBUG=True
SECRET_KEY=django-insecure-dev-key-change-in-production
ALLOWED_HOSTS=*

# PostgreSQL Database
DB_HOST=localhost
DB_NAME=megayapi_master
DB_USER=postgres
DB_PASSWORD=postgres
DB_PORT=5432

# CORS
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://localhost:5174,http://localhost:3000

# Celery
CELERY_BROKER_URL=memory://
EOF
```

## 4️⃣ Python PostgreSQL Adapter Kur

```bash
cd ~/Documents/SoftwareStructureEngine/backend
source venv/bin/activate
pip install psycopg2-binary
```

## 5️⃣ SQLite'tan Veri Dışa Aktar

```bash
# Verileri JSON formatında dışa aktar
python manage.py dumpdata --natural-foreign --natural-primary \
    --exclude auth.permission \
    --exclude contenttypes \
    --indent 2 > sqlite_data_backup.json

# Yedek al
cp db.sqlite3 db.sqlite3.backup.$(date +%Y%m%d_%H%M%S)
```

## 6️⃣ PostgreSQL Migration

```bash
# Migration'ları çalıştır
python manage.py migrate

# Verileri PostgreSQL'e aktar
python manage.py loaddata sqlite_data_backup.json
```

## 7️⃣ Django Sunucusunu Yeniden Başlat

```bash
# Eski Django sunucusunu durdur (port 8001'deki)
pkill -f "manage.py runserver"

# Yeni sunucuyu başlat
python manage.py runserver 0.0.0.0:8001
```

## 8️⃣ Test Et

Tarayıcıda `http://localhost:5174` adresine git ve test et.

---

## ℹ️ Notlar:

- SQLite dosyası yedeklendi: `db.sqlite3.backup.*`
- Veriler JSON'da yedeklendi: `sqlite_data_backup.json`
- Artık PostgreSQL kullanıyorsun!
- SQLite dosyasını silmek istersen: `rm db.sqlite3`

## 🔙 Geri Dönüş (İhtiyaç Halinde):

```bash
# .env dosyasını sil
rm .env

# Django yeniden SQLite'a dönecek
python manage.py runserver
```
