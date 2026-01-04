"""
Schema Builder URLs
"""
from django.urls import path
from . import views

urlpatterns = [
    path('create-table/', views.create_table_with_metadata, name='create-table'),
    path('add-column/', views.add_column_to_table, name='add-column'),
]
