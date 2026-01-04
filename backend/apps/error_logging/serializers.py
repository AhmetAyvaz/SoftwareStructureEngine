"""
Serializers for Error Logging
"""
from rest_framework import serializers
from .models import ErrorLog


class ErrorLogSerializer(serializers.ModelSerializer):
    """Serializer for ErrorLog model"""
    user_username = serializers.CharField(source='user.username', read_only=True)
    resolved_by_username = serializers.CharField(source='resolved_by.username', read_only=True)

    class Meta:
        model = ErrorLog
        fields = [
            'id',
            'user',
            'user_username',
            'error_type',
            'severity',
            'message',
            'traceback',
            'request_path',
            'request_method',
            'request_data',
            'context_data',
            'user_agent',
            'ip_address',
            'is_resolved',
            'resolved_at',
            'resolved_by',
            'resolved_by_username',
            'resolution_notes',
            'created_at'
        ]
        read_only_fields = [
            'user', 'error_type', 'severity', 'message',
            'traceback', 'request_path', 'request_method',
            'request_data', 'context_data', 'user_agent',
            'ip_address', 'created_at'
        ]
