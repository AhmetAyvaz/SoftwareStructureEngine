/**
 * Authentication Context
 * Handles user authentication state and token management
 */
import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import type { User, UserPermissions } from '../types';

interface AuthContextType {
  user: User | null;
  permissions: UserPermissions | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
  loading: boolean;
  hasSystemPermission: (permission: keyof UserPermissions['system']) => boolean;
  canAccessPage: (pagePath: string) => boolean;
  canViewTable: (tableName: string) => boolean;
  canCreateInTable: (tableName: string) => boolean;
  canUpdateInTable: (tableName: string) => boolean;
  canDeleteInTable: (tableName: string) => boolean;
  canSeeButton: (buttonId: number) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [permissions, setPermissions] = useState<UserPermissions | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check if user is already logged in
    const token = localStorage.getItem('access_token');
    if (token) {
      fetchCurrentUser();
    } else {
      setLoading(false);
    }
  }, []);

  async function fetchCurrentUser() {
    try {
      // Add timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout

      const response = await fetch('/api/auth/me/', {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('access_token')}`,
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const userData = await response.json();
        setUser(userData);
        setPermissions(userData.permissions || null);
      } else {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
      }
    } catch (error) {
      console.error('Failed to fetch current user:', error);
      // Clear tokens on error
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
    } finally {
      setLoading(false);
    }
  }

  async function login(username: string, password: string) {
    const response = await fetch('/api/auth/login/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ username, password }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Login failed');
    }

    const data = await response.json();

    // Store tokens
    localStorage.setItem('access_token', data.tokens.access);
    localStorage.setItem('refresh_token', data.tokens.refresh);
    localStorage.setItem('login_id', data.login_id);

    // Set user and permissions
    setUser(data.user);
    setPermissions(data.user.permissions || null);
  }

  function logout() {
    const refreshToken = localStorage.getItem('refresh_token');
    const loginId = localStorage.getItem('login_id');

    // Call logout endpoint
    fetch('/api/auth/logout/', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${localStorage.getItem('access_token')}`,
      },
      body: JSON.stringify({
        refresh: refreshToken,
        login_id: loginId,
      }),
    }).catch(() => {
      // Ignore errors
    });

    // Clear storage
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('login_id');

    // Clear user and permissions
    setUser(null);
    setPermissions(null);

    // Redirect to login
    window.location.href = '/login';
  }

  // Permission helper functions
  const hasSystemPermission = (permission: keyof UserPermissions['system']): boolean => {
    if (!user || !permissions) return false;
    if (user.is_superuser) return true;
    return permissions.system[permission] || false;
  };

  const canAccessPage = (pagePath: string): boolean => {
    if (!user || !permissions) return false;
    if (user.is_superuser) return true;
    return permissions.pages[pagePath] || false;
  };

  const canViewTable = (tableName: string): boolean => {
    if (!user || !permissions) return false;
    if (user.is_superuser) return true;
    return permissions.tables[tableName]?.can_view || false;
  };

  const canCreateInTable = (tableName: string): boolean => {
    if (!user || !permissions) return false;
    if (user.is_superuser) return true;
    return permissions.tables[tableName]?.can_create || false;
  };

  const canUpdateInTable = (tableName: string): boolean => {
    if (!user || !permissions) return false;
    if (user.is_superuser) return true;
    return permissions.tables[tableName]?.can_update || false;
  };

  const canDeleteInTable = (tableName: string): boolean => {
    if (!user || !permissions) return false;
    if (user.is_superuser) return true;
    return permissions.tables[tableName]?.can_delete || false;
  };

  const canSeeButton = (buttonId: number): boolean => {
    if (!user || !permissions) return false;
    if (user.is_superuser) return true;
    return permissions.buttons[buttonId] || false;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        permissions,
        login,
        logout,
        isAuthenticated: !!user,
        loading,
        hasSystemPermission,
        canAccessPage,
        canViewTable,
        canCreateInTable,
        canUpdateInTable,
        canDeleteInTable,
        canSeeButton,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
