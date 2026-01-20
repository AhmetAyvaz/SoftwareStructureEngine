#!/bin/bash

# MegaYapı - Uygulama Başlatıcı
# Backend ve Frontend sunucularını başlatır, tarayıcıda açar

set -e

# Renkler
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
BACKEND_DIR="$PROJECT_DIR/backend"
FRONTEND_DIR="$PROJECT_DIR/frontend"

echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}  🚀 MegaYapı - Metadata-Driven Application Engine${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"

# Eski süreçleri temizle
echo -e "${YELLOW}🔄 Eski süreçler kontrol ediliyor...${NC}"
pkill -f "manage.py runserver" 2>/dev/null || true
pkill -f "vite" 2>/dev/null || true
sleep 1

# PostgreSQL kontrolü
echo -e "${YELLOW}🐘 PostgreSQL kontrol ediliyor...${NC}"
if pg_isready -h localhost -p 5432 -U postgres > /dev/null 2>&1; then
    echo -e "${GREEN}✅ PostgreSQL çalışıyor${NC}"
else
    echo -e "${YELLOW}⚠️  PostgreSQL çalışmıyor, başlatılıyor...${NC}"
    sudo systemctl start postgresql 2>/dev/null || sudo service postgresql start 2>/dev/null || true
    sleep 2
fi

# Backend başlat
echo -e "${YELLOW}🔧 Backend başlatılıyor...${NC}"
cd "$BACKEND_DIR"
source venv/bin/activate
python manage.py runserver 0.0.0.0:8000 > /tmp/backend.log 2>&1 &
BACKEND_PID=$!
echo -e "${GREEN}✅ Backend başlatıldı (PID: $BACKEND_PID) - http://localhost:8000${NC}"
echo -e "${GREEN}   Backend logs: /tmp/backend.log${NC}"

# Frontend başlat
echo -e "${YELLOW}⚛️  Frontend başlatılıyor...${NC}"
cd "$FRONTEND_DIR"
npm run dev > /dev/null 2>&1 &
FRONTEND_PID=$!
echo -e "${GREEN}✅ Frontend başlatıldı (PID: $FRONTEND_PID) - http://localhost:5174${NC}"

# Sunucuların hazır olmasını bekle
echo -e "${YELLOW}⏳ Sunucular hazırlanıyor...${NC}"
sleep 3

# Tarayıcıda aç
echo -e "${YELLOW}🌐 Tarayıcı açılıyor...${NC}"
if command -v xdg-open > /dev/null; then
    xdg-open "http://localhost:5174" 2>/dev/null &
elif command -v gnome-open > /dev/null; then
    gnome-open "http://localhost:5174" 2>/dev/null &
elif command -v open > /dev/null; then
    open "http://localhost:5174" 2>/dev/null &
fi

echo ""
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}  ✅ Uygulama başarıyla başlatıldı!${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo -e "  ${GREEN}Frontend:${NC} http://localhost:5174"
echo -e "  ${GREEN}Backend:${NC}  http://localhost:8000"
echo -e "  ${GREEN}Admin:${NC}    http://localhost:8000/admin"
echo ""
echo -e "${YELLOW}  Durdurmak için: ./stop.sh veya Ctrl+C${NC}"
echo ""

# Ctrl+C ile düzgün kapatma
trap "echo -e '\n${YELLOW}🛑 Sunucular durduruluyor...${NC}'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; echo -e '${GREEN}✅ Tamamlandı${NC}'; exit 0" SIGINT SIGTERM

# Bekle
wait
