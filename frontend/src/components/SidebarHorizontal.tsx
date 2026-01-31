/**
 * Horizontal Expanding Sidebar Component
 * Left: Fixed module icons
 * Right: Expanding panel with submenu items
 */
import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Home, Settings, Users, Wrench, FileText, BarChart3, Webhook, Link2, Activity, Database, ChevronRight, ChevronLeft } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { cn } from '@/utils/cn';
import apiClient from '@/services/api';
import { renderIcon } from '@/utils/getIconComponent';

interface ThemeColors {
  home?: { from: string; to: string };
  yonetim?: { from: string; to: string };
  sistem?: { from: string; to: string };
  sayfalarim?: { from: string; to: string };
}

interface CustomizationData {
  sidebar_button_size?: number;
  sidebar_icon_size?: number;
  sidebar_home_image?: string | null;
  sidebar_yonetim_image?: string | null;
  sidebar_sistem_image?: string | null;
  sidebar_sayfalarim_image?: string | null;
  theme_colors?: ThemeColors;
}

interface SidebarProps {
  isOpen: boolean;
  versionText: string;
  footerText: string;
  onWidthChange?: (width: number) => void;
  customization?: CustomizationData;
}

// Default colors matching original Tailwind classes
const DEFAULT_COLORS: ThemeColors = {
  home: { from: '#3B82F6', to: '#06B6D4' },       // blue-500 to cyan-500
  yonetim: { from: '#F97316', to: '#EF4444' },   // orange-500 to red-500
  sistem: { from: '#8B5CF6', to: '#EC4899' },    // purple-500 to pink-500
  sayfalarim: { from: '#3B82F6', to: '#06B6D4' }, // blue-500 to cyan-500
};

