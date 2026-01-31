/**
 * Customization Form Component
 * Allows editing app name, subtitle, version, footer text, and visual customization
 */
import { useState, useEffect, useRef } from 'react';
import { Loader2, Save, RotateCcw, Upload, X, Home, Settings, Wrench, Database, Zap } from 'lucide-react';

interface ThemeColors {
  header_logo?: { from: string; via?: string; to: string };
  home?: { from: string; to: string };
  yonetim?: { from: string; to: string };
  sistem?: { from: string; to: string };
  sayfalarim?: { from: string; to: string };
}

interface CustomizationSettings {
  id: number;
  app_name: string;
  app_subtitle: string;
  version_text: string;
  footer_text: string;
  browser_title: string;
  login_title: string;
  login_subtitle: string;
  // Visual customization
  sidebar_button_size: number;
  sidebar_icon_size: number;
  header_logo_size: number;
  header_logo_image: string | null;
  sidebar_home_image: string | null;
  sidebar_yonetim_image: string | null;
  sidebar_sistem_image: string | null;
  sidebar_sayfalarim_image: string | null;
  theme_colors: ThemeColors;
  updated_at: string;
}

// Default colors matching current theme
const DEFAULT_COLORS: ThemeColors = {
  header_logo: { from: '#2563EB', via: '#7C3AED', to: '#4F46E5' },
  home: { from: '#3B82F6', to: '#06B6D4' },
  yonetim: { from: '#F97316', to: '#EF4444' },
  sistem: { from: '#8B5CF6', to: '#EC4899' },
  sayfalarim: { from: '#3B82F6', to: '#06B6D4' },
};

