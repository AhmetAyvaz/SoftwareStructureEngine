/**
 * Roles Tab - Comprehensive Permission Management
 * Dynamic: Auto-syncs with tables, buttons, and pages
 */
import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit, Trash2, Loader2, ChevronDown, ChevronRight } from 'lucide-react';
import type { Role, SystemPermissions, PagePermission, TablePermission, ButtonPermission, UserVisibilityPermission, User } from '../types';

export default function RolesTab() {
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);

  const { data: roles, isLoading } = useQuery({
    queryKey: ['roles'],
    queryFn: async () => {
      const token = localStorage.getItem('access_token');
      const response = await fetch('/api/auth/roles/', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch roles');
      return response.json() as Promise<Role[]>;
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

  function handleDelete(role: Role) {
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
          <h2 className="text-xl font-bold text-gray-800">Roller</h2>
          <p className="text-gray-600 text-sm mt-1">Rolleri ve tüm yetkilerini yönetin</p>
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
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">Açıklama</th>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">Yetkiler</th>
              <th className="px-6 py-3 text-left text-sm font-medium text-gray-700">İşlemler</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {roles?.map((role: Role) => (
              <tr key={role.id} className="hover:bg-gray-50">
                <td className="px-6 py-4 text-sm font-medium">{role.name}</td>
                <td className="px-6 py-4 text-sm text-gray-600">{role.extended?.description || '-'}</td>
                <td className="px-6 py-4 text-sm">
                  <div className="flex flex-wrap gap-1">
                    {role.extended && Object.entries(role.extended).map(([key, value]) => {
                      if (['id', 'description', 'created_at', 'updated_at'].includes(key)) return null;
                      if (!value) return null;
                      const labels: Record<string, string> = {
                        can_manage_users: 'Kullanıcı Yön.',
                        can_manage_roles: 'Rol Yön.',
                        can_manage_tables: 'Tablo Yön.',
                        can_manage_buttons: 'Buton Yön.',
                        can_manage_columns: 'Kolon Yön.',
                        can_manage_dialogs: 'Dialog Yön.',
                        can_manage_integrations: 'Entegrasyon Yön.',
                        can_manage_triggers: 'Trigger Yön.',
                        can_manage_reports: 'Rapor Yön.',
                        can_manage_matchings: 'Eşleştirme Yön.',
                        can_export_data: 'Veri Dışa Aktarma',
                      };
                      return (
                        <span
                          key={key}
                          className="px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs"
                        >
                          {labels[key] || key}
                        </span>
                      );
                    })}
                    {role.page_permissions && role.page_permissions.length > 0 && (
                      <span className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs">
                        {role.page_permissions.length} Sayfa
                      </span>
                    )}
                    {role.table_permissions && role.table_permissions.length > 0 && (
                      <span className="px-2 py-1 bg-purple-100 text-purple-700 rounded text-xs">
                        {role.table_permissions.length} Tablo
                      </span>
                    )}
                    {role.button_permissions && role.button_permissions.length > 0 && (
                      <span className="px-2 py-1 bg-orange-100 text-orange-700 rounded text-xs">
                        {role.button_permissions.length} Buton
                      </span>
                    )}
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

// ============================================================================
// ROLE FORM MODAL - The Heart of Permission Management
// ============================================================================

function RoleFormModal({ role, onClose, onSuccess }: { role: Role | null; onClose: () => void; onSuccess: () => void }) {
  // Fetch all tables and buttons dynamically
  const { data: tables } = useQuery({
    queryKey: ['all-tables'],
    queryFn: async () => {
      const token = localStorage.getItem('access_token');
      const response = await fetch('/api/metadata/tables/', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch tables');
      return response.json();
    },
  });

  const { data: allButtons } = useQuery({
    queryKey: ['all-buttons'],
    queryFn: async () => {
      const token = localStorage.getItem('access_token');
      const response = await fetch('/api/metadata/buttons/', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch buttons');
      return response.json();
    },
  });

  // Fetch all users for visibility permissions
  const { data: allUsers } = useQuery({
    queryKey: ['all-users'],
    queryFn: async () => {
      const token = localStorage.getItem('access_token');
      const response = await fetch('/api/auth/users/', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('Failed to fetch users');
      return response.json() as Promise<User[]>;
    },
  });

  // Available pages (matching Layout.tsx menu items)
  const availablePages: PagePermission[] = [
    { page_path: '/', page_name: 'Dashboard', can_access: false },
    { page_path: '/pages', page_name: 'Tüm Sayfalar', can_access: false },
    { page_path: '/admin', page_name: 'Sayfa Yönetimi', can_access: false },
    { page_path: '/user-management', page_name: 'Kullanıcı Yönetimi', can_access: false },
    { page_path: '/configurations', page_name: 'Yapılandırmalar', can_access: false },
    { page_path: '/integrations', page_name: 'Entegrasyonlar', can_access: false },
    { page_path: '/matchings', page_name: 'Eşleşmeler', can_access: false },
    { page_path: '/triggers', page_name: 'Tetiklemeler', can_access: false },
    { page_path: '/reports', page_name: 'Rapor Yönetimi', can_access: false },
  ];

  // Form state
  const [formData, setFormData] = useState({
    name: role?.name || '',
    description: role?.extended?.description || '',
  });

  // System permissions state
  const [systemPermissions, setSystemPermissions] = useState<SystemPermissions>({
    can_manage_users: role?.extended?.can_manage_users || false,
    can_manage_roles: role?.extended?.can_manage_roles || false,
    can_manage_tables: role?.extended?.can_manage_tables || false,
    can_manage_buttons: role?.extended?.can_manage_buttons || false,
    can_manage_columns: role?.extended?.can_manage_columns || false,
    can_manage_dialogs: role?.extended?.can_manage_dialogs || false,
    can_manage_integrations: role?.extended?.can_manage_integrations || false,
    can_manage_triggers: role?.extended?.can_manage_triggers || false,
    can_manage_reports: role?.extended?.can_manage_reports || false,
    can_manage_matchings: role?.extended?.can_manage_matchings || false,
    can_export_data: role?.extended?.can_export_data || false,
  });

  // UI preferences state
  const [showModuleCategories, setShowModuleCategories] = useState<boolean>(
    role?.extended?.show_module_categories !== false
  );

  // Page permissions state
  const [pagePermissions, setPagePermissions] = useState<PagePermission[]>(
    availablePages.map(page => {
      const existing = role?.page_permissions?.find(p => p.page_path === page.page_path);
      return existing || page;
    })
  );

  // Table permissions state
  const [tablePermissions, setTablePermissions] = useState<Record<string, TablePermission>>({});

  // Button permissions state
  const [buttonPermissions, setButtonPermissions] = useState<Record<number, boolean>>({});

  // User visibility permissions state
  // Default: all users visible (can_view = true)
  const [userVisibilityPermissions, setUserVisibilityPermissions] = useState<Record<number, boolean>>({});

  // Effect to initialize table permissions when tables data loads
  useEffect(() => {
    if (tables && tables.length > 0) {
      const initial: Record<string, TablePermission> = {};
      tables.forEach((table: any) => {
        const existing = role?.table_permissions?.find(t => t.table_name === table.table_name);
        initial[table.table_name] = existing || {
          table_name: table.table_name,
          can_view: false,
          can_create: false,
          can_update: false,
          can_delete: false,
          can_export_pdf: false,
          can_export_excel: false,
          can_change_view_settings: false,
        };
      });
      setTablePermissions(initial);
    }
  }, [tables, role?.table_permissions]);

  // Effect to initialize button permissions when buttons data loads
  useEffect(() => {
    if (allButtons && allButtons.length > 0) {
      const initial: Record<number, boolean> = {};
      allButtons.forEach((button: any) => {
        const existing = role?.button_permissions?.find((b: any) => b.button_id === button.id);
        initial[button.id] = existing?.can_see || false;
      });
      setButtonPermissions(initial);
    }
  }, [allButtons, role?.button_permissions]);

  // Effect to initialize user visibility permissions when users data loads
  useEffect(() => {
    if (allUsers && allUsers.length > 0) {
      const initial: Record<number, boolean> = {};
      allUsers.forEach((user: User) => {
        const existing = role?.user_visibility_permissions?.find((u: any) => u.visible_user === user.id);
        initial[user.id] = existing?.can_view !== false; // Default true
      });
      setUserVisibilityPermissions(initial);
    }
  }, [allUsers, role?.user_visibility_permissions]);

  // Collapsible state for tables
  const [expandedTables, setExpandedTables] = useState<Record<string, boolean>>({});

  const mutation = useMutation({
    mutationFn: async (data: any) => {
      const token = localStorage.getItem('access_token');
      if (role) {
        // Update existing role
        const response = await fetch(`/api/auth/roles/${role.id}/update_permissions/`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(data),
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

    // Prepare page permissions (only send if can_access = true)
    const pagePerms = pagePermissions.filter(p => p.can_access);

    // Prepare table permissions (only send if any permission is true)
    const tablePerms = Object.values(tablePermissions).filter(
      t => t.can_view || t.can_create || t.can_update || t.can_delete ||
           t.can_export_pdf || t.can_export_excel || t.can_change_view_settings
    );

    // Prepare button permissions (only send if can_see = true)
    const buttonPerms: ButtonPermission[] = [];
    allButtons?.forEach((button: any) => {
      if (buttonPermissions[button.id]) {
        buttonPerms.push({
          button_id: button.id,
          button_name: button.button_name,
          table_name: button.table_name,
          can_see: true,
        });
      }
    });

    // Prepare user visibility permissions (send all users with their visibility status)
    const userVisibilityPerms: UserVisibilityPermission[] = [];
    allUsers?.forEach((user: User) => {
      userVisibilityPerms.push({
        visible_user: user.id,
        can_view: userVisibilityPermissions[user.id] !== false, // Default true
      });
    });

    const payload = {
      name: formData.name,
      description: formData.description,
      system_permissions: {
        ...systemPermissions,
        show_module_categories: showModuleCategories,
      },
      page_permissions: pagePerms,
      table_permissions: tablePerms,
      button_permissions: buttonPerms,
      user_visibility_permissions: userVisibilityPerms,
    };

    mutation.mutate(payload);
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-y-auto" onClick={onClose}>
      <div
        className="bg-white rounded-lg p-6 max-w-5xl w-full my-8 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-2xl font-bold mb-4">
          {role ? 'Rol Düzenle' : 'Yeni Rol'}
        </h3>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Info */}
          <div className="grid grid-cols-2 gap-4">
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
              {role && <p className="text-xs text-gray-500 mt-1">Rol adı değiştirilemez</p>}
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Açıklama</label>
              <input
                type="text"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full px-3 py-2 border rounded"
                placeholder="Kısa açıklama"
              />
            </div>
          </div>

          {/* System Permissions - Admin Level */}
          <div className="border-t pt-4">
            <h4 className="font-bold text-lg mb-3 flex items-center gap-2">
              ⚙️ Sistem Yönetim Yetkileri
              <span className="text-xs text-gray-500 font-normal ml-2">
                (Admin paneli erişim yetkileri)
              </span>
            </h4>
            
            {/* Info Box */}
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-4 text-sm text-amber-800">
              <strong>⚠️ Dikkat:</strong> Bu yetkiler yönetim paneline erişimi kontrol eder. 
              Yanlış yapılandırma güvenlik açığına neden olabilir.
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* User Management */}
              <label className="flex items-start gap-3 p-3 border rounded hover:bg-gray-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={systemPermissions.can_manage_users}
                  onChange={(e) => setSystemPermissions({...systemPermissions, can_manage_users: e.target.checked})}
                  className="mt-1 w-4 h-4"
                />
                <div>
                  <div className="font-medium text-sm">👤 Kullanıcı Yönetimi</div>
                  <div className="text-xs text-gray-500 mt-1">
                    <span className="text-green-600">✓ Açık:</span> Kullanıcı ekle/düzenle/sil<br/>
                    <span className="text-red-600">✗ Kapalı:</span> Kullanıcı yönetim ekranı gizli
                  </div>
                </div>
              </label>

              {/* Role Management */}
              <label className="flex items-start gap-3 p-3 border rounded hover:bg-gray-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={systemPermissions.can_manage_roles}
                  onChange={(e) => setSystemPermissions({...systemPermissions, can_manage_roles: e.target.checked})}
                  className="mt-1 w-4 h-4"
                />
                <div>
                  <div className="font-medium text-sm">🎭 Rol Yönetimi</div>
                  <div className="text-xs text-gray-500 mt-1">
                    <span className="text-green-600">✓ Açık:</span> Rol ekle/düzenle/sil<br/>
                    <span className="text-red-600">✗ Kapalı:</span> Roller sekmesi gizli
                  </div>
                </div>
              </label>

              {/* Table Management */}
              <label className="flex items-start gap-3 p-3 border rounded hover:bg-gray-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={systemPermissions.can_manage_tables}
                  onChange={(e) => setSystemPermissions({...systemPermissions, can_manage_tables: e.target.checked})}
                  className="mt-1 w-4 h-4"
                />
                <div>
                  <div className="font-medium text-sm">📋 Tablo Yönetimi</div>
                  <div className="text-xs text-gray-500 mt-1">
                    <span className="text-green-600">✓ Açık:</span> Tablo oluştur/yapılandır<br/>
                    <span className="text-red-600">✗ Kapalı:</span> Sayfa Yönetimi ekranı gizli
                  </div>
                </div>
              </label>

              {/* Column Management */}
              <label className="flex items-start gap-3 p-3 border rounded hover:bg-gray-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={systemPermissions.can_manage_columns}
                  onChange={(e) => setSystemPermissions({...systemPermissions, can_manage_columns: e.target.checked})}
                  className="mt-1 w-4 h-4"
                />
                <div>
                  <div className="font-medium text-sm">📊 Kolon Yönetimi</div>
                  <div className="text-xs text-gray-500 mt-1">
                    <span className="text-green-600">✓ Açık:</span> Tablo kolonlarını düzenle<br/>
                    <span className="text-red-600">✗ Kapalı:</span> Kolon ayarları gizli
                  </div>
                </div>
              </label>

              {/* Button Management */}
              <label className="flex items-start gap-3 p-3 border rounded hover:bg-gray-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={systemPermissions.can_manage_buttons}
                  onChange={(e) => setSystemPermissions({...systemPermissions, can_manage_buttons: e.target.checked})}
                  className="mt-1 w-4 h-4"
                />
                <div>
                  <div className="font-medium text-sm">🔘 Buton Yönetimi</div>
                  <div className="text-xs text-gray-500 mt-1">
                    <span className="text-green-600">✓ Açık:</span> Aksiyon butonları ekle/düzenle<br/>
                    <span className="text-red-600">✗ Kapalı:</span> Buton ayarları gizli
                  </div>
                </div>
              </label>

              {/* Dialog Management */}
              <label className="flex items-start gap-3 p-3 border rounded hover:bg-gray-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={systemPermissions.can_manage_dialogs}
                  onChange={(e) => setSystemPermissions({...systemPermissions, can_manage_dialogs: e.target.checked})}
                  className="mt-1 w-4 h-4"
                />
                <div>
                  <div className="font-medium text-sm">💬 Dialog Yönetimi</div>
                  <div className="text-xs text-gray-500 mt-1">
                    <span className="text-green-600">✓ Açık:</span> Popup/dialog ekle/düzenle<br/>
                    <span className="text-red-600">✗ Kapalı:</span> Dialog ayarları gizli
                  </div>
                </div>
              </label>

              {/* Integration Management */}
              <label className="flex items-start gap-3 p-3 border rounded hover:bg-gray-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={systemPermissions.can_manage_integrations}
                  onChange={(e) => setSystemPermissions({...systemPermissions, can_manage_integrations: e.target.checked})}
                  className="mt-1 w-4 h-4"
                />
                <div>
                  <div className="font-medium text-sm">🔗 Entegrasyon Yönetimi</div>
                  <div className="text-xs text-gray-500 mt-1">
                    <span className="text-green-600">✓ Açık:</span> API/IoT entegrasyonları yapılandır<br/>
                    <span className="text-red-600">✗ Kapalı:</span> Entegrasyonlar sayfası gizli
                  </div>
                </div>
              </label>

              {/* Trigger Management */}
              <label className="flex items-start gap-3 p-3 border rounded hover:bg-gray-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={systemPermissions.can_manage_triggers}
                  onChange={(e) => setSystemPermissions({...systemPermissions, can_manage_triggers: e.target.checked})}
                  className="mt-1 w-4 h-4"
                />
                <div>
                  <div className="font-medium text-sm">⚡ Tetikleme Yönetimi</div>
                  <div className="text-xs text-gray-500 mt-1">
                    <span className="text-green-600">✓ Açık:</span> Otomatik tetikleyiciler oluştur<br/>
                    <span className="text-red-600">✗ Kapalı:</span> Tetiklemeler sayfası gizli
                  </div>
                </div>
              </label>

              {/* Report Management */}
              <label className="flex items-start gap-3 p-3 border rounded hover:bg-gray-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={systemPermissions.can_manage_reports}
                  onChange={(e) => setSystemPermissions({...systemPermissions, can_manage_reports: e.target.checked})}
                  className="mt-1 w-4 h-4"
                />
                <div>
                  <div className="font-medium text-sm">📈 Rapor Yönetimi</div>
                  <div className="text-xs text-gray-500 mt-1">
                    <span className="text-green-600">✓ Açık:</span> Rapor şablonları oluştur<br/>
                    <span className="text-red-600">✗ Kapalı:</span> Rapor Yönetimi sayfası gizli
                  </div>
                </div>
              </label>

              {/* Matching Management */}
              <label className="flex items-start gap-3 p-3 border rounded hover:bg-gray-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={systemPermissions.can_manage_matchings}
                  onChange={(e) => setSystemPermissions({...systemPermissions, can_manage_matchings: e.target.checked})}
                  className="mt-1 w-4 h-4"
                />
                <div>
                  <div className="font-medium text-sm">🔀 Eşleştirme Yönetimi</div>
                  <div className="text-xs text-gray-500 mt-1">
                    <span className="text-green-600">✓ Açık:</span> Veri eşleştirme kuralları tanımla<br/>
                    <span className="text-red-600">✗ Kapalı:</span> Eşleşmeler sayfası gizli
                  </div>
                </div>
              </label>

              {/* Export Data */}
              <label className="flex items-start gap-3 p-3 border rounded hover:bg-gray-50 cursor-pointer col-span-2">
                <input
                  type="checkbox"
                  checked={systemPermissions.can_export_data}
                  onChange={(e) => setSystemPermissions({...systemPermissions, can_export_data: e.target.checked})}
                  className="mt-1 w-4 h-4"
                />
                <div>
                  <div className="font-medium text-sm">📥 Veri Dışa Aktarma</div>
                  <div className="text-xs text-gray-500 mt-1">
                    <span className="text-green-600">✓ Açık:</span> Tüm tablolardan PDF/Excel export yapabilir<br/>
                    <span className="text-red-600">✗ Kapalı:</span> Export butonları gizli (tablo bazlı yetkiler hala geçerli)
                  </div>
                </div>
              </label>
            </div>
          </div>

          {/* UI Preferences */}
          <div className="border-t pt-4">
            <h4 className="font-bold text-lg mb-3 flex items-center gap-2">
              🎨 Arayüz Tercihleri
              <span className="text-xs text-gray-500 font-normal ml-2 cursor-help" title="Sidebar görünümü ve kullanıcı arayüzü tercihlerini belirler">
                (Kullanıcı arayüzü ayarları)
              </span>
            </h4>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showModuleCategories}
                  onChange={(e) => setShowModuleCategories(e.target.checked)}
                  className="mt-1 w-4 h-4"
                />
                <div>
                  <div className="font-medium text-sm text-gray-900">Modül Başlıklarını Göster</div>
                  <div className="text-xs text-gray-600 mt-1">
                    <span className="text-green-600">✓ Açık:</span> Sidebar'da menüler <strong>Yönetim</strong>, <strong>Sistem</strong> ve <strong>Sayfalarım</strong> başlıkları altında gruplandırılır (açılır/kapanır).
                    <br/>
                    <span className="text-red-600">✗ Kapalı:</span> Tüm menüler düz liste halinde gösterilir.
                  </div>
                </div>
              </label>
            </div>
          </div>

          {/* Page Permissions */}
          <div className="border-t pt-4">
            <h4 className="font-bold text-lg mb-3 flex items-center gap-2" title="Kullanıcının hangi sayfalara erişebileceğini belirler. İşaretlenmemiş sayfalar menüde görünmez ve URL'den erişilemez.">
              📄 Sayfa Erişim Yetkileri
              <span className="text-xs text-gray-500 font-normal ml-2 cursor-help">
                (Hangi sayfalara giriş yapabilir)
              </span>
            </h4>
            <div className="grid grid-cols-2 gap-3">
              {pagePermissions.map((page, idx) => (
                <label key={page.page_path} className="flex items-center gap-2 p-2 border rounded hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={page.can_access}
                    onChange={(e) => {
                      const updated = [...pagePermissions];
                      updated[idx] = { ...page, can_access: e.target.checked };
                      setPagePermissions(updated);
                    }}
                    className="w-4 h-4"
                  />
                  <span className="text-sm">{page.page_name}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Table Permissions */}
          <div className="border-t pt-4">
            <h4 className="font-bold text-lg mb-3 flex items-center gap-2" title="Her tablo için ayrı ayrı Görüntüleme, Ekleme, Güncelleme ve Silme yetkilerini belirler. Ayrıca her tablonun butonlarını da yönetebilirsiniz.">
              📊 Tablo Yetkileri (CRUD)
              <span className="text-xs text-gray-500 font-normal ml-2 cursor-help">
                (Tablolarda ne yapabilir: Görüntüle/Ekle/Güncelle/Sil + Butonlar)
              </span>
            </h4>
            <div className="space-y-2">
              {tables?.map((table: any) => {
                const isExpanded = expandedTables[table.table_name];
                const perms = tablePermissions[table.table_name] || {
                  table_name: table.table_name,
                  can_view: false,
                  can_create: false,
                  can_update: false,
                  can_delete: false,
                  can_export_pdf: false,
                  can_export_excel: false,
                  can_change_view_settings: false,
                };

                return (
                  <div key={table.table_name} className="border rounded">
                    <div
                      className="flex items-center justify-between p-3 bg-gray-50 cursor-pointer hover:bg-gray-100"
                      onClick={() =>
                        setExpandedTables({
                          ...expandedTables,
                          [table.table_name]: !isExpanded,
                        })
                      }
                    >
                      <div className="flex items-center gap-2">
                        {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                        <span className="font-medium">{table.display_name || table.table_name}</span>
                      </div>
                      <div className="flex gap-2 text-xs">
                        {perms.can_view && <span className="px-2 py-1 bg-green-100 text-green-700 rounded">Görüntüle</span>}
                        {perms.can_create && <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded">Ekle</span>}
                        {perms.can_update && <span className="px-2 py-1 bg-yellow-100 text-yellow-700 rounded">Güncelle</span>}
                        {perms.can_delete && <span className="px-2 py-1 bg-red-100 text-red-700 rounded">Sil</span>}
                      </div>
                    </div>
                    {isExpanded && (
                      <div className="p-3 space-y-3">
                        {/* CRUD Permissions */}
                        <div>
                          <h6 className="text-xs font-semibold text-gray-600 mb-2">Veri İşlemleri</h6>
                          <div className="grid grid-cols-4 gap-2">
                            {['can_view', 'can_create', 'can_update', 'can_delete'].map((perm) => {
                              const labels = {
                                can_view: 'Görüntüleme',
                                can_create: 'Yeni Kayıt Ekleme',
                                can_update: 'Kayıt Güncelleme',
                                can_delete: 'Kayıt Silme',
                              };
                              const crudTooltips = {
                                can_view: 'Bu tablodaki kayıtları görebilir',
                                can_create: 'Bu tabloya yeni kayıt ekleyebilir',
                                can_update: 'Bu tablodaki mevcut kayıtları düzenleyebilir',
                                can_delete: 'Bu tablodaki kayıtları silebilir',
                              };
                              return (
                                <label
                                  key={perm}
                                  className="flex items-center gap-2 cursor-pointer hover:text-blue-600"
                                  title={crudTooltips[perm as keyof typeof crudTooltips]}
                                >
                                  <input
                                    type="checkbox"
                                    checked={perms[perm as keyof typeof perms] as boolean}
                                    onChange={(e) => {
                                      setTablePermissions({
                                        ...tablePermissions,
                                        [table.table_name]: {
                                          ...perms,
                                          [perm]: e.target.checked,
                                        },
                                      });
                                    }}
                                    className="w-4 h-4"
                                  />
                                  <span className="text-sm">{labels[perm as keyof typeof labels]}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>

                        {/* Export and View Permissions */}
                        <div>
                          <h6 className="text-xs font-semibold text-gray-600 mb-2">Dışa Aktarma ve Görünüm</h6>
                          <div className="grid grid-cols-3 gap-2">
                            {['can_export_pdf', 'can_export_excel', 'can_change_view_settings'].map((perm) => {
                              const labels = {
                                can_export_pdf: 'PDF İndir',
                                can_export_excel: 'Excel İndir',
                                can_change_view_settings: 'Görünüm Ayarları',
                              };
                              const tooltips = {
                                can_export_pdf: 'Bu tablodaki verileri PDF olarak indirebilir',
                                can_export_excel: 'Bu tablodaki verileri Excel olarak indirebilir',
                                can_change_view_settings: 'Kolon görünürlüğünü ve tablo görünümünü değiştirebilir',
                              };
                              return (
                                <label
                                  key={perm}
                                  className="flex items-center gap-2 cursor-pointer hover:text-blue-600"
                                  title={tooltips[perm as keyof typeof tooltips]}
                                >
                                  <input
                                    type="checkbox"
                                    checked={perms[perm as keyof typeof perms] as boolean}
                                    onChange={(e) => {
                                      setTablePermissions({
                                        ...tablePermissions,
                                        [table.table_name]: {
                                          ...perms,
                                          [perm]: e.target.checked,
                                        },
                                      });
                                    }}
                                    className="w-4 h-4"
                                  />
                                  <span className="text-sm">{labels[perm as keyof typeof labels]}</span>
                                </label>
                              );
                            })}
                          </div>
                        </div>

                        {/* Button Permissions for this table */}
                        {allButtons?.filter((btn: any) => btn.table === table.id).length > 0 && (
                          <div className="border-t pt-2 mt-2">
                            <h5 className="text-sm font-medium mb-2" title="Bu tablodaki hangi butonları görebilir/kullanabilir">
                              🔘 Buton Yetkileri:
                              <span className="text-xs text-gray-400 font-normal ml-1">(hangi butonlar görünsün)</span>
                            </h5>
                            <div className="grid grid-cols-2 gap-2">
                              {allButtons
                                ?.filter((btn: any) => btn.table === table.id)
                                .map((button: any) => (
                                  <label key={button.id} className="flex items-center gap-2 text-sm">
                                    <input
                                      type="checkbox"
                                      checked={buttonPermissions[button.id] || false}
                                      onChange={(e) => {
                                        setButtonPermissions({
                                          ...buttonPermissions,
                                          [button.id]: e.target.checked,
                                        });
                                      }}
                                      className="w-4 h-4"
                                    />
                                    <span>{button.display_text}</span>
                                  </label>
                                ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* User Visibility Permissions */}
          <div className="border-t pt-4">
            <h4 className="font-bold text-lg mb-3 flex items-center gap-2" title="Bu role sahip kullanıcıların hangi diğer kullanıcıları görebileceğini belirler. İşaretlenmemiş kullanıcılar sistem listelerinde görünmez.">
              👥 Kullanıcı Görünürlük Yetkileri
              <span className="text-xs text-gray-500 font-normal ml-2 cursor-help">
                (Hangi kullanıcıları görebilir)
              </span>
            </h4>
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-3">
              <p className="text-sm text-blue-800">
                <strong>Not:</strong> İşaretlenmemiş kullanıcılar, bu role sahip kişiler tarafından sistemde görünmez.
                Kullanıcı Yönetimi sayfasında listelemede, dropdown'larda ve etkileşimlerde gizli kalırlar.
              </p>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2 max-h-60 overflow-y-auto border rounded p-3">
              {allUsers?.map((user: User) => (
                <label key={user.id} className="flex items-center gap-2 p-2 hover:bg-gray-50 rounded cursor-pointer">
                  <input
                    type="checkbox"
                    checked={userVisibilityPermissions[user.id] !== false}
                    onChange={(e) => {
                      setUserVisibilityPermissions({
                        ...userVisibilityPermissions,
                        [user.id]: e.target.checked,
                      });
                    }}
                    className="w-4 h-4"
                  />
                  <div className="flex flex-col">
                    <span className="text-sm font-medium">
                      {user.first_name && user.last_name
                        ? `${user.first_name} ${user.last_name}`
                        : user.username}
                    </span>
                    {user.first_name && user.last_name && (
                      <span className="text-xs text-gray-500">@{user.username}</span>
                    )}
                    {user.is_superuser && (
                      <span className="text-xs text-purple-600 font-semibold">Süper Admin</span>
                    )}
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4 border-t sticky bottom-0 bg-white">
            <button
              type="submit"
              disabled={mutation.isPending}
              className="flex-1 bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 disabled:opacity-50 font-medium"
            >
              {mutation.isPending ? 'Kaydediliyor...' : role ? 'Güncelle' : 'Kaydet'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-3 border rounded-lg hover:bg-gray-50"
            >
              İptal
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
