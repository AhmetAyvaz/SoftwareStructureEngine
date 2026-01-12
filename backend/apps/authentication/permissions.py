"""
Custom Permission Classes and Helper Functions
Dynamic permission checking for pages, tables, and buttons
"""
from rest_framework.permissions import BasePermission
from .models import PagePermission, TablePermission, ButtonPermission


# ============================================================================
# HELPER FUNCTIONS
# ============================================================================

def user_has_system_permission(user, permission_name):
    """
    Check if user has a specific system-level permission

    Args:
        user: Django User object
        permission_name: str (e.g., 'can_manage_users', 'can_manage_roles')

    Returns:
        bool: True if user has permission
    """
    if user.is_superuser:
        return True

    for group in user.groups.all():
        if hasattr(group, 'extended'):
            if getattr(group.extended, permission_name, False):
                return True

    return False


def user_can_access_page(user, page_path):
    """
    Check if user can access a specific page

    Args:
        user: Django User object
        page_path: str (e.g., '/integrations', '/triggers')

    Returns:
        bool: True if user can access page
    """
    if user.is_superuser:
        return True

    for group in user.groups.all():
        if PagePermission.objects.filter(
            role=group,
            page_path=page_path,
            can_access=True
        ).exists():
            return True

    return False


def user_can_view_table(user, table_name):
    """
    Check if user can view a specific table

    Args:
        user: Django User object
        table_name: str

    Returns:
        bool: True if user can view table
    """
    if user.is_superuser:
        return True

    for group in user.groups.all():
        if TablePermission.objects.filter(
            role=group,
            table_name=table_name,
            can_view=True
        ).exists():
            return True

    return False


def user_can_create_in_table(user, table_name):
    """Check if user can create records in table"""
    if user.is_superuser:
        return True

    for group in user.groups.all():
        if TablePermission.objects.filter(
            role=group,
            table_name=table_name,
            can_create=True
        ).exists():
            return True

    return False


def user_can_update_in_table(user, table_name):
    """Check if user can update records in table"""
    if user.is_superuser:
        return True

    for group in user.groups.all():
        if TablePermission.objects.filter(
            role=group,
            table_name=table_name,
            can_update=True
        ).exists():
            return True

    return False


def user_can_delete_in_table(user, table_name):
    """Check if user can delete records in table"""
    if user.is_superuser:
        return True

    for group in user.groups.all():
        if TablePermission.objects.filter(
            role=group,
            table_name=table_name,
            can_delete=True
        ).exists():
            return True

    return False


def user_can_see_button(user, button_id):
    """
    Check if user can see a specific button

    Args:
        user: Django User object
        button_id: int (button ID from ButtonMetadata)

    Returns:
        bool: True if user can see button
    """
    if user.is_superuser:
        return True

    for group in user.groups.all():
        if ButtonPermission.objects.filter(
            role=group,
            button_id=button_id,
            can_see=True
        ).exists():
            return True

    return False


def get_user_table_permissions(user, table_name):
    """
    Get all table permissions for user

    Returns:
        dict: {'can_view': bool, 'can_create': bool, 'can_update': bool, 'can_delete': bool}
    """
    if user.is_superuser:
        return {
            'can_view': True,
            'can_create': True,
            'can_update': True,
            'can_delete': True
        }

    permissions = {
        'can_view': False,
        'can_create': False,
        'can_update': False,
        'can_delete': False
    }

    for group in user.groups.all():
        table_perms = TablePermission.objects.filter(
            role=group,
            table_name=table_name
        ).first()

        if table_perms:
            permissions['can_view'] |= table_perms.can_view
            permissions['can_create'] |= table_perms.can_create
            permissions['can_update'] |= table_perms.can_update
            permissions['can_delete'] |= table_perms.can_delete

    return permissions


def get_user_visible_buttons(user, table_name):
    """
    Get list of button IDs user can see for a table

    Returns:
        list: [button_id1, button_id2, ...]
    """
    if user.is_superuser:
        # Superuser can see all buttons
        # Return empty list to signal "all buttons allowed"
        return None

    visible_button_ids = []

    for group in user.groups.all():
        button_perms = ButtonPermission.objects.filter(
            role=group,
            table_name=table_name,
            can_see=True
        )

        for perm in button_perms:
            if perm.button_id not in visible_button_ids:
                visible_button_ids.append(perm.button_id)

    return visible_button_ids


# ============================================================================
# CUSTOM PERMISSION CLASSES
# ============================================================================

class HasSystemPermission(BasePermission):
    """
    Custom permission to check system-level permissions
    Usage in views: permission_classes = [HasSystemPermission]
    Set required_permission = 'can_manage_users' in view
    """

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False

        if request.user.is_superuser:
            return True

        # Get required permission from view
        required_permission = getattr(view, 'required_permission', None)

        if not required_permission:
            return False

        return user_has_system_permission(request.user, required_permission)


class CanAccessPage(BasePermission):
    """
    Custom permission to check page access
    Usage: Set required_page = '/integrations' in view
    """

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False

        if request.user.is_superuser:
            return True

        required_page = getattr(view, 'required_page', None)

        if not required_page:
            return False

        return user_can_access_page(request.user, required_page)


class CanViewTable(BasePermission):
    """
    Custom permission to check table view access
    Usage: Set required_table = 'customers' in view
    """

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False

        if request.user.is_superuser:
            return True

        required_table = getattr(view, 'required_table', None)

        if not required_table:
            return False

        return user_can_view_table(request.user, required_table)


class CanModifyTable(BasePermission):
    """
    Custom permission to check table modification rights (create/update/delete)
    Checks permission based on request method
    """

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False

        if request.user.is_superuser:
            return True

        required_table = getattr(view, 'required_table', None)

        if not required_table:
            return False

        # Check permission based on HTTP method
        if request.method == 'POST':
            return user_can_create_in_table(request.user, required_table)
        elif request.method in ['PUT', 'PATCH']:
            return user_can_update_in_table(request.user, required_table)
        elif request.method == 'DELETE':
            return user_can_delete_in_table(request.user, required_table)

        # For GET requests, check view permission
        return user_can_view_table(request.user, required_table)
