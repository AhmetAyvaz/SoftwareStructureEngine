#!/bin/bash

echo "🚀 PostgreSQL Migration Script"
echo "================================"
echo ""

# PostgreSQL servisini başlat
echo "1️⃣ Starting PostgreSQL service..."
sudo systemctl start postgresql
sudo systemctl enable postgresql

# Servis durumunu kontrol et
echo ""
echo "2️⃣ Checking PostgreSQL status..."
sudo systemctl status postgresql --no-pager | head -10

# Veritabanı bağlantısını test et
echo ""
echo "3️⃣ Testing database connection..."
cd /home/ahmetayvaz/Documents/SoftwareStructureEngine/backend
source venv/bin/activate

python manage.py shell << 'EOF'
from django.db import connection
try:
    with connection.cursor() as cursor:
        cursor.execute("SELECT version();")
        version = cursor.fetchone()[0]
        print(f"✅ PostgreSQL Connected!")
        print(f"Version: {version[:60]}...")
except Exception as e:
    print(f"❌ Connection failed: {e}")
    exit(1)
EOF

# Migration çalıştır
echo ""
echo "4️⃣ Running migrations..."
python manage.py migrate

# SQLite verilerini PostgreSQL'e aktar
echo ""
echo "5️⃣ Importing data from SQLite..."
python manage.py loaddata sqlite_data_backup.json

# Eski Django sunucularını durdur
echo ""
echo "6️⃣ Stopping old Django servers..."
pkill -f "manage.py runserver"
sleep 2

# Celery servislerini durdur
echo ""
echo "7️⃣ Stopping old Celery services..."
pkill -f "celery.*worker"
pkill -f "celery.*beat"
sleep 2

# Django sunucusunu başlat
echo ""
echo "8️⃣ Starting Django server on port 8001..."
python manage.py runserver 0.0.0.0:8001 > /tmp/django_postgresql.log 2>&1 &
sleep 3

# Celery worker başlat
echo ""
echo "9️⃣ Starting Celery worker..."
celery -A core worker --loglevel=info > /tmp/celery_worker_postgresql.log 2>&1 &
sleep 2

# Celery beat başlat
echo ""
echo "🔟 Starting Celery beat..."
celery -A core beat --loglevel=info > /tmp/celery_beat_postgresql.log 2>&1 &

echo ""
echo "================================"
echo "✅ Migration completed!"
echo ""
echo "📊 Services:"
echo "   - Django: http://localhost:8001"
echo "   - Frontend: http://localhost:5174"
echo "   - Database: PostgreSQL (megayapi_master)"
echo ""
echo "📝 Logs:"
echo "   - Django: tail -f /tmp/django_postgresql.log"
echo "   - Celery Worker: tail -f /tmp/celery_worker_postgresql.log"
echo "   - Celery Beat: tail -f /tmp/celery_beat_postgresql.log"
echo ""
echo "🗑️  SQLite backup: db.sqlite3.backup.*"
echo ""
