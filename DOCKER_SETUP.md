# Docker Setup Rehberi - MegaYapı

## 📋 Sistem Gereksinimleri

### Kurulu Olması Gerekenler:
1. **Docker**: v20.10+
2. **Docker Compose**: v2.0+
3. **Git** (opsiyonel)

### Kurulum Linkler:
- **Docker Desktop**: https://www.docker.com/products/docker-desktop
- **Docker Linux**: https://docs.docker.com/engine/install/
- **Docker Compose**: https://docs.docker.com/compose/install/

---

## 🚀 Hızlı Başlangıç

### 1. Docker Daemon'u Başlatın

**Linux/Mac:**
```bash
# Linux (systemctl ile)
sudo systemctl start docker

# Mac (Docker Desktop'u açın)
open /Applications/Docker.app
```

**Windows:**
- Docker Desktop'u açın

### 2. Docker Compose ile Uygulamayı Başlatın

```bash
cd /home/ahmetayvaz/Documents/SoftwareStructureEngine

# Tüm servisleri build ve start et
docker-compose up --build

# Arka planda çalıştır
docker-compose up -d --build
```

### 3. Servislere Erişin

| Servis | URL | Amaç |
|--------|-----|------|
| 🌐 Frontend | http://localhost:3000 | React Uygulaması |
| 🔌 Backend API | http://localhost:8000 | Django REST API |
| 🗄️ Database UI | http://localhost:8080 | Adminer (Veritabanı Yönetimi) |

---

## 📦 Docker Servisleri

### 1. **PostgreSQL Database** (db)
```yaml
Konteyner: megayapi_db
Port: 5432
Kullanıcı: postgres
Şifre: postgres
Veritabanı: megayapi_master
```

**Veritabanına Bağlanma:**
```bash
psql -h localhost -U postgres -d megayapi_master
```

### 2. **Django Backend** (backend)
```yaml
Konteyner: megayapi_backend
Port: 8000
Dizin: /app (container içinde)
Localhost: /app/backend
```

**Backend Komutları:**
```bash
# Container içinde shell
docker-compose exec backend python manage.py shell

# Migration çalıştır
docker-compose exec backend python manage.py migrate

# Superuser oluştur
docker-compose exec backend python manage.py createsuperuser

# Admin paneline git: http://localhost:8000/admin
```

### 3. **React Frontend** (frontend)
```yaml
Konteyner: megayapi_frontend
Port: 3000 (host) -> 80 (container)
Nginx ile serve edilir (production mode)
```

### 4. **Adminer** (Database UI)
```yaml
Konteyner: megayapi_adminer
Port: 8080
Server: db
Kullanıcı: postgres
Şifre: postgres
```

---

## 🛠️ Yaygın Komutlar

### Servisleri Yönetme

```bash
# Tüm servisleri başlat
docker-compose up -d

# Tüm servisleri durdur
docker-compose down

# Servisleri sil (volumes dahil)
docker-compose down -v

# Logs göster
docker-compose logs -f

# Backend logları
docker-compose logs -f backend

# Frontend logları
docker-compose logs -f frontend

# Database logları
docker-compose logs -f db
```

### Container İçinde Komut Çalıştırma

```bash
# Backend container'a gir
docker-compose exec backend bash

# Frontend container'a gir (Node.js yok, Nginx var)
docker-compose exec frontend sh

# Python yönetim komutu çalıştır
docker-compose exec backend python manage.py createsuperuser

# Django shell
docker-compose exec backend python manage.py shell

# Requirements güncelle ve install et
docker-compose exec backend pip install -r requirements.txt
```

### İmage Yönetimi

```bash
# Yeniden build et
docker-compose build --no-cache

# Tüm images sil
docker image prune -a

# Mevcut images listele
docker image ls
```

---

## 🔧 Environment Variables

### Backend (.env)
```env
DEBUG=True
SECRET_KEY=django-insecure-dev-key-change-in-production
ALLOWED_HOSTS=*
DB_NAME=megayapi_master
DB_USER=postgres
DB_PASSWORD=postgres
DB_HOST=db
DB_PORT=5432
```

**Production için:**
```env
DEBUG=False
SECRET_KEY=<generate-strong-secret>
ALLOWED_HOSTS=yourdomain.com,www.yourdomain.com
DB_PASSWORD=<strong-password>
```

---

