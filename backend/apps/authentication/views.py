"""
Authentication Views
JWT-based authentication with login/logout
"""
from rest_framework import status, viewsets
from rest_framework.decorators import api_view, permission_classes, action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from .models import UserProfile, LoginHistory
from .serializers import (
    LoginSerializer,
    UserSerializer,
    RegisterSerializer,
    ChangePasswordSerializer,
    UserProfileSerializer,
    LoginHistorySerializer
)


def get_tokens_for_user(user):
    """Generate JWT tokens for user"""
    refresh = RefreshToken.for_user(user)
    return {
        'refresh': str(refresh),
        'access': str(refresh.access_token),
    }


def get_client_ip(request):
    """Get client IP address from request"""
    x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
    if x_forwarded_for:
        ip = x_forwarded_for.split(',')[0]
    else:
        ip = request.META.get('REMOTE_ADDR')
    return ip


@api_view(['POST'])
@permission_classes([AllowAny])
def login_view(request):
    """
    Login endpoint
    POST /api/auth/login/
    Body: {"username": "...", "password": "..."}
    """
    serializer = LoginSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    username = serializer.validated_data['username']
    password = serializer.validated_data['password']

    user = authenticate(username=username, password=password)

    if user is None:
        # Log failed login
        LoginHistory.objects.create(
            user=User.objects.filter(username=username).first() or None,
            ip_address=get_client_ip(request),
            user_agent=request.META.get('HTTP_USER_AGENT', ''),
            is_successful=False
        )

        return Response({
            'error': 'Invalid credentials'
        }, status=status.HTTP_401_UNAUTHORIZED)

    if not user.is_active:
        return Response({
            'error': 'User account is disabled'
        }, status=status.HTTP_403_FORBIDDEN)

    # Log successful login
    login_record = LoginHistory.objects.create(
        user=user,
        ip_address=get_client_ip(request),
        user_agent=request.META.get('HTTP_USER_AGENT', ''),
        is_successful=True
    )

    # Generate tokens
    tokens = get_tokens_for_user(user)

    # Get user data
    user_serializer = UserSerializer(user)

    return Response({
        'tokens': tokens,
        'user': user_serializer.data,
        'login_id': login_record.id
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def logout_view(request):
    """
    Logout endpoint
    POST /api/auth/logout/
    Body: {"refresh": "..."}
    """
    try:
        refresh_token = request.data.get('refresh')
        if refresh_token:
            token = RefreshToken(refresh_token)
            token.blacklist()

        # Update logout time in login history
        login_id = request.data.get('login_id')
        if login_id:
            from django.utils import timezone
            LoginHistory.objects.filter(id=login_id).update(logout_time=timezone.now())

        return Response({
            'message': 'Successfully logged out'
        })
    except Exception as e:
        return Response({
            'error': str(e)
        }, status=status.HTTP_400_BAD_REQUEST)


@api_view(['POST'])
@permission_classes([AllowAny])
def register_view(request):
    """
    Register new user
    POST /api/auth/register/
    """
    serializer = RegisterSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    user = serializer.save()

    # Generate tokens
    tokens = get_tokens_for_user(user)

    # Get user data
    user_serializer = UserSerializer(user)

    return Response({
        'tokens': tokens,
        'user': user_serializer.data,
        'message': 'User created successfully'
    }, status=status.HTTP_201_CREATED)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def current_user_view(request):
    """
    Get current user information
    GET /api/auth/me/
    """
    serializer = UserSerializer(request.user)
    return Response(serializer.data)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def change_password_view(request):
    """
    Change user password
    POST /api/auth/change-password/
    """
    serializer = ChangePasswordSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    user = request.user

    # Check old password
    if not user.check_password(serializer.validated_data['old_password']):
        return Response({
            'error': 'Old password is incorrect'
        }, status=status.HTTP_400_BAD_REQUEST)

    # Set new password
    user.set_password(serializer.validated_data['new_password'])
    user.save()

    return Response({
        'message': 'Password changed successfully'
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def refresh_token_view(request):
    """
    Refresh access token
    POST /api/auth/refresh/
    Body: {"refresh": "..."}
    """
    try:
        refresh_token = request.data.get('refresh')
        if not refresh_token:
            return Response({
                'error': 'Refresh token is required'
            }, status=status.HTTP_400_BAD_REQUEST)

        token = RefreshToken(refresh_token)
        return Response({
            'access': str(token.access_token)
        })
    except Exception as e:
        return Response({
            'error': str(e)
        }, status=status.HTTP_400_BAD_REQUEST)


class UserProfileViewSet(viewsets.ModelViewSet):
    """
    ViewSet for user profile management
    """
    queryset = UserProfile.objects.all()
    serializer_class = UserProfileSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        # Users can only see their own profile
        if self.request.user.is_staff:
            return UserProfile.objects.all()
        return UserProfile.objects.filter(user=self.request.user)

    @action(detail=False, methods=['get'])
    def me(self, request):
        """Get current user's profile"""
        profile, created = UserProfile.objects.get_or_create(user=request.user)
        serializer = self.get_serializer(profile)
        return Response(serializer.data)

    @action(detail=False, methods=['patch'])
    def update_preferences(self, request):
        """Update user preferences"""
        profile, created = UserProfile.objects.get_or_create(user=request.user)

        preferences = profile.preferences or {}
        preferences.update(request.data)

        profile.preferences = preferences
        profile.save()

        serializer = self.get_serializer(profile)
        return Response(serializer.data)


class LoginHistoryViewSet(viewsets.ReadOnlyModelViewSet):
    """
    ViewSet for login history (admin only)
    """
    queryset = LoginHistory.objects.all()
    serializer_class = LoginHistorySerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        if self.request.user.is_staff:
            return LoginHistory.objects.all()
        return LoginHistory.objects.filter(user=self.request.user)


# ============================================================================
# PASSWORD RESET (Forgot Password)
# ============================================================================

@api_view(['POST'])
@permission_classes([AllowAny])
def forgot_password_view(request):
    """
    Initiate password reset process
    POST /api/auth/forgot-password/
    Body: {"email": "user@example.com"}
    """
    from django.core.mail import send_mail
    from django.utils import timezone
    from datetime import timedelta
    from .models import PasswordResetToken

    email = request.data.get('email')

    if not email:
        return Response({
            'error': 'Email is required'
        }, status=status.HTTP_400_BAD_REQUEST)

    try:
        user = User.objects.get(email=email)
    except User.DoesNotExist:
        # Don't reveal that user doesn't exist
        return Response({
            'message': 'If this email exists, a password reset link has been sent'
        })

    # Generate token
    token = PasswordResetToken.generate_token()
    expires_at = timezone.now() + timedelta(hours=24)

    # Save token
    reset_token = PasswordResetToken.objects.create(
        user=user,
        token=token,
        expires_at=expires_at
    )

    # Send email
    reset_url = f"http://localhost:5173/reset-password/{token}"

    try:
        send_mail(
            subject='Şifre Sıfırlama - MegaYapı',
            message=f'''
Merhaba {user.username},

Şifrenizi sıfırlamak için aşağıdaki bağlantıya tıklayın:

{reset_url}

Bu bağlantı 24 saat geçerlidir.

Eğer bu isteği siz yapmadıysanız, bu e-postayı görmezden gelebilirsiniz.

Saygılarımızla,
MegaYapı Ekibi
            ''',
            from_email='noreply@megayapi.com',
            recipient_list=[email],
            fail_silently=False,
        )

        return Response({
            'message': 'Password reset email sent successfully',
            'token': token  # For development only, remove in production
        })

    except Exception as e:
        return Response({
            'error': f'Failed to send email: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([AllowAny])
def reset_password_view(request):
    """
    Reset password using token
    POST /api/auth/reset-password/
    Body: {"token": "...", "new_password": "..."}
    """
    from django.utils import timezone
    from .models import PasswordResetToken

    token = request.data.get('token')
    new_password = request.data.get('new_password')

    if not token or not new_password:
        return Response({
            'error': 'Token and new password are required'
        }, status=status.HTTP_400_BAD_REQUEST)

    try:
        reset_token = PasswordResetToken.objects.get(token=token, is_used=False)
    except PasswordResetToken.DoesNotExist:
        return Response({
            'error': 'Invalid or expired token'
        }, status=status.HTTP_400_BAD_REQUEST)

    # Check if token is expired
    if reset_token.expires_at < timezone.now():
        return Response({
            'error': 'Token has expired'
        }, status=status.HTTP_400_BAD_REQUEST)

    # Reset password
    user = reset_token.user
    user.set_password(new_password)
    user.save()

    # Mark token as used
    reset_token.is_used = True
    reset_token.save()

    return Response({
        'message': 'Password reset successfully'
    })


# ============================================================================
# USER MANAGEMENT (Admin Only)
# ============================================================================

from rest_framework.permissions import IsAdminUser
from .serializers import GroupSerializer, RoleExtendedSerializer
from django.contrib.auth.models import Group
from .models import RoleExtended


class UserManagementViewSet(viewsets.ModelViewSet):
    """
    ViewSet for user management (admin only)
    """
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        # Only superusers or users with can_manage_users permission can see all users
        user = self.request.user

        if user.is_superuser:
            return User.objects.all()

        # Check if user has can_manage_users permission
        has_permission = False
        for group in user.groups.all():
            if hasattr(group, 'extended') and group.extended.can_manage_users:
                has_permission = True
                break

        if has_permission:
            return User.objects.all()

        # Otherwise, user can only see themselves
        return User.objects.filter(id=user.id)

    @action(detail=False, methods=['post'])
    def create_user(self, request):
        """Create a new user"""
        # Check permission
        if not request.user.is_superuser:
            has_permission = False
            for group in request.user.groups.all():
                if hasattr(group, 'extended') and group.extended.can_manage_users:
                    has_permission = True
                    break

            if not has_permission:
                return Response({
                    'error': 'You do not have permission to create users'
                }, status=status.HTTP_403_FORBIDDEN)

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        return Response(
            UserSerializer(user).data,
            status=status.HTTP_201_CREATED
        )

    @action(detail=True, methods=['post'])
    def reset_user_password(self, request, pk=None):
        """Admin can reset user password"""
        user = self.get_object()
        new_password = request.data.get('new_password')

        if not new_password:
            return Response({
                'error': 'New password is required'
            }, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(new_password)
        user.save()

        return Response({
            'message': f'Password reset for user {user.username}'
        })


# ============================================================================
# ROLE MANAGEMENT (Admin Only)
# ============================================================================

class RoleManagementViewSet(viewsets.ModelViewSet):
    """
    ViewSet for role (group) management
    """
    queryset = Group.objects.all()
    serializer_class = GroupSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        # Only superusers or users with can_manage_roles permission can see roles
        user = self.request.user

        if user.is_superuser:
            return Group.objects.all()

        # Check if user has can_manage_roles permission
        has_permission = False
        for group in user.groups.all():
            if hasattr(group, 'extended') and group.extended.can_manage_roles:
                has_permission = True
                break

        if has_permission:
            return Group.objects.all()

        # Otherwise, user can only see their own groups
        return user.groups.all()

    @action(detail=False, methods=['post'])
    def create_role(self, request):
        """Create a new role with permissions"""
        # Check permission
        if not request.user.is_superuser:
            has_permission = False
            for group in request.user.groups.all():
                if hasattr(group, 'extended') and group.extended.can_manage_roles:
                    has_permission = True
                    break

            if not has_permission:
                return Response({
                    'error': 'You do not have permission to create roles'
                }, status=status.HTTP_403_FORBIDDEN)

        name = request.data.get('name')
        permissions_data = request.data.get('permissions', {})

        if not name:
            return Response({
                'error': 'Role name is required'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Create group
        group = Group.objects.create(name=name)

        # Create extended permissions
        RoleExtended.objects.create(
            group=group,
            description=request.data.get('description', ''),
            can_view_pages=permissions_data.get('can_view_pages', True),
            can_create_pages=permissions_data.get('can_create_pages', False),
            can_edit_pages=permissions_data.get('can_edit_pages', False),
            can_delete_pages=permissions_data.get('can_delete_pages', False),
            can_manage_buttons=permissions_data.get('can_manage_buttons', False),
            can_manage_columns=permissions_data.get('can_manage_columns', False),
            can_manage_users=permissions_data.get('can_manage_users', False),
            can_manage_roles=permissions_data.get('can_manage_roles', False),
            can_export_data=permissions_data.get('can_export_data', True),
        )

        serializer = GroupSerializer(group)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['patch'])
    def update_permissions(self, request, pk=None):
        """Update role permissions"""
        group = self.get_object()
        permissions_data = request.data.get('permissions', {})

        # Get or create extended permissions
        extended, created = RoleExtended.objects.get_or_create(group=group)

        # Update permissions
        for key, value in permissions_data.items():
            if hasattr(extended, key):
                setattr(extended, key, value)

        extended.save()

        serializer = GroupSerializer(group)
        return Response(serializer.data)
