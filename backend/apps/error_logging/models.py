"""
Error Logging Models
Comprehensive error tracking and logging for the application
"""
from django.db import models
from django.contrib.auth.models import User
from django.utils.translation import gettext_lazy as _


class ErrorLog(models.Model):
    """
    Logs all application errors with full traceback.
    Provides detailed error information for debugging.
    """

    SEVERITY_CHOICES = [
        ('debug', 'Debug'),
        ('info', 'Info'),
        ('warning', 'Warning'),
        ('error', 'Error'),
        ('critical', 'Critical'),
    ]

    ERROR_TYPE_CHOICES = [
        ('api', 'API Error'),
        ('database', 'Database Error'),
        ('validation', 'Validation Error'),
        ('permission', 'Permission Error'),
        ('system', 'System Error'),
        ('custom', 'Custom Error'),
    ]

    user = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        verbose_name=_("User")
    )

    error_type = models.CharField(
        max_length=20,
        choices=ERROR_TYPE_CHOICES,
        default='system',
        verbose_name=_("Error Type")
    )

    severity = models.CharField(
        max_length=20,
        choices=SEVERITY_CHOICES,
        default='error',
        verbose_name=_("Severity")
    )

    message = models.TextField(
        verbose_name=_("Error Message")
    )

    traceback = models.TextField(
        blank=True,
        verbose_name=_("Traceback")
    )

    # Request information
    request_path = models.CharField(
        max_length=500,
        blank=True,
        verbose_name=_("Request Path")
    )

    request_method = models.CharField(
        max_length=10,
        blank=True,
        verbose_name=_("Request Method")
    )

    request_data = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("Request Data")
    )

    # Context information
    context_data = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("Context Data"),
        help_text=_("Additional context information")
    )

    # User agent and IP
    user_agent = models.CharField(
        max_length=500,
        blank=True,
        verbose_name=_("User Agent")
    )

    ip_address = models.GenericIPAddressField(
        null=True,
        blank=True,
        verbose_name=_("IP Address")
    )

    # Resolution
    is_resolved = models.BooleanField(
        default=False,
        verbose_name=_("Is Resolved")
    )

    resolved_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name=_("Resolved At")
    )

    resolved_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='resolved_errors',
        verbose_name=_("Resolved By")
    )

    resolution_notes = models.TextField(
        blank=True,
        verbose_name=_("Resolution Notes")
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'error_logs'
        verbose_name = _("Error Log")
        verbose_name_plural = _("Error Logs")
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'created_at']),
            models.Index(fields=['error_type', 'created_at']),
            models.Index(fields=['severity', 'created_at']),
            models.Index(fields=['is_resolved', 'created_at']),
        ]

    def __str__(self):
        return f"[{self.severity.upper()}] {self.error_type} at {self.created_at}"

    @classmethod
    def log_error(cls, error, request=None, user=None, error_type='system',
                  severity='error', context=None):
        """
        Convenience method to log an error.

        Args:
            error (Exception): The exception object
            request (HttpRequest, optional): Django request object
            user (User, optional): User who encountered the error
            error_type (str, optional): Type of error
            severity (str, optional): Error severity
            context (dict, optional): Additional context data

        Returns:
            ErrorLog: Created error log instance
        """
        import traceback as tb

        error_log = cls(
            user=user,
            error_type=error_type,
            severity=severity,
            message=str(error),
            traceback=tb.format_exc(),
            context_data=context or {}
        )

        if request:
            error_log.request_path = request.path
            error_log.request_method = request.method
            error_log.user_agent = request.META.get('HTTP_USER_AGENT', '')
            error_log.ip_address = cls._get_client_ip(request)

            # Safely get request data
            try:
                if request.method in ['POST', 'PUT', 'PATCH']:
                    error_log.request_data = request.data if hasattr(request, 'data') else {}
            except:
                pass

        error_log.save()
        return error_log

    @staticmethod
    def _get_client_ip(request):
        """Get client IP address from request"""
        x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
        if x_forwarded_for:
            ip = x_forwarded_for.split(',')[0]
        else:
            ip = request.META.get('REMOTE_ADDR')
        return ip
