"""
Page URLs
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views

router = DefaultRouter()
router.register(r'pages', views.PageViewSet, basename='page')
router.register(r'page-buttons', views.PageButtonViewSet, basename='page-button')

urlpatterns = router.urls
