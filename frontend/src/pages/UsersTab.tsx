/**
 * User Management Page
 * Professional user CRUD interface
 */
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit, Trash2, Key, Loader2 } from 'lucide-react';

export default function UserManagementPage() {
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<any>(null);

  const { data: currentUser } = useQuery({
    queryKey: ['current-user'],
    queryFn: async () => {
      const token = localStorage.getItem('access_token');
      const response = await fetch('/api/auth/me/', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch current user');
      return response.json();
    },
  });

  const { data: users, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const token = localStorage.getItem('access_token');
      const response = await fetch('/api/auth/users/', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch users');
      return response.json();
    },
  });

  const { data: roles } = useQuery({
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
    mutationFn: async (userId: number) => {
      const token = localStorage.getItem('access_token');
      const response = await fetch(`/api/auth/users/${userId}/`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Delete failed');
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      alert('Kullanıcı silindi');
    },
    onError: (error: Error) => {
      alert(`Hata: ${error.message}`);
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: async (userId: number) => {
      const token = localStorage.getItem('access_token');
      const response = await fetch(`/api/auth/users/${userId}/send_password_reset_email/`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to send password reset email');
      }
      return response.json();
    },
    onSuccess: (data) => {
      alert(data.message || 'Şifre sıfırlama linki email adresine gönderildi');
    },
    onError: (error: Error) => {
      alert(`Hata: ${error.message}`);
    },
  });

  function handleDelete(user: any) {
    // Check if trying to delete a superuser
    if (user.is_superuser) {
      // Count superusers
      const superuserCount = users?.filter((u: any) => u.is_superuser).length || 0;
      if (superuserCount <= 1) {
        alert('Sistemde en az bir Süper Admin bulunmalıdır. Son Süper Admin silinemez.');
        return;
      }
    }

    if (confirm(`${user.username} kullanıcısını silmek istediğinize emin misiniz?`)) {
      deleteMutation.mutate(user.id);
    }
  }

  const canDeleteUser = (user: any) => {
    // Only superusers can delete other superusers
    if (user.is_superuser && !currentUser?.is_superuser) {
      return false;
    }
    return true;
  };

  if (isLoading) {
    return <div className="flex justify-center p-8"><Loader2 className="w-8 h-8 animate-spin" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Kullanıcı Yönetimi</h2>
          <p className="text-gray-600 mt-1">Sistemdeki kullanıcıları yönetin</p>
        </div>
        <button
          onClick={() => {
            setEditingUser(null);
            setShowModal(true);
          }}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          <Plus className="w-5 h-5" />
          Yeni Kullanıcı
        </button>
      </div>

      <div className="bg-white rounded-lg border overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">Kullanıcı Adı</th>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">Email</th>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">Ad Soyad</th>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">Roller</th>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">Durum</th>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">İşlemler</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {users?.map((user: any) => (
              <tr key={user.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 text-sm font-medium">{user.username}</td>
                <td className="px-6 py-4 text-sm text-gray-600">{user.email}</td>
                <td className="px-6 py-4 text-sm text-gray-600">
                  {user.first_name} {user.last_name}
                </td>
                <td className="px-6 py-4 text-sm">
                  <div className="flex flex-wrap gap-1">
                    {user.groups?.map((group: any) => (
                      <span
                        key={group.id}
                        className="px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs"
                      >
                        {group.name}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-6 py-4 text-sm">
                  <span
                    className={`px-2 py-1 rounded text-xs ${
                      user.is_active
                        ? 'bg-green-100 text-green-700'
                        : 'bg-red-100 text-red-700'
                    }`}
                  >
                    {user.is_active ? 'Aktif' : 'Pasif'}
                  </span>
                </td>
                <td className="px-6 py-4 text-sm">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setEditingUser(user);
                        setShowModal(true);
                      }}
                      className="p-1 hover:bg-blue-100 rounded text-blue-600"
                      title="Düzenle"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    {currentUser?.is_superuser && (
                      <button
                        onClick={() => {
                          if (confirm(`${user.username} kullanıcısına şifre sıfırlama linki göndermek istediğinize emin misiniz?`)) {
                            resetPasswordMutation.mutate(user.id);
                          }
                        }}
                        disabled={!user.email || resetPasswordMutation.isPending}
                        className="p-1 hover:bg-yellow-100 rounded text-yellow-600 disabled:opacity-50 disabled:cursor-not-allowed"
                        title={user.email ? "Şifre Sıfırlama Linki Gönder" : "Kullanıcının email adresi tanımlı değil"}
                      >
                        <Key className="w-4 h-4" />
                      </button>
                    )}
                    {canDeleteUser(user) ? (
                      <button
                        onClick={() => handleDelete(user)}
                        className="p-1 hover:bg-red-100 rounded text-red-600"
                        title="Sil"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        disabled
                        className="p-1 rounded text-gray-300 cursor-not-allowed"
                        title="Sadece Süper Admin başka bir Süper Admin'i silebilir"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <UserFormModal
          user={editingUser}
          roles={roles || []}
          onClose={() => setShowModal(false)}
          onSuccess={() => {
            setShowModal(false);
            queryClient.invalidateQueries({ queryKey: ['users'] });
          }}
        />
      )}
    </div>
  );
}

function UserFormModal({ user, roles, onClose, onSuccess }: any) {
  // Get current logged-in user info
  const { data: currentUser } = useQuery({
    queryKey: ['current-user'],
    queryFn: async () => {
      const token = localStorage.getItem('access_token');
      const response = await fetch('/api/auth/me/', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch current user');
      return response.json();
    },
  });

  const isCurrentUserSuperAdmin = currentUser?.is_superuser || false;

  const [formData, setFormData] = useState({
    username: user?.username || '',
    email: user?.email || '',
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    password: '',
    is_active: user?.is_active ?? true,
    is_staff: user?.is_staff ?? false,
    is_superuser: user?.is_superuser ?? false,
    group_ids: user?.groups?.map((g: any) => g.id) || [],
  });

  const mutation = useMutation({
    mutationFn: async (data: any) => {
      const token = localStorage.getItem('access_token');
      const url = user ? `/api/auth/users/${user.id}/` : '/api/auth/users/';
      const response = await fetch(url, {
        method: user ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error('Failed to save user');
      return response.json();
    },
    onSuccess,
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const data: Record<string, any> = { ...formData };
    if (!data.password) delete data.password;
    mutation.mutate(data);
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className="bg-white rounded-lg p-6 max-w-2xl w-full mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-xl font-bold mb-4">
          {user ? 'Kullanıcı Düzenle' : 'Yeni Kullanıcı'}
        </h3>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Kullanıcı Adı *</label>
              <input
                type="text"
                required
                value={formData.username}
                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                className="w-full px-3 py-2 border rounded"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Email *</label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3 py-2 border rounded"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Ad</label>
              <input
                type="text"
                value={formData.first_name}
                onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                className="w-full px-3 py-2 border rounded"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Soyad</label>
              <input
                type="text"
                value={formData.last_name}
                onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                className="w-full px-3 py-2 border rounded"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Şifre {!user && '*'}
              </label>
              <input
                type="password"
                required={!user}
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="w-full px-3 py-2 border rounded"
                placeholder={user ? 'Değiştirmek için doldurun' : ''}
              />
            </div>
            <div className="col-span-2">
              <label className="block text-sm font-medium mb-2">Roller</label>
              <div className="grid grid-cols-3 gap-3 p-4 border rounded bg-gray-50">
                {roles.map((role: any) => (
                  <label key={role.id} className="flex items-center gap-2 cursor-pointer hover:bg-white p-2 rounded">
                    <input
                      type="checkbox"
                      checked={formData.group_ids.includes(role.id)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setFormData({
                            ...formData,
                            group_ids: [...formData.group_ids, role.id],
                          });
                        } else {
                          setFormData({
                            ...formData,
                            group_ids: formData.group_ids.filter((id: number) => id !== role.id),
                          });
                        }
                      }}
                      className="w-4 h-4"
                    />
                    <span className="text-sm">{role.name}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="border-t pt-4 mt-2">
            <label className="block text-sm font-medium mb-3">Sistem Yetkileri</label>
            <div className={`grid gap-4 ${isCurrentUserSuperAdmin ? 'grid-cols-3' : 'grid-cols-1'}`}>
              <label className="flex items-start gap-2 p-3 border rounded hover:bg-gray-50 cursor-pointer" title="Kullanıcı hesabı aktif mi? Kapalıysa sisteme giriş yapamaz.">
                <input
                  type="checkbox"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="mt-1 w-4 h-4"
                />
                <div>
                  <div className="text-sm font-medium">Aktif</div>
                  <div className="text-xs text-gray-500 mt-1">Kullanıcı sisteme giriş yapabilir</div>
                </div>
              </label>

              {isCurrentUserSuperAdmin && (
                <>
                  <label className="flex items-start gap-2 p-3 border rounded hover:bg-gray-50 cursor-pointer" title="Django Admin Paneline (/admin) giriş yetkisi. Normal uygulama için ek yetki vermez.">
                    <input
                      type="checkbox"
                      checked={formData.is_staff}
                      onChange={(e) => setFormData({ ...formData, is_staff: e.target.checked })}
                      className="mt-1 w-4 h-4"
                    />
                    <div>
                      <div className="text-sm font-medium">Staff</div>
                      <div className="text-xs text-gray-500 mt-1">Django Admin paneline giriş yapabilir</div>
                    </div>
                  </label>

                  <label className="flex items-start gap-2 p-3 border rounded hover:bg-red-50 cursor-pointer border-red-200" title="TÜM YETKİLERE SAHİP! Rol kontrollerini bypass eder, her şeyi yapabilir.">
                    <input
                      type="checkbox"
                      checked={formData.is_superuser}
                      onChange={(e) => setFormData({ ...formData, is_superuser: e.target.checked })}
                      className="mt-1 w-4 h-4"
                    />
                    <div>
                      <div className="text-sm font-medium text-red-600">Süper Admin</div>
                      <div className="text-xs text-red-500 mt-1">Tüm yetkilere sahip, rol kontrollerini atlar</div>
                    </div>
                  </label>
                </>
              )}
            </div>

            {isCurrentUserSuperAdmin && (
              <div className="mt-3 p-3 bg-blue-50 border border-blue-200 rounded text-xs text-blue-800">
                <strong>Not:</strong> Süper Admin işaretlenirse, kullanıcı tüm rol kısıtlamalarını bypass eder ve her şeye erişebilir.
                Staff sadece Django admin paneline giriş verir.
              </div>
            )}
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
