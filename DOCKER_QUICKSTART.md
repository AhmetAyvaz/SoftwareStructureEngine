# MegaYapı Docker - Hızlı Başlangıç

## ⚡ 1 Dakikada Başlayın

### Linux/Mac:
```bash
cd /home/ahmetayvaz/Documents/SoftwareStructureEngine
./docker-start.sh
```

### Windows (PowerShell):
```powershell
cd SoftwareStructureEngine
docker-compose up --build
```

## 🎯 Erişim Noktaları

| Servis | URL | Kullanıcı | Şifre |
|--------|-----|-----------|-------|
| Frontend | http://localhost:3000 | - | - |
| Backend API | http://localhost:8000 | - | - |
| Django Admin | http://localhost:8000/admin | admin | (create with command) |
| Adminer (DB) | http://localhost:8080 | postgres | postgres |

## 📦 Sistem Gereksinimleri

- **Docker**: v20.10+
- **Docker Compose**: v2.0+
- **RAM**: 2GB minimum (4GB recommended)
- **Disk**: 2GB free space

## 🚀 Temel Komutlar

```bash
# Build ve start
make up

# Arka planda çalıştır
make up-d

# Logs göster
make logs

# Backend shell
make shell

# Veritabanı shell
make db-shell

# Migration çalıştır
make migrate

# Admin kullanıcı oluştur
make createsuperuser

# Servisleri durdur
make down

# Tümünü sıfırla
make clean
```

## 🐳 Docker Komutları (Doğrudan)

```bash
# Tüm servisleri başlat
docker-compose up -d --build

# Logs takip et
docker-compose logs -f

# Backend container'a gir
docker-compose exec backend bash

# Migration çalıştır
docker-compose exec backend python manage.py migrate

# Admin oluştur
docker-compose exec backend python manage.py createsuperuser

# Servisleri durdur
docker-compose down

# Tüm verileri sil
docker-compose down -v
```

## 🔧 Yapılandırma

### Environment Variables (.env)

Backend container'a mounted `/app/backend` dosyasını edit edin:

```env
DEBUG=True
SECRET_KEY=your-secret-key
ALLOWED_HOSTS=localhost,127.0.0.1,db
DB_NAME=megayapi_master
DB_USER=postgres
DB_PASSWORD=postgres
DB_HOST=db
DB_PORT=5432
CORS_ALLOWED_ORIGINS=http://localhost:3000,http://localhost:8000
```

### Production Kurulumu

1. `.env.prod` oluşturun:
```env
DEBUG=False
SECRET_KEY=<generate-strong-secret>
ALLOWED_HOSTS=yourdomain.com
DB_PASSWORD=<strong-password>
```

2. Production çalıştır:
```bash
docker-compose -f docker-compose.yml build
docker-compose -f docker-compose.yml up -d
```

## 🛠️ Sorun Giderme

### "Cannot connect to Docker daemon"
```bash
sudo systemctl start docker  # Linux
# veya Docker Desktop açın
```

### "Port already in use"
```bash
# Port'u kullanan işlemi bul
lsof -i :3000

# Container'ı sıfırla
docker-compose down -v
docker-compose up --build
```

### "Database connection refused"
```bash
# Log'u kontrol et
docker-compose logs db

# Container yeniden başlat
docker-compose restart db
```

### "Frontend kara ekran gösteriyor"
```bash
# Frontend rebuild et
docker-compose build --no-cache frontend
docker-compose up frontend
```

## 📊 Sağlık Kontrolü

```bash
# Servislerin durumunu kontrol et
docker-compose ps

# Detaylı sağlık bilgisi
docker-compose ps --format "table {{.Service}}\t{{.Status}}"
```

## 🔗 Önemli Bağlantılar

- **Django Admin**: http://localhost:8000/admin
- **API Docs**: http://localhost:8000/api/
- **Database Admin**: http://localhost:8080
- **Frontend App**: http://localhost:3000

## 📖 Detaylı Dokümantasyon

Detaylı bilgi için: `DOCKER_SETUP.md` dosyasını okuyun

```bash
cat DOCKER_SETUP.md
```

## ⏱️ İlk Setup Süresi

- **First time**: ~5-10 dakika (build + migrations)
- **Subsequent**: ~1-2 saniye

## 🆘 Acil Yardım

```bash
# Tüm logları göster (gerçek zamanlı)
docker-compose logs -f --tail=100

# Specific service log
docker-compose logs -f backend

# Container'a interaktif shell
docker-compose exec backend bash

# Veritabanı sorgusu
docker-compose exec db psql -U postgres -d megayapi_master -c "SELECT * FROM users;"
```

## 🔐 Güvenlik Notları

**Development için:**
- ✅ `DEBUG=True` kullanabilirsiniz
- ✅ Default şifreler (postgres/postgres) tamam

**Production için:**
- ❌ `DEBUG=False` olmalı
- ❌ Strong SECRET_KEY ayarlayın
- ❌ Strong database password
- ❌ ALLOWED_HOSTS gerçek domain'iniz olmalı

---

**Sorular?** DOCKER_SETUP.md belgesini kontrol edin veya `make help` yazın.
