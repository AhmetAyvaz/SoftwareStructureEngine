"""
Action Dispatcher Models
Logs all button actions for audit trail
"""
from django.db import models
from django.contrib.auth.models import User
from django.utils.translation import gettext_lazy as _


class ActionLog(models.Model):
    """
    Logs all actions triggered by buttons.
    Provides audit trail and debugging capability.
    """

    STATUS_CHOICES = [
        ('success', 'Success'),
        ('error', 'Error'),
        ('pending', 'Pending'),
    ]

    user = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        verbose_name=_("User")
    )

    function_name = models.CharField(
        max_length=100,
        verbose_name=_("Function Name")
    )

    table_name = models.CharField(
        max_length=100,
        verbose_name=_("Table Name")
    )

    row_id = models.CharField(
        max_length=500,
        verbose_name=_("Row ID(s)"),
        help_text=_("Can be single ID or comma-separated list for bulk actions")
    )

    request_data = models.JSONField(
        default=dict,
        verbose_name=_("Request Data")
    )

    response_data = models.JSONField(
        null=True,
        blank=True,
        verbose_name=_("Response Data")
    )

    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='pending',
        verbose_name=_("Status")
    )

    error_message = models.TextField(
        blank=True,
        verbose_name=_("Error Message")
    )

    execution_time = models.FloatField(
        null=True,
        blank=True,
        verbose_name=_("Execution Time (seconds)")
    )

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'action_logs'
        verbose_name = _("Action Log")
        verbose_name_plural = _("Action Logs")
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'created_at']),
            models.Index(fields=['function_name', 'created_at']),
            models.Index(fields=['status', 'created_at']),
        ]

    def __str__(self):
        return f"{self.function_name} by {self.user} at {self.created_at}"
