/**
 * Field List Component
 * Shows all reusable input fields with their metadata
 */
import { useState, useEffect } from 'react';
import { FormInput, Edit, Trash2, Table, Target } from 'lucide-react';
import CreateFieldForm from './CreateFieldForm';
import TableDisplayName from '../shared/TableDisplayName';

interface FieldMetadata {
  id: number;
  field_name: string;
  display_name: string;
  field_type: string;
  table: number | null;
  table_name: string | null;
  table_display_name: string | null;
  actual_db_table: string | null;
  is_shared: boolean;
  target_column: string | null;
  dialog_count: number;
  is_required: boolean;
  is_active: boolean;
}

const fieldTypeLabels: Record<string, string> = {
  text: 'Metin',
  textarea: 'Çok Satırlı Metin',
  number: 'Sayı',
  email: 'E-posta',
  password: 'Şifre',
  date: 'Tarih',
  datetime: 'Tarih/Saat',
  select: 'Seçim Listesi',
  select_int: 'Seçim Listesi (Sayı)',
  select_str: 'Seçim Listesi (Metin)',
  multiselect: 'Çoklu Seçim',
  checkbox: 'Onay Kutusu',
  radio: 'Radyo Buton',
  file: 'Dosya',
  color: 'Renk',
};

const fieldTypeColors: Record<string, string> = {
  text: 'bg-blue-100 text-blue-700',
  textarea: 'bg-blue-100 text-blue-700',
  number: 'bg-purple-100 text-purple-700',
  email: 'bg-cyan-100 text-cyan-700',
  password: 'bg-red-100 text-red-700',
  date: 'bg-green-100 text-green-700',
  datetime: 'bg-green-100 text-green-700',
  select: 'bg-orange-100 text-orange-700',
  select_int: 'bg-orange-100 text-orange-700',
  select_str: 'bg-orange-100 text-orange-700',
  multiselect: 'bg-orange-100 text-orange-700',
  checkbox: 'bg-pink-100 text-pink-700',
  radio: 'bg-pink-100 text-pink-700',
  file: 'bg-gray-100 text-gray-700',
  color: 'bg-indigo-100 text-indigo-700',
};

interface FieldListProps {
  showCreateForm?: boolean;
  onCloseCreateForm?: () => void;
}

