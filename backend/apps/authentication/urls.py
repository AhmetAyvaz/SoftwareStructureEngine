"""
URLs for Authentication
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    login_view,
    logout_view,
    register_view,
    current_user_view,
    change_password_view,
    refresh_token_view,
    get_email_from_username_view,
    forgot_password_view,
    reset_password_view,
    request_password_change_otp,
    change_password_with_otp,
    UserProfileViewSet,
    LoginHistoryViewSet,
    UserManagementViewSet,
    RoleManagementViewSet
)

router = DefaultRouter()
router.register(r'profiles', UserProfileViewSet, basename='user-profile')
router.register(r'login-history', LoginHistoryViewSet, basename='login-history')
router.register(r'users', UserManagementViewSet, basename='user-management')
router.register(r'roles', RoleManagementViewSet, basename='role-management')

urlpatterns = [
    path('login/', login_view, name='login'),
    path('logout/', logout_view, name='logout'),
    path('register/', register_view, name='register'),
    path('me/', current_user_view, name='current-user'),
    path('change-password/', change_password_view, name='change-password'),
    path('get-email-from-username/', get_email_from_username_view, name='get-email-from-username'),
    path('forgot-password/', forgot_password_view, name='forgot-password'),
    path('reset-password/', reset_password_view, name='reset-password'),
    path('refresh/', refresh_token_view, name='refresh-token'),
    # OTP-based password change
    path('request-password-change-otp/', request_password_change_otp, name='request-password-change-otp'),
    path('change-password-with-otp/', change_password_with_otp, name='change-password-with-otp'),
    path('', include(router.urls)),
]