export default function CustomizationForm() {
  const [settings, setSettings] = useState<CustomizationSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'text' | 'visual'>('text');

  // File states for new image uploads
  const [newHeaderLogo, setNewHeaderLogo] = useState<File | null>(null);
  const [newHomeIcon, setNewHomeIcon] = useState<File | null>(null);
  const [newYonetimIcon, setNewYonetimIcon] = useState<File | null>(null);
  const [newSistemIcon, setNewSistemIcon] = useState<File | null>(null);
  const [newSayfalarimIcon, setNewSayfalarimIcon] = useState<File | null>(null);

  // File input refs
  const headerLogoRef = useRef<HTMLInputElement>(null);
  const homeIconRef = useRef<HTMLInputElement>(null);
  const yonetimIconRef = useRef<HTMLInputElement>(null);
  const sistemIconRef = useRef<HTMLInputElement>(null);
  const sayfalarimIconRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const response = await fetch('/api/metadata/customization/');
      if (response.ok) {
        const data = await response.json();
        // Ensure theme_colors has all keys with defaults
        data.theme_colors = {
          ...DEFAULT_COLORS,
          ...(data.theme_colors || {})
        };
        setSettings(data);
      }
    } catch (error) {
      console.error('Failed to fetch settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!settings) return;

    setSaving(true);
    try {
      const formData = new FormData();

      // Text fields
      formData.append('app_name', settings.app_name);
      formData.append('app_subtitle', settings.app_subtitle);
      formData.append('version_text', settings.version_text);
      formData.append('footer_text', settings.footer_text);
      formData.append('browser_title', settings.browser_title);
      formData.append('login_title', settings.login_title);
      formData.append('login_subtitle', settings.login_subtitle);

      // Size fields
      formData.append('sidebar_button_size', String(settings.sidebar_button_size));
      formData.append('sidebar_icon_size', String(settings.sidebar_icon_size));
      formData.append('header_logo_size', String(settings.header_logo_size));

      // Theme colors (as JSON string)
      formData.append('theme_colors', JSON.stringify(settings.theme_colors));

      // Image files (only if new ones selected)
      if (newHeaderLogo) formData.append('header_logo_image', newHeaderLogo);
      if (newHomeIcon) formData.append('sidebar_home_image', newHomeIcon);
      if (newYonetimIcon) formData.append('sidebar_yonetim_image', newYonetimIcon);
      if (newSistemIcon) formData.append('sidebar_sistem_image', newSistemIcon);
      if (newSayfalarimIcon) formData.append('sidebar_sayfalarim_image', newSayfalarimIcon);

      const response = await fetch('/api/metadata/customization/', {
        method: 'POST',
        body: formData,
      });

      if (response.ok) {
        alert('Ayarlar basariyla kaydedildi! Sayfa yenileniyor...');
        window.location.reload();
      } else {
        const error = await response.json();
        alert('Kaydetme hatasi: ' + JSON.stringify(error));
      }
    } catch (error) {
      alert('Baglanti hatasi: ' + error);
    } finally {
      setSaving(false);
    }
  };

  const handleClearImage = async (fieldName: string) => {
    if (!settings) return;
    if (!confirm('Bu ikonu silmek istediginizden emin misiniz?')) return;

    try {
      const response = await fetch(`/api/metadata/customization/${settings.id}/clear_image/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ field: fieldName }),
      });

      if (response.ok) {
        const data = await response.json();
        setSettings(prev => prev ? { ...prev, [fieldName]: null } : null);
        // Clear the corresponding new file state
        if (fieldName === 'header_logo_image') setNewHeaderLogo(null);
        if (fieldName === 'sidebar_home_image') setNewHomeIcon(null);
        if (fieldName === 'sidebar_yonetim_image') setNewYonetimIcon(null);
        if (fieldName === 'sidebar_sistem_image') setNewSistemIcon(null);
        if (fieldName === 'sidebar_sayfalarim_image') setNewSayfalarimIcon(null);
      }
    } catch (error) {
      alert('Silme hatasi: ' + error);
    }
  };

  const handleReset = () => {
    if (confirm('Varsayilan degerlere donmek istediginizden emin misiniz?')) {
      setSettings({
        ...settings!,
        app_name: 'MegaYapi',
        app_subtitle: 'Dynamic Application Engine',
        version_text: 'v1.0.0 Beta',
        footer_text: 'Metadata Engine',
        browser_title: 'MegaYapi',
        login_title: 'MegaYapi',
        login_subtitle: 'Hos Geldiniz',
        sidebar_button_size: 56,
        sidebar_icon_size: 20,
        header_logo_size: 36,
        theme_colors: DEFAULT_COLORS,
      });
      // Clear file selections
      setNewHeaderLogo(null);
      setNewHomeIcon(null);
      setNewYonetimIcon(null);
      setNewSistemIcon(null);
      setNewSayfalarimIcon(null);
    }
  };

  const updateThemeColor = (key: keyof ThemeColors, colorKey: string, value: string) => {
    if (!settings) return;
    setSettings({
      ...settings,
      theme_colors: {
        ...settings.theme_colors,
        [key]: {
          ...settings.theme_colors[key],
          [colorKey]: value
        }
      }
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="text-center p-12 text-gray-600">
        Ayarlar yuklenemedi
      </div>
    );
  }

  const getImagePreview = (existingUrl: string | null, newFile: File | null) => {
    if (newFile) return URL.createObjectURL(newFile);
    if (existingUrl) return existingUrl;
    return null;
  };

  return (
    <div className="space-y-6">
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <p className="text-sm text-blue-800">
          Bu ayarlar uygulama genelinde gorunen metinleri ve gorunumu degistirir. Degisiklikler kaydedildikten sonra sayfa yenilenir.
        </p>
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-2 border-b">
        <button
          onClick={() => setActiveTab('text')}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'text'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          Metin Ayarlari
        </button>
        <button
          onClick={() => setActiveTab('visual')}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'visual'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          Gorsel Ayarlar
        </button>
      </div>

      {/* Text Settings Tab */}
      {activeTab === 'text' && (
        <div className="bg-white rounded-lg border p-6 space-y-6">
          {/* App Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Uygulama Adi</label>
            <input
              type="text"
              value={settings.app_name}
              onChange={(e) => setSettings({ ...settings, app_name: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="MegaYapi"
            />
            <p className="text-xs text-gray-500 mt-1">Baslikta gosterilen ana uygulama adi</p>
          </div>

          {/* App Subtitle */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Alt Baslik</label>
            <input
              type="text"
              value={settings.app_subtitle}
              onChange={(e) => setSettings({ ...settings, app_subtitle: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="Dynamic Application Engine"
            />
            <p className="text-xs text-gray-500 mt-1">Uygulama adinin altinda gosterilen aciklama metni</p>
          </div>

          {/* Version Text */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Versiyon Metni</label>
            <input
              type="text"
              value={settings.version_text}
              onChange={(e) => setSettings({ ...settings, version_text: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="v1.0.0 Beta"
            />
            <p className="text-xs text-gray-500 mt-1">Sidebar altinda gosterilen versiyon bilgisi</p>
          </div>

          {/* Footer Text */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Alt Bilgi Metni</label>
            <input
              type="text"
              value={settings.footer_text}
              onChange={(e) => setSettings({ ...settings, footer_text: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="Metadata Engine"
            />
            <p className="text-xs text-gray-500 mt-1">Sidebar altindaki ikinci satir metni</p>
          </div>

          {/* Browser Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Pencere Basligi (Browser Tab)</label>
            <input
              type="text"
              value={settings.browser_title}
              onChange={(e) => setSettings({ ...settings, browser_title: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="MegaYapi"
            />
            <p className="text-xs text-gray-500 mt-1">Tarayici sekmesinde gorunen baslik</p>
          </div>

          {/* Login Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Giris Sayfasi Basligi</label>
            <input
              type="text"
              value={settings.login_title}
              onChange={(e) => setSettings({ ...settings, login_title: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="MegaYapi"
            />
            <p className="text-xs text-gray-500 mt-1">Giris ekraninda gosterilen ana baslik</p>
          </div>

          {/* Login Subtitle */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Giris Sayfasi Alt Basligi</label>
            <input
              type="text"
              value={settings.login_subtitle}
              onChange={(e) => setSettings({ ...settings, login_subtitle: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="Hos Geldiniz"
            />
            <p className="text-xs text-gray-500 mt-1">Giris ekraninda gosterilen karsilama mesaji</p>
          </div>
        </div>
      )}

      {/* Visual Settings Tab */}
      {activeTab === 'visual' && (
        <div className="space-y-6">
          {/* Size Settings */}
          <div className="bg-white rounded-lg border p-6">
            <h3 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <span className="w-6 h-6 bg-blue-100 rounded flex items-center justify-center text-blue-600">1</span>
              Boyut Ayarlari
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Sidebar Button Size */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Sidebar Buton Boyutu: {settings.sidebar_button_size}px
                </label>
                <input
                  type="range"
                  min="40"
                  max="80"
                  value={settings.sidebar_button_size}
                  onChange={(e) => setSettings({ ...settings, sidebar_button_size: Number(e.target.value) })}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-gray-400">
                  <span>40px</span>
                  <span>80px</span>
                </div>
              </div>

              {/* Sidebar Icon Size */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Sidebar Ikon Boyutu: {settings.sidebar_icon_size}px
                </label>
                <input
                  type="range"
                  min="14"
                  max="32"
                  value={settings.sidebar_icon_size}
                  onChange={(e) => setSettings({ ...settings, sidebar_icon_size: Number(e.target.value) })}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-gray-400">
                  <span>14px</span>
                  <span>32px</span>
                </div>
              </div>

              {/* Header Logo Size */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Header Logo Boyutu: {settings.header_logo_size}px
                </label>
                <input
                  type="range"
                  min="28"
                  max="56"
                  value={settings.header_logo_size}
                  onChange={(e) => setSettings({ ...settings, header_logo_size: Number(e.target.value) })}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-gray-400">
                  <span>28px</span>
                  <span>56px</span>
                </div>
              </div>
            </div>
          </div>

          {/* Color Settings */}
          <div className="bg-white rounded-lg border p-6">
            <h3 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <span className="w-6 h-6 bg-blue-100 rounded flex items-center justify-center text-blue-600">2</span>
              Renk Ayarlari
            </h3>
            <div className="space-y-4">
              {/* Header Logo Colors */}
              <div className="p-4 bg-gray-50 rounded-lg">
                <div className="flex items-center gap-3 mb-3">
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center"
                    style={{
                      background: `linear-gradient(135deg, ${settings.theme_colors.header_logo?.from || DEFAULT_COLORS.header_logo!.from}, ${settings.theme_colors.header_logo?.via || DEFAULT_COLORS.header_logo!.via}, ${settings.theme_colors.header_logo?.to || DEFAULT_COLORS.header_logo!.to})`
                    }}
                  >
                    <Zap className="w-4 h-4 text-white" />
                  </div>
                  <span className="font-medium text-sm">Header Logo</span>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Baslangic</label>
                    <input
                      type="color"
                      value={settings.theme_colors.header_logo?.from || DEFAULT_COLORS.header_logo!.from}
                      onChange={(e) => updateThemeColor('header_logo', 'from', e.target.value)}
                      className="w-full h-8 rounded cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Orta</label>
                    <input
                      type="color"
                      value={settings.theme_colors.header_logo?.via || DEFAULT_COLORS.header_logo!.via}
                      onChange={(e) => updateThemeColor('header_logo', 'via', e.target.value)}
                      className="w-full h-8 rounded cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Bitis</label>
                    <input
                      type="color"
                      value={settings.theme_colors.header_logo?.to || DEFAULT_COLORS.header_logo!.to}
                      onChange={(e) => updateThemeColor('header_logo', 'to', e.target.value)}
                      className="w-full h-8 rounded cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Sidebar Button Colors */}
              {[
                { key: 'home', label: 'Dashboard (Home)', icon: Home, defaults: DEFAULT_COLORS.home! },
                { key: 'yonetim', label: 'Yonetim', icon: Settings, defaults: DEFAULT_COLORS.yonetim! },
                { key: 'sistem', label: 'Sistem', icon: Wrench, defaults: DEFAULT_COLORS.sistem! },
                { key: 'sayfalarim', label: 'Sayfalarim', icon: Database, defaults: DEFAULT_COLORS.sayfalarim! },
              ].map(({ key, label, icon: Icon, defaults }) => (
                <div key={key} className="p-4 bg-gray-50 rounded-lg">
                  <div className="flex items-center gap-3 mb-3">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center"
                      style={{
                        background: `linear-gradient(135deg, ${settings.theme_colors[key as keyof ThemeColors]?.from || defaults.from}, ${settings.theme_colors[key as keyof ThemeColors]?.to || defaults.to})`
                      }}
                    >
                      <Icon className="w-4 h-4 text-white" />
                    </div>
                    <span className="font-medium text-sm">{label}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">Baslangic</label>
                      <input
                        type="color"
                        value={settings.theme_colors[key as keyof ThemeColors]?.from || defaults.from}
                        onChange={(e) => updateThemeColor(key as keyof ThemeColors, 'from', e.target.value)}
                        className="w-full h-8 rounded cursor-pointer"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-500 mb-1">Bitis</label>
                      <input
                        type="color"
                        value={settings.theme_colors[key as keyof ThemeColors]?.to || defaults.to}
                        onChange={(e) => updateThemeColor(key as keyof ThemeColors, 'to', e.target.value)}
                        className="w-full h-8 rounded cursor-pointer"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Custom Icons */}
          <div className="bg-white rounded-lg border p-6">
            <h3 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <span className="w-6 h-6 bg-blue-100 rounded flex items-center justify-center text-blue-600">3</span>
              Ozel Ikonlar
            </h3>
            <p className="text-xs text-gray-500 mb-4">
              Sidebar ikonlarini ve header logosunu ozel resimlerle degistirebilirsiniz. Yuklenen resimler otomatik olarak ikon formatinda gosterilir.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Header Logo */}
              <div className="p-4 border rounded-lg">
                <label className="block text-sm font-medium text-gray-700 mb-2">Header Logo</label>
                <input
                  type="file"
                  ref={headerLogoRef}
                  accept="image/*"
                  onChange={(e) => setNewHeaderLogo(e.target.files?.[0] || null)}
                  className="hidden"
                />
                <div className="flex items-center gap-2">
                  {getImagePreview(settings.header_logo_image, newHeaderLogo) ? (
                    <div className="relative">
                      <img
                        src={getImagePreview(settings.header_logo_image, newHeaderLogo)!}
                        alt="Header Logo"
                        className="w-12 h-12 object-contain rounded-lg bg-gray-100"
                      />
                      <button
                        onClick={() => {
                          setNewHeaderLogo(null);
                          if (settings.header_logo_image) handleClearImage('header_logo_image');
                        }}
                        className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="w-12 h-12 bg-gradient-to-br from-blue-600 to-purple-600 rounded-lg flex items-center justify-center">
                      <Zap className="w-6 h-6 text-white" />
                    </div>
                  )}
                  <button
                    onClick={() => headerLogoRef.current?.click()}
                    className="flex-1 flex items-center justify-center gap-2 px-3 py-2 border border-dashed rounded-lg hover:bg-gray-50"
                  >
                    <Upload className="w-4 h-4" />
                    <span className="text-sm">Yukle</span>
                  </button>
                </div>
              </div>

              {/* Sidebar Icons */}
              {[
                { key: 'sidebar_home_image', label: 'Dashboard', icon: Home, file: newHomeIcon, setFile: setNewHomeIcon, ref: homeIconRef },
                { key: 'sidebar_yonetim_image', label: 'Yonetim', icon: Settings, file: newYonetimIcon, setFile: setNewYonetimIcon, ref: yonetimIconRef },
                { key: 'sidebar_sistem_image', label: 'Sistem', icon: Wrench, file: newSistemIcon, setFile: setNewSistemIcon, ref: sistemIconRef },
                { key: 'sidebar_sayfalarim_image', label: 'Sayfalarim', icon: Database, file: newSayfalarimIcon, setFile: setNewSayfalarimIcon, ref: sayfalarimIconRef },
              ].map(({ key, label, icon: Icon, file, setFile, ref }) => (
                <div key={key} className="p-4 border rounded-lg">
                  <label className="block text-sm font-medium text-gray-700 mb-2">{label}</label>
                  <input
                    type="file"
                    ref={ref}
                    accept="image/*"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                  <div className="flex items-center gap-2">
                    {getImagePreview(settings[key as keyof CustomizationSettings] as string | null, file) ? (
                      <div className="relative">
                        <img
                          src={getImagePreview(settings[key as keyof CustomizationSettings] as string | null, file)!}
                          alt={label}
                          className="w-12 h-12 object-contain rounded-lg bg-gray-100"
                        />
                        <button
                          onClick={() => {
                            setFile(null);
                            if (settings[key as keyof CustomizationSettings]) handleClearImage(key);
                          }}
                          className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center">
                        <Icon className="w-6 h-6 text-gray-400" />
                      </div>
                    )}
                    <button
                      onClick={() => ref.current?.click()}
                      className="flex-1 flex items-center justify-center gap-2 px-3 py-2 border border-dashed rounded-lg hover:bg-gray-50"
                    >
                      <Upload className="w-4 h-4" />
                      <span className="text-sm">Yukle</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Live Preview */}
          <div className="bg-gray-50 rounded-lg border p-6">
            <h3 className="text-sm font-semibold text-gray-700 mb-4">Canli Onizleme</h3>
            <div className="flex gap-6">
              {/* Header Preview */}
              <div className="bg-white rounded-lg border p-4">
                <p className="text-xs text-gray-500 mb-2">Header Logo:</p>
                <div className="flex items-center gap-3">
                  <div
                    className="rounded-lg flex items-center justify-center overflow-hidden"
                    style={{
                      width: settings.header_logo_size,
                      height: settings.header_logo_size,
                      background: `linear-gradient(135deg, ${settings.theme_colors.header_logo?.from || DEFAULT_COLORS.header_logo!.from}, ${settings.theme_colors.header_logo?.via || DEFAULT_COLORS.header_logo!.via}, ${settings.theme_colors.header_logo?.to || DEFAULT_COLORS.header_logo!.to})`
                    }}
                  >
                    {getImagePreview(settings.header_logo_image, newHeaderLogo) ? (
                      <img
                        src={getImagePreview(settings.header_logo_image, newHeaderLogo)!}
                        alt="Logo"
                        className="w-full h-full object-contain p-1"
                        style={{ filter: 'brightness(0) invert(1)' }}
                      />
                    ) : (
                      <Zap className="text-white" style={{ width: settings.sidebar_icon_size, height: settings.sidebar_icon_size }} />
                    )}
                  </div>
                  <div>
                    <h1 className="font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-indigo-600 bg-clip-text text-transparent">
                      {settings.app_name}
                    </h1>
                    <p className="text-xs text-gray-500">{settings.app_subtitle}</p>
                  </div>
                </div>
              </div>

              {/* Sidebar Preview */}
              <div className="bg-white rounded-lg border p-4">
                <p className="text-xs text-gray-500 mb-2">Sidebar Butonlari:</p>
                <div className="flex gap-2">
                  {[
                    { key: 'home', icon: Home, image: newHomeIcon, existingImage: settings.sidebar_home_image },
                    { key: 'yonetim', icon: Settings, image: newYonetimIcon, existingImage: settings.sidebar_yonetim_image },
                    { key: 'sistem', icon: Wrench, image: newSistemIcon, existingImage: settings.sidebar_sistem_image },
                    { key: 'sayfalarim', icon: Database, image: newSayfalarimIcon, existingImage: settings.sidebar_sayfalarim_image },
                  ].map(({ key, icon: Icon, image, existingImage }) => (
                    <div
                      key={key}
                      className="rounded-xl flex items-center justify-center overflow-hidden"
                      style={{
                        width: settings.sidebar_button_size,
                        height: settings.sidebar_button_size,
                        background: `linear-gradient(135deg, ${settings.theme_colors[key as keyof ThemeColors]?.from || DEFAULT_COLORS[key as keyof ThemeColors]!.from}, ${settings.theme_colors[key as keyof ThemeColors]?.to || DEFAULT_COLORS[key as keyof ThemeColors]!.to})`
                      }}
                    >
                      {getImagePreview(existingImage, image) ? (
                        <img
                          src={getImagePreview(existingImage, image)!}
                          alt={key}
                          className="object-contain"
                          style={{
                            width: settings.sidebar_icon_size,
                            height: settings.sidebar_icon_size,
                            filter: 'brightness(0) invert(1)'
                          }}
                        />
                      ) : (
                        <Icon className="text-white" style={{ width: settings.sidebar_icon_size, height: settings.sidebar_icon_size }} />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex gap-3 pt-4 border-t">
        <button
          onClick={handleReset}
          disabled={saving}
          className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
        >
          <RotateCcw className="w-4 h-4" />
          Varsayilana Don
        </button>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
        >
          {saving ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Kaydediliyor...
            </>
          ) : (
            <>
              <Save className="w-5 h-5" />
              Kaydet
            </>
          )}
        </button>
      </div>
    </div>
  );
}
