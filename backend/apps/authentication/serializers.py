"""
Authentication Serializers
"""
from rest_framework import serializers
from django.contrib.auth.models import User, Group, Permission
from .models import (
    UserProfile, LoginHistory, PasswordResetToken, RoleExtended,
    PagePermission, TablePermission, ButtonPermission, UserVisibilityPermission
)


class UserProfileSerializer(serializers.ModelSerializer):
    """Serializer for user profile"""

    class Meta:
        model = UserProfile
        fields = [
            'id',
            'company_code',
            'phone',
            'avatar',
            'preferences',
            'created_at',
            'updated_at'
        ]


class RoleExtendedSerializer(serializers.ModelSerializer):
    """Serializer for extended role information"""

    class Meta:
        model = RoleExtended
        fields = [
            'id',
            'description',
            'can_manage_users',
            'can_manage_roles',
            'can_manage_tables',
            'can_manage_buttons',
            'can_manage_columns',
            'can_manage_dialogs',
            'can_manage_integrations',
            'can_manage_triggers',
            'can_manage_reports',
            'can_manage_matchings',
            'can_export_data',
            'show_module_categories',
            'created_at',
            'updated_at'
        ]


# ============================================================================
# DYNAMIC PERMISSIONS SERIALIZERS (Must be before GroupSerializer)
# ============================================================================

class PagePermissionSerializer(serializers.ModelSerializer):
    """Serializer for page permissions"""
    role_name = serializers.CharField(source='role.name', read_only=True)

    class Meta:
        model = PagePermission
        fields = [
            'id',
            'role',
            'role_name',
            'page_path',
            'page_name',
            'can_access',
            'created_at',
            'updated_at'
        ]


class TablePermissionSerializer(serializers.ModelSerializer):
    """Serializer for table permissions"""
    role_name = serializers.CharField(source='role.name', read_only=True)

    class Meta:
        model = TablePermission
        fields = [
            'id',
            'role',
            'role_name',
            'table_name',
            'can_view',
            'can_create',
            'can_update',
            'can_delete',
            'can_export_pdf',
            'can_export_excel',
            'can_change_view_settings',
            'created_at',
            'updated_at'
        ]


class ButtonPermissionSerializer(serializers.ModelSerializer):
    """Serializer for button permissions"""
    role_name = serializers.CharField(source='role.name', read_only=True)

    class Meta:
        model = ButtonPermission
        fields = [
            'id',
            'role',
            'role_name',
            'button_id',
            'button_name',
            'table_name',
            'can_see',
            'created_at',
            'updated_at'
        ]


class UserVisibilityPermissionSerializer(serializers.ModelSerializer):
    """Serializer for user visibility permissions"""
    role_name = serializers.CharField(source='role.name', read_only=True)
    visible_user_username = serializers.CharField(source='visible_user.username', read_only=True)
    visible_user_full_name = serializers.SerializerMethodField()

    class Meta:
        model = UserVisibilityPermission
        fields = [
            'id',
            'role',
            'role_name',
            'visible_user',
            'visible_user_username',
            'visible_user_full_name',
            'can_view',
            'created_at',
            'updated_at'
        ]

    def get_visible_user_full_name(self, obj):
        """Get full name or username of visible user"""
        if obj.visible_user.first_name and obj.visible_user.last_name:
            return f"{obj.visible_user.first_name} {obj.visible_user.last_name}"
        return obj.visible_user.username


class GroupSerializer(serializers.ModelSerializer):
    """Serializer for Django Group (Role)"""
    extended = RoleExtendedSerializer(read_only=True)
    permissions_count = serializers.SerializerMethodField()
    page_permissions = PagePermissionSerializer(many=True, read_only=True)
    table_permissions = TablePermissionSerializer(many=True, read_only=True)
    button_permissions = ButtonPermissionSerializer(many=True, read_only=True)
    user_visibility_permissions = UserVisibilityPermissionSerializer(many=True, read_only=True)

    class Meta:
        model = Group
        fields = [
            'id',
            'name',
            'permissions',
            'extended',
            'permissions_count',
            'page_permissions',
            'table_permissions',
            'button_permissions',
            'user_visibility_permissions'
        ]

    def get_permissions_count(self, obj):
        return obj.permissions.count()


