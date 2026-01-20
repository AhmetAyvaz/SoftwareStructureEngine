/**
 * Layout Component
 * Modern application layout with collapsible sidebar and premium design
 */
import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Menu, X, Home, Database, Settings, FileText, LogOut, ChevronDown,
  ChevronRight, Zap, Sparkles, Users, BarChart3, Wrench, Webhook, Link2,
  Bell, Check, CheckCheck, Activity
} from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { cn } from '@/utils/cn';
import apiClient from '@/services/api';
import { useAuth } from '@/contexts/AuthContext';
// NOTE: PopupMetadata auto-triggers disabled - all popups now managed via TriggerConfig system
// import { usePopupTriggers } from '@/contexts/PopupContext';
import type { PopupHistory, PopupNotificationResponse } from '@/types';

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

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

  // Update browser title when customization changes
  useEffect(() => {
    if (customization?.browser_title) {
      document.title = customization.browser_title;
    }
  }, [customization]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-indigo-50">
      {/* Top Bar */}
      <TopBar appName={appName} appSubtitle={appSubtitle} />

      <div className="flex">
        {/* Sidebar */}
        <Sidebar
          isOpen={sidebarOpen}
          isCollapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
          versionText={versionText}
          footerText={footerText}
        />

        {/* Sidebar Toggle Button - Outside sidebar for accessibility */}
        <motion.button
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          className="fixed left-0 top-24 w-8 h-12 bg-white border border-gray-200 rounded-r-lg flex items-center justify-center shadow-md hover:shadow-lg transition-all z-50 hover:w-10"
          style={{
            marginLeft: sidebarOpen ? (sidebarCollapsed ? '80px' : '256px') : '0px',
            transition: 'margin-left 0.3s ease-in-out'
          }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <motion.div
            animate={{ rotate: sidebarCollapsed ? 0 : 180 }}
            transition={{ duration: 0.3 }}
          >
            <ChevronRight className="w-4 h-4 text-gray-600" />
          </motion.div>
        </motion.button>

        {/* Main Content */}
        <motion.main
          layout
          transition={{ duration: 0.3 }}
          className={cn(
            'flex-1 p-6 transition-all duration-300',
            sidebarOpen ? (sidebarCollapsed ? 'ml-20' : 'ml-64') : 'ml-0'
          )}
        >
          <div className="w-full">
            {children}
          </div>
        </motion.main>
      </div>
    </div>
  );
}

function TopBar({ appName, appSubtitle }: { appName: string; appSubtitle: string }) {
  const { logout, user } = useAuth();
  const queryClient = useQueryClient();
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationRef = useRef<HTMLDivElement>(null);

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

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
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
                className="absolute inset-0 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 rounded-lg opacity-20 blur-xl"
              />
              <div className="relative bg-gradient-to-br from-blue-600 via-purple-600 to-indigo-600 p-2 rounded-lg shadow-lg">
                <Zap className="w-5 h-5 text-white" />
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

          <div className="hidden sm:block">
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
          <button
            onClick={handleLogout}
            className="p-2 hover:bg-red-50 rounded-lg transition-colors group"
            title="Çıkış Yap"
          >
            <LogOut className="w-5 h-5 text-gray-600 group-hover:text-red-600 transition-colors" />
          </button>
        </div>
      </div>
    </motion.header>
  );
}

