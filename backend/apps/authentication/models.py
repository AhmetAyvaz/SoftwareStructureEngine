"""
Authentication Models
Extended user profile and session management
"""
from django.db import models
from django.contrib.auth.models import User, Group, Permission
from django.utils.translation import gettext_lazy as _
import secrets


class UserProfile(models.Model):
    """
    Extended user profile with additional information
    """
    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name='profile',
        verbose_name=_("User")
    )

    company_code = models.CharField(
        max_length=50,
        blank=True,
        verbose_name=_("Company Code"),
        help_text=_("Default company database for this user")
    )

    phone = models.CharField(
        max_length=20,
        blank=True,
        verbose_name=_("Phone")
    )

    avatar = models.ImageField(
        upload_to='avatars/',
        blank=True,
        null=True,
        verbose_name=_("Avatar")
    )

    preferences = models.JSONField(
        default=dict,
        blank=True,
        verbose_name=_("User Preferences"),
        help_text=_("UI preferences, theme, language, etc.")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'user_profiles'
        verbose_name = _("User Profile")
        verbose_name_plural = _("User Profiles")

    def __str__(self):
        return f"{self.user.username} Profile"


class LoginHistory(models.Model):
    """
    Track user login history for security
    """
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='login_history',
        verbose_name=_("User")
    )

    ip_address = models.GenericIPAddressField(
        verbose_name=_("IP Address")
    )

    user_agent = models.CharField(
        max_length=500,
        blank=True,
        verbose_name=_("User Agent")
    )

    login_time = models.DateTimeField(
        auto_now_add=True,
        verbose_name=_("Login Time")
    )

    logout_time = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name=_("Logout Time")
    )

    is_successful = models.BooleanField(
        default=True,
        verbose_name=_("Is Successful")
    )

    class Meta:
        db_table = 'login_history'
        verbose_name = _("Login History")
        verbose_name_plural = _("Login History")
        ordering = ['-login_time']

    def __str__(self):
        return f"{self.user.username} - {self.login_time}"


class PasswordResetToken(models.Model):
    """
    Password reset tokens for 'Forgot Password' functionality
    """
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='password_reset_tokens',
        verbose_name=_("User")
    )

    token = models.CharField(
        max_length=100,
        unique=True,
        verbose_name=_("Reset Token")
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
        verbose_name=_("Created At")
    )

    expires_at = models.DateTimeField(
        verbose_name=_("Expires At")
    )

    is_used = models.BooleanField(
        default=False,
        verbose_name=_("Is Used")
    )

    class Meta:
        db_table = 'password_reset_tokens'
        verbose_name = _("Password Reset Token")
        verbose_name_plural = _("Password Reset Tokens")
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user.username} - {self.token[:10]}..."

    @staticmethod
    def generate_token():
        """Generate a secure random token"""
        return secrets.token_urlsafe(32)


class RoleExtended(models.Model):
    """
    Extended role information for Django Groups
    This extends Django's built-in Group model with additional metadata
    """
    group = models.OneToOneField(
        Group,
        on_delete=models.CASCADE,
        related_name='extended',
        verbose_name=_("Group")
    )

    description = models.TextField(
        blank=True,
        verbose_name=_("Description")
    )

    # Permission flags
    can_view_pages = models.BooleanField(
        default=True,
        verbose_name=_("Can View Pages"),
        help_text=_("Can view table pages")
    )

    can_create_pages = models.BooleanField(
        default=False,
        verbose_name=_("Can Create Pages"),
        help_text=_("Can create new table pages")
    )

    can_edit_pages = models.BooleanField(
        default=False,
        verbose_name=_("Can Edit Pages"),
        help_text=_("Can edit existing table pages")
    )

    can_delete_pages = models.BooleanField(
        default=False,
        verbose_name=_("Can Delete Pages"),
        help_text=_("Can delete table pages")
    )

    can_manage_buttons = models.BooleanField(
        default=False,
        verbose_name=_("Can Manage Buttons"),
        help_text=_("Can add/edit/delete buttons")
    )

    can_manage_columns = models.BooleanField(
        default=False,
        verbose_name=_("Can Manage Columns"),
        help_text=_("Can add/edit/delete columns")
    )

    can_manage_users = models.BooleanField(
        default=False,
        verbose_name=_("Can Manage Users"),
        help_text=_("Can create/edit/delete users")
    )

    can_manage_roles = models.BooleanField(
        default=False,
        verbose_name=_("Can Manage Roles"),
        help_text=_("Can create/edit/delete roles")
    )

    can_export_data = models.BooleanField(
        default=True,
        verbose_name=_("Can Export Data"),
        help_text=_("Can export data to PDF/Excel")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'role_extended'
        verbose_name = _("Role Extended")
        verbose_name_plural = _("Roles Extended")

    def __str__(self):
        return f"{self.group.name} Extended"
