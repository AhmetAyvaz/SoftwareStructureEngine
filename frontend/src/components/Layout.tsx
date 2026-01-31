/**
 * Layout Component
 * Modern application layout with collapsible sidebar and premium design
 */
import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Menu, X, Home, Database, Settings, FileText, LogOut, ChevronDown,
  ChevronRight, Zap, Sparkles, Users, BarChart3, Wrench, Webhook, Link2,
  Bell, Check, CheckCheck, Activity, User, Key
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { cn } from '@/utils/cn';
import apiClient from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
import SidebarHorizontal from './SidebarHorizontal';
// NOTE: PopupMetadata auto-triggers disabled - all popups now managed via TriggerConfig system
// import { usePopupTriggers } from '@/contexts/PopupContext';
import type { PopupHistory, PopupNotificationResponse } from '@/types';

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarWidth, setSidebarWidth] = useState(280); // Default width
  const { user } = useAuth();

  // NOTE: PopupMetadata auto-triggers disabled - all popups now managed via TriggerConfig system
  // Trigger page load popups
  // const { triggerPageLoadPopups } = usePopupTriggers();
  // useEffect(() => {
  //   triggerPageLoadPopups();
  // }, [triggerPageLoadPopups]);

  // Fetch customization settings
  const { data: customization } = useQuery({
    queryKey: ['customization'],
    queryFn: async () => {
      const response = await fetch('/api/metadata/customization/');
      if (!response.ok) throw new Error('Failed to fetch customization');
      return response.json();
    },
    staleTime: 300000, // 5 minutes
  });

  const appName = customization?.app_name || 'MegaYapı';
  const appSubtitle = customization?.app_subtitle || 'Dynamic Application Engine';
  const versionText = customization?.version_text || 'v1.0.0 Beta';
  const footerText = customization?.footer_text || 'Metadata Engine';

  // Handle sidebar width changes
  const handleSidebarWidthChange = (width: number) => {
    setSidebarWidth(width);
  };

  // Convert width to Tailwind margin class (or use inline style)
  const getMarginLeft = () => {
    if (!sidebarOpen) return 0;
    return sidebarWidth;
  };

  // Update browser title when customization changes
  useEffect(() => {
    if (customization?.browser_title) {
      document.title = customization.browser_title;
    }
  }, [customization]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-indigo-50">
      {/* Top Bar */}
      <TopBar appName={appName} appSubtitle={appSubtitle} customization={customization} />

      <div className="flex">
        {/* Sidebar */}
        <SidebarHorizontal
          isOpen={sidebarOpen}
          versionText={versionText}
          footerText={footerText}
          onWidthChange={handleSidebarWidthChange}
          customization={customization}
        />

        {/* Main Content */}
        <motion.main
          layout
          transition={{ duration: 0.3 }}
          className="flex-1 p-6 transition-all duration-300"
          style={{
            marginLeft: sidebarOpen ? `${getMarginLeft()}px` : '0px'
          }}
        >
          <div className="w-full">
            {children}
          </div>
        </motion.main>
      </div>
    </div>
  );
}

interface CustomizationData {
  header_logo_size?: number;
  header_logo_image?: string | null;
  sidebar_icon_size?: number;
  theme_colors?: {
    header_logo?: { from: string; via?: string; to: string };
  };
}

