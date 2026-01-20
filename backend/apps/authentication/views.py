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
from django.core.mail import send_mail, get_connection
from django.conf import settings
from .models import UserProfile, LoginHistory
from .serializers import (
    LoginSerializer,
    UserSerializer,
    RegisterSerializer,
    ChangePasswordSerializer,
    UserProfileSerializer,
    LoginHistorySerializer
)


def get_email_connection():
    """
    Get email connection based on SMTPSettings from Mail Yönetimi page.
    Returns a connection configured from database settings.
    Raises exception if SMTP is not configured.
    """
    try:
        from apps.metadata.models import SMTPSettings
        smtp_settings = SMTPSettings.load()

        # Check if SMTP is configured and active
        if not smtp_settings:
            raise Exception('SMTP ayarları bulunamadı. Lütfen Mail Yönetimi sayfasından SMTP ayarlarını yapılandırın.')

        if not smtp_settings.is_active:
            raise Exception('SMTP ayarları aktif değil. Lütfen Mail Yönetimi sayfasından SMTP ayarlarını aktif edin.')

        if not smtp_settings.smtp_host:
            raise Exception('SMTP host bilgisi eksik. Lütfen Mail Yönetimi sayfasından SMTP host adresini girin.')

        # Use SMTP backend (production)
        from django.core.mail.backends.smtp import EmailBackend
        return EmailBackend(
            host=smtp_settings.smtp_host,
            port=smtp_settings.smtp_port,
            username=smtp_settings.smtp_username,
            password=smtp_settings.smtp_password,
            use_tls=smtp_settings.use_tls,
            use_ssl=smtp_settings.use_ssl,
            fail_silently=False,
        )
    except Exception as e:
        # Re-raise with clear message
        raise Exception(f'Email bağlantısı kurulamadı: {str(e)}')


