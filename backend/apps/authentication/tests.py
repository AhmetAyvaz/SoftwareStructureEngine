"""
Tests for Authentication App
"""
import pytest
from django.contrib.auth.models import User
from rest_framework.test import APIClient
from rest_framework import status


@pytest.mark.django_db
class TestAuthentication:
    """Test authentication endpoints"""

    def setup_method(self):
        """Setup test client"""
        self.client = APIClient()
        self.user_data = {
            'username': 'testuser',
            'email': 'test@example.com',
            'password': 'testpass123'
        }

    def test_user_registration(self):
        """Test user registration"""
        data = {
            **self.user_data,
            'password_confirm': 'testpass123',
            'first_name': 'Test',
            'last_name': 'User'
        }

        response = self.client.post('/api/auth/register/', data, format='json')

        assert response.status_code == status.HTTP_201_CREATED
        assert 'tokens' in response.data
        assert 'user' in response.data
        assert User.objects.filter(username='testuser').exists()

    def test_user_login(self):
        """Test user login"""
        # Create user
        User.objects.create_user(**self.user_data)

        # Login
        response = self.client.post('/api/auth/login/', {
            'username': self.user_data['username'],
            'password': self.user_data['password']
        }, format='json')

        assert response.status_code == status.HTTP_200_OK
        assert 'tokens' in response.data
        assert 'access' in response.data['tokens']
        assert 'refresh' in response.data['tokens']

    def test_login_with_invalid_credentials(self):
        """Test login with invalid credentials"""
        response = self.client.post('/api/auth/login/', {
            'username': 'nonexistent',
            'password': 'wrongpass'
        }, format='json')

        assert response.status_code == status.HTTP_401_UNAUTHORIZED

    def test_get_current_user(self):
        """Test getting current user info"""
        # Create and login user
        user = User.objects.create_user(**self.user_data)
        self.client.force_authenticate(user=user)

        response = self.client.get('/api/auth/me/')

        assert response.status_code == status.HTTP_200_OK
        assert response.data['username'] == self.user_data['username']