function TopBar({ appName, appSubtitle, customization }: { appName: string; appSubtitle: string; customization?: CustomizationData }) {
  const { logout, user } = useAuth();
  const queryClient = useQueryClient();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const notificationRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Fetch notifications
  const { data: notificationData } = useQuery<PopupNotificationResponse>({
    queryKey: ['my-notifications'],
    queryFn: () => apiClient.getMyNotifications(),
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  // Mark as read mutation
  const markReadMutation = useMutation({
    mutationFn: (id: number) => apiClient.markNotificationRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-notifications'] });
    },
  });

  // Mark all as read mutation
  const markAllReadMutation = useMutation({
    mutationFn: () => apiClient.markAllNotificationsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-notifications'] });
    },
  });

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    if (confirm('Çıkış yapmak istediğinizden emin misiniz?')) {
      logout();
    }
  };

  return (
    <>
    <motion.header
      layout
      className="bg-white/80 backdrop-blur-xl border-b border-gray-200/50 sticky top-0 z-40 shadow-sm"
    >
      <div className="flex items-center justify-between h-16 px-6">
        <div className="flex items-center gap-4">

          {/* Application Title - Premium Design */}
          <div className="flex items-center gap-3">
            <div className="relative">
              <motion.div
                animate={{
                  rotate: [0, 360],
                  scale: [1, 1.1, 1]
                }}
                transition={{
                  duration: 20,
                  repeat: Infinity,
                  ease: "linear"
                }}
                className="absolute inset-0 rounded-lg opacity-20 blur-xl"
                style={{
                  background: `linear-gradient(to right, ${customization?.theme_colors?.header_logo?.from || '#3B82F6'}, ${customization?.theme_colors?.header_logo?.via || '#8B5CF6'}, ${customization?.theme_colors?.header_logo?.to || '#EC4899'})`
                }}
              />
              <div
                className="relative rounded-lg shadow-lg flex items-center justify-center overflow-hidden"
                style={{
                  width: customization?.header_logo_size || 36,
                  height: customization?.header_logo_size || 36,
                  background: `linear-gradient(135deg, ${customization?.theme_colors?.header_logo?.from || '#2563EB'}, ${customization?.theme_colors?.header_logo?.via || '#7C3AED'}, ${customization?.theme_colors?.header_logo?.to || '#4F46E5'})`
                }}
              >
                {customization?.header_logo_image ? (
                  <img
                    src={customization.header_logo_image}
                    alt="Logo"
                    className="object-contain p-1"
                    style={{
                      width: (customization?.sidebar_icon_size || 20) + 4,
                      height: (customization?.sidebar_icon_size || 20) + 4,
                      filter: 'brightness(0) invert(1)'
                    }}
                  />
                ) : (
                  <Zap
                    className="text-white"
                    style={{
                      width: customization?.sidebar_icon_size || 20,
                      height: customization?.sidebar_icon_size || 20
                    }}
                  />
                )}
              </div>
            </div>

            <div>
              <h1 className="text-xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-indigo-600 bg-clip-text text-transparent">
                {appName}
              </h1>
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-yellow-500" />
                <span className="text-xs font-medium bg-gradient-to-r from-gray-600 to-gray-500 bg-clip-text text-transparent">
                  {appSubtitle}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* User Section */}
        <div className="flex items-center gap-4">
          {/* Notification Bell */}
          <div className="relative" ref={notificationRef}>
            <button
              onClick={() => {
                const wasOpen = showNotifications;
                setShowNotifications(!showNotifications);

                // If opening and has unread notifications, mark all as read
                if (!wasOpen && (notificationData?.unread_count ?? 0) > 0) {
                  markAllReadMutation.mutate();
                }
              }}
              className="relative p-2 hover:bg-gray-100 rounded-lg transition-colors"
              title="Bildirimler"
            >
              <Bell className="w-5 h-5 text-gray-600" />
              {(notificationData?.unread_count ?? 0) > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center animate-pulse">
                  {(notificationData?.unread_count ?? 0) > 9 ? '9+' : notificationData?.unread_count}
                </span>
              )}
            </button>

            {/* Notification Dropdown */}
            <AnimatePresence>
              {showNotifications && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-xl border border-gray-200 overflow-hidden z-50"
                >
                  {/* Header */}
                  <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                    <h3 className="font-semibold text-gray-800">Bildirimler</h3>
                    {(notificationData?.unread_count ?? 0) > 0 && (
                      <button
                        onClick={() => markAllReadMutation.mutate()}
                        className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                      >
                        <CheckCheck className="w-3 h-3" />
                        Tümünü okundu işaretle
                      </button>
                    )}
                  </div>

                  {/* Notification List */}
                  <div className="max-h-96 overflow-y-auto">
                    {notificationData?.notifications && notificationData.notifications.length > 0 ? (
                      notificationData.notifications.map((notification: PopupHistory) => (
                        <div
                          key={notification.id}
                          className={cn(
                            'px-4 py-3 border-b border-gray-100 hover:bg-gray-50 cursor-pointer',
                            !notification.is_read && 'bg-blue-50'
                          )}
                          onClick={() => {
                            if (!notification.is_read) {
                              markReadMutation.mutate(notification.id);
                            }
                          }}
                        >
                          <div className="flex items-start gap-3">
                            <div className={cn(
                              'w-2 h-2 rounded-full mt-2 flex-shrink-0',
                              notification.is_read ? 'bg-gray-300' : 'bg-blue-500'
                            )} />
                            <div className="flex-1 min-w-0">
                              <div className="font-medium text-sm text-gray-900 truncate">
                                {notification.popup_title}
                              </div>
                              <div className="text-sm text-gray-600 line-clamp-2">
                                {notification.rendered_content}
                              </div>
                              <div className="text-xs text-gray-400 mt-1">
                                {new Date(notification.shown_at).toLocaleString('tr-TR')}
                              </div>
                            </div>
                            {!notification.is_read && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  markReadMutation.mutate(notification.id);
                                }}
                                className="p-1 hover:bg-gray-200 rounded"
                                title="Okundu işaretle"
                              >
                                <Check className="w-4 h-4 text-gray-500" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="px-4 py-8 text-center text-gray-500">
                        <Bell className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                        <p>Henüz bildirim yok</p>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* User Menu Dropdown */}
          <div className="relative" ref={userMenuRef}>
            <button
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="flex items-center gap-3 px-3 py-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <div className="hidden sm:block text-right">
                <div className="text-sm font-medium text-gray-700">
                  {user?.first_name && user?.last_name
                    ? `${user.first_name} ${user.last_name}`
                    : user?.username || 'User'}
                </div>
                <div className="text-xs text-gray-500">
                  {user?.is_superuser ? 'Süper Admin' : user?.role_name || 'Kullanıcı'}
                </div>
              </div>
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-semibold shadow-lg">
                {user?.first_name?.[0]?.toUpperCase() || user?.username?.[0]?.toUpperCase() || 'U'}
              </div>
              <ChevronDown className={cn(
                "w-4 h-4 text-gray-400 transition-transform",
                showUserMenu && "rotate-180"
              )} />
            </button>

            {/* Dropdown Menu */}
            <AnimatePresence>
              {showUserMenu && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-xl border border-gray-200 overflow-hidden z-50"
                >
                  <div className="px-4 py-3 bg-gray-50 border-b border-gray-200">
                    <div className="font-semibold text-gray-800">
                      {user?.first_name && user?.last_name
                        ? `${user.first_name} ${user.last_name}`
                        : user?.username}
                    </div>
                    <div className="text-xs text-gray-500">{user?.email}</div>
                  </div>

                  <div className="py-1">
                    <button
                      onClick={() => {
                        setShowUserMenu(false);
                        setShowPasswordModal(true);
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2"
                    >
                      <Key className="w-4 h-4" />
                      Şifre Değiştir
                    </button>
                    <button
                      onClick={() => {
                        setShowUserMenu(false);
                        handleLogout();
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                    >
                      <LogOut className="w-4 h-4" />
                      Çıkış Yap
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </motion.header>

    {/* Password Change Modal - Outside header for proper positioning */}
    {showPasswordModal && (
      <PasswordChangeModal
        onClose={() => setShowPasswordModal(false)}
        userEmail={user?.email || ''}
      />
    )}
    </>
  );
}

// Password Change Modal Component
function PasswordChangeModal({ onClose, userEmail }: { onClose: () => void; userEmail: string }) {
  const [step, setStep] = useState<'request' | 'verify'>('request');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [sentOtpCode, setSentOtpCode] = useState(''); // For development

  const requestOtpMutation = useMutation({
    mutationFn: async () => {
      const token = localStorage.getItem('access_token');
      const response = await fetch('/api/auth/request-password-change-otp/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ email: userEmail }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'OTP gönderilemedi');
      }
      return response.json();
    },
    onSuccess: (data) => {
      setSentOtpCode(data.otp_code); // Development only
      alert(data.message);
      setStep('verify');
    },
    onError: (error: Error) => {
      alert(`Hata: ${error.message}`);
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: async () => {
      if (newPassword !== confirmPassword) {
        throw new Error('Şifreler eşleşmiyor');
      }
      if (newPassword.length < 6) {
        throw new Error('Şifre en az 6 karakter olmalıdır');
      }

      const token = localStorage.getItem('access_token');
      const response = await fetch('/api/auth/change-password-with-otp/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          otp_code: otpCode,
          new_password: newPassword,
        }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Şifre değiştirilemedi');
      }
      return response.json();
    },
    onSuccess: (data) => {
      alert(data.message);
      onClose();
    },
    onError: (error: Error) => {
      alert(`Hata: ${error.message}`);
    },
  });

  const handleRequestOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userEmail) {
      alert('Email adresi tanımlı değil');
      return;
    }
    requestOtpMutation.mutate();
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    changePasswordMutation.mutate();
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[9999]" onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.9 }}
        transition={{ duration: 0.2 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Key className="w-6 h-6 text-blue-600" />
            Şifre Değiştir
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
            title="Kapat"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 max-h-[calc(100vh-200px)] overflow-y-auto">
        {step === 'request' ? (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-800">
              <strong>Email Doğrulaması Gerekli</strong>
              <p className="mt-1">
                Şifrenizi değiştirmek için email adresinize gönderilecek 6 haneli kodu kullanmanız gerekmektedir.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Email Adresi</label>
              <input
                type="email"
                value={userEmail}
                disabled
                className="w-full px-3 py-2 border rounded bg-gray-100"
              />
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={requestOtpMutation.isPending}
                className="flex-1 bg-blue-600 text-white py-2 px-4 rounded hover:bg-blue-700 disabled:opacity-50"
              >
                {requestOtpMutation.isPending ? 'Gönderiliyor...' : 'OTP Kodu Gönder'}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border rounded hover:bg-gray-50"
              >
                İptal
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleChangePassword} className="space-y-4">
            {sentOtpCode && (
              <div className="p-3 bg-yellow-50 border border-yellow-200 rounded text-sm">
                <strong>Geliştirme Modu:</strong> OTP Kodunuz: <strong>{sentOtpCode}</strong>
              </div>
            )}

            <div className="p-4 bg-green-50 border border-green-200 rounded-lg text-sm text-green-800">
              OTP kodu <strong>{userEmail}</strong> adresine gönderildi. Lütfen emailinizi kontrol edin.
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">OTP Kodu (6 Haneli)</label>
              <input
                type="text"
                required
                maxLength={6}
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                className="w-full px-3 py-2 border rounded text-center text-2xl font-mono tracking-widest"
                placeholder="000000"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Yeni Şifre</label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 border rounded"
                placeholder="En az 6 karakter"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Şifre Tekrar</label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3 py-2 border rounded"
                placeholder="Şifrenizi tekrar girin"
              />
            </div>

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={changePasswordMutation.isPending}
                className="flex-1 bg-blue-600 text-white py-2 px-4 rounded hover:bg-blue-700 disabled:opacity-50"
              >
                {changePasswordMutation.isPending ? 'Değiştiriliyor...' : 'Şifreyi Değiştir'}
              </button>
              <button
                type="button"
                onClick={() => setStep('request')}
                className="px-4 py-2 border rounded hover:bg-gray-50"
              >
                Geri
              </button>
            </div>
          </form>
        )}
        </div>
      </motion.div>
    </div>
  );
}


export default Layout;
