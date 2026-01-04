"""
Database Manager Views
API endpoints for managing company databases
"""
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAdminUser
from django.conf import settings
from .models import CompanyDatabase
from .router import load_company_databases, ensure_database_loaded


class CompanyDatabaseViewSet(viewsets.ModelViewSet):
    """
    ViewSet for managing company databases.
    Only accessible by admin users.
    """
    queryset = CompanyDatabase.objects.all()
    permission_classes = [IsAdminUser]
    lookup_field = 'company_code'

    def get_serializer_class(self):
        from .serializers import CompanyDatabaseSerializer
        return CompanyDatabaseSerializer

    def perform_create(self, serializer):
        """Reload databases after creating a new one"""
        instance = serializer.save()
        settings.DATABASES.update(load_company_databases())
        return instance

    def perform_update(self, serializer):
        """Reload databases after updating"""
        instance = serializer.save()
        settings.DATABASES.update(load_company_databases())
        return instance

    @action(detail=False, methods=['post'])
    def reload_databases(self, request):
        """
        Manually reload all company databases.
        POST /api/database/companies/reload_databases/
        """
        try:
            databases = load_company_databases()
            settings.DATABASES.update(databases)
            return Response({
                'status': 'success',
                'message': f'Loaded {len(databases) - 1} company databases',
                'databases': list(databases.keys())
            })
        except Exception as e:
            return Response({
                'status': 'error',
                'message': str(e)
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    @action(detail=True, methods=['post'])
    def test_connection(self, request, company_code=None):
        """
        Test database connection for a specific company.
        POST /api/database/companies/{company_code}/test_connection/
        """
        from django.db import connections
        from django.db.utils import OperationalError

        # Ensure database is loaded
        if not ensure_database_loaded(company_code):
            return Response({
                'status': 'error',
                'message': f'Company database {company_code} not found or inactive'
            }, status=status.HTTP_404_NOT_FOUND)

        # Test connection
        try:
            conn = connections[company_code]
            conn.cursor()
            return Response({
                'status': 'success',
                'message': f'Successfully connected to {company_code} database'
            })
        except OperationalError as e:
            return Response({
                'status': 'error',
                'message': f'Connection failed: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