function Sidebar({
  isOpen,
  isCollapsed,
  onToggleCollapse,
  versionText,
  footerText
}: {
  isOpen: boolean;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  versionText: string;
  footerText: string;
}) {
  const [tablesExpanded, setTablesExpanded] = useState(true);
  const { user, canAccessPage, canViewTable } = useAuth();

  const { data: allTables } = useQuery({
    queryKey: ['tables'],
    queryFn: () => apiClient.getTableList(),
    staleTime: 30000,
  });

  // Filter tables: exclude parent tables with visibility='hidden' AND check permissions
  const tables = allTables?.filter((table: any) => {
    // First check table permissions
    if (!user?.is_superuser && !canViewTable(table.table_name)) {
      return false;
    }

    // If it's a parent table, check visibility
    if (table.is_parent) {
      return table.parent_visibility === 'sidebar' || table.parent_visibility === 'both';
    }
    // Show all non-parent tables (independent and child)
    return true;
  });

  const allMenuItems = [
    { icon: Home, label: 'Dashboard', path: '/', color: 'from-blue-500 to-cyan-500' },
    { icon: Database, label: 'Tüm Sayfalar', path: '/pages', color: 'from-purple-500 to-pink-500' },
    { icon: Settings, label: 'Sayfa Yönetimi', path: '/admin', color: 'from-orange-500 to-red-500' },
    { icon: Users, label: 'Kullanıcı Yönetimi', path: '/user-management', color: 'from-green-500 to-teal-500' },
    { icon: Wrench, label: 'Mail Yönetimi', path: '/configurations', color: 'from-yellow-500 to-orange-500' },
    { icon: FileText, label: 'PDF Yönetimi', path: '/pdf-management', color: 'from-red-500 to-pink-500' },
    { icon: Webhook, label: 'Entegrasyonlar', path: '/integrations', color: 'from-purple-500 to-pink-500' },
    { icon: Link2, label: 'Eşleşmeler', path: '/matchings', color: 'from-cyan-500 to-blue-500' },
    { icon: Activity, label: 'Tetiklemeler', path: '/triggers', color: 'from-purple-600 to-pink-600' },
    { icon: BarChart3, label: 'Rapor Yönetimi', path: '/reports', color: 'from-indigo-500 to-purple-500' },
  ];

  // Filter menu items based on permissions
  const menuItems = user?.is_superuser
    ? allMenuItems
    : allMenuItems.filter(item => canAccessPage(item.path));

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.aside
          initial={{ x: -300, opacity: 0 }}
          animate={{
            x: 0,
            opacity: 1,
            width: isCollapsed ? 80 : 256
          }}
          exit={{ x: -300, opacity: 0 }}
          transition={{ duration: 0.3, ease: 'easeInOut' }}
          className="fixed left-0 top-16 h-[calc(100vh-4rem)] bg-white/90 backdrop-blur-xl border-r border-gray-200/50 z-30 overflow-hidden shadow-xl"
        >
          <div className="h-full overflow-y-auto">
            <nav className="p-4 space-y-2">
              {menuItems.map((item, index) => (
                <motion.a
                  key={item.path}
                  href={item.path}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.1 }}
                  className="group flex items-center gap-3 px-4 py-3 rounded-xl text-gray-700 hover:bg-gradient-to-r hover:from-blue-50 hover:to-indigo-50 transition-all duration-200 relative overflow-hidden"
                  title={isCollapsed ? item.label : undefined}
                >
                  <div className={cn(
                    "p-2 rounded-lg bg-gradient-to-br shadow-sm group-hover:shadow-md transition-shadow",
                    item.color
                  )}>
                    <item.icon className="w-4 h-4 text-white" />
                  </div>
                  <AnimatePresence>
                    {!isCollapsed && (
                      <motion.span
                        initial={{ opacity: 0, width: 0 }}
                        animate={{ opacity: 1, width: 'auto' }}
                        exit={{ opacity: 0, width: 0 }}
                        className="font-medium whitespace-nowrap"
                      >
                        {item.label}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.a>
              ))}

              {/* Pages Dropdown */}
              {!isCollapsed && (
                <div className="pt-4 border-t border-gray-200 mt-4">
                  <button
                    onClick={() => setTablesExpanded(!tablesExpanded)}
                    className="flex items-center justify-between w-full px-4 py-2 text-sm font-semibold text-gray-600 hover:text-gray-900 transition-colors"
                  >
                    <span>Sayfalarım</span>
                    <motion.div
                      animate={{ rotate: tablesExpanded ? 180 : 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <ChevronDown className="w-4 h-4" />
                    </motion.div>
                  </button>

                  <AnimatePresence>
                    {tablesExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="mt-2 space-y-1 overflow-hidden"
                      >
                        {tables?.slice(0, 10).map((table, idx) => (
                          <motion.a
                            key={table.id}
                            href={`/table/${table.table_name}`}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: idx * 0.05 }}
                            className="flex items-center gap-2 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50 hover:text-gray-900 rounded-lg transition-all group"
                            title={table.description || table.display_name}
                          >
                            <span className="text-lg group-hover:scale-110 transition-transform">
                              {table.icon || '📋'}
                            </span>
                            <span className="truncate">{table.display_name}</span>
                          </motion.a>
                        ))}
                        {tables && tables.length > 10 && (
                          <a
                            href="/pages"
                            className="block px-4 py-2 text-sm text-blue-600 hover:text-blue-700 font-medium"
                          >
                            + {tables.length - 10} sayfa daha...
                          </a>
                        )}
                        {!tables || tables.length === 0 && (
                          <div className="px-4 py-2 text-sm text-gray-400 italic">
                            Henüz sayfa yok
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* Collapsed Mode - Pages Icon */}
              {isCollapsed && (
                <motion.a
                  href="/pages"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="group flex items-center justify-center p-4 rounded-xl text-gray-700 hover:bg-gradient-to-r hover:from-purple-50 hover:to-pink-50 transition-all"
                  title="Sayfalarım"
                >
                  <FileText className="w-5 h-5 text-purple-600" />
                </motion.a>
              )}
            </nav>

            {/* Sidebar Footer */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="sticky bottom-0 left-0 right-0 p-4 border-t border-gray-200/50 bg-white/50 backdrop-blur-sm"
            >
              {!isCollapsed ? (
                <div className="text-center">
                  <div className="text-xs font-semibold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                    {versionText}
                  </div>
                  <div className="text-xs text-gray-400 mt-0.5">
                    {footerText}
                  </div>
                </div>
              ) : (
                <div className="w-2 h-2 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 mx-auto animate-pulse" />
              )}
            </motion.div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

export default Layout;
