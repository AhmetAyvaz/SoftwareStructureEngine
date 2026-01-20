/**
 * Customization Form Component
 * Allows editing app name, subtitle, version, and footer text
 */
import { useState, useEffect } from 'react';
import { Loader2, Save, RotateCcw } from 'lucide-react';

interface CustomizationSettings {
  id: number;
  app_name: string;
  app_subtitle: string;
  version_text: string;
  footer_text: string;
  browser_title: string;
  login_title: string;
  login_subtitle: string;
  updated_at: string;
}

export default function CustomizationForm() {
  const [settings, setSettings] = useState<CustomizationSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const response = await fetch('/api/metadata/customization/');
      if (response.ok) {
        const data = await response.json();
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
      const response = await fetch(`/api/metadata/customization/${settings.id}/`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          app_name: settings.app_name,
          app_subtitle: settings.app_subtitle,
          version_text: settings.version_text,
          footer_text: settings.footer_text,
          browser_title: settings.browser_title,
          login_title: settings.login_title,
          login_subtitle: settings.login_subtitle,
        }),
      });

      if (response.ok) {
        alert('✅ Ayarlar başarıyla kaydedildi! Sayfa yenileniyor...');
        window.location.reload(); // Reload to apply changes
      } else {
        alert('❌ Kaydetme hatası');
      }
    } catch (error) {
      alert('❌ Bağlantı hatası: ' + error);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (confirm('Varsayılan değerlere dönmek istediğinizden emin misiniz?')) {
      setSettings({
        ...settings!,
        app_name: 'MegaYapı',
        app_subtitle: 'Dynamic Application Engine',
        version_text: 'v1.0.0 Beta',
        footer_text: 'Metadata Engine',
        browser_title: 'MegaYapı',
        login_title: 'MegaYapı',
        login_subtitle: 'Hoş Geldiniz',
      });
    }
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
        Ayarlar yüklenemedi
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <p className="text-sm text-blue-800">
          ℹ️ Bu ayarlar uygulama genelinde görünen metinleri değiştirir. Değişiklikler kaydedildikten sonra sayfa yenilenir.
        </p>
      </div>

      <div className="bg-white rounded-lg border p-6 space-y-6">
        {/* App Name */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Uygulama Adı
          </label>
          <input
            type="text"
            value={settings.app_name}
            onChange={(e) => setSettings({ ...settings, app_name: e.target.value })}
            className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder="MegaYapı"
          />
          <p className="text-xs text-gray-500 mt-1">
            Başlıkta gösterilen ana uygulama adı
          </p>
        </div>

        {/* App Subtitle */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Alt Başlık
          </label>
          <input
            type="text"
            value={settings.app_subtitle}
            onChange={(e) => setSettings({ ...settings, app_subtitle: e.target.value })}
            className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder="Dynamic Application Engine"
          />
          <p className="text-xs text-gray-500 mt-1">
            Uygulama adının altında gösterilen açıklama metni
          </p>
        </div>

        {/* Version Text */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Versiyon Metni
          </label>
          <input
            type="text"
            value={settings.version_text}
            onChange={(e) => setSettings({ ...settings, version_text: e.target.value })}
            className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder="v1.0.0 Beta"
          />
          <p className="text-xs text-gray-500 mt-1">
            Sidebar altında gösterilen versiyon bilgisi
          </p>
        </div>

        {/* Footer Text */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Alt Bilgi Metni
          </label>
          <input
            type="text"
            value={settings.footer_text}
            onChange={(e) => setSettings({ ...settings, footer_text: e.target.value })}
            className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder="Metadata Engine"
          />
          <p className="text-xs text-gray-500 mt-1">
            Sidebar altındaki ikinci satır metni
          </p>
        </div>

        {/* Browser Title */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Pencere Başlığı (Browser Tab)
          </label>
          <input
            type="text"
            value={settings.browser_title}
            onChange={(e) => setSettings({ ...settings, browser_title: e.target.value })}
            className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder="MegaYapı"
          />
          <p className="text-xs text-gray-500 mt-1">
            Tarayıcı sekmesinde görünen başlık
          </p>
        </div>

        {/* Login Title */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Giriş Sayfası Başlığı
          </label>
          <input
            type="text"
            value={settings.login_title}
            onChange={(e) => setSettings({ ...settings, login_title: e.target.value })}
            className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder="MegaYapı"
          />
          <p className="text-xs text-gray-500 mt-1">
            Giriş ekranında gösterilen ana başlık
          </p>
        </div>

        {/* Login Subtitle */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Giriş Sayfası Alt Başlığı
          </label>
          <input
            type="text"
            value={settings.login_subtitle}
            onChange={(e) => setSettings({ ...settings, login_subtitle: e.target.value })}
            className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            placeholder="Hoş Geldiniz"
          />
          <p className="text-xs text-gray-500 mt-1">
            Giriş ekranında gösterilen karşılama mesajı
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3 pt-4 border-t">
          <button
            onClick={handleReset}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            <RotateCcw className="w-4 h-4" />
            Varsayılana Dön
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

      {/* Preview */}
      <div className="bg-gray-50 rounded-lg border p-6">
        <h3 className="text-sm font-semibold text-gray-700 mb-4">Önizleme</h3>

        <div className="space-y-4">
          {/* Header Preview */}
          <div className="bg-white rounded-lg border p-4">
            <p className="text-xs text-gray-500 mb-2">Başlık Önizlemesi:</p>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-purple-600 rounded-lg"></div>
              <div>
                <h1 className="text-lg font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-indigo-600 bg-clip-text text-transparent">
                  {settings.app_name}
                </h1>
                <div className="text-xs text-gray-600">
                  {settings.app_subtitle}
                </div>
              </div>
            </div>
          </div>

          {/* Sidebar Footer Preview */}
          <div className="bg-white rounded-lg border p-4">
            <p className="text-xs text-gray-500 mb-2">Sidebar Altı Önizlemesi:</p>
            <div className="text-center">
              <div className="text-xs font-semibold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                {settings.version_text}
              </div>
              <div className="text-xs text-gray-400 mt-0.5">
                {settings.footer_text}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
