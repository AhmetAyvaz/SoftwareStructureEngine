# MegaYapı - Kurulum Kılavuzu

## Hızlı Başlangıç (Docker ile)

En hızlı yol Docker Compose kullanmaktır:

```bash
# Projeyi klonlayın
git clone <repository-url>
cd MegaYapı

# Docker Compose ile başlatın
docker-compose up -d

# Veritabanı migrations
docker-compose exec backend python manage.py migrate

# Superuser oluşturun
docker-compose exec backend python manage.py createsuperuser

# Servislere erişim:
# Frontend: http://localhost:3000
# Backend: http://localhost:8000
# Admin: http://localhost:8000/admin
```

## Manuel Kurulum

### Gereksinimler

- Python 3.11+
- Node.js 18+
- PostgreSQL 15+
- Git

### 1. Backend Kurulumu

```bash
cd backend

# Virtual environment oluştur
python -m venv venv

# Aktive et
# Linux/Mac:
source venv/bin/activate
# Windows:
venv\Scripts\activate

# Dependencies
pip install -r requirements.txt

# Environment dosyası
cp .env.example .env
# .env dosyasını düzenleyin:
# - SECRET_KEY (django-admin'den alın)
# - Database credentials
# - CORS settings

# Migrations
python manage.py makemigrations
python manage.py migrate

# Superuser
python manage.py createsuperuser

# Static files
python manage.py collectstatic --noinput

# Development server
python manage.py runserver
```

### 2. Frontend Kurulumu

```bash
cd frontend

# Dependencies
npm install

# Development server
npm run dev

# Production build
npm run build
```

### 3. PostgreSQL Veritabanı

```bash
# PostgreSQL'e bağlan
psql -U postgres

# Veritabanı oluştur
CREATE DATABASE megayapi_master;

# Kullanıcı oluştur (opsiyonel)
CREATE USER megayapi_user WITH PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE megayapi_master TO megayapi_user;
```

## İlk Konfigürasyon

### 1. Admin Panele Giriş

http://localhost:8000/admin adresine gidin ve superuser bilgilerinizle giriş yapın.

### 2. Company Database Ekleyin

**Database Manager → Company Databases → Add**

```
Company Name: Test Şirketi
Company Code: test_company
DB Engine: PostgreSQL
DB Name: test_company_db
DB Host: localhost
DB Port: 5432
DB User: postgres
DB Password: postgres
Is Active: ✓
```

Önce bu veritabanını PostgreSQL'de oluşturun:

```sql
CREATE DATABASE test_company_db;
```

### 3. Test Tablosu Oluşturun

Test için bir invoices tablosu:

```sql
-- test_company_db veritabanında çalıştırın
CREATE TABLE invoices (
    id SERIAL PRIMARY KEY,
    invoice_no VARCHAR(50) UNIQUE NOT NULL,
    customer_name VARCHAR(200) NOT NULL,
    total_amount DECIMAL(10,2) NOT NULL,
    status VARCHAR(20) DEFAULT 'pending',
    invoice_date DATE NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Örnek veri
INSERT INTO invoices (invoice_no, customer_name, total_amount, status, invoice_date)
VALUES
    ('INV-2024-001', 'ABC Şirketi', 5000.00, 'pending', '2024-01-15'),
    ('INV-2024-002', 'XYZ Ltd.', 3500.00, 'approved', '2024-01-16'),
    ('INV-2024-003', 'Test A.Ş.', 7200.00, 'pending', '2024-01-17');
```

### 4. Table Metadata Ekleyin

**Metadata Engine → Table Metadata → Add**

```
Table Name: invoices
Display Name: Faturalar
Database Alias: test_company
Default Page Size: 25
Allow Export PDF: ✓
Allow Export Excel: ✓
Form Mode: dialog
```

### 5. Column Metadata Ekleyin

Her kolon için:

| Column Name | Display Name | Data Type | Input Type | Visible Table | Sortable | Filterable | Order |
|------------|--------------|-----------|------------|---------------|----------|------------|-------|
| id | ID | number | number | ✓ | ✓ | ✓ | 1 |
| invoice_no | Fatura No | string | text | ✓ | ✓ | ✓ | 2 |
| customer_name | Müşteri | string | text | ✓ | ✓ | ✓ | 3 |
| total_amount | Tutar | number | number | ✓ | ✓ | ✓ | 4 |
| status | Durum | string | select | ✓ | ✓ | ✓ | 5 |
| invoice_date | Tarih | date | date | ✓ | ✓ | ✓ | 6 |

