.PHONY: help build up down logs restart shell migrate createsuperuser clean

help:
	@echo "🐳 MegaYapı Docker Commands"
	@echo ""
	@echo "Build & Start:"
	@echo "  make build          - Build all Docker images"
	@echo "  make up             - Start all services"
	@echo "  make up-d           - Start services in background"
	@echo "  make down           - Stop all services"
	@echo "  make restart        - Restart all services"
	@echo ""
	@echo "Database:"
	@echo "  make migrate        - Run Django migrations"
	@echo "  make createsuperuser - Create admin user"
	@echo "  make db-shell       - Access PostgreSQL shell"
	@echo ""
	@echo "Logs & Debug:"
	@echo "  make logs           - Show all logs (follow)"
	@echo "  make logs-backend   - Show backend logs"
	@echo "  make logs-frontend  - Show frontend logs"
	@echo "  make logs-db        - Show database logs"
	@echo "  make shell          - Access backend container shell"
	@echo ""
	@echo "Cleanup:"
	@echo "  make clean          - Remove all containers and volumes"
	@echo "  make clean-volumes  - Remove only volumes"
	@echo "  make clean-images   - Remove all Docker images"
	@echo ""
	@echo "Status:"
	@echo "  make ps             - Show running containers"
	@echo "  make status         - Show services health status"

build:
	docker-compose build --no-cache

up:
	docker-compose up

up-d:
	docker-compose up -d
	@echo "✅ Services started in background"
	@echo "🌐 Frontend: http://localhost:3000"
	@echo "🔌 Backend:  http://localhost:8000"
	@echo "🗄️  Database: http://localhost:8080 (Adminer)"

down:
	docker-compose down

restart:
	docker-compose restart

logs:
	docker-compose logs -f

logs-backend:
	docker-compose logs -f backend

logs-frontend:
	docker-compose logs -f frontend

logs-db:
	docker-compose logs -f db

shell:
	docker-compose exec backend bash

db-shell:
	docker-compose exec db psql -U postgres -d megayapi_master

migrate:
	docker-compose exec backend python manage.py migrate

createsuperuser:
	docker-compose exec backend python manage.py createsuperuser

ps:
	docker-compose ps

status:
	@echo "Checking service health..."
	@docker-compose exec -T backend python -c "print('✅ Backend is running')" 2>/dev/null || echo "❌ Backend is down"
	@docker-compose exec -T db pg_isready -U postgres 2>/dev/null | grep -q "accepting" && echo "✅ Database is running" || echo "❌ Database is down"
	@docker-compose exec -T frontend wget -O /dev/null -q http://localhost/ && echo "✅ Frontend is running" || echo "❌ Frontend is down"

clean: down
	docker-compose down -v
	@echo "✅ Containers and volumes removed"

clean-volumes:
	docker volume rm megayapi_db megayapi_static megayapi_media 2>/dev/null || true
	@echo "✅ Volumes removed"

clean-images:
	docker-compose down
	docker rmi megayapi_backend megayapi_frontend 2>/dev/null || true
	@echo "✅ Docker images removed"

# Development helpers
install-deps-backend:
	docker-compose exec backend pip install -r requirements.txt

install-deps-frontend:
	docker-compose exec frontend npm install

# Production deployment
production-build:
	docker-compose -f docker-compose.yml -f docker-compose.prod.yml build

production-up:
	docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d
	@echo "✅ Production services started"

# Initialize (first run)
init: build up migrate createsuperuser
	@echo "✅ MegaYapı initialized successfully!"
	@echo "🌐 Visit http://localhost:3000 to start using the application"
