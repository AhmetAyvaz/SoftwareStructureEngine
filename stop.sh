#!/bin/bash

# MegaYapı - Sunucu Durdurma
# Backend ve Frontend sunucularını durdurur

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${YELLOW}🛑 Sunucular durduruluyor...${NC}"

# Django sunucusunu durdur
pkill -f "manage.py runserver" 2>/dev/null && echo -e "${GREEN}✅ Backend durduruldu${NC}" || echo "Backend zaten durmuş"

# Vite sunucusunu durdur
pkill -f "vite" 2>/dev/null && echo -e "${GREEN}✅ Frontend durduruldu${NC}" || echo "Frontend zaten durmuş"

echo -e "${GREEN}✅ Tüm sunucular durduruldu${NC}"
