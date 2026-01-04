"""
URLs for Database Manager
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import CompanyDatabaseViewSet

router = DefaultRouter()
router.register(r'companies', CompanyDatabaseViewSet, basename='company-database')

urlpatterns = [
    path('', include(router.urls)),
]
