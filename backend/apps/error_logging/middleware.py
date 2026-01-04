"""
Error Logging Middleware
Catches all unhandled exceptions and logs them
"""
from django.utils.deprecation import MiddlewareMixin
from .models import ErrorLog


class ErrorLoggingMiddleware(MiddlewareMixin):
    """
    Middleware to catch and log all unhandled exceptions.
    This provides a safety net for errors not caught by the exception handler.
    """

    def process_exception(self, request, exception):
        """
        Called when a view raises an exception.
        """
        user = request.user if hasattr(request, 'user') and request.user.is_authenticated else None

        # Log the error
        ErrorLog.log_error(
            error=exception,
            request=request,
            user=user,
            error_type='system',
            severity='error'
        )

        # Return None to let Django's default exception handling continue
        return None
