/**
 * Create Relationship Modal Component
 * Form for creating new table relationships
 */
import { useState, useEffect } from 'react';
import { X, Save, Loader2, AlertCircle, ArrowRight, ArrowRightLeft, Info } from 'lucide-react';

interface Table {
  id: number;
  table_name: string;
  display_name: string;
  is_parent?: boolean;
  is_child?: boolean;
}

interface Column {
  id: number;
  column_name: string;
  display_name: string;
  data_type: string;
}

interface CreateRelationshipModalProps {
  onClose: () => void;
  onSuccess: () => void;
  editId?: number;
}

export default function CreateRelationshipModal({ onClose, onSuccess, editId }: CreateRelationshipModalProps) {
  const [loading, setLoading] = useState(false);
  const [fetchingData, setFetchingData] = useState(false);
  const [tables, setTables] = useState<Table[]>([]);
  const [sourceColumns, setSourceColumns] = useState<Column[]>([]);
  const [targetColumns, setTargetColumns] = useState<Column[]>([]);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    relationship_type: 'one_to_many',
    source_table: '',
    source_column: 'id',
    target_table: '',
    target_column: '',
    on_delete: 'CASCADE',
    is_active: true,
    apply_immediately: false,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    fetchTables();
    if (editId) {
      fetchRelationship(editId);
    }
  }, [editId]);

  // Fetch source columns when source table changes
  useEffect(() => {
    if (formData.source_table) {
      fetchColumns(parseInt(formData.source_table), 'source');
    }
  }, [formData.source_table]);

  // Fetch target columns when target table changes
  useEffect(() => {
    if (formData.target_table) {
      fetchColumns(parseInt(formData.target_table), 'target');
    }
  }, [formData.target_table]);

  const fetchTables = async () => {
    try {
      const response = await fetch('/api/metadata/tables/');
      if (response.ok) {
        const data = await response.json();
        setTables(data);
      }
    } catch (error) {
      console.error('Error fetching tables:', error);
    }
  };

  const fetchColumns = async (tableId: number, type: 'source' | 'target') => {
    try {
      setFetchingData(true);
      const response = await fetch(`/api/metadata/tables/${tableId}/`);
      if (response.ok) {
        const data = await response.json();
        const columns = data.columns || [];

        if (type === 'source') {
          setSourceColumns(columns);
        } else {
          setTargetColumns(columns);
        }
      }
    } catch (error) {
      console.error('Error fetching columns:', error);
    } finally {
      setFetchingData(false);
    }
  };

  const fetchRelationship = async (id: number) => {
    try {
      setLoading(true);
      const response = await fetch(`/api/metadata/table-relationships/${id}/`);
      if (response.ok) {
        const data = await response.json();
        setFormData({
          name: data.name,
          description: data.description,
          relationship_type: data.relationship_type,
          source_table: data.source_table.toString(),
          source_column: data.source_column,
          target_table: data.target_table.toString(),
          target_column: data.target_column,
          on_delete: data.on_delete,
          is_active: data.is_active,
          apply_immediately: false,
        });
      }
    } catch (error) {
      console.error('Error fetching relationship:', error);
    } finally {
      setLoading(false);
    }
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.name.trim()) {
      newErrors.name = 'İlişki adı gerekli';
    }

    if (!formData.source_table) {
      newErrors.source_table = 'Kaynak tablo seçilmeli';
    }

    if (!formData.target_table) {
      newErrors.target_table = 'Hedef tablo seçilmeli';
    }

    if (formData.source_table === formData.target_table) {
      newErrors.target_table = 'Kaynak ve hedef tablo aynı olamaz';
    }

    if (!formData.source_column) {
      newErrors.source_column = 'Kaynak kolon seçilmeli';
    }

    if (formData.relationship_type === 'one_to_many' && !formData.target_column) {
      newErrors.target_column = 'Hedef kolon gerekli';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      setLoading(true);

      const url = editId
        ? `/api/metadata/table-relationships/${editId}/`
        : '/api/metadata/table-relationships/';
      const method = editId ? 'PUT' : 'POST';

      // Prepare data
      const submitData = {
        name: formData.name,
        description: formData.description,
        relationship_type: formData.relationship_type,
        source_table: parseInt(formData.source_table),
        source_column: formData.source_column,
        target_table: parseInt(formData.target_table),
        target_column: formData.target_column,
        on_delete: formData.on_delete,
        is_active: formData.is_active,
      };

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(submitData),
      });

      const data = await response.json();

      if (response.ok) {
        // If apply immediately is checked, apply to database
        if (formData.apply_immediately && !editId) {
          await applyRelationship(data.id);
        }

        alert(editId ? '✅ İlişki güncellendi!' : '✅ İlişki oluşturuldu!');
        onSuccess();
        onClose();
      } else {
        // Show validation errors from backend
        if (data.errors) {
          setErrors(data.errors);
        } else {
          alert(`❌ Hata: ${data.message || JSON.stringify(data)}`);
        }
      }
    } catch (error) {
      console.error('Error saving relationship:', error);
      alert('❌ Bağlantı hatası');
    } finally {
      setLoading(false);
    }
  };

  const applyRelationship = async (relationshipId: number) => {
    try {
      const response = await fetch(`/api/metadata/table-relationships/${relationshipId}/apply/`, {
        method: 'POST',
      });

      const data = await response.json();

      if (!response.ok) {
        alert(`⚠️ İlişki oluşturuldu ama veritabanına uygulanamadı: ${data.message}`);
      }
    } catch (error) {
      console.error('Error applying relationship:', error);
    }
  };

  const getSourceTableName = () => {
    const table = tables.find(t => t.id === parseInt(formData.source_table));
    return table?.display_name || '';
  };

  const getTargetTableName = () => {
    const table = tables.find(t => t.id === parseInt(formData.target_table));
    return table?.display_name || '';
  };

  const targetColumnExists = targetColumns.some(col => col.column_name === formData.target_column);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-800">
            {editId ? 'İlişkiyi Düzenle' : 'Yeni İlişki Oluştur'}
          </h3>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Basic Info */}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                İlişki Adı <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="örn: Müşteri Siparişleri"
                className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                  errors.name ? 'border-red-500' : 'border-gray-300'
                }`}
              />
              {errors.name && (
                <p className="text-xs text-red-600 mt-1">{errors.name}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Açıklama
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="İlişkinin açıklaması (opsiyonel)"
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Relationship Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              İlişki Tipi <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className={`relative flex items-center gap-3 p-4 border-2 rounded-lg cursor-pointer transition-all ${
                formData.relationship_type === 'one_to_many'
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-300 hover:border-gray-400'
              }`}>
                <input
                  type="radio"
                  value="one_to_many"
                  checked={formData.relationship_type === 'one_to_many'}
                  onChange={(e) => setFormData({ ...formData, relationship_type: e.target.value })}
                  className="w-4 h-4 text-blue-600"
                />
                <div className="flex-1">
                  <div className="flex items-center gap-2 font-medium text-gray-800">
                    <ArrowRight className="w-4 h-4" />
                    One-to-Many (1:N)
                  </div>
                  <div className="text-xs text-gray-600 mt-1">
                    Bir kayıt birçok kayıtla ilişkili
                  </div>
                </div>
              </label>

              <label className={`relative flex items-center gap-3 p-4 border-2 rounded-lg cursor-pointer transition-all ${
                formData.relationship_type === 'many_to_many'
                  ? 'border-purple-500 bg-purple-50'
                  : 'border-gray-300 hover:border-gray-400'
              }`}>
                <input
                  type="radio"
                  value="many_to_many"
                  checked={formData.relationship_type === 'many_to_many'}
                  onChange={(e) => setFormData({ ...formData, relationship_type: e.target.value })}
                  className="w-4 h-4 text-purple-600"
                />
                <div className="flex-1">
                  <div className="flex items-center gap-2 font-medium text-gray-800">
                    <ArrowRightLeft className="w-4 h-4" />
                    Many-to-Many (M:N)
                  </div>
                  <div className="text-xs text-gray-600 mt-1">
                    Birçok-birçok ilişki (junction table)
                  </div>
                </div>
              </label>
            </div>
          </div>

          {/* Source Table (Parent/One side) */}
          <div className="border-2 border-blue-100 rounded-lg p-4 bg-blue-50">
            <h4 className="font-medium text-gray-800 mb-3 flex items-center gap-2">
              Kaynak Tablo (Parent / One)
            </h4>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tablo <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.source_table}
                  onChange={(e) => setFormData({ ...formData, source_table: e.target.value, source_column: 'id' })}
                  className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                    errors.source_table ? 'border-red-500' : 'border-gray-300'
                  }`}
                >
                  <option value="">Seçiniz</option>
                  {tables.map((table) => (
                    <option key={table.id} value={table.id}>
                      {table.display_name}
                    </option>
                  ))}
                </select>
                {errors.source_table && (
                  <p className="text-xs text-red-600 mt-1">{errors.source_table}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Kolon <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.source_column}
                  onChange={(e) => setFormData({ ...formData, source_column: e.target.value })}
                  disabled={!formData.source_table}
                  className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                    errors.source_column ? 'border-red-500' : 'border-gray-300'
                  } disabled:bg-gray-100`}
                >
                  {sourceColumns.length === 0 ? (
                    <option value="">Önce tablo seçin</option>
                  ) : (
                    sourceColumns.map((col) => (
                      <option key={col.id} value={col.column_name}>
                        {col.column_name} ({col.data_type})
                      </option>
                    ))
                  )}
                </select>
                {errors.source_column && (
                  <p className="text-xs text-red-600 mt-1">{errors.source_column}</p>
                )}
              </div>
            </div>
          </div>

          {/* Target Table (Child/Many side) */}
          <div className="border-2 border-green-100 rounded-lg p-4 bg-green-50">
            <h4 className="font-medium text-gray-800 mb-3 flex items-center gap-2">
              Hedef Tablo (Child / Many)
            </h4>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tablo <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.target_table}
                  onChange={(e) => setFormData({ ...formData, target_table: e.target.value, target_column: '' })}
                  className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                    errors.target_table ? 'border-red-500' : 'border-gray-300'
                  }`}
                >
                  <option value="">Seçiniz</option>
                  {tables.map((table) => (
                    <option key={table.id} value={table.id}>
                      {table.display_name}
                    </option>
                  ))}
                </select>
                {errors.target_table && (
                  <p className="text-xs text-red-600 mt-1">{errors.target_table}</p>
                )}
              </div>

              {formData.relationship_type === 'one_to_many' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Kolon (Foreign Key) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.target_column}
                    onChange={(e) => setFormData({ ...formData, target_column: e.target.value })}
                    placeholder="örn: customer_id"
                    disabled={!formData.target_table}
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                      errors.target_column ? 'border-red-500' : 'border-gray-300'
                    } disabled:bg-gray-100`}
                  />
                  {!targetColumnExists && formData.target_column && (
                    <div className="flex items-start gap-1 mt-1 text-xs text-orange-600">
                      <AlertCircle className="w-3 h-3 mt-0.5 flex-shrink-0" />
                      <span>Bu kolon henüz yok. Otomatik oluşturulacak.</span>
                    </div>
                  )}
                  {errors.target_column && (
                    <p className="text-xs text-red-600 mt-1">{errors.target_column}</p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Relationship Preview */}
          {formData.source_table && formData.target_table && (
            <div className="bg-gray-50 border-2 border-gray-200 rounded-lg p-4">
              <div className="text-sm font-medium text-gray-700 mb-2">İlişki Önizleme:</div>
              <div className="flex items-center gap-3 text-sm">
                <div className="px-3 py-2 bg-blue-100 text-blue-800 rounded font-medium">
                  {getSourceTableName()}.{formData.source_column}
                </div>
                {formData.relationship_type === 'one_to_many' ? (
                  <ArrowRight className="w-5 h-5 text-gray-600" />
                ) : (
                  <ArrowRightLeft className="w-5 h-5 text-gray-600" />
                )}
                <div className="px-3 py-2 bg-green-100 text-green-800 rounded font-medium">
                  {getTargetTableName()}{formData.relationship_type === 'one_to_many' && `.${formData.target_column}`}
                </div>
              </div>
            </div>
          )}

          {/* ON DELETE Behavior (only for 1:N) */}
          {formData.relationship_type === 'one_to_many' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Silme Davranışı (ON DELETE)
              </label>
              <select
                value={formData.on_delete}
                onChange={(e) => setFormData({ ...formData, on_delete: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="CASCADE">CASCADE - İlişkili kayıtları otomatik sil</option>
                <option value="SET_NULL">SET NULL - Foreign key'i temizle</option>
                <option value="PROTECT">PROTECT - Silmeyi engelle</option>
                <option value="RESTRICT">RESTRICT - İlişki varsa silmeye izin verme</option>
              </select>
              {formData.on_delete === 'CASCADE' && (
                <div className="flex items-start gap-2 mt-2 p-3 bg-red-50 border border-red-200 rounded text-xs text-red-700">
                  <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <div>
                    <div className="font-medium">⚠️ Dikkat: CASCADE Seçildi</div>
                    <div>Parent kaydı silindiğinde, tüm ilişkili child kayıtları otomatik olarak silinecek!</div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Options */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.is_active}
                onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                className="w-4 h-4 text-blue-600 rounded"
              />
              <span className="text-sm text-gray-700">Aktif</span>
            </label>

            {!editId && (
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.apply_immediately}
                  onChange={(e) => setFormData({ ...formData, apply_immediately: e.target.checked })}
                  className="w-4 h-4 text-blue-600 rounded"
                />
                <span className="text-sm text-gray-700">Oluşturduktan sonra hemen veritabanına uygula</span>
              </label>
            )}
          </div>

          {/* Info Box */}
          <div className="flex items-start gap-2 p-3 bg-blue-50 border border-blue-200 rounded text-xs text-blue-700">
            <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
            <div>
              <div className="font-medium">Bilgi</div>
              <div>
                İlişki önce metadata olarak kaydedilir. Veritabanına uygulamak için "Uygula" butonuna basmanız gerekir.
                {formData.apply_immediately && ' (Hemen uygula seçeneği aktif)'}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-4 border-t">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 disabled:opacity-50 transition-colors"
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={loading || fetchingData}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-400 transition-colors"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Kaydediliyor...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  {editId ? 'Güncelle' : 'Oluştur'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