export default function FieldList({ showCreateForm: externalShowCreateForm, onCloseCreateForm }: FieldListProps) {
  const [fields, setFields] = useState<FieldMetadata[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTable, setSelectedTable] = useState<string>('all');
  const [editingFieldId, setEditingFieldId] = useState<number | null>(null);
  const [internalShowCreateForm, setInternalShowCreateForm] = useState(false);

  const showCreateForm = externalShowCreateForm ?? internalShowCreateForm;

  useEffect(() => {
    fetchFields();
  }, []);

  const fetchFields = async () => {
    try {
      const res = await fetch('/api/metadata/fields/');
      const data = await res.json();
      setFields(data);
    } catch (error) {
      console.error('Failed to fetch fields:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Bu alanı silmek istediğinize emin misiniz? Bu alan kullanan tüm dialog\'lar etkilenecek!')) return;

    try {
      await fetch(`/api/metadata/fields/${id}/`, { method: 'DELETE' });
      setFields(fields.filter((f) => f.id !== id));
      alert('✅ Alan silindi');
    } catch (error) {
      alert('❌ Silme hatası: ' + error);
    }
  };

  const handleFormClose = () => {
    setEditingFieldId(null);
    setInternalShowCreateForm(false);
    if (onCloseCreateForm) {
      onCloseCreateForm();
    }
    fetchFields(); // Refresh list
  };

  const filteredFields = selectedTable === 'all'
    ? fields
    : fields.filter((f) => f.table_display_name === selectedTable);

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <p className="text-gray-600 mt-2">Alanlar yükleniyor...</p>
      </div>
    );
  }

  if (editingFieldId || showCreateForm) {
    return (
      <CreateFieldForm
        fieldId={editingFieldId || undefined}
        onClose={handleFormClose}
      />
    );
  }

  // Get unique tables with all metadata
  const uniqueTablesMap = new Map<string, { display_name: string; actual_db_table: string; is_shared: boolean }>();
  fields.forEach((field) => {
    if (field.table_display_name && field.actual_db_table) {
      uniqueTablesMap.set(field.table_display_name, {
        display_name: field.table_display_name,
        actual_db_table: field.actual_db_table,
        is_shared: field.is_shared,
      });
    }
  });
  const uniqueTables = Array.from(uniqueTablesMap.values());

  return (
    <div className="space-y-4">
      {/* Header & Filter */}
      <div className="flex items-center gap-2">
        <label className="text-sm text-gray-600">Tablo Filtrele:</label>
        <select
          value={selectedTable}
          onChange={(e) => setSelectedTable(e.target.value)}
          className="px-3 py-2 border rounded-lg text-sm"
        >
          <option value="all">Tümü ({fields.length})</option>
          {uniqueTables.map((table) => (
            <option key={table.display_name} value={table.display_name}>
              {table.display_name} ({table.actual_db_table}){table.is_shared ? ' 🔗' : ''} - {fields.filter((f) => f.table_display_name === table.display_name).length} alan
            </option>
          ))}
          <option value="unassigned">
            Atanmamış ({fields.filter((f) => !f.table_name).length})
          </option>
        </select>
      </div>

      {filteredFields.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 rounded-lg border-2 border-dashed">
          <FormInput className="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <p className="text-gray-600 font-medium">Henüz alan oluşturulmamış</p>
          <p className="text-gray-500 text-sm mt-1">
            {selectedTable === 'all'
              ? 'İlk alanınızı oluşturmak için yukarıdaki "Yeni Alan" butonuna tıklayın'
              : 'Bu filtre için alan bulunamadı'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredFields.map((field) => (
            <div
              key={field.id}
              className="bg-white border rounded-lg p-4 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between">
                {/* Field Info */}
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="font-semibold text-gray-900">{field.display_name}</h3>
                    <span className={`px-2 py-1 rounded text-xs font-medium ${fieldTypeColors[field.field_type] || 'bg-gray-100 text-gray-700'}`}>
                      {fieldTypeLabels[field.field_type] || field.field_type}
                    </span>
                    {field.is_required && (
                      <span className="px-2 py-1 rounded text-xs font-medium bg-red-100 text-red-700">
                        Zorunlu
                      </span>
                    )}
                    {!field.is_active && (
                      <span className="px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-500">
                        Pasif
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
                    <div className="flex items-center gap-2 text-gray-600">
                      <FormInput className="w-4 h-4" />
                      <span className="font-mono text-xs">{field.field_name}</span>
                    </div>

                    <div className="flex items-center gap-2 text-gray-600">
                      <Table className="w-4 h-4" />
                      {field.table_display_name && field.actual_db_table ? (
                        <TableDisplayName
                          displayName={field.table_display_name}
                          actualDbTable={field.actual_db_table}
                          isShared={field.is_shared}
                          showBadge={true}
                        />
                      ) : (
                        <span className="italic text-gray-400">Atanmamış</span>
                      )}
                    </div>

                    {field.target_column && (
                      <div className="flex items-center gap-2 text-gray-600">
                        <Target className="w-4 h-4" />
                        <span className="font-mono text-xs">{field.target_column}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setEditingFieldId(field.id)}
                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    title="Düzenle"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(field.id)}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Sil"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Summary */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm">
        <div className="flex items-start gap-2">
          <FormInput className="w-5 h-5 text-blue-600 mt-0.5" />
          <div>
            <p className="font-medium text-blue-900">
              Toplam {fields.length} alan tanımlı
            </p>
            <p className="text-blue-700 mt-1">
              Bu alanlar dialog'larda tekrar kullanılabilir. Aynı alan birden fazla dialog'da kullanılabilir.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
