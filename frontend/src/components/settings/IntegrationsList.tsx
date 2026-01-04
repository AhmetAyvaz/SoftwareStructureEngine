/**
 * Integrations List Component
 * Shows all existing integrations with their metadata
 */
import { useState, useEffect } from 'react';
import { Link2, Table, MessageSquare, Edit, Trash2, Plus, X } from 'lucide-react';
import IntegrationForm from './IntegrationForm';

interface Integration {
  id: number;
  name: string;
  target_type: 'table' | 'dialog';
  target_id: number;
  target_name: string;
  column_field_name: string;
  method: 'json' | 'python_function';
  function_name?: string;
  json_data?: any;
  key_path?: string;
  is_active: boolean;
}

export default function IntegrationsList() {
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingIntegration, setEditingIntegration] = useState<Integration | null>(null);

  // Filtreler
  const [searchName, setSearchName] = useState('');
  const [filterTargetType, setFilterTargetType] = useState<string>('all');
  const [searchFunction, setSearchFunction] = useState('');
  const [searchKeyPath, setSearchKeyPath] = useState('');

  useEffect(() => {
    fetchIntegrations();
  }, []);

  const fetchIntegrations = async () => {
    try {
      // TODO: Replace with actual API endpoint when backend is ready
      const response = await fetch('/api/metadata/integrations/');
      if (response.ok) {
        const data = await response.json();
        setIntegrations(data);
      }
    } catch (error) {
      console.error('Failed to fetch integrations:', error);
      // For now, show empty list
      setIntegrations([]);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (integration: Integration) => {
    const confirmed = window.confirm(
      `"${integration.name}" entegrasyonunu silmek istediğinizden emin misiniz?`
    );

    if (!confirmed) return;

    try {
      const response = await fetch(`/api/metadata/integrations/${integration.id}/`, {
        method: 'DELETE',
      });

      if (response.ok) {
        alert('✅ Entegrasyon silindi');
        fetchIntegrations();
      } else {
        alert('❌ Silme işlemi başarısız');
      }
    } catch (error) {
      alert('❌ Bağlantı hatası: ' + error);
    }
  };

  const filteredIntegrations = integrations.filter((integration) => {
    // İsim filtresi
    if (searchName && !integration.name.toLowerCase().includes(searchName.toLowerCase())) {
      return false;
    }

    // Hedef tip filtresi
    if (filterTargetType !== 'all' && integration.target_type !== filterTargetType) {
      return false;
    }

    // Fonksiyon adı filtresi
    if (searchFunction && integration.function_name) {
      if (!integration.function_name.toLowerCase().includes(searchFunction.toLowerCase())) {
        return false;
      }
    } else if (searchFunction && !integration.function_name) {
      return false;
    }

    // Anahtar yolu filtresi
    if (searchKeyPath && integration.key_path) {
      if (!integration.key_path.toLowerCase().includes(searchKeyPath.toLowerCase())) {
        return false;
      }
    } else if (searchKeyPath && !integration.key_path) {
      return false;
    }

    return true;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <div className="text-gray-500">Entegrasyonlar yükleniyor...</div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-800">Entegrasyonlar</h3>
          <p className="text-sm text-gray-600 mt-1">
            Sayfa tabloları ve dialog tabloları için veri entegrasyonları
          </p>
        </div>
        <button
          onClick={() => setShowCreateForm(true)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Entegrasyon Ekle
        </button>
      </div>

      {/* Filtreler */}
      <div className="bg-gray-50 border rounded-lg p-4">
        <h4 className="text-sm font-semibold text-gray-700 mb-3">Filtreler</h4>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Entegrasyon Adı */}
          <div>
            <label className="text-xs text-gray-600 mb-1 block">Entegrasyon Adı</label>
            <input
              type="text"
              placeholder="Ara..."
              value={searchName}
              onChange={(e) => setSearchName(e.target.value)}
              className="w-full px-3 py-1.5 border rounded-lg text-sm"
            />
          </div>

          {/* Hedef Tip */}
          <div>
            <label className="text-xs text-gray-600 mb-1 block">Hedef Tip</label>
            <select
              value={filterTargetType}
              onChange={(e) => setFilterTargetType(e.target.value)}
              className="w-full px-3 py-1.5 border rounded-lg text-sm"
            >
              <option value="all">Tümü</option>
              <option value="table">Sayfa Tablosu</option>
              <option value="dialog">Dialog Tablosu</option>
            </select>
          </div>

          {/* Fonksiyon Adı */}
          <div>
            <label className="text-xs text-gray-600 mb-1 block">Hedef Fonksiyon</label>
            <input
              type="text"
              placeholder="Ara..."
              value={searchFunction}
              onChange={(e) => setSearchFunction(e.target.value)}
              className="w-full px-3 py-1.5 border rounded-lg text-sm"
            />
          </div>

          {/* Anahtar Yolu */}
          <div>
            <label className="text-xs text-gray-600 mb-1 block">Anahtar Yolu</label>
            <input
              type="text"
              placeholder="Ara..."
              value={searchKeyPath}
              onChange={(e) => setSearchKeyPath(e.target.value)}
              className="w-full px-3 py-1.5 border rounded-lg text-sm"
            />
          </div>
        </div>

        {/* Sonuç Sayısı ve Temizle Butonu */}
        <div className="flex items-center justify-between mt-3 pt-3 border-t">
          <p className="text-sm text-gray-600">
            <span className="font-semibold">{filteredIntegrations.length}</span> entegrasyon gösteriliyor
            {filteredIntegrations.length !== integrations.length && (
              <span className="text-gray-500"> (toplam {integrations.length})</span>
            )}
          </p>
          <button
            onClick={() => {
              setSearchName('');
              setFilterTargetType('all');
              setSearchFunction('');
              setSearchKeyPath('');
            }}
            className="text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1"
          >
            <X className="w-4 h-4" />
            Filtreleri Temizle
          </button>
        </div>
      </div>

      {/* Integrations List */}
      {integrations.length === 0 ? (
        <div className="bg-gray-50 rounded-lg p-12 text-center">
          <Link2 className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h4 className="text-lg font-medium text-gray-700 mb-2">
            Henüz entegrasyon eklenmemiş
          </h4>
          <p className="text-gray-600 mb-4">
            Sayfa tablolarınız ve dialog tablolarınız için veri entegrasyonları oluşturun
          </p>
          <button
            onClick={() => setShowCreateForm(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-5 h-5" />
            İlk Entegrasyonu Ekle
          </button>
        </div>
      ) : filteredIntegrations.length === 0 ? (
        <div className="bg-gray-50 rounded-lg p-12 text-center">
          <Link2 className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h4 className="text-lg font-medium text-gray-700 mb-2">
            Filtreye uygun entegrasyon bulunamadı
          </h4>
          <p className="text-gray-600 mb-4">
            Lütfen filtre kriterlerinizi değiştirin veya temizleyin
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredIntegrations.map((integration) => (
            <div
              key={integration.id}
              className="bg-white border rounded-lg p-4 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <Link2 className="w-5 h-5 text-blue-600" />
                    <h4 className="font-semibold text-gray-800">
                      {integration.name}
                    </h4>
                    <span
                      className={`px-2 py-1 text-xs rounded-full ${
                        integration.is_active
                          ? 'bg-green-100 text-green-700'
                          : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {integration.is_active ? 'Aktif' : 'Pasif'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-gray-600">Hedef Tip:</span>
                      <div className="flex items-center gap-1 mt-1">
                        {integration.target_type === 'table' ? (
                          <Table className="w-4 h-4 text-gray-500" />
                        ) : (
                          <MessageSquare className="w-4 h-4 text-gray-500" />
                        )}
                        <span className="font-medium">
                          {integration.target_type === 'table' ? 'Sayfa Tablosu' : 'Dialog Tablosu'}
                        </span>
                      </div>
                    </div>

                    <div>
                      <span className="text-gray-600">Hedef:</span>
                      <div className="font-medium mt-1">
                        {integration.target_name}
                      </div>
                    </div>

                    <div>
                      <span className="text-gray-600">Kolon/Alan:</span>
                      <div className="font-medium mt-1">
                        {integration.column_field_name}
                      </div>
                    </div>

                    <div>
                      <span className="text-gray-600">Metod:</span>
                      <div className="font-medium mt-1">
                        {integration.method === 'python_function'
                          ? 'Python Fonksiyon'
                          : 'JSON Veri'}
                      </div>
                    </div>

                    {integration.function_name && (
                      <div className="col-span-2">
                        <span className="text-gray-600">Fonksiyon:</span>
                        <div className="font-mono text-sm bg-gray-50 px-2 py-1 rounded mt-1">
                          {integration.function_name}
                        </div>
                      </div>
                    )}

                    {integration.key_path && (
                      <div className="col-span-2">
                        <span className="text-gray-600">Anahtar Yolu:</span>
                        <div className="font-mono text-sm bg-gray-50 px-2 py-1 rounded mt-1">
                          {integration.key_path}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex gap-2 ml-4">
                  <button
                    onClick={() => setEditingIntegration(integration)}
                    className="p-2 hover:bg-blue-50 rounded transition-colors"
                    title="Düzenle"
                  >
                    <Edit className="w-4 h-4 text-blue-600" />
                  </button>
                  <button
                    onClick={() => handleDelete(integration)}
                    className="p-2 hover:bg-red-50 rounded transition-colors"
                    title="Sil"
                  >
                    <Trash2 className="w-4 h-4 text-red-600" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Form Modal */}
      {(showCreateForm || editingIntegration) && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            <IntegrationForm
              integration={editingIntegration || undefined}
              onClose={() => {
                setShowCreateForm(false);
                setEditingIntegration(null);
              }}
              onSuccess={() => {
                fetchIntegrations();
                setShowCreateForm(false);
                setEditingIntegration(null);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
