/**
 * Role Management Page
 * Professional role CRUD interface with permissions
 */
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit, Trash2, Loader2 } from 'lucide-react';

export default function RoleManagementPage() {
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [editingRole, setEditingRole] = useState<any>(null);

  const { data: roles, isLoading } = useQuery({
    queryKey: ['roles'],
    queryFn: async () => {
      const token = localStorage.getItem('access_token');
      const response = await fetch('/api/auth/roles/', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch roles');
      return response.json();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (roleId: number) => {
      const token = localStorage.getItem('access_token');
      const response = await fetch(`/api/auth/roles/${roleId}/`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Delete failed');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
      alert('Rol silindi');
    },
  });

  function handleDelete(role: any) {
    if (confirm(`${role.name} rolünü silmek istediğinize emin misiniz?`)) {
      deleteMutation.mutate(role.id);
    }
  }

  if (isLoading) {
    return <div className="flex justify-center p-8"><Loader2 className="w-8 h-8 animate-spin" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Rol Yönetimi</h2>
          <p className="text-gray-600 mt-1">Sistemdeki rolleri ve yetkilerini yönetin</p>
        </div>
        <button
          onClick={() => {
            setEditingRole(null);
            setShowModal(true);
          }}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          <Plus className="w-5 h-5" />
          Yeni Rol
        </button>
      </div>

      <div className="bg-white rounded-lg border overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">Rol Adı</th>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">Kullanıcı Sayısı</th>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">Yetkiler</th>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">İşlemler</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {roles?.map((role: any) => (
              <tr key={role.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 text-sm font-medium">{role.name}</td>
                <td className="px-6 py-4 text-sm text-gray-600">{role.user_count || 0}</td>
                <td className="px-6 py-4 text-sm">
                  <div className="flex flex-wrap gap-1">
                    {role.extended && Object.entries(role.extended).map(([key, value]) => {
                      if (key === 'id' || key === 'group') return null;
                      if (!value) return null;
                      const permissionNames: Record<string, string> = {
                        can_view_pages: 'Sayfa Görüntüleme',
                        can_create_pages: 'Sayfa Oluşturma',
                        can_edit_pages: 'Sayfa Düzenleme',
                        can_delete_pages: 'Sayfa Silme',
                        can_manage_buttons: 'Buton Yönetimi',
                        can_manage_columns: 'Kolon Yönetimi',
                        can_manage_users: 'Kullanıcı Yönetimi',
                        can_manage_roles: 'Rol Yönetimi',
                        can_export_data: 'Veri Dışa Aktarma',
                      };
                      return (
                        <span
                          key={key}
                          className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs"
                        >
                          {permissionNames[key] || key}
                        </span>
                      );
                    })}
                  </div>
                </td>
                <td className="px-6 py-4 text-sm">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setEditingRole(role);
                        setShowModal(true);
                      }}
                      className="p-1 hover:bg-blue-100 rounded text-blue-600"
                      title="Düzenle"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(role)}
                      className="p-1 hover:bg-red-100 rounded text-red-600"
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

      {showModal && (
        <RoleFormModal
          role={editingRole}
          onClose={() => setShowModal(false)}
          onSuccess={() => {
            setShowModal(false);
            queryClient.invalidateQueries({ queryKey: ['roles'] });
          }}
        />
      )}
    </div>
  );
}

function RoleFormModal({ role, onClose, onSuccess }: any) {
  const [formData, setFormData] = useState({
    name: role?.name || '',
    permissions: {
      can_view_pages: role?.extended?.can_view_pages ?? true,
      can_create_pages: role?.extended?.can_create_pages ?? false,
      can_edit_pages: role?.extended?.can_edit_pages ?? false,
      can_delete_pages: role?.extended?.can_delete_pages ?? false,
      can_manage_buttons: role?.extended?.can_manage_buttons ?? false,
      can_manage_columns: role?.extended?.can_manage_columns ?? false,
      can_manage_users: role?.extended?.can_manage_users ?? false,
      can_manage_roles: role?.extended?.can_manage_roles ?? false,
      can_export_data: role?.extended?.can_export_data ?? true,
    },
  });

  const mutation = useMutation({
    mutationFn: async (data: any) => {
      const token = localStorage.getItem('access_token');
      if (role) {
        // Update existing role
        const response = await fetch(`/api/auth/roles/${role.id}/update_permissions/`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(data.permissions),
        });
        if (!response.ok) throw new Error('Failed to update role');
        return response.json();
      } else {
        // Create new role
        const response = await fetch('/api/auth/roles/create_role/', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(data),
        });
        if (!response.ok) throw new Error('Failed to create role');
        return response.json();
      }
    },
    onSuccess,
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    mutation.mutate(formData);
  }

  const permissionLabels: Record<string, string> = {
    can_view_pages: 'Sayfa Görüntüleme',
    can_create_pages: 'Sayfa Oluşturma',
    can_edit_pages: 'Sayfa Düzenleme',
    can_delete_pages: 'Sayfa Silme',
    can_manage_buttons: 'Buton Yönetimi',
    can_manage_columns: 'Kolon Yönetimi',
    can_manage_users: 'Kullanıcı Yönetimi',
    can_manage_roles: 'Rol Yönetimi',
    can_export_data: 'Veri Dışa Aktarma',
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className="bg-white rounded-lg p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-xl font-bold mb-4">
          {role ? 'Rol Düzenle' : 'Yeni Rol'}
        </h3>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Rol Adı *</label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border rounded"
              disabled={!!role}
              placeholder="Örn: Muhasebe, Satış, İnsan Kaynakları"
            />
            {role && (
              <p className="text-xs text-gray-500 mt-1">Rol adı değiştirilemez</p>
            )}
          </div>

          <div>
            <h4 className="font-medium mb-3">Yetkiler</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {Object.entries(permissionLabels).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 p-3 border rounded hover:bg-gray-50">
                  <input
                    type="checkbox"
                    checked={formData.permissions[key as keyof typeof formData.permissions]}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        permissions: {
                          ...formData.permissions,
                          [key]: e.target.checked,
                        },
                      })
                    }
                    className="w-4 h-4"
                  />
                  <span className="text-sm">{label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="submit"
              disabled={mutation.isPending}
              className="flex-1 bg-blue-600 text-white py-2 px-4 rounded hover:bg-blue-700 disabled:opacity-50"
            >
              {mutation.isPending ? 'Kaydediliyor...' : 'Kaydet'}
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
      </div>
    </div>
  );
}