## 📊 Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Docker Network                        │
├─────────────────┬─────────────────┬─────────────────────┤
│                 │                 │                     │
│  Frontend       │  Backend        │  Database           │
│  (Nginx)        │  (Django)       │  (PostgreSQL)       │
│  :3000          │  :8000          │  :5432              │
│                 │                 │                     │
│  ├─ React App   │  ├─ DRF API    │  ├─ megayapi_master │
│  └─ Build dist  │  ├─ Migrations │  └─ Adminer :8080   │
│                 │  └─ Static files│                     │
└─────────────────┴─────────────────┴─────────────────────┘
```

---

## 🐛 Sorun Giderme

### Problem: "Cannot connect to Docker daemon"
```bash
# Docker daemon'ı başlat
sudo systemctl start docker

# Veya Docker Desktop açın
```

### Problem: "Port already in use"
```bash
# Port'u kullanan işlemi bul
lsof -i :3000
lsof -i :8000
lsof -i :5432

# Container'ı sil ve yeniden başlat
docker-compose down -v
docker-compose up --build
```

### Problem: "Database connection refused"
```bash
# Database container'ın sağlık durumunu kontrol et
docker-compose ps

# Logs'u kontrol et
docker-compose logs db

# Container'ı yeniden başlat
docker-compose restart db
```

### Problem: "Static files not found"
```bash
# Backend container'da static files topla
docker-compose exec backend python manage.py collectstatic --noinput

# Container'ı rebuild et
docker-compose build backend
docker-compose up -d backend
```

### Problem: "npm install failed"
```bash
# node_modules'i sil
rm -rf frontend/node_modules

# Container rebuild et
docker-compose build --no-cache frontend
docker-compose up frontend
```

---

## 📈 Production Deployment

### docker-compose.prod.yml oluşturun:
```yaml
version: '3.8'

services:
  db:
    image: postgres:15-alpine
    restart: always
    environment:
      POSTGRES_DB: megayapi_master
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: ${DB_PASSWORD}  # Environment'dan oku
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"

  backend:
    build: .
    restart: always
    command: gunicorn core.wsgi:application --bind 0.0.0.0:8000
    volumes:
      - static_volume:/app/staticfiles
      - media_volume:/app/media
    ports:
      - "8000:8000"
    environment:
      DEBUG: "False"
      SECRET_KEY: ${SECRET_KEY}
      ALLOWED_HOSTS: ${ALLOWED_HOSTS}
    depends_on:
      - db

  frontend:
    build: .
    restart: always
    ports:
      - "80:80"
      - "443:443"
    depends_on:
      - backend

volumes:
  postgres_data:
  static_volume:
  media_volume:
```

### Production Commands:
```bash
# Production image build
docker-compose -f docker-compose.prod.yml build

# Production deployment
docker-compose -f docker-compose.prod.yml up -d

# Environment variables set
export SECRET_KEY="your-secure-key"
export DB_PASSWORD="your-secure-password"
export ALLOWED_HOSTS="yourdomain.com,www.yourdomain.com"
```

---

## 📝 Önemli Notlar

1. **Development vs Production**
   - Development: `docker-compose.yml` (DEBUG=True, oto-reload)
   - Production: `docker-compose.prod.yml` (DEBUG=False, Gunicorn)

2. **Volumes**
   - PostgreSQL data persistor `postgres_data` volume'de tutulur
   - Static files `static_volume`'de saklanır
   - Media files `media_volume`'de saklanır

3. **Security**
   - `.env` file'ını `.gitignore`'a ekleyin
   - Production'da strong SECRET_KEY ve DB password kullanın
   - ALLOWED_HOSTS doğru şekilde ayarlayın

4. **Performance**
   - Frontend production build ile optimize edilir
   - Backend Gunicorn ile multiple workers çalıştırılabilir
   - Database indexes optimize edilmelidir

---

## 🆘 Yardım

### Tüm servisleri sıfırla:
```bash
docker-compose down -v
docker-compose up --build
```

### Logs Şu Şekilde Kontrol Edin:
```bash
# Hepsi
docker-compose logs

# Son 100 satır
docker-compose logs --tail=100

# İzle (realtime)
docker-compose logs -f

# Sadece backend
docker-compose logs -f backend
```

### Container'ın içine gir:
```bash
docker-compose exec backend bash
docker-compose exec frontend sh
```

---

**Son Güncelleme:** 20 Ocak 2026
**Versiyon:** 1.0
