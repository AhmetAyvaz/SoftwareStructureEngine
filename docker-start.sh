#!/bin/bash

# Color codes
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}🐳 MegaYapı Docker Quick Start${NC}"
echo "=================================="
echo ""

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo -e "${RED}✗ Docker is not installed${NC}"
    echo "Please install Docker from: https://www.docker.com/products/docker-desktop"
    exit 1
fi

# Check if Docker is running
if ! docker ps &> /dev/null; then
    echo -e "${RED}✗ Docker daemon is not running${NC}"
    echo "Please start Docker daemon"
    exit 1
fi

echo -e "${GREEN}✓ Docker is installed and running${NC}"
echo ""

# Check if Docker Compose is installed
if ! command -v docker-compose &> /dev/null; then
    echo -e "${RED}✗ Docker Compose is not installed${NC}"
    echo "Please install Docker Compose from: https://docs.docker.com/compose/install/"
    exit 1
fi

echo -e "${GREEN}✓ Docker Compose is installed${NC}"
echo ""

# Menu
echo "What would you like to do?"
echo "1. Build and start all services (first time setup)"
echo "2. Start services (background mode)"
echo "3. View logs"
echo "4. Stop services"
echo "5. Reset everything (delete all data)"
echo "6. Create admin user"
echo ""

read -p "Enter your choice (1-6): " choice

case $choice in
    1)
        echo -e "${BLUE}🔨 Building and starting services...${NC}"
        docker-compose up --build
        ;;
    2)
        echo -e "${BLUE}🚀 Starting services in background...${NC}"
        docker-compose up -d
        sleep 3
        echo ""
        echo -e "${GREEN}✅ Services started!${NC}"
        echo ""
        echo "Access points:"
        echo -e "  🌐 Frontend:  ${BLUE}http://localhost:3000${NC}"
        echo -e "  🔌 Backend:   ${BLUE}http://localhost:8000${NC}"
        echo -e "  🗄️  Database UI: ${BLUE}http://localhost:8080${NC}"
        echo ""
        echo "Useful commands:"
        echo "  • View logs:     docker-compose logs -f"
        echo "  • Backend shell: docker-compose exec backend bash"
        echo "  • Stop services: docker-compose down"
        ;;
    3)
        echo -e "${BLUE}📋 Showing logs (Ctrl+C to stop)...${NC}"
        docker-compose logs -f
        ;;
    4)
        echo -e "${BLUE}⏹️  Stopping services...${NC}"
        docker-compose down
        echo -e "${GREEN}✅ Services stopped${NC}"
        ;;
    5)
        echo -e "${YELLOW}⚠️  This will delete all data (containers, volumes)${NC}"
        read -p "Are you sure? (y/N): " confirm
        if [ "$confirm" = "y" ] || [ "$confirm" = "Y" ]; then
            echo "Resetting..."
            docker-compose down -v
            echo -e "${GREEN}✅ Everything reset${NC}"
            echo "Run again to start fresh setup"
        else
            echo "Cancelled"
        fi
        ;;
    6)
        if ! docker-compose ps | grep -q backend; then
            echo -e "${RED}✗ Backend service is not running${NC}"
            echo "Please start services first: run this script and select option 2"
            exit 1
        fi
        echo -e "${BLUE}👤 Creating admin user...${NC}"
        docker-compose exec backend python manage.py createsuperuser
        ;;
    *)
        echo -e "${RED}Invalid choice${NC}"
        exit 1
        ;;
esac

echo ""
echo -e "${GREEN}Done!${NC}"
