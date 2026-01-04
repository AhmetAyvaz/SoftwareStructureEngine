"""
Serializers for Database Manager
"""
from rest_framework import serializers
from .models import CompanyDatabase


class CompanyDatabaseSerializer(serializers.ModelSerializer):
    """Serializer for CompanyDatabase model"""

    class Meta:
        model = CompanyDatabase
        fields = [
            'id',
            'company_name',
            'company_code',
            'db_engine',
            'db_name',
            'db_host',
            'db_port',
            'db_user',
            'db_password',
            'db_options',
            'is_active',
            'created_at',
            'updated_at'
        ]
        read_only_fields = ['created_at', 'updated_at']
        extra_kwargs = {
            'db_password': {'write_only': True}
        }


class CompanyDatabaseListSerializer(serializers.ModelSerializer):
    """Simplified serializer for listing databases"""

    class Meta:
        model = CompanyDatabase
        fields = [
            'id',
            'company_name',
            'company_code',
            'db_engine',
            'is_active',
            'created_at'
        ]
