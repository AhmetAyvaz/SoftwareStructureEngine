"""
URLs for Action Dispatcher
"""
from django.urls import path
from .views import dispatch_action, list_available_functions

urlpatterns = [
    path('dispatch/', dispatch_action, name='dispatch-action'),
    path('functions/', list_available_functions, name='list-functions'),
]