**status** kolonu için Options:

```json
[
  {"value": "pending", "label": "Beklemede"},
  {"value": "approved", "label": "Onaylandı"},
  {"value": "rejected", "label": "Reddedildi"}
]
```

### 6. Button Metadata Ekleyin

**Approve Button:**
```
Button Name: approve
Display Text: Onayla
Button Type: row
Button Style: success
Function Name: kayit_onayla
Show Condition: status==pending
Requires Confirmation: ✓
Confirmation Message: Bu kaydı onaylamak istediğinizden emin misiniz?
Order: 1
```

**Reject Button:**
```
Button Name: reject
Display Text: Reddet
Display Text: Reddet
Button Type: row
Button Style: danger
Function Name: kayit_reddet
Show Condition: status==pending
Requires Confirmation: ✓
Order: 2
```

### 7. Frontend'de Görüntüleme

http://localhost:5173/table/invoices adresine gidin.

Tablonuzu göreceksiniz:
- Kolon başlıklarına hover yaparak filtre uygulayabilirsiniz
- Sıralama yapabilirsiniz
- Sadece "pending" statusundaki kayıtlarda "Onayla" ve "Reddet" butonları görünecek
- Export PDF/Excel butonları çalışacak
- Satıra tıklayarak detayları görebilirsiniz

## Test Etme

### Backend Tests

```bash
cd backend
pytest

# Coverage ile
pytest --cov=apps --cov-report=html
```

### Frontend Tests

```bash
cd frontend
npm run lint
npm run test  # (jest kurulumu gerekir)
```

## Production Deployment

### 1. Environment Variables

Production için `.env` dosyasını güncelleyin:

```env
DEBUG=False
SECRET_KEY=<generate-strong-key>
ALLOWED_HOSTS=yourdomain.com,www.yourdomain.com
CORS_ALLOWED_ORIGINS=https://yourdomain.com

DB_NAME=megayapi_production
DB_USER=megayapi_user
DB_PASSWORD=<strong-password>
DB_HOST=db-server.example.com
DB_PORT=5432
```

### 2. Static Files

```bash
python manage.py collectstatic --noinput
```

### 3. Gunicorn (Production Server)

```bash
pip install gunicorn

gunicorn core.wsgi:application \
    --bind 0.0.0.0:8000 \
    --workers 4 \
    --access-logfile - \
    --error-logfile -
```

### 4. Nginx Configuration

```nginx
server {
    listen 80;
    server_name yourdomain.com;

    location /static/ {
        alias /path/to/staticfiles/;
    }

    location /media/ {
        alias /path/to/media/;
    }

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

### 5. SSL Certificate (Let's Encrypt)

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d yourdomain.com
```

## Troubleshooting

### Database Connection Error

```bash
# Test PostgreSQL connection
psql -U postgres -h localhost

# Check if database exists
psql -U postgres -c "\l"
```

### Port Already in Use

```bash
# Kill process on port 8000
lsof -ti:8000 | xargs kill -9

# Kill process on port 5173
lsof -ti:5173 | xargs kill -9
```

### Migration Errors

```bash
# Reset migrations (DEVELOPMENT ONLY!)
python manage.py migrate --fake apps.metadata zero
python manage.py migrate apps.metadata
```

### Docker Issues

```bash
# Rebuild containers
docker-compose down
docker-compose build --no-cache
docker-compose up -d

# View logs
docker-compose logs -f backend
docker-compose logs -f frontend
```

## Useful Commands

```bash
# Create new app
python manage.py startapp myapp

# Create migrations
python manage.py makemigrations

# Run migrations
python manage.py migrate

# Create superuser
python manage.py createsuperuser

# Django shell
python manage.py shell

# Database shell
python manage.py dbshell

# Check for issues
python manage.py check

# Run development server
python manage.py runserver

# Collect static files
python manage.py collectstatic
```

## Support

For issues and questions:
- Check README.md for architecture details
- Review error logs in Django admin
- Check browser console for frontend errors
- Review server logs: `docker-compose logs -f`

## Next Steps

1. Customize ozelbutonolustur.py functions
2. Add more tables and metadata
3. Customize frontend styling
4. Add user permissions
5. Setup backup strategy
6. Configure monitoring (Sentry, etc.)
7. Setup CI/CD pipeline

---

**Happy Coding!** 🚀
