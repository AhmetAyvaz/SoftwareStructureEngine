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


class OTPToken(models.Model):
    """
    OTP (One-Time Password) tokens for secure password change
    Users receive a 6-digit code via email to verify password changes
    """
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='otp_tokens',
        verbose_name=_("User")
    )

    otp_code = models.CharField(
        max_length=6,
        verbose_name=_("OTP Code")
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
        db_table = 'otp_tokens'
        verbose_name = _("OTP Token")
        verbose_name_plural = _("OTP Tokens")
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user.username} - {self.otp_code}"

    @staticmethod
    def generate_otp():
        """Generate a random 6-digit OTP code"""
        import random
        return ''.join([str(random.randint(0, 9)) for _ in range(6)])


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

    # System-Level Permissions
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

    can_manage_tables = models.BooleanField(
        default=False,
        verbose_name=_("Can Manage Tables"),
        help_text=_("Can create/edit/delete tables")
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

    can_manage_dialogs = models.BooleanField(
        default=False,
        verbose_name=_("Can Manage Dialogs"),
        help_text=_("Can create/edit/delete dialogs")
    )

    can_manage_integrations = models.BooleanField(
        default=False,
        verbose_name=_("Can Manage Integrations"),
        help_text=_("Can create/edit/delete integrations")
    )

    can_manage_triggers = models.BooleanField(
        default=False,
        verbose_name=_("Can Manage Triggers"),
        help_text=_("Can create/edit/delete triggers")
    )

    can_manage_reports = models.BooleanField(
        default=False,
        verbose_name=_("Can Manage Reports"),
        help_text=_("Can create/edit/delete reports")
    )

    can_manage_matchings = models.BooleanField(
        default=False,
        verbose_name=_("Can Manage Table Matchings"),
        help_text=_("Can create/edit/delete table matchings")
    )

    can_export_data = models.BooleanField(
        default=False,
        verbose_name=_("Can Export Data"),
        help_text=_("Can export data to PDF/Excel")
    )

    # UI Preferences
    show_module_categories = models.BooleanField(
        default=True,
        verbose_name=_("Show Module Categories"),
        help_text=_("Show sidebar menu with collapsible categories (Yönetim, Sistem, Sayfalarım). If disabled, shows flat list.")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'role_extended'
        verbose_name = _("Role Extended")
        verbose_name_plural = _("Roles Extended")

    def __str__(self):
        return f"{self.group.name} Extended"


class PagePermission(models.Model):
    """
    Page-level permissions for roles
    Dynamic: When a page is deleted, permissions are auto-deleted via CASCADE
    """
    role = models.ForeignKey(
        Group,
        on_delete=models.CASCADE,
        related_name='page_permissions',
        verbose_name=_("Role")
    )

    page_path = models.CharField(
        max_length=200,
        verbose_name=_("Page Path"),
        help_text=_("URL path of the page (e.g., /integrations, /triggers)")
    )

    page_name = models.CharField(
        max_length=100,
        verbose_name=_("Page Name"),
        help_text=_("Display name of the page")
    )

    can_access = models.BooleanField(
        default=False,
        verbose_name=_("Can Access"),
        help_text=_("Can access this page")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'page_permissions'
        verbose_name = _("Page Permission")
        verbose_name_plural = _("Page Permissions")
        unique_together = [['role', 'page_path']]

    def __str__(self):
        return f"{self.role.name} - {self.page_name}"


class TablePermission(models.Model):
    """
    Table-level CRUD permissions for roles
    Dynamic: Permissions are linked by table_name (not FK) for flexibility
    When a table is deleted, cleanup happens via signals
    """
    role = models.ForeignKey(
        Group,
        on_delete=models.CASCADE,
        related_name='table_permissions',
        verbose_name=_("Role")
    )

    table_name = models.CharField(
        max_length=100,
        verbose_name=_("Table Name"),
        help_text=_("Name of the table")
    )

    can_view = models.BooleanField(
        default=False,
        verbose_name=_("Can View"),
        help_text=_("Can view table data")
    )

    can_create = models.BooleanField(
        default=False,
        verbose_name=_("Can Create"),
        help_text=_("Can create new records")
    )

    can_update = models.BooleanField(
        default=False,
        verbose_name=_("Can Update"),
        help_text=_("Can edit existing records")
    )

    can_delete = models.BooleanField(
        default=False,
        verbose_name=_("Can Delete"),
        help_text=_("Can delete records")
    )

    can_export_pdf = models.BooleanField(
        default=False,
        verbose_name=_("Can Export PDF"),
        help_text=_("Can export table data to PDF")
    )

    can_export_excel = models.BooleanField(
        default=False,
        verbose_name=_("Can Export Excel"),
        help_text=_("Can export table data to Excel")
    )

    can_change_view_settings = models.BooleanField(
        default=False,
        verbose_name=_("Can Change View Settings"),
        help_text=_("Can modify column visibility and table view settings")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'table_permissions'
        verbose_name = _("Table Permission")
        verbose_name_plural = _("Table Permissions")
        unique_together = [['role', 'table_name']]

    def __str__(self):
        return f"{self.role.name} - {self.table_name}"


class ButtonPermission(models.Model):
    """
    Button-level visibility permissions for roles
    Dynamic: When a button is deleted, permissions are auto-deleted via CASCADE
    """
    role = models.ForeignKey(
        Group,
        on_delete=models.CASCADE,
        related_name='button_permissions',
        verbose_name=_("Role")
    )

    button_id = models.IntegerField(
        verbose_name=_("Button ID"),
        help_text=_("ID of the button from ButtonMetadata")
    )

    button_name = models.CharField(
        max_length=100,
        verbose_name=_("Button Name"),
        help_text=_("Name of the button for reference")
    )

    table_name = models.CharField(
        max_length=100,
        verbose_name=_("Table Name"),
        help_text=_("Table this button belongs to")
    )

    can_see = models.BooleanField(
        default=False,
        verbose_name=_("Can See"),
        help_text=_("Can see and use this button")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'button_permissions'
        verbose_name = _("Button Permission")
        verbose_name_plural = _("Button Permissions")
        unique_together = [['role', 'button_id']]

    def __str__(self):
        return f"{self.role.name} - {self.button_name}"


class UserVisibilityPermission(models.Model):
    """
    User visibility permissions for roles
    Controls which users can be seen by users with this role
    """
    role = models.ForeignKey(
        Group,
        on_delete=models.CASCADE,
        related_name='user_visibility_permissions',
        verbose_name=_("Role")
    )

    visible_user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='visible_to_roles',
        verbose_name=_("Visible User"),
        help_text=_("User that can be seen by this role")
    )

    can_view = models.BooleanField(
        default=True,
        verbose_name=_("Can View"),
        help_text=_("Can see this user in lists and interactions")
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'user_visibility_permissions'
        verbose_name = _("User Visibility Permission")
        verbose_name_plural = _("User Visibility Permissions")
        unique_together = [['role', 'visible_user']]

    def __str__(self):
        return f"{self.role.name} can see {self.visible_user.username}"
