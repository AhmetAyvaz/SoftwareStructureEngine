"""
Authentication Serializers
"""
from rest_framework import serializers
from django.contrib.auth.models import User, Group, Permission
from .models import UserProfile, LoginHistory, PasswordResetToken, RoleExtended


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
            'can_view_pages',
            'can_create_pages',
            'can_edit_pages',
            'can_delete_pages',
            'can_manage_buttons',
            'can_manage_columns',
            'can_manage_users',
            'can_manage_roles',
            'can_export_data',
            'created_at',
            'updated_at'
        ]


class GroupSerializer(serializers.ModelSerializer):
    """Serializer for Django Group (Role)"""
    extended = RoleExtendedSerializer(read_only=True)
    permissions_count = serializers.SerializerMethodField()

    class Meta:
        model = Group
        fields = ['id', 'name', 'permissions', 'extended', 'permissions_count']

    def get_permissions_count(self, obj):
        return obj.permissions.count()


class UserSerializer(serializers.ModelSerializer):
    """Serializer for user with profile"""
    profile = UserProfileSerializer(read_only=True)
    groups = GroupSerializer(many=True, read_only=True)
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
            'group_ids',
            'password',
            'permissions'
        ]
        extra_kwargs = {
            'password': {'write_only': True}
        }

    def get_permissions(self, obj):
        """Get aggregated permissions from all user's groups"""
        if obj.is_superuser:
            return {
                'can_view_pages': True,
                'can_create_pages': True,
                'can_edit_pages': True,
                'can_delete_pages': True,
                'can_manage_buttons': True,
                'can_manage_columns': True,
                'can_manage_users': True,
                'can_manage_roles': True,
                'can_export_data': True,
            }

        permissions = {
            'can_view_pages': False,
            'can_create_pages': False,
            'can_edit_pages': False,
            'can_delete_pages': False,
            'can_manage_buttons': False,
            'can_manage_columns': False,
            'can_manage_users': False,
            'can_manage_roles': False,
            'can_export_data': False,
        }

        for group in obj.groups.all():
            if hasattr(group, 'extended'):
                ext = group.extended
                permissions['can_view_pages'] |= ext.can_view_pages
                permissions['can_create_pages'] |= ext.can_create_pages
                permissions['can_edit_pages'] |= ext.can_edit_pages
                permissions['can_delete_pages'] |= ext.can_delete_pages
                permissions['can_manage_buttons'] |= ext.can_manage_buttons
                permissions['can_manage_columns'] |= ext.can_manage_columns
                permissions['can_manage_users'] |= ext.can_manage_users
                permissions['can_manage_roles'] |= ext.can_manage_roles
                permissions['can_export_data'] |= ext.can_export_data

        return permissions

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
