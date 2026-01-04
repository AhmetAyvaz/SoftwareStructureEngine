"""
Custom Exception Handlers
Handles exceptions and logs them appropriately
"""
from rest_framework.views import exception_handler as drf_exception_handler
from rest_framework.response import Response
from rest_framework import status
from django.conf import settings
from .models import ErrorLog


def custom_exception_handler(exc, context):
    """
    Custom exception handler for Django REST Framework.
    Logs all errors and returns appropriate responses based on user type.

    For Super Admin:
        - Detailed error message
        - Full traceback
        - Context information

    For Regular Users:
        - Generic error message
        - No technical details
    """
    # Call DRF's default exception handler first
    response = drf_exception_handler(exc, context)

    # Get request and user from context
    request = context.get('request')
    user = request.user if request and hasattr(request, 'user') else None

    # Determine error type and severity
    error_type = 'api'
    severity = 'error'

    if response is None:
        # Unhandled exception
        severity = 'critical'
        error_type = 'system'

    # Log the error
    try:
        # Don't pass the context - it may contain non-serializable objects
        error_log = ErrorLog.log_error(
            error=exc,
            request=request,
            user=user if user and user.is_authenticated else None,
            error_type=error_type,
            severity=severity,
            context=None  # Changed from context to None to avoid serialization issues
        )

        error_id = error_log.id
    except Exception as log_error:
        # If logging fails, print to console and continue
        print(f"Failed to log error: {log_error}")
        error_id = None

    # Print traceback for debugging
    if settings.DEBUG:
        import traceback
        print("\n" + "="*80)
        print(f"ERROR in {request.path if request else 'Unknown'}")
        print("="*80)
        traceback.print_exc()
        print("="*80 + "\n")

    # Build response
    if response is None:
        # Create response for unhandled exceptions
        response = Response({
            'status': 'error',
            'message': 'An unexpected error occurred',
            'error_id': error_id
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    # Customize response based on user role
    if user and (user.is_staff or user.is_superuser):
        # Detailed response for admin users
        response.data = {
            'status': 'error',
            'message': str(exc),
            'error_id': error_id,
            'error_type': error_type,
            'details': response.data if hasattr(response, 'data') else {}
        }

        if settings.DEBUG:
            import traceback
            response.data['traceback'] = traceback.format_exc()
    else:
        # Generic response for regular users
        response.data = {
            'status': 'error',
            'message': _get_user_friendly_message(exc),
            'error_id': error_id
        }

    return response


def _get_user_friendly_message(exc):
    """
    Convert technical exception to user-friendly message.
    """
    error_messages = {
        'ValidationError': 'Girdiğiniz bilgilerde hata var. Lütfen kontrol edin.',
        'PermissionDenied': 'Bu işlemi yapmaya yetkiniz yok.',
        'NotAuthenticated': 'Lütfen giriş yapın.',
        'NotFound': 'İstediğiniz kayıt bulunamadı.',
        'MethodNotAllowed': 'Bu işlem desteklenmiyor.',
        'DatabaseError': 'Veritabanı hatası oluştu. Lütfen daha sonra tekrar deneyin.',
        'ConnectionError': 'Bağlantı hatası oluştu. Lütfen internet bağlantınızı kontrol edin.',
    }

    exc_name = type(exc).__name__

    return error_messages.get(
        exc_name,
        'Bir hata oluştu. Lütfen daha sonra tekrar deneyin.'
    )