export default function SidebarHorizontal({ isOpen, versionText, footerText, onWidthChange, customization }: SidebarProps) {
  const [activeModule, setActiveModule] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(() => {
    // Load collapsed state from localStorage
    const saved = localStorage.getItem('sidebar-collapsed');
    return saved ? JSON.parse(saved) : false;
  });
  const panelRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const [sidebarWidth, setSidebarWidth] = useState(collapsed ? 80 : 280);
  const { user, canAccessPage, canViewTable } = useAuth();

  // Determine if module categories should be shown
  const showModuleCategories = user?.role?.extended?.show_module_categories !== false;

  // Save collapsed state to localStorage
  useEffect(() => {
    localStorage.setItem('sidebar-collapsed', JSON.stringify(collapsed));
  }, [collapsed]);

  // Measure sidebar width for responsive sizing
  useEffect(() => {
    if (!sidebarRef.current) return;

    const updateWidth = () => {
      if (sidebarRef.current) {
        setSidebarWidth(sidebarRef.current.offsetWidth);
      }
    };

    // Update width after render
    const timer = setTimeout(updateWidth, 50);

    // Update on resize
    window.addEventListener('resize', updateWidth);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', updateWidth);
    };
  }, [collapsed, showModuleCategories]);

  // Fetch tables
  const { data: allTables, isLoading: tablesLoading } = useQuery({
    queryKey: ['tables'],
    queryFn: () => apiClient.getTableList(),
  });

  const tables = allTables?.filter((table: any) => {
    if (!canViewTable(table.table_name)) return false;
    if (table.is_parent) {
      return table.parent_visibility === 'sidebar' || table.parent_visibility === 'both';
    }
    return true;
  });

  console.log('Tables data:', { allTables, tables, tablesLoading });

  // Modular menu structure
  const moduleStructure = {
    yonetim: {
      label: 'Yönetim',
      icon: Settings,
      color: 'from-orange-500 to-red-500',
      items: [
        { icon: Settings, label: 'Sayfa Yönetimi', path: '/admin' },
        { icon: Users, label: 'Kullanıcı Yönetimi', path: '/user-management' },
        { icon: Wrench, label: 'Mail Yönetimi', path: '/configurations' },
        { icon: FileText, label: 'PDF Yönetimi', path: '/pdf-management' },
        { icon: BarChart3, label: 'Rapor Yönetimi', path: '/reports' },
      ]
    },
    sistem: {
      label: 'Sistem',
      icon: Wrench,
      color: 'from-purple-500 to-pink-500',
      items: [
        { icon: Webhook, label: 'Entegrasyonlar', path: '/integrations' },
        { icon: Link2, label: 'Eşleşmeler', path: '/matchings' },
        { icon: Activity, label: 'Tetiklemeler', path: '/triggers' },
      ]
    }
  };

  // Filter modules based on permissions
  const getFilteredModules = () => {
    if (user?.is_superuser) return moduleStructure;

    const filtered: any = {};
    Object.entries(moduleStructure).forEach(([key, module]) => {
      const accessibleItems = module.items.filter(item => canAccessPage(item.path));
      if (accessibleItems.length > 0) {
        filtered[key] = { ...module, items: accessibleItems };
      }
    });
    return filtered;
  };

  const filteredModules = getFilteredModules();

  // Notify parent of width changes
  useEffect(() => {
    if (onWidthChange) {
      onWidthChange(sidebarWidth);
    }
  }, [sidebarWidth, onWidthChange]);

  // Click outside to close panel (only in module categories mode)
  useEffect(() => {
    if (!showModuleCategories) return; // Flat list mode doesn't use side panel

    const handleClickOutside = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        const target = event.target as HTMLElement;
        if (!target.closest('[data-module-button]')) {
          setActiveModule(null);
        }
      }
    };

    if (activeModule) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [activeModule, showModuleCategories]);

  const toggleModule = (moduleKey: string) => {
    setActiveModule(prev => prev === moduleKey ? null : moduleKey);
  };

  // Render module content in expanding panel
  const renderModuleContent = () => {
    if (!activeModule) return null;

    if (activeModule === 'sayfalarim') {
      return (
        <div className="space-y-1">
          <h3 className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">
            Sayfalarım
          </h3>
          {tablesLoading ? (
            <div className="px-4 py-8 text-center text-sm text-gray-500">
              <div className="animate-spin w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full mx-auto mb-2"></div>
              Yükleniyor...
            </div>
          ) : tables && tables.length > 0 ? (
            <>
              {tables.slice(0, 15).map((table: any) => (
                <a
                  key={table.id}
                  href={`/table/${table.table_name}`}
                  className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 transition-colors rounded-lg mx-2"
                >
                  {renderIcon(table.icon, "w-5 h-5 flex-shrink-0")}
                  <span className="truncate">{table.display_name}</span>
                </a>
              ))}
              {tables.length > 15 && (
                <a
                  href="/pages"
                  className="block px-4 py-2 text-sm text-blue-600 hover:text-blue-700 font-medium mx-2"
                >
                  + {tables.length - 15} sayfa daha...
                </a>
              )}
            </>
          ) : (
            <div className="px-4 py-8 text-center">
              <Database className="w-12 h-12 text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-500">Henüz sayfa yok</p>
              <a href="/admin" className="text-xs text-blue-600 hover:underline mt-2 inline-block">
                Sayfa oluşturmak için tıklayın
              </a>
            </div>
          )}
        </div>
      );
    }

    const module = filteredModules[activeModule as keyof typeof filteredModules];
    if (!module) return null;

    return (
      <div className="space-y-1">
        <h3 className="px-4 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wider">
          {module.label}
        </h3>
        {module.items.map((item: any) => (
          <a
            key={item.path}
            href={item.path}
            className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 transition-colors rounded-lg mx-2"
          >
            <item.icon className="w-4 h-4" />
            <span>{item.label}</span>
          </a>
        ))}
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Left Sidebar - Module Icons or Flat List */}
      <motion.aside
        ref={sidebarRef}
        initial={{ x: -80, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: -80, opacity: 0 }}
        transition={{ duration: 0.3, ease: 'easeInOut' }}
        className={cn(
          "fixed left-0 top-16 h-[calc(100vh-4rem)] bg-white/90 backdrop-blur-xl border-r border-gray-200/50 z-30 shadow-xl flex flex-col transition-all duration-300",
          collapsed ? "w-20" : "w-auto"
        )}
      >
        <nav className="flex-1 p-2 space-y-2 overflow-y-auto">

          {/* Dashboard */}
          <a
            href="/"
            className={cn(
              "flex items-center rounded-xl text-white hover:shadow-lg transition-all group",
              collapsed
                ? "justify-center w-full"
                : "gap-3 px-4 py-3"
            )}
            style={{
              height: customization?.sidebar_button_size || 56,
              background: `linear-gradient(135deg, ${customization?.theme_colors?.home?.from || DEFAULT_COLORS.home!.from}, ${customization?.theme_colors?.home?.to || DEFAULT_COLORS.home!.to})`
            }}
            title="Dashboard"
          >
            {customization?.sidebar_home_image ? (
              <img
                src={customization.sidebar_home_image}
                alt="Dashboard"
                className="flex-shrink-0 group-hover:scale-110 transition-transform object-contain"
                style={{
                  width: customization?.sidebar_icon_size || 20,
                  height: customization?.sidebar_icon_size || 20,
                  filter: 'brightness(0) invert(1)'
                }}
              />
            ) : (
              <Home
                className="flex-shrink-0 group-hover:scale-110 transition-transform"
                style={{ width: customization?.sidebar_icon_size || 20, height: customization?.sidebar_icon_size || 20 }}
              />
            )}
            {!collapsed && (
              <span className="text-sm font-medium whitespace-nowrap">Dashboard</span>
            )}
          </a>

          {showModuleCategories ? (
            <>
              {/* Yönetim Module */}
              {filteredModules.yonetim && (
                <button
                  data-module-button
                  onClick={() => toggleModule('yonetim')}
                  className={cn(
                    "flex items-center justify-center w-full rounded-xl transition-all group relative",
                    activeModule === 'yonetim'
                      ? "text-white shadow-lg"
                      : "bg-gray-100 text-gray-600 hover:text-white hover:shadow-lg"
                  )}
                  style={{
                    height: customization?.sidebar_button_size || 56,
                    ...(activeModule === 'yonetim' ? {
                      background: `linear-gradient(135deg, ${customization?.theme_colors?.yonetim?.from || DEFAULT_COLORS.yonetim!.from}, ${customization?.theme_colors?.yonetim?.to || DEFAULT_COLORS.yonetim!.to})`
                    } : {}),
                  }}
                  onMouseEnter={(e) => {
                    if (activeModule !== 'yonetim') {
                      e.currentTarget.style.background = `linear-gradient(135deg, ${customization?.theme_colors?.yonetim?.from || DEFAULT_COLORS.yonetim!.from}, ${customization?.theme_colors?.yonetim?.to || DEFAULT_COLORS.yonetim!.to})`;
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (activeModule !== 'yonetim') {
                      e.currentTarget.style.background = '';
                    }
                  }}
                  title="Yönetim"
                >
                  {customization?.sidebar_yonetim_image ? (
                    <img
                      src={customization.sidebar_yonetim_image}
                      alt="Yönetim"
                      className="group-hover:scale-110 transition-transform object-contain"
                      style={{
                        width: customization?.sidebar_icon_size || 20,
                        height: customization?.sidebar_icon_size || 20,
                        filter: activeModule === 'yonetim' ? 'brightness(0) invert(1)' : 'none'
                      }}
                    />
                  ) : (
                    <Settings
                      className="group-hover:scale-110 transition-transform"
                      style={{ width: customization?.sidebar_icon_size || 20, height: customization?.sidebar_icon_size || 20 }}
                    />
                  )}
                  {activeModule === 'yonetim' && (
                    <ChevronRight className="w-4 h-4 absolute right-1 animate-pulse" />
                  )}
                </button>
              )}

              {/* Sistem Module */}
              {filteredModules.sistem && (
                <button
                  data-module-button
                  onClick={() => toggleModule('sistem')}
                  className={cn(
                    "flex items-center justify-center w-full rounded-xl transition-all group relative",
                    activeModule === 'sistem'
                      ? "text-white shadow-lg"
                      : "bg-gray-100 text-gray-600 hover:text-white hover:shadow-lg"
                  )}
                  style={{
                    height: customization?.sidebar_button_size || 56,
                    ...(activeModule === 'sistem' ? {
                      background: `linear-gradient(135deg, ${customization?.theme_colors?.sistem?.from || DEFAULT_COLORS.sistem!.from}, ${customization?.theme_colors?.sistem?.to || DEFAULT_COLORS.sistem!.to})`
                    } : {}),
                  }}
                  onMouseEnter={(e) => {
                    if (activeModule !== 'sistem') {
                      e.currentTarget.style.background = `linear-gradient(135deg, ${customization?.theme_colors?.sistem?.from || DEFAULT_COLORS.sistem!.from}, ${customization?.theme_colors?.sistem?.to || DEFAULT_COLORS.sistem!.to})`;
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (activeModule !== 'sistem') {
                      e.currentTarget.style.background = '';
                    }
                  }}
                  title="Sistem"
                >
                  {customization?.sidebar_sistem_image ? (
                    <img
                      src={customization.sidebar_sistem_image}
                      alt="Sistem"
                      className="group-hover:scale-110 transition-transform object-contain"
                      style={{
                        width: customization?.sidebar_icon_size || 20,
                        height: customization?.sidebar_icon_size || 20,
                        filter: activeModule === 'sistem' ? 'brightness(0) invert(1)' : 'none'
                      }}
                    />
                  ) : (
                    <Wrench
                      className="group-hover:scale-110 transition-transform"
                      style={{ width: customization?.sidebar_icon_size || 20, height: customization?.sidebar_icon_size || 20 }}
                    />
                  )}
                  {activeModule === 'sistem' && (
                    <ChevronRight className="w-4 h-4 absolute right-1 animate-pulse" />
                  )}
                </button>
              )}

              {/* Sayfalarım Module - Always show */}
              <button
                data-module-button
                onClick={() => toggleModule('sayfalarim')}
                className={cn(
                  "flex items-center justify-center w-full rounded-xl transition-all group relative",
                  activeModule === 'sayfalarim'
                    ? "text-white shadow-lg"
                    : "bg-gray-100 text-gray-600 hover:text-white hover:shadow-lg"
                )}
                style={{
                  height: customization?.sidebar_button_size || 56,
                  ...(activeModule === 'sayfalarim' ? {
                    background: `linear-gradient(135deg, ${customization?.theme_colors?.sayfalarim?.from || DEFAULT_COLORS.sayfalarim!.from}, ${customization?.theme_colors?.sayfalarim?.to || DEFAULT_COLORS.sayfalarim!.to})`
                  } : {}),
                }}
                onMouseEnter={(e) => {
                  if (activeModule !== 'sayfalarim') {
                    e.currentTarget.style.background = `linear-gradient(135deg, ${customization?.theme_colors?.sayfalarim?.from || DEFAULT_COLORS.sayfalarim!.from}, ${customization?.theme_colors?.sayfalarim?.to || DEFAULT_COLORS.sayfalarim!.to})`;
                  }
                }}
                onMouseLeave={(e) => {
                  if (activeModule !== 'sayfalarim') {
                    e.currentTarget.style.background = '';
                  }
                }}
                title="Sayfalarım"
              >
                {customization?.sidebar_sayfalarim_image ? (
                  <img
                    src={customization.sidebar_sayfalarim_image}
                    alt="Sayfalarım"
                    className="group-hover:scale-110 transition-transform object-contain"
                    style={{
                      width: customization?.sidebar_icon_size || 20,
                      height: customization?.sidebar_icon_size || 20,
                      filter: activeModule === 'sayfalarim' ? 'brightness(0) invert(1)' : 'none'
                    }}
                  />
                ) : (
                  <Database
                    className="group-hover:scale-110 transition-transform"
                    style={{ width: customization?.sidebar_icon_size || 20, height: customization?.sidebar_icon_size || 20 }}
                  />
                )}
                {activeModule === 'sayfalarim' && (
                  <ChevronRight className="w-4 h-4 absolute right-1 animate-pulse" />
                )}
              </button>
            </>
          ) : (
            /* Flat List Mode - Show all items with icon (and text if not collapsed) */
            <>
              {/* Yönetim items */}
              {filteredModules.yonetim?.items.map((item: any) => (
                <a
                  key={item.path}
                  href={item.path}
                  className={cn(
                    "flex items-center rounded-xl bg-gray-100 text-gray-700 hover:bg-gradient-to-br hover:from-orange-500 hover:to-red-500 hover:text-white hover:shadow-lg transition-all group",
                    collapsed ? "justify-center h-14" : "gap-3 px-4 py-3"
                  )}
                  title={item.label}
                >
                  <item.icon className="w-5 h-5 flex-shrink-0 group-hover:scale-110 transition-transform" />
                  {!collapsed && (
                    <span className="text-sm font-medium whitespace-nowrap">{item.label}</span>
                  )}
                </a>
              ))}

              {/* Sistem items */}
              {filteredModules.sistem?.items.map((item: any) => (
                <a
                  key={item.path}
                  href={item.path}
                  className={cn(
                    "flex items-center rounded-xl bg-gray-100 text-gray-700 hover:bg-gradient-to-br hover:from-purple-500 hover:to-pink-500 hover:text-white hover:shadow-lg transition-all group",
                    collapsed ? "justify-center h-14" : "gap-3 px-4 py-3"
                  )}
                  title={item.label}
                >
                  <item.icon className="w-5 h-5 flex-shrink-0 group-hover:scale-110 transition-transform" />
                  {!collapsed && (
                    <span className="text-sm font-medium whitespace-nowrap">{item.label}</span>
                  )}
                </a>
              ))}

              {/* Sayfalarım items - Show first 15 pages */}
              {tablesLoading ? (
                <div className={cn(
                  "flex items-center text-sm text-gray-500",
                  collapsed ? "justify-center h-14" : "gap-3 px-4 py-3"
                )}>
                  <div className="animate-spin w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full"></div>
                  {!collapsed && <span>Yükleniyor...</span>}
                </div>
              ) : tables && tables.length > 0 ? (
                <>
                  {tables.slice(0, 15).map((table: any) => (
                    <a
                      key={table.id}
                      href={`/table/${table.table_name}`}
                      className={cn(
                        "flex items-center rounded-xl bg-gray-100 text-gray-700 hover:bg-gradient-to-br hover:from-blue-500 hover:to-cyan-500 hover:text-white hover:shadow-lg transition-all group",
                        collapsed ? "justify-center h-14" : "gap-3 px-4 py-3"
                      )}
                      title={table.display_name}
                    >
                      {renderIcon(table.icon, "w-5 h-5 flex-shrink-0 group-hover:scale-110 transition-transform")}
                      {!collapsed && (
                        <span className="text-sm font-medium whitespace-nowrap">{table.display_name}</span>
                      )}
                    </a>
                  ))}
                  {!collapsed && tables.length > 15 && (
                    <a
                      href="/pages"
                      className="px-4 py-2 text-sm text-blue-600 hover:text-blue-700 font-medium"
                    >
                      + {tables.length - 15} sayfa daha...
                    </a>
                  )}
                </>
              ) : null}
            </>
          )}
        </nav>

        {/* Collapse Toggle Button - Aligned with Dashboard button */}
        {!showModuleCategories && (
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="absolute top-9 -right-2 w-4 h-10 bg-white/90 backdrop-blur-xl border border-gray-200/50 hover:border-purple-300 hover:bg-gradient-to-r hover:from-blue-500 hover:to-purple-500 rounded-r-lg shadow-sm hover:shadow-md transition-all group flex items-center justify-center z-50"
            title={collapsed ? "Sidebar'ı Genişlet" : "Sidebar'ı Daralt"}
          >
            <ChevronLeft
              className={cn(
                "w-3 h-3 text-gray-400 group-hover:text-white transition-all duration-300",
                collapsed && "rotate-180"
              )}
            />
          </button>
        )}

        {/* Footer */}
        <div className="p-2 border-t border-gray-200/50">
          <div className="w-3 h-3 rounded-full bg-gradient-to-r from-blue-500 to-purple-500 mx-auto animate-pulse" />
        </div>
      </motion.aside>

      {/* Right Expanding Panel - ONLY in Module Categories Mode */}
      {showModuleCategories && (
        <AnimatePresence>
          {activeModule && (
          <motion.div
            ref={panelRef}
            initial={{ x: -240, opacity: 0 }}
            animate={{ x: 0, opacity: 1, left: `${sidebarWidth}px` }}
            exit={{ x: -240, opacity: 0 }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
            className="fixed top-16 w-60 h-[calc(100vh-4rem)] bg-white/95 backdrop-blur-xl border-r border-gray-200/50 z-20 shadow-2xl overflow-y-auto"
            style={{ left: `${sidebarWidth}px` }}
          >
            <div className="py-4">
              {renderModuleContent()}
            </div>

            {/* Panel Footer */}
            <div className="sticky bottom-0 left-0 right-0 p-4 border-t border-gray-200/50 bg-white/80 backdrop-blur-sm">
              <div className="text-center">
                <div className="text-xs font-semibold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                  {versionText}
                </div>
                <div className="text-xs text-gray-400 mt-0.5">
                  {footerText}
                </div>
              </div>
            </div>
          </motion.div>
          )}
        </AnimatePresence>
      )}
    </>
  );
}