def send_email_with_settings(subject, message, recipient_list):
    """
    Send email using dynamic SMTP settings from Mail Yönetimi page.
    """
    try:
        from apps.metadata.models import SMTPSettings
        smtp_settings = SMTPSettings.load()
        from_email = smtp_settings.from_email if (smtp_settings and smtp_settings.from_email) else settings.DEFAULT_FROM_EMAIL
    except:
        from_email = settings.DEFAULT_FROM_EMAIL

    connection = get_email_connection()
    send_mail(
        subject=subject,
        message=message,
        from_email=from_email,
        recipient_list=recipient_list,
        connection=connection,
        fail_silently=False,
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
    # DEBUG: Log incoming request
    import logging
    logger = logging.getLogger(__name__)

    try:
        logger.error(f"=== LOGIN REQUEST DEBUG ===")
        logger.error(f"Request method: {request.method}")
        logger.error(f"Request data: {request.data}")
        logger.error(f"Content-Type: {request.content_type}")

        serializer = LoginSerializer(data=request.data)

        if not serializer.is_valid():
            logger.error(f"Serializer errors: {serializer.errors}")
            return Response({
                'error': 'Invalid request format',
                'details': serializer.errors
            }, status=status.HTTP_400_BAD_REQUEST)

        username = serializer.validated_data['username']
        password = serializer.validated_data['password']

        logger.error(f"Login attempt - Username: '{username}', Password length: {len(password)}")

        user = authenticate(username=username, password=password)
        logger.error(f"Authentication result: {user}")

    except Exception as e:
        logger.error(f"Exception in login_view: {e}", exc_info=True)
        raise

    if user is None:
        # Log failed login only if user exists
        existing_user = User.objects.filter(username=username).first()
        if existing_user:
            LoginHistory.objects.create(
                user=existing_user,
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
        # Note: Token blacklisting is disabled
        # The token will remain valid until it expires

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
    Change user password (deprecated - use OTP method)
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
def request_password_change_otp(request):
    """
    Request OTP for password change
    POST /api/auth/request-password-change-otp/
    Body: {"email": "user@example.com"}
    """
    from django.utils import timezone
    from datetime import timedelta
    from .models import OTPToken

    email = request.data.get('email')

    if not email:
        return Response({
            'error': 'Email is required'
        }, status=status.HTTP_400_BAD_REQUEST)

    # Verify email belongs to current user
    if request.user.email != email:
        return Response({
            'error': 'Bu email adresinize kayıtlı değil'
        }, status=status.HTTP_403_FORBIDDEN)

    # Generate OTP
    otp_code = OTPToken.generate_otp()
    expires_at = timezone.now() + timedelta(minutes=10)

    # Save OTP
    OTPToken.objects.create(
        user=request.user,
        otp_code=otp_code,
        expires_at=expires_at
    )

    # Send email
    try:
        send_email_with_settings(
            subject='Şifre Değiştirme OTP Kodu - MegaYapı',
            message=f'''
Merhaba {request.user.username},

Şifre değiştirme talebiniz için doğrulama kodunuz:

{otp_code}

Bu kod 10 dakika geçerlidir.

Eğer bu isteği siz yapmadıysanız, bu e-postayı görmezden gelebilirsiniz.

Saygılarımızla,
MegaYapı Ekibi
            ''',
            recipient_list=[email],
        )

        return Response({
            'message': f'OTP kodu {email} adresine gönderildi',
            'otp_code': otp_code  # Development only - remove in production
        })

    except Exception as e:
        return Response({
            'error': f'Email gönderilemedi: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def change_password_with_otp(request):
    """
    Change password using OTP verification
    POST /api/auth/change-password-with-otp/
    Body: {"otp_code": "123456", "new_password": "..."}
    """
    from django.utils import timezone
    from .models import OTPToken

    otp_code = request.data.get('otp_code')
    new_password = request.data.get('new_password')

    if not otp_code or not new_password:
        return Response({
            'error': 'OTP kodu ve yeni şifre gereklidir'
        }, status=status.HTTP_400_BAD_REQUEST)

    try:
        otp_token = OTPToken.objects.get(
            user=request.user,
            otp_code=otp_code,
            is_used=False
        )
    except OTPToken.DoesNotExist:
        return Response({
            'error': 'Geçersiz veya kullanılmış OTP kodu'
        }, status=status.HTTP_400_BAD_REQUEST)

    # Check if OTP is expired
    if otp_token.expires_at < timezone.now():
        return Response({
            'error': 'OTP kodu süresi dolmuş'
        }, status=status.HTTP_400_BAD_REQUEST)

    # Change password
    user = request.user
    user.set_password(new_password)
    user.save()

    # Mark OTP as used
    otp_token.is_used = True
    otp_token.save()

    return Response({
        'message': 'Şifreniz başarıyla değiştirildi'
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
def get_email_from_username_view(request):
    """
    Get user's email from username
    POST /api/auth/get-email-from-username/
    Body: {"username": "superadmin"}
    Returns: {"email": "user@example.com"} or {"error": "User not found"}
    """
    username = request.data.get('username')

    if not username:
        return Response({
            'error': 'Kullanıcı adı gereklidir'
        }, status=status.HTTP_400_BAD_REQUEST)

    try:
        user = User.objects.get(username=username)
        return Response({
            'email': user.email,
            'username': user.username
        })
    except User.DoesNotExist:
        return Response({
            'error': 'Bu kullanıcı adı sistemde bulunamadı'
        }, status=status.HTTP_404_NOT_FOUND)


@api_view(['POST'])
@permission_classes([AllowAny])
def forgot_password_view(request):
    """
    Initiate password reset process
    POST /api/auth/forgot-password/
    Body: {"username": "admin", "email": "user@example.com"}
    """
    from django.utils import timezone
    from datetime import timedelta
    from .models import PasswordResetToken

    username = request.data.get('username')
    email = request.data.get('email')

    if not username or not email:
        return Response({
            'error': 'Username and email are required'
        }, status=status.HTTP_400_BAD_REQUEST)

    try:
        # SECURITY: Find user by username AND email to prevent wrong user password reset
        user = User.objects.filter(username=username, email=email).first()
        if not user:
            # Don't reveal that user doesn't exist
            return Response({
                'message': 'If this user exists, a password reset link has been sent'
            })
    except Exception as e:
        return Response({
            'error': f'Hata oluştu: {str(e)}'
        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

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
    reset_url = f"http://localhost:5174/reset-password/{token}"

    # Get user's full name
    user_full_name = f"{user.first_name} {user.last_name}".strip() if (user.first_name or user.last_name) else user.username

    # Get email template from database
    try:
        from apps.metadata.models import SMTPSettings
        smtp_settings = SMTPSettings.load()
        email_template = smtp_settings.password_reset_template if smtp_settings and smtp_settings.password_reset_template else f'''Merhaba {{user_full_name}},

Şifrenizi sıfırlamak için aşağıdaki bağlantıya tıklayın:

{{reset_url}}

Bu bağlantı 24 saat geçerlidir.

Eğer bu isteği siz yapmadıysanız, bu e-postayı görmezden gelebilirsiniz.

Saygılarımızla,
Software Structure Ekibi'''
    except:
        # Fallback template if database is not available
        email_template = f'''Merhaba {{user_full_name}},

Şifrenizi sıfırlamak için aşağıdaki bağlantıya tıklayın:

{{reset_url}}

Bu bağlantı 24 saat geçerlidir.

Eğer bu isteği siz yapmadıysanız, bu e-postayı görmezden gelebilirsiniz.

Saygılarımızla,
Software Structure Ekibi'''

    # Format template with user data
    email_message = email_template.format(
        user_full_name=user_full_name,
        reset_url=reset_url
    )

    try:
        send_email_with_settings(
            subject='Şifre Sıfırlama - Software Structure',
            message=email_message,
            recipient_list=[email],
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
from .serializers import (
    GroupSerializer, RoleExtendedSerializer,
    PagePermissionSerializer, TablePermissionSerializer, ButtonPermissionSerializer
)
from django.contrib.auth.models import Group
from .models import RoleExtended, PagePermission, TablePermission, ButtonPermission, UserVisibilityPermission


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

    def update(self, request, *args, **kwargs):
        """Update user with superuser protection"""
        import logging
        logger = logging.getLogger(__name__)

        partial = kwargs.pop('partial', False)
        user = self.get_object()

        # Check if trying to remove superuser status
        if user.is_superuser and 'is_superuser' in request.data:
            new_is_superuser = request.data.get('is_superuser')

            # If trying to remove superuser status
            if not new_is_superuser:
                # Count remaining superusers
                superuser_count = User.objects.filter(is_superuser=True).count()
                if superuser_count <= 1:
                    logger.warning(f"Prevented removal of superuser status from last superuser: {user.username}")
                    return Response({
                        'error': 'Sistemde en az bir Süper Admin bulunmalıdır. Son Süper Admin\'in yetkisi kaldırılamaz.'
                    }, status=status.HTTP_400_BAD_REQUEST)

        # Check if non-superuser is trying to modify superuser fields
        if not request.user.is_superuser:
            if 'is_superuser' in request.data or 'is_staff' in request.data:
                return Response({
                    'error': 'Sadece Süper Admin, Staff ve Süper Admin yetkilerini değiştirebilir'
                }, status=status.HTTP_403_FORBIDDEN)

        serializer = self.get_serializer(user, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)

        return Response(serializer.data)

    def partial_update(self, request, *args, **kwargs):
        """Partial update with same protections"""
        kwargs['partial'] = True
        return self.update(request, *args, **kwargs)

    @action(detail=True, methods=['post'])
    def send_password_reset_email(self, request, pk=None):
        """Superadmin can send password reset email to user"""
        # Only superusers can send password reset emails
        if not request.user.is_superuser:
            return Response({
                'error': 'Sadece Süper Admin şifre sıfırlama linki gönderebilir'
            }, status=status.HTTP_403_FORBIDDEN)

        user = self.get_object()

        if not user.email:
            return Response({
                'error': 'Kullanıcının email adresi tanımlı değil'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Generate password reset token
        from django.utils import timezone
        from datetime import timedelta
        from .models import PasswordResetToken

        token = PasswordResetToken.generate_token()
        expires_at = timezone.now() + timedelta(hours=24)

        # Save token
        PasswordResetToken.objects.create(
            user=user,
            token=token,
            expires_at=expires_at
        )

        # Send email
        reset_url = f"http://localhost:5174/reset-password/{token}"

        try:
            send_email_with_settings(
                subject='Şifre Sıfırlama - MegaYapı',
                message=f'''
Merhaba {user.username},

Sistem yöneticisi hesabınız için şifre sıfırlama isteği oluşturdu.

Şifrenizi sıfırlamak için aşağıdaki bağlantıya tıklayın:

{reset_url}

Bu bağlantı 24 saat geçerlidir.

Eğer bu isteği siz yapmadıysanız, bu e-postayı görmezden gelebilirsiniz.

Saygılarımızla,
MegaYapı Ekibi
                ''',
                recipient_list=[user.email],
            )

            return Response({
                'message': f'Şifre sıfırlama linki {user.email} adresine gönderildi',
                'token': token  # Development only
            })

        except Exception as e:
            return Response({
                'error': f'Email gönderilemedi: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    def destroy(self, request, *args, **kwargs):
        """Delete a user with proper error handling"""
        import logging
        logger = logging.getLogger(__name__)

        try:
            user = self.get_object()
            username = user.username

            # Log the deletion attempt
            logger.info(f"User {request.user.username} (ID: {request.user.id}) attempting to delete user {username} (ID: {user.id})")

            # Prevent self-deletion
            if user.id == request.user.id:
                logger.warning(f"Prevented self-deletion attempt by user {username}")
                return Response({
                    'error': 'Kendi hesabınızı silemezsiniz'
                }, status=status.HTTP_400_BAD_REQUEST)

            # Only superusers can delete other superusers
            if user.is_superuser and not request.user.is_superuser:
                return Response({
                    'error': 'Sadece Süper Admin başka bir Süper Admin\'i silebilir'
                }, status=status.HTTP_403_FORBIDDEN)

            # Prevent deletion of the last superuser
            if user.is_superuser:
                superuser_count = User.objects.filter(is_superuser=True).count()
                if superuser_count <= 1:
                    logger.warning(f"Prevented deletion of last superuser: {username}")
                    return Response({
                        'error': 'Sistemde en az bir Süper Admin bulunmalıdır. Son Süper Admin silinemez.'
                    }, status=status.HTTP_400_BAD_REQUEST)

            # Log what will be deleted
            logger.info(f"Deleting user {username} (ID: {user.id})")

            # Delete the user (cascades will handle related objects)
            user.delete()

            logger.info(f"Successfully deleted user {username}")

            return Response(
                {'message': f'User {username} deleted successfully'},
                status=status.HTTP_204_NO_CONTENT
            )

        except Exception as e:
            logger.error(f"Error deleting user: {str(e)}", exc_info=True)
            return Response({
                'error': f'Failed to delete user: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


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
        description = request.data.get('description', '')
        system_permissions = request.data.get('system_permissions', {})

        if not name:
            return Response({
                'error': 'Role name is required'
            }, status=status.HTTP_400_BAD_REQUEST)

        # Create group
        group = Group.objects.create(name=name)

        # Create extended permissions
        RoleExtended.objects.create(
            group=group,
            description=description,
            can_manage_users=system_permissions.get('can_manage_users', False),
            can_manage_roles=system_permissions.get('can_manage_roles', False),
            can_manage_tables=system_permissions.get('can_manage_tables', False),
            can_manage_buttons=system_permissions.get('can_manage_buttons', False),
            can_manage_columns=system_permissions.get('can_manage_columns', False),
            can_manage_dialogs=system_permissions.get('can_manage_dialogs', False),
            can_manage_integrations=system_permissions.get('can_manage_integrations', False),
            can_manage_triggers=system_permissions.get('can_manage_triggers', False),
            can_manage_reports=system_permissions.get('can_manage_reports', False),
            can_manage_matchings=system_permissions.get('can_manage_matchings', False),
            can_export_data=system_permissions.get('can_export_data', False),
            show_module_categories=system_permissions.get('show_module_categories', True),
        )

        # Create page permissions if provided
        page_permissions = request.data.get('page_permissions', [])
        for page_perm in page_permissions:
            if page_perm.get('can_access'):
                PagePermission.objects.create(
                    role=group,
                    page_path=page_perm['page_path'],
                    page_name=page_perm['page_name'],
                    can_access=True
                )

        # Create table permissions if provided
        table_permissions = request.data.get('table_permissions', [])
        for table_perm in table_permissions:
            TablePermission.objects.create(
                role=group,
                table_name=table_perm['table_name'],
                can_view=table_perm.get('can_view', False),
                can_create=table_perm.get('can_create', False),
                can_update=table_perm.get('can_update', False),
                can_delete=table_perm.get('can_delete', False),
                can_export_pdf=table_perm.get('can_export_pdf', False),
                can_export_excel=table_perm.get('can_export_excel', False),
                can_change_view_settings=table_perm.get('can_change_view_settings', False)
            )

        # Create button permissions if provided
        button_permissions = request.data.get('button_permissions', [])
        for button_perm in button_permissions:
            if button_perm.get('can_see'):
                ButtonPermission.objects.create(
                    role=group,
                    button_id=button_perm['button_id'],
                    button_name=button_perm['button_name'],
                    table_name=button_perm['table_name'],
                    can_see=True
                )

        # Create user visibility permissions
        # By default, all users are visible (can_view=True)
        # Frontend sends only users that should NOT be visible (can_view=False)
        user_visibility_permissions = request.data.get('user_visibility_permissions', [])
        if user_visibility_permissions:
            # If provided, create permissions as specified
            for user_vis_perm in user_visibility_permissions:
                UserVisibilityPermission.objects.create(
                    role=group,
                    visible_user_id=user_vis_perm['visible_user'],
                    can_view=user_vis_perm.get('can_view', True)
                )
        else:
            # Default: Create permissions for all users with can_view=True
            all_users = User.objects.all()
            for user in all_users:
                UserVisibilityPermission.objects.create(
                    role=group,
                    visible_user=user,
                    can_view=True
                )

        serializer = GroupSerializer(group)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=['patch'])
    def update_permissions(self, request, pk=None):
        """Update all role permissions (system + page + table + button)"""
        group = self.get_object()

        # Update system permissions
        system_permissions = request.data.get('system_permissions', {})
        extended, created = RoleExtended.objects.get_or_create(group=group)

        for key, value in system_permissions.items():
            if hasattr(extended, key):
                setattr(extended, key, value)

        extended.save()

        # Update page permissions
        page_permissions = request.data.get('page_permissions', [])
        # Delete existing
        PagePermission.objects.filter(role=group).delete()
        # Create new
        for page_perm in page_permissions:
            if page_perm.get('can_access'):
                PagePermission.objects.create(
                    role=group,
                    page_path=page_perm['page_path'],
                    page_name=page_perm['page_name'],
                    can_access=True
                )

        # Update table permissions
        table_permissions = request.data.get('table_permissions', [])
        # Delete existing
        TablePermission.objects.filter(role=group).delete()
        # Create new
        for table_perm in table_permissions:
            TablePermission.objects.create(
                role=group,
                table_name=table_perm['table_name'],
                can_view=table_perm.get('can_view', False),
                can_create=table_perm.get('can_create', False),
                can_update=table_perm.get('can_update', False),
                can_delete=table_perm.get('can_delete', False),
                can_export_pdf=table_perm.get('can_export_pdf', False),
                can_export_excel=table_perm.get('can_export_excel', False),
                can_change_view_settings=table_perm.get('can_change_view_settings', False)
            )

        # Update button permissions
        button_permissions = request.data.get('button_permissions', [])
        # Delete existing
        ButtonPermission.objects.filter(role=group).delete()
        # Create new
        for button_perm in button_permissions:
            if button_perm.get('can_see'):
                ButtonPermission.objects.create(
                    role=group,
                    button_id=button_perm['button_id'],
                    button_name=button_perm['button_name'],
                    table_name=button_perm['table_name'],
                    can_see=True
                )

        # Update user visibility permissions
        user_visibility_permissions = request.data.get('user_visibility_permissions', [])
        # Delete existing
        UserVisibilityPermission.objects.filter(role=group).delete()
        # Create new
        if user_visibility_permissions:
            for user_vis_perm in user_visibility_permissions:
                UserVisibilityPermission.objects.create(
                    role=group,
                    visible_user_id=user_vis_perm['visible_user'],
                    can_view=user_vis_perm.get('can_view', True)
                )
        else:
            # Default: all users visible
            all_users = User.objects.all()
            for user in all_users:
                UserVisibilityPermission.objects.create(
                    role=group,
                    visible_user=user,
                    can_view=True
                )

        serializer = GroupSerializer(group)
        return Response(serializer.data)
