/**
 * PopupManager Component
 * Manages popup notifications configuration
 */
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Plus,
  Edit2,
  Trash2,
  Power,
  Clock,
  Users,
  FileText,
  X,
  Save,
  ChevronDown,
} from 'lucide-react';
import apiClient from '@/services/api';
import type { PopupMetadata, PopupVisibilityType } from '@/types';

interface PopupManagerProps {
  showCreateForm?: boolean;
  onCloseCreateForm?: () => void;
}

export default function PopupManager({ showCreateForm, onCloseCreateForm }: PopupManagerProps) {
  const queryClient = useQueryClient();
  const [editingPopup, setEditingPopup] = useState<PopupMetadata | null>(null);
  const [showForm, setShowForm] = useState(showCreateForm || false);

  // Fetch popups
  const { data: popups, isLoading } = useQuery({
    queryKey: ['popups'],
    queryFn: () => apiClient.getPopups(),
  });

  // Fetch tables for data source dropdown
  const { data: tables } = useQuery({
    queryKey: ['tables-list'],
    queryFn: () => apiClient.getTableList(),
  });

  // Fetch buttons for trigger dropdown
  const { data: buttons } = useQuery({
    queryKey: ['all-buttons'],
    queryFn: async () => {
      const response = await apiClient.get('/metadata/buttons/');
      return response.data;
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiClient.deletePopup(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['popups'] });
    },
  });

  // Toggle active mutation
  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: number; is_active: boolean }) =>
      apiClient.updatePopup(id, { is_active }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['popups'] });
    },
  });

  const handleEdit = (popup: PopupMetadata) => {
    setEditingPopup(popup);
    setShowForm(true);
  };

  const handleDelete = async (id: number) => {
    if (confirm('Bu popup\'ı silmek istediğinizden emin misiniz?')) {
      deleteMutation.mutate(id);
    }
  };

  const handleToggleActive = (popup: PopupMetadata) => {
    toggleActiveMutation.mutate({ id: popup.id, is_active: !popup.is_active });
  };

  const handleCloseForm = () => {
    setShowForm(false);
    setEditingPopup(null);
    onCloseCreateForm?.();
  };

  const handleFormSuccess = () => {
    handleCloseForm();
    queryClient.invalidateQueries({ queryKey: ['popups'] });
  };

  if (showForm || showCreateForm) {
    return (
      <PopupForm
        popup={editingPopup}
        tables={tables || []}
        buttons={buttons || []}
        onClose={handleCloseForm}
        onSuccess={handleFormSuccess}
      />
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="w-5 h-5 text-blue-600" />
          <h3 className="text-lg font-semibold text-gray-800">Pop-up Bildirimleri</h3>
        </div>
      </div>

      {/* Popup List */}
      {popups && popups.length > 0 ? (
        <div className="bg-white rounded-lg border overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Pop-up Adı
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Tetikleyici
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Görünürlük
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Durum
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  İşlemler
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {popups.map((popup: PopupMetadata) => (
                <tr key={popup.id} className="hover:bg-gray-50">
                  <td className="px-4 py-4">
                    <div>
                      <div className="font-medium text-gray-900">{popup.display_title}</div>
                      <div className="text-sm text-gray-500">{popup.popup_name}</div>
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    {popup.trigger && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                        {popup.trigger}
                      </span>
                    )}
                    {popup.trigger_delay_seconds > 0 && (
                      <span className="ml-2 text-xs text-gray-500">
                        ({popup.trigger_delay_seconds}sn)
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-4">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                      {popup.visibility_type_display}
                    </span>
                  </td>
                  <td className="px-4 py-4">
                    <button
                      onClick={() => handleToggleActive(popup)}
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        popup.is_active
                          ? 'bg-green-100 text-green-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}
                    >
                      <Power className="w-3 h-3" />
                      {popup.is_active ? 'Aktif' : 'Pasif'}
                    </button>
                  </td>
                  <td className="px-4 py-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => handleEdit(popup)}
                        className="p-1.5 text-blue-600 hover:bg-blue-50 rounded"
                        title="Düzenle"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(popup.id)}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                        title="Sil"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="text-center py-12 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
          <Bell className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Henüz popup yok</h3>
          <p className="text-gray-500 mb-4">İlk popup bildiriminizi oluşturun</p>
          <button
            onClick={() => setShowForm(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" />
            Yeni Pop-up Ekle
          </button>
        </div>
      )}
    </div>
  );
}

// Popup Form Component
interface PopupFormProps {
  popup: PopupMetadata | null;
  tables: any[];
  buttons: any[];
  onClose: () => void;
  onSuccess: () => void;
}

function PopupForm({ popup, tables, buttons, onClose, onSuccess }: PopupFormProps) {
  const [formData, setFormData] = useState({
    popup_name: popup?.popup_name || '',
    display_title: popup?.display_title || '',
    content_template: popup?.content_template || '',
    trigger: popup?.trigger || null,
    trigger_delay_seconds: popup?.trigger_delay_seconds || 0,
    trigger_button: popup?.trigger_button || null,
    visibility_type: popup?.visibility_type || 'all',
    allowed_roles: popup?.allowed_roles || [],
    required_page: popup?.required_page || null,
    auto_close_seconds: popup?.auto_close_seconds || 5,
    show_close_button: popup?.show_close_button ?? true,
    is_active: popup?.is_active ?? true,
    priority: popup?.priority || 0,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [newRole, setNewRole] = useState('');

  const createMutation = useMutation({
    mutationFn: (data: any) => apiClient.createPopup(data),
    onSuccess: onSuccess,
    onError: (error: any) => {
      setErrors({ submit: error.message || 'Bir hata oluştu' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: any) => apiClient.updatePopup(popup!.id, data),
    onSuccess: onSuccess,
    onError: (error: any) => {
      setErrors({ submit: error.message || 'Bir hata oluştu' });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Validation
    const newErrors: Record<string, string> = {};
    if (!formData.popup_name.trim()) newErrors.popup_name = 'Popup adı zorunludur';
    if (!formData.display_title.trim()) newErrors.display_title = 'Başlık zorunludur';
    if (!formData.content_template.trim()) newErrors.content_template = 'İçerik zorunludur';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const submitData = {
      ...formData,
      required_page: formData.visibility_type === 'page_access' ? formData.required_page : null,
    };

    if (popup) {
      updateMutation.mutate(submitData);
    } else {
      createMutation.mutate(submitData);
    }
  };

  const handleAddRole = () => {
    if (newRole.trim() && !formData.allowed_roles.includes(newRole.trim())) {
      setFormData({
        ...formData,
        allowed_roles: [...formData.allowed_roles, newRole.trim()],
      });
      setNewRole('');
    }
  };

  const handleRemoveRole = (role: string) => {
    setFormData({
      ...formData,
      allowed_roles: formData.allowed_roles.filter((r) => r !== role),
    });
  };

  // Extract variables from content template
  const extractedVariables = formData.content_template.match(/\{(\w+)\}/g) || [];

  const visibilityTypes: { value: PopupVisibilityType; label: string }[] = [
    { value: 'all', label: 'Herkese Göster' },
    { value: 'roles', label: 'Belirli Roller' },
    { value: 'page_access', label: 'Sayfa Erişimine Göre' },
  ];

  return (
    <div className="bg-white rounded-lg border p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-gray-800">
          {popup ? 'Pop-up Düzenle' : 'Yeni Pop-up Oluştur'}
        </h3>
        <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg">
          <X className="w-5 h-5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Info */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Pop-up Adı (Benzersiz) *
            </label>
            <input
              type="text"
              value={formData.popup_name}
              onChange={(e) => setFormData({ ...formData, popup_name: e.target.value })}
              className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                errors.popup_name ? 'border-red-500' : 'border-gray-300'
              }`}
              placeholder="arac_lokasyon_bildirimi"
            />
            {errors.popup_name && (
              <p className="text-red-500 text-xs mt-1">{errors.popup_name}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Başlık *
            </label>
            <input
              type="text"
              value={formData.display_title}
              onChange={(e) => setFormData({ ...formData, display_title: e.target.value })}
              className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                errors.display_title ? 'border-red-500' : 'border-gray-300'
              }`}
              placeholder="Araç Bilgisi"
            />
            {errors.display_title && (
              <p className="text-red-500 text-xs mt-1">{errors.display_title}</p>
            )}
          </div>
        </div>

        {/* Content Template */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            İçerik Şablonu *
          </label>
          <textarea
            value={formData.content_template}
            onChange={(e) => setFormData({ ...formData, content_template: e.target.value })}
            rows={4}
            className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
              errors.content_template ? 'border-red-500' : 'border-gray-300'
            }`}
            placeholder="{plaka} nolu araç sistemde {depo} deposunda yer almaktadır"
          />
          {errors.content_template && (
            <p className="text-red-500 text-xs mt-1">{errors.content_template}</p>
          )}
          {extractedVariables.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              <span className="text-xs text-gray-500">Algılanan değişkenler:</span>
              {extractedVariables.map((v, i) => (
                <span
                  key={i}
                  className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800"
                >
                  {v}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Trigger Settings */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Tetikleyici
          </label>
          <select
            value={formData.trigger || ''}
            onChange={(e) =>
              setFormData({ ...formData, trigger: e.target.value || null })
            }
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Seçin...</option>
            {/* Tetikleyici seçenekleri sonradan eklenecek */}
          </select>
        </div>

        {/* Visibility Settings */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Görünürlük
            </label>
            <select
              value={formData.visibility_type}
              onChange={(e) =>
                setFormData({ ...formData, visibility_type: e.target.value as PopupVisibilityType })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              {visibilityTypes.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>

          {formData.visibility_type === 'page_access' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Gerekli Sayfa Erişimi
              </label>
              <select
                value={formData.required_page || ''}
                onChange={(e) =>
                  setFormData({ ...formData, required_page: e.target.value ? parseInt(e.target.value) : null })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Seçin...</option>
                {tables?.map((table: any) => (
                  <option key={table.id} value={table.id}>
                    {table.display_name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Roles (when visibility is 'roles') */}
        {formData.visibility_type === 'roles' && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              İzin Verilen Roller
            </label>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddRole())}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                placeholder="Rol adı (örn: admin)"
              />
              <button
                type="button"
                onClick={handleAddRole}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Ekle
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {formData.allowed_roles.map((role) => (
                <span
                  key={role}
                  className="inline-flex items-center gap-1 px-2 py-1 bg-purple-100 text-purple-800 rounded-full text-sm"
                >
                  {role}
                  <button
                    type="button"
                    onClick={() => handleRemoveRole(role)}
                    className="hover:text-purple-900"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Display Settings */}
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Otomatik Kapanma (saniye)
            </label>
            <input
              type="number"
              value={formData.auto_close_seconds}
              onChange={(e) =>
                setFormData({ ...formData, auto_close_seconds: parseInt(e.target.value) || 0 })
              }
              min={0}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-xs text-gray-500 mt-1">0 = otomatik kapanmaz</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Öncelik
            </label>
            <input
              type="number"
              value={formData.priority}
              onChange={(e) =>
                setFormData({ ...formData, priority: parseInt(e.target.value) || 0 })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex items-center gap-4 pt-6">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={formData.show_close_button}
                onChange={(e) => setFormData({ ...formData, show_close_button: e.target.checked })}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <span className="text-sm text-gray-700">Kapatma butonu</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={formData.is_active}
                onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <span className="text-sm text-gray-700">Aktif</span>
            </label>
          </div>
        </div>

        {/* Error Message */}
        {errors.submit && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            {errors.submit}
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-4 border-t">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            İptal
          </button>
          <button
            type="submit"
            disabled={createMutation.isPending || updateMutation.isPending}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {createMutation.isPending || updateMutation.isPending ? 'Kaydediliyor...' : 'Kaydet'}
          </button>
        </div>
      </form>
    </div>
  );
}
