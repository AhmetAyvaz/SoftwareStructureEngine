"""
Error Logging Views
API endpoints for accessing error logs (admin only)
"""
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAdminUser
from django.utils import timezone
from .models import ErrorLog


class ErrorLogViewSet(viewsets.ReadOnlyModelViewSet):
    """
    ViewSet for viewing error logs.
    Only accessible by admin users.
    """
    queryset = ErrorLog.objects.all()
    permission_classes = [IsAdminUser]

    def get_serializer_class(self):
        from .serializers import ErrorLogSerializer
        return ErrorLogSerializer

    @action(detail=False, methods=['get'])
    def stats(self, request):
        """
        Get error statistics.
        GET /api/errors/logs/stats/
        """
        from django.db.models import Count
        from datetime import timedelta

        now = timezone.now()
        last_24h = now - timedelta(hours=24)
        last_7d = now - timedelta(days=7)

        stats = {
            'total': ErrorLog.objects.count(),
            'unresolved': ErrorLog.objects.filter(is_resolved=False).count(),
            'last_24h': ErrorLog.objects.filter(created_at__gte=last_24h).count(),
            'last_7d': ErrorLog.objects.filter(created_at__gte=last_7d).count(),
            'by_severity': dict(
                ErrorLog.objects.values('severity').annotate(count=Count('id'))
                .values_list('severity', 'count')
            ),
            'by_type': dict(
                ErrorLog.objects.values('error_type').annotate(count=Count('id'))
                .values_list('error_type', 'count')
            ),
        }

        return Response(stats)

    @action(detail=True, methods=['post'])
    def resolve(self, request, pk=None):
        """
        Mark an error as resolved.
        POST /api/errors/logs/{id}/resolve/
        Body: {"notes": "Resolution notes"}
        """
        error_log = self.get_object()
        notes = request.data.get('notes', '')

        error_log.is_resolved = True
        error_log.resolved_at = timezone.now()
        error_log.resolved_by = request.user
        error_log.resolution_notes = notes
        error_log.save()

        return Response({
            'status': 'success',
            'message': 'Error marked as resolved'
        })

    @action(detail=True, methods=['post'])
    def unresolve(self, request, pk=None):
        """
        Mark an error as unresolved.
        POST /api/errors/logs/{id}/unresolve/
        """
        error_log = self.get_object()

        error_log.is_resolved = False
        error_log.resolved_at = None
        error_log.resolved_by = None
        error_log.resolution_notes = ''
        error_log.save()

        return Response({
            'status': 'success',
            'message': 'Error marked as unresolved'
        })
