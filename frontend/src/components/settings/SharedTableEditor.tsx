/**
 * Shared Table Editor
 * Edit shared tables: manage columns and visibility per table
 */
import { useState, useEffect } from 'react';
import { Plus, Eye, EyeOff, Edit2, Save, X, Trash2 } from 'lucide-react';

interface Column {
  id: number;
  column_name: string;
  display_name: string;
  data_type: string;
  input_type: string;
  is_visible_in_table: boolean;
  is_visible_in_form: boolean;
  is_editable: boolean;
  is_required: boolean;
  has_override: boolean;
  override_id: number | null;
  data_source: string;
}

interface SharedTableEditorProps {
  tableId: number;
  tableName: string;
  displayName: string;
  isShared: boolean;
  onClose: () => void;
}

export default function SharedTableEditor({
  tableId,
  tableName,
  displayName,
  isShared,
  onClose,
}: SharedTableEditorProps) {
  const [columns, setColumns] = useState<Column[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddColumn, setShowAddColumn] = useState(false);

  // New column form
  const [newColumn, setNewColumn] = useState({
    column_name: '',
    display_name: '',
    data_type: 'string',
    input_type: 'text',
    is_visible_in_table: true,
    is_visible_in_form: true,
    is_required: false,
  });

  useEffect(() => {
    fetchTableData();
  }, [tableId]);

  const fetchTableData = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('access_token');
      const response = await fetch(`/api/metadata/tables/${tableId}/`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      const data = await response.json();
      setColumns(data.columns || []);
    } catch (error) {
      console.error('Failed to fetch table data:', error);
      alert('Tablo verileri yüklenirken hata oluştu');
    } finally {
      setLoading(false);
    }
  };

  const handleAddColumn = async () => {
    if (!newColumn.column_name || !newColumn.display_name) {
      alert('Kolon adı ve görünen adı zorunludur!');
      return;
    }

    try {
      const token = localStorage.getItem('access_token');
      const response = await fetch(`/api/metadata/tables/${tableName}/add-shared-column/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(newColumn),
      });

      if (response.ok) {
        alert('✅ Kolon başarıyla eklendi!');
        setShowAddColumn(false);
        setNewColumn({
          column_name: '',
          display_name: '',
          data_type: 'string',
          input_type: 'text',
          is_visible_in_table: true,
          is_visible_in_form: true,
          is_required: false,
        });
        fetchTableData(); // Reload
      } else {
        const error = await response.json();
        alert(`❌ Hata: ${error.error || 'Kolon eklenemedi'}`);
      }
    } catch (error) {
      console.error('Failed to add column:', error);
      alert('❌ Bir hata oluştu!');
    }
  };

  const handleToggleVisibility = async (column: Column, field: 'is_visible_in_table' | 'is_visible_in_form' | 'is_editable') => {
    try {
      const token = localStorage.getItem('access_token');

      // For shared tables without override, update base metadata (affects all tables)
      // If override exists, update the override (affects only this table)
      const updateBase = isShared && !column.has_override;

      const response = await fetch(`/api/metadata/tables/${tableName}/update-column-visibility/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          column_id: column.id,
          [field]: !column[field],
          update_base: updateBase,
        }),
      });

      if (response.ok) {
        const result = await response.json();

        // Update local state
        setColumns(prev => prev.map(col =>
          col.id === column.id
            ? { ...col, [field]: !col[field], has_override: result.updated_base ? false : true }
            : col
        ));

        // Show feedback
        if (result.updated_base) {
          alert('✅ Tüm tablolar için güncellendi');
        }
      } else {
        const error = await response.json();
        alert(`❌ Hata: ${error.error || 'Güncelleme başarısız'}`);
      }
    } catch (error) {
      console.error('Failed to update visibility:', error);
      alert('❌ Bir hata oluştu!');
    }
  };

  const handleDeleteColumn = async (column: Column) => {
    // Safety check: only protect 'id' column
    if (column.column_name === 'id') {
      alert('❌ ID kolonu silinemez!');
      return;
    }

    const confirmDelete = confirm(
      `"${column.display_name}" kolonunu silmek istediğinizden emin misiniz?\n\n` +
      `⚠️ UYARI: Bu işlem:\n` +
      `- Fiziksel veritabanı tablosundan kolonu kaldıracak\n` +
      `- TÜM veriler kaybolacak\n` +
      `- Geri alınamaz!\n\n` +
      `Devam edilsin mi?`
    );

    if (!confirmDelete) return;

    try {
      const token = localStorage.getItem('access_token');
      const response = await fetch(`/api/metadata/tables/${tableName}/delete-column/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          column_id: column.id,
        }),
      });

      if (response.ok) {
        alert('✅ Kolon başarıyla silindi!');
        fetchTableData(); // Reload
      } else {
        const error = await response.json();
        alert(`❌ Hata: ${error.error || 'Silme başarısız'}`);
      }
    } catch (error) {
      console.error('Failed to delete column:', error);
      alert('❌ Bir hata oluştu!');
    }
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <p className="text-gray-600 mt-2">Yükleniyor...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between border-b pb-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">{displayName}</h2>
          <p className="text-sm text-gray-600 mt-1">
            {isShared ? '🔗 Ortak Tablo' : 'Normal Tablo'} - Kolon Yönetimi
          </p>
        </div>
        <button
          onClick={onClose}
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Columns List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-800">Kolonlar ({columns.length})</h3>
          {isShared && (
            <button
              onClick={() => setShowAddColumn(!showAddColumn)}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Yeni Kolon Ekle
            </button>
          )}
        </div>

        {/* Add Column Form */}
        {showAddColumn && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 space-y-3">
            <h4 className="font-semibold text-blue-900">Yeni Kolon Ekle</h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Kolon Adı (İngilizce, alt_tire_ile)
                </label>
                <input
                  type="text"
                  value={newColumn.column_name}
                  onChange={(e) => setNewColumn({ ...newColumn, column_name: e.target.value })}
                  placeholder="evrak_dosyasi"
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Görünen Ad (Türkçe)
                </label>
                <input
                  type="text"
                  value={newColumn.display_name}
                  onChange={(e) => setNewColumn({ ...newColumn, display_name: e.target.value })}
                  placeholder="Evrak Dosyası"
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Veri Tipi</label>
                <select
                  value={newColumn.data_type}
                  onChange={(e) => setNewColumn({ ...newColumn, data_type: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="string">Metin (String)</option>
                  <option value="number">Sayı (Number)</option>
                  <option value="datetime">Tarih/Saat (DateTime)</option>
                  <option value="boolean">Evet/Hayır (Boolean)</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Input Tipi</label>
                <select
                  value={newColumn.input_type}
                  onChange={(e) => setNewColumn({ ...newColumn, input_type: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="text">Metin</option>
                  <option value="number">Sayı</option>
                  <option value="textarea">Çok Satırlı Metin</option>
                  <option value="date">Tarih</option>
                  <option value="datetime">Tarih/Saat</option>
                  <option value="checkbox">Checkbox</option>
                </select>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={newColumn.is_visible_in_table}
                  onChange={(e) => setNewColumn({ ...newColumn, is_visible_in_table: e.target.checked })}
                  className="rounded"
                />
                <span className="text-sm">Tabloda Göster</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={newColumn.is_visible_in_form}
                  onChange={(e) => setNewColumn({ ...newColumn, is_visible_in_form: e.target.checked })}
                  className="rounded"
                />
                <span className="text-sm">Formda Göster</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={newColumn.is_required}
                  onChange={(e) => setNewColumn({ ...newColumn, is_required: e.target.checked })}
                  className="rounded"
                />
                <span className="text-sm">Zorunlu</span>
              </label>
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleAddColumn}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
              >
                <Save className="w-4 h-4" />
                Kaydet
              </button>
              <button
                onClick={() => setShowAddColumn(false)}
                className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
              >
                İptal
              </button>
            </div>
          </div>
        )}

        {/* Columns Table */}
        <div className="border rounded-lg overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Kolon Adı</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Görünen Ad</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">Tip</th>
                <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700">Tabloda</th>
                <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700">Formda</th>
                <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700">Düzenlenebilir</th>
                <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700">Durum</th>
                <th className="px-4 py-3 text-center text-sm font-semibold text-gray-700">Sil</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {columns.map((column) => (
                <tr key={column.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-sm font-mono text-gray-900">{column.column_name}</td>
                  <td className="px-4 py-3 text-sm text-gray-700">{column.display_name}</td>
                  <td className="px-4 py-3 text-sm text-gray-600">
                    <span className="px-2 py-1 bg-gray-100 rounded text-xs">{column.data_type}</span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      onClick={() => handleToggleVisibility(column, 'is_visible_in_table')}
                      className={`p-1 rounded transition-colors ${
                        column.is_visible_in_table
                          ? 'text-green-600 hover:bg-green-50'
                          : 'text-gray-400 hover:bg-gray-100'
                      }`}
                      title={column.is_visible_in_table ? 'Gizle' : 'Göster'}
                    >
                      {column.is_visible_in_table ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      onClick={() => handleToggleVisibility(column, 'is_visible_in_form')}
                      className={`p-1 rounded transition-colors ${
                        column.is_visible_in_form
                          ? 'text-green-600 hover:bg-green-50'
                          : 'text-gray-400 hover:bg-gray-100'
                      }`}
                      title={column.is_visible_in_form ? 'Gizle' : 'Göster'}
                    >
                      {column.is_visible_in_form ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      onClick={() => handleToggleVisibility(column, 'is_editable')}
                      className={`p-1 rounded transition-colors ${
                        column.is_editable
                          ? 'text-blue-600 hover:bg-blue-50'
                          : 'text-gray-400 hover:bg-gray-100'
                      }`}
                      title={column.is_editable ? 'Kilitli' : 'Düzenlenebilir'}
                    >
                      {column.is_editable ? <Edit2 className="w-4 h-4" /> : <X className="w-4 h-4" />}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-center">
                    {column.has_override ? (
                      <span className="px-2 py-1 bg-yellow-100 text-yellow-800 rounded text-xs">Özelleştirilmiş</span>
                    ) : (
                      <span className="px-2 py-1 bg-gray-100 text-gray-600 rounded text-xs">Varsayılan</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      onClick={() => handleDeleteColumn(column)}
                      className={`p-1 rounded transition-colors ${
                        column.column_name === 'id'
                          ? 'text-gray-300 cursor-not-allowed'
                          : 'text-red-600 hover:bg-red-50'
                      }`}
                      title={column.column_name === 'id' ? 'ID kolonu silinemez' : 'Kolonu Sil'}
                      disabled={column.column_name === 'id'}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {columns.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            Henüz kolon eklenmemiş
          </div>
        )}
      </div>

      {/* Info Box */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h4 className="font-semibold text-blue-900 mb-2">ℹ️ Bilgi</h4>
        <ul className="text-sm text-blue-800 space-y-1">
          <li>• <strong>Tabloda/Formda:</strong> Bu sayfa için kolonun görünürlüğünü kontrol eder</li>
          <li>• <strong>Düzenlenebilir:</strong> Kullanıcının bu kolonu düzenleyip düzenleyemeyeceğini belirler</li>
          <li>• <strong>Özelleştirilmiş:</strong> Bu sayfa için özel ayarlar yapılmış</li>
          <li>• <strong>Yeni Kolon:</strong> Ortak tablonun fiziksel yapısına eklenir, tüm sayfalarda kullanılabilir</li>
        </ul>
      </div>
    </div>
  );
}