class UserSerializer(serializers.ModelSerializer):
    """Serializer for user with profile"""
    profile = UserProfileSerializer(read_only=True)
    groups = GroupSerializer(many=True, read_only=True)
    role = serializers.SerializerMethodField()  # Primary role for sidebar settings
    group_ids = serializers.ListField(
        child=serializers.IntegerField(),
        write_only=True,
        required=False
    )
    # Show password only when creating/updating, not when reading
    password = serializers.CharField(write_only=True, required=False)
    permissions = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id',
            'username',
            'email',
            'first_name',
            'last_name',
            'is_staff',
            'is_superuser',
            'is_active',
            'date_joined',
            'profile',
            'groups',
            'role',
            'group_ids',
            'password',
            'permissions'
        ]
        extra_kwargs = {
            'password': {'write_only': True}
        }

    def get_role(self, obj):
        """Get primary role (first group) for sidebar settings"""
        first_group = obj.groups.first()
        if first_group:
            return GroupSerializer(first_group).data
        return None

    def get_permissions(self, obj):
        """Get aggregated permissions from all user's groups"""
        if obj.is_superuser:
            return {
                'system': {
                    'can_manage_users': True,
                    'can_manage_roles': True,
                    'can_manage_tables': True,
                    'can_manage_buttons': True,
                    'can_manage_columns': True,
                    'can_manage_dialogs': True,
                    'can_manage_integrations': True,
                    'can_manage_triggers': True,
                    'can_manage_reports': True,
                    'can_manage_matchings': True,
                    'can_export_data': True,
                },
                'pages': {},  # Superuser has access to all pages
                'tables': {},  # Superuser has access to all tables
                'buttons': {}  # Superuser can see all buttons
            }

        # System-level permissions
        system_permissions = {
            'can_manage_users': False,
            'can_manage_roles': False,
            'can_manage_tables': False,
            'can_manage_buttons': False,
            'can_manage_columns': False,
            'can_manage_dialogs': False,
            'can_manage_integrations': False,
            'can_manage_triggers': False,
            'can_manage_reports': False,
            'can_manage_matchings': False,
            'can_export_data': False,
        }

        # Aggregate system permissions from all groups
        for group in obj.groups.all():
            if hasattr(group, 'extended'):
                ext = group.extended
                system_permissions['can_manage_users'] |= ext.can_manage_users
                system_permissions['can_manage_roles'] |= ext.can_manage_roles
                system_permissions['can_manage_tables'] |= ext.can_manage_tables
                system_permissions['can_manage_buttons'] |= ext.can_manage_buttons
                system_permissions['can_manage_columns'] |= ext.can_manage_columns
                system_permissions['can_manage_dialogs'] |= ext.can_manage_dialogs
                system_permissions['can_manage_integrations'] |= ext.can_manage_integrations
                system_permissions['can_manage_triggers'] |= ext.can_manage_triggers
                system_permissions['can_manage_reports'] |= ext.can_manage_reports
                system_permissions['can_manage_matchings'] |= ext.can_manage_matchings
                system_permissions['can_export_data'] |= ext.can_export_data

        # Page permissions
        page_permissions = {}
        for group in obj.groups.all():
            for page_perm in group.page_permissions.all():
                if page_perm.can_access:
                    page_permissions[page_perm.page_path] = True

        # Table permissions
        table_permissions = {}
        for group in obj.groups.all():
            for table_perm in group.table_permissions.all():
                if table_perm.table_name not in table_permissions:
                    table_permissions[table_perm.table_name] = {
                        'can_view': False,
                        'can_create': False,
                        'can_update': False,
                        'can_delete': False,
                    }
                table_permissions[table_perm.table_name]['can_view'] |= table_perm.can_view
                table_permissions[table_perm.table_name]['can_create'] |= table_perm.can_create
                table_permissions[table_perm.table_name]['can_update'] |= table_perm.can_update
                table_permissions[table_perm.table_name]['can_delete'] |= table_perm.can_delete

        # Button permissions
        button_permissions = {}
        for group in obj.groups.all():
            for button_perm in group.button_permissions.all():
                if button_perm.can_see:
                    button_permissions[button_perm.button_id] = True

        return {
            'system': system_permissions,
            'pages': page_permissions,
            'tables': table_permissions,
            'buttons': button_permissions
        }

    def create(self, validated_data):
        group_ids = validated_data.pop('group_ids', [])
        password = validated_data.pop('password', None)

        user = User.objects.create(**validated_data)

        if password:
            user.set_password(password)
            user.save()

        # Create profile
        UserProfile.objects.get_or_create(user=user)

        # Assign groups
        if group_ids:
            user.groups.set(group_ids)

        return user

    def update(self, instance, validated_data):
        group_ids = validated_data.pop('group_ids', None)
        password = validated_data.pop('password', None)

        for attr, value in validated_data.items():
            setattr(instance, attr, value)

        if password:
            instance.set_password(password)

        instance.save()

        if group_ids is not None:
            instance.groups.set(group_ids)

        return instance


class LoginSerializer(serializers.Serializer):
    """Serializer for login"""
    username = serializers.CharField(required=True)
    password = serializers.CharField(required=True, write_only=True)


class RegisterSerializer(serializers.ModelSerializer):
    """Serializer for user registration"""
    password = serializers.CharField(write_only=True, required=True)
    password_confirm = serializers.CharField(write_only=True, required=True)

    class Meta:
        model = User
        fields = ['username', 'email', 'password', 'password_confirm', 'first_name', 'last_name']

    def validate(self, attrs):
        if attrs['password'] != attrs['password_confirm']:
            raise serializers.ValidationError({"password": "Passwords don't match"})
        return attrs

    def create(self, validated_data):
        validated_data.pop('password_confirm')
        user = User.objects.create_user(**validated_data)

        # Create profile
        UserProfile.objects.create(user=user)

        return user


class ChangePasswordSerializer(serializers.Serializer):
    """Serializer for password change"""
    old_password = serializers.CharField(required=True)
    new_password = serializers.CharField(required=True)
    new_password_confirm = serializers.CharField(required=True)

    def validate(self, attrs):
        if attrs['new_password'] != attrs['new_password_confirm']:
            raise serializers.ValidationError({"new_password": "Passwords don't match"})
        return attrs


class LoginHistorySerializer(serializers.ModelSerializer):
    """Serializer for login history"""
    username = serializers.CharField(source='user.username', read_only=True)

    class Meta:
        model = LoginHistory
        fields = [
            'id',
            'user',
            'username',
            'ip_address',
            'user_agent',
            'login_time',
            'logout_time',
            'is_successful'
        ]
