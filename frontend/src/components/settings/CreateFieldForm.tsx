/**
 * Create Field Form Component
 * Form for creating and editing reusable input fields
 */
import { useState, useEffect } from 'react';
import { X, Check, Loader2, Info, Plus, Trash2 } from 'lucide-react';
import apiClient from '@/services/api';
import FolderBrowser from '../FolderBrowser';

interface CreateFieldFormProps {
  fieldId?: number; // If provided, edit mode
  onClose: () => void;
}

interface Table {
  id: number;
  table_name: string;
  display_name: string;
  actual_db_table: string;
  is_shared: boolean;
}

interface Dialog {
  id: number;
  dialog_name: string;
  title: string;
}

interface Column {
  column_name: string;
  display_name: string;
}

interface Field {
  id: number;
  field_name: string;
  display_name: string;
}

export default function CreateFieldForm({ fieldId, onClose }: CreateFieldFormProps) {
  const [loading, setLoading] = useState(false);
  const [fetchingField, setFetchingField] = useState(false);
  const [tables, setTables] = useState<Table[]>([]);
  const [columns, setColumns] = useState<Column[]>([]);
  const [fields, setFields] = useState<Field[]>([]);
  const [showFolderBrowser, setShowFolderBrowser] = useState(false);

  const [formData, setFormData] = useState({
    field_name: '',
    display_name: '',
    description: '',
    field_type: 'text',
    table: '',
    target_column: '',
    is_required: false,
    validation_regex: '',
    default_value: '',
    min_length: '',
    max_length: '',
    min_value: '',
    max_value: '',
    placeholder: '',
    help_text: '',
    input_width: 'full',
    order: 0,
    options: [] as Array<{ value: string; label: string }>,
    options_text: '', // Comma-separated text for select_int and select_str
    is_active: true,
    pdf_storage_path: '',
    pdf_filename_fields: [] as string[],
  });

  useEffect(() => {
    fetchTables();
    if (fieldId) {
      fetchFieldData(fieldId);
    }
  }, [fieldId]);

  // Fetch columns when table changes
  useEffect(() => {
    if (formData.table) {
      fetchTableColumns(formData.table);
      fetchTableFields(formData.table);
    } else {
      setColumns([]);
      setFields([]);
    }
  }, [formData.table]);

  const fetchTables = async () => {
    try {
      // @ts-ignore
      const tablesRes = await apiClient.get('/metadata/tables/');
      setTables(tablesRes.data);
    } catch (err) {
      console.error('Failed to fetch tables:', err);
    }
  };

  const fetchTableColumns = async (tableId: string) => {
    try {
      // @ts-ignore
      const response = await apiClient.get(`/metadata/columns/?table=${tableId}`);
      const columnsData = response.data;
      if (Array.isArray(columnsData)) {
        setColumns(columnsData);
      }
    } catch (err) {
      console.error('Failed to fetch columns:', err);
      setColumns([]);
    }
  };

  const fetchTableFields = async (tableId: string) => {
    try {
      // @ts-ignore
      const response = await apiClient.get(`/metadata/fields/?table=${tableId}`);
      const fieldsData = response.data;
      if (Array.isArray(fieldsData)) {
        setFields(fieldsData);
      }
    } catch (err) {
      console.error('Failed to fetch fields:', err);
      setFields([]);
    }
  };

  const fetchFieldData = async (id: number) => {
    try {
      setFetchingField(true);
      // @ts-ignore
      const response = await apiClient.get(`/metadata/fields/${id}/`);
      const data = response.data;

      // Convert options array to comma-separated text for select_int and select_str
      let optionsText = '';
      if (data.options && Array.isArray(data.options) && data.options.length > 0) {
        optionsText = data.options.join(', ');
      }

      setFormData({
        field_name: data.field_name || '',
        display_name: data.display_name || '',
        description: data.description || '',
        field_type: data.field_type || 'text',
        table: data.table?.toString() || '',
        target_column: data.target_column || '',
        is_required: data.is_required || false,
        validation_regex: data.validation_regex || '',
        default_value: data.default_value || '',
        min_length: data.min_length?.toString() || '',
        max_length: data.max_length?.toString() || '',
        min_value: data.min_value?.toString() || '',
        max_value: data.max_value?.toString() || '',
        placeholder: data.placeholder || '',
        help_text: data.help_text || '',
        input_width: data.input_width || 'full',
        order: data.order || 0,
        options: data.options || [],
        options_text: optionsText,
        is_active: data.is_active !== false,
        pdf_storage_path: data.pdf_storage_path || '',
        pdf_filename_fields: data.pdf_filename_fields || [],
      });
    } catch (error) {
      console.error('Failed to fetch field:', error);
      alert('Alan yüklenirken hata oluştu');
    } finally {
      setFetchingField(false);
    }
  };

  // Auto-generate field_name from display_name
  const handleDisplayNameChange = (displayName: string) => {
    setFormData({ ...formData, display_name: displayName });

    // Only auto-fill if field_name is empty or hasn't been manually edited
    if (!fieldId || formData.field_name === '') {
      const generatedFieldName = displayName
        .toLowerCase()
        .replace(/ğ/g, 'g')
        .replace(/ü/g, 'u')
        .replace(/ş/g, 's')
        .replace(/ı/g, 'i')
        .replace(/ö/g, 'o')
        .replace(/ç/g, 'c')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
      setFormData(prev => ({ ...prev, display_name: displayName, field_name: generatedFieldName }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const cleanData: any = { ...formData };

      // Clean up empty values
      if (!cleanData.table) cleanData.table = null;
      if (!cleanData.target_column) cleanData.target_column = null;
      if (!cleanData.validation_regex) cleanData.validation_regex = null;
      if (!cleanData.default_value) cleanData.default_value = null;
      if (!cleanData.min_length) cleanData.min_length = null;
      if (!cleanData.max_length) cleanData.max_length = null;
      if (!cleanData.min_value) cleanData.min_value = null;
      if (!cleanData.max_value) cleanData.max_value = null;
      if (!cleanData.placeholder) cleanData.placeholder = '';
      if (!cleanData.help_text) cleanData.help_text = '';

      // Clean up PDF fields if not file type
      if (cleanData.field_type !== 'file') {
        cleanData.pdf_storage_path = null;
        cleanData.pdf_filename_fields = null;
      } else {
        if (!cleanData.pdf_storage_path) cleanData.pdf_storage_path = null;
        if (!cleanData.pdf_filename_fields || cleanData.pdf_filename_fields.length === 0) {
          cleanData.pdf_filename_fields = null;
        }
      }

      // Handle options for select_int and select_str
      if (cleanData.field_type === 'select_int' || cleanData.field_type === 'select_str') {
        if (cleanData.options_text && cleanData.options_text.trim()) {
          // Parse comma-separated values
          const values = cleanData.options_text
            .split(',')
            .map((v: string) => v.trim())
            .filter((v: string) => v !== '');

          if (cleanData.field_type === 'select_int') {
            // Convert to integers for select_int
            cleanData.options = values.map((v: string) => parseInt(v, 10)).filter((v: number) => !isNaN(v));
          } else {
            // Keep as strings for select_str
            cleanData.options = values;
          }
        } else {
          cleanData.options = [];
        }
      }
      // Clean up options if not select/multiselect/radio/checkbox
      else if (!['select', 'multiselect', 'radio', 'checkbox'].includes(cleanData.field_type)) {
        cleanData.options = null;
      }

      // Remove options_text as it's only for UI
      delete cleanData.options_text;

      // @ts-ignore
      if (fieldId) {
        await apiClient.put(`/metadata/fields/${fieldId}/`, cleanData);
      } else {
        await apiClient.post('/metadata/fields/', cleanData);
      }

      alert(fieldId ? '✅ Alan başarıyla güncellendi!' : '✅ Alan başarıyla oluşturuldu!');
      onClose();
    } catch (error: any) {
      console.error('Error:', error);

      // Extract detailed error message from backend response
      let errorMessage = 'Bir hata oluştu.';
      if (error?.response?.data) {
        const errorData = error.response.data;

        // Check for field-specific validation errors
        if (typeof errorData === 'object') {
          const fieldErrors = [];
          for (const [field, messages] of Object.entries(errorData)) {
            if (Array.isArray(messages)) {
              fieldErrors.push(`${field}: ${messages.join(', ')}`);
            } else if (typeof messages === 'string') {
              fieldErrors.push(`${field}: ${messages}`);
            }
          }
          if (fieldErrors.length > 0) {
            errorMessage = fieldErrors.join('\n');
          }
        } else if (typeof errorData === 'string') {
          errorMessage = errorData;
        }
      }

      alert('❌ Hata:\n' + errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const addOption = () => {
    setFormData({
      ...formData,
      options: [...formData.options, { value: '', label: '' }],
    });
  };

  const removeOption = (index: number) => {
    setFormData({
      ...formData,
      options: formData.options.filter((_, i) => i !== index),
    });
  };

  const updateOption = (index: number, field: 'value' | 'label', value: string) => {
    const newOptions = [...formData.options];
    newOptions[index][field] = value;
    setFormData({ ...formData, options: newOptions });
  };

  if (fetchingField) {
    return (
      <div className="bg-gray-50 rounded-lg p-6">
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          <span className="ml-3 text-gray-600">Alan yükleniyor...</span>
        </div>
      </div>
    );
  }

  const needsOptions = ['select', 'multiselect', 'radio', 'checkbox'].includes(formData.field_type);

  return (
    <div className="bg-gray-50 rounded-lg p-6 max-h-[80vh] overflow-y-auto">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold">
          {fieldId ? 'Alan Güncelle' : 'Yeni Alan Ekle'}
        </h3>
        <button
          onClick={onClose}
          className="p-2 hover:bg-gray-200 rounded-lg transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* SECTION: Basic Info */}
        <div className="bg-white rounded-lg p-4 space-y-4">
          <h4 className="font-medium text-gray-900 flex items-center gap-2">
            <Info className="w-4 h-4" />
            Temel Bilgiler
          </h4>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Alan Adı <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="customer_name"
                value={formData.field_name}
                onChange={(e) => setFormData({ ...formData, field_name: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-gray-500 mt-1">Benzersiz ID (boşluksuz, küçük harf)</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Görünen Ad <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="Müşteri Adı"
                value={formData.display_name}
                onChange={(e) => handleDisplayNameChange(e.target.value)}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Açıklama
            </label>
            <textarea
              placeholder="Bu alanın ne için kullanıldığını açıklayın..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={2}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* SECTION: Field Type */}
        <div className="bg-white rounded-lg p-4 space-y-4">
          <h4 className="font-medium text-gray-900">Alan Tipi</h4>

          <div>
            <select
              value={formData.field_type}
              onChange={(e) => setFormData({ ...formData, field_type: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="text">Metin</option>
              <option value="textarea">Çok Satırlı Metin</option>
              <option value="number">Sayı</option>
              <option value="email">E-posta</option>
              <option value="password">Şifre</option>
              <option value="date">Tarih</option>
              <option value="datetime">Tarih/Saat</option>
              <option value="select">Seçim Listesi</option>
              <option value="select_int">Seçim Listesi (Sayı)</option>
              <option value="select_str">Seçim Listesi (Metin)</option>
              <option value="multiselect">Çoklu Seçim</option>
              <option value="checkbox">Onay Kutusu</option>
              <option value="radio">Radyo Buton</option>
              <option value="file">Dosya</option>
              <option value="color">Renk</option>
            </select>
          </div>

          {/* Options Input - Show for select types */}
          {(formData.field_type === 'select' ||
            formData.field_type === 'select_int' ||
            formData.field_type === 'select_str' ||
            formData.field_type === 'multiselect' ||
            formData.field_type === 'radio') && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Seçenekler
              </label>
              <input
                type="text"
                value={formData.options_text || ''}
                onChange={(e) => setFormData({ ...formData, options_text: e.target.value })}
                placeholder="Değer1, Değer2, Değer3"
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-gray-500 mt-1">
                {formData.field_type === 'select_int'
                  ? 'Virgülle ayırarak sayıları girin (örn: 1, 2, 3, 4, 5)'
                  : 'Virgülle ayırarak seçenekleri girin (örn: Evet, Hayır, Belki)'}
              </p>
            </div>
          )}
        </div>

        {/* SECTION: Relationships */}
        <div className="bg-white rounded-lg p-4 space-y-4">
          <h4 className="font-medium text-gray-900">İlişkiler</h4>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tablo
              </label>
              <select
                value={formData.table}
                onChange={(e) => setFormData({ ...formData, table: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Seçin (opsiyonel)...</option>
                {tables.map((table) => (
                  <option key={table.id} value={table.id}>
                    {table.display_name} ({table.actual_db_table}){table.is_shared ? ' 🔗' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Hedef Kolon
              </label>
              <select
                value={formData.target_column}
                onChange={(e) => setFormData({ ...formData, target_column: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                disabled={!formData.table}
              >
                <option value="">
                  {formData.table ? 'Seçin (opsiyonel)...' : 'Önce tablo seçin...'}
                </option>
                {columns?.map((col) => (
                  <option key={col.column_name} value={col.column_name}>
                    {col.display_name} ({col.column_name})
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-500 mt-1">
                {formData.table
                  ? 'Bu alanın veri göndereceği kolon'
                  : 'Kolon seçmek için önce bir tablo seçin'}
              </p>
            </div>
          </div>
        </div>

        {/* SECTION: Validation */}
        <div className="bg-white rounded-lg p-4 space-y-4">
          <h4 className="font-medium text-gray-900">Validasyon</h4>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="is_required"
              checked={formData.is_required}
              onChange={(e) => setFormData({ ...formData, is_required: e.target.checked })}
              className="rounded"
            />
            <label htmlFor="is_required" className="text-sm font-medium text-gray-700">
              Zorunlu Alan
            </label>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Min Uzunluk
              </label>
              <input
                type="number"
                min="0"
                value={formData.min_length}
                onChange={(e) => setFormData({ ...formData, min_length: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Max Uzunluk
              </label>
              <input
                type="number"
                min="0"
                value={formData.max_length}
                onChange={(e) => setFormData({ ...formData, max_length: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Min Değer
              </label>
              <input
                type="number"
                step="any"
                value={formData.min_value}
                onChange={(e) => setFormData({ ...formData, min_value: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Max Değer
              </label>
              <input
                type="number"
                step="any"
                value={formData.max_value}
                onChange={(e) => setFormData({ ...formData, max_value: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Varsayılan Değer
            </label>
            <input
              type="text"
              value={formData.default_value}
              onChange={(e) => setFormData({ ...formData, default_value: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* SECTION: UI Configuration */}
        <div className="bg-white rounded-lg p-4 space-y-4">
          <h4 className="font-medium text-gray-900">Görünüm</h4>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Placeholder
              </label>
              <input
                type="text"
                placeholder="Örn: Adınızı giriniz..."
                value={formData.placeholder}
                onChange={(e) => setFormData({ ...formData, placeholder: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Genişlik
              </label>
              <select
                value={formData.input_width}
                onChange={(e) => setFormData({ ...formData, input_width: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="full">Tam Genişlik</option>
                <option value="half">Yarım</option>
                <option value="third">Üçte Bir</option>
                <option value="quarter">Çeyrek</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Sıra
              </label>
              <input
                type="number"
                min="0"
                value={formData.order}
                onChange={(e) => setFormData({ ...formData, order: parseInt(e.target.value) })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Yardım Metni
            </label>
            <input
              type="text"
              placeholder="Alan altında gösterilecek yardım metni"
              value={formData.help_text}
              onChange={(e) => setFormData({ ...formData, help_text: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* SECTION: PDF Configuration (for file type) */}
        {formData.field_type === 'file' && (
          <div className="bg-white rounded-lg p-4 space-y-4">
            <h4 className="font-medium text-gray-900">PDF Yapılandırması</h4>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                PDF Klasör Yolu <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="/home/user/project/pdfs/"
                  value={formData.pdf_storage_path}
                  onChange={(e) => setFormData({ ...formData, pdf_storage_path: e.target.value })}
                  className="flex-1 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  required={formData.field_type === 'file'}
                />
                <button
                  type="button"
                  onClick={() => setShowFolderBrowser(true)}
                  className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                  title="Klasör gözat"
                >
                  📁 Gözat
                </button>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                PDF dosyalarının saklanacağı klasör yolu. Mutlak yol kullanın (örn: /home/user/pdfs/)
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Dosya Adı İçin Kullanılacak Alanlar
              </label>
              <div className="space-y-2 max-h-60 overflow-y-auto border rounded-lg p-3 bg-gray-50">
                {fields.length === 0 ? (
                  <p className="text-sm text-gray-500 italic">
                    {formData.table
                      ? 'Bu tabloda henüz alan tanımlanmamış.'
                      : 'Alan seçmek için önce bir tablo seçin.'}
                  </p>
                ) : (
                  fields.map((field) => (
                    <label key={field.id} className="flex items-center gap-2 p-2 hover:bg-gray-100 rounded cursor-pointer bg-white">
                      <input
                        type="checkbox"
                        checked={formData.pdf_filename_fields.includes(field.field_name)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setFormData({
                              ...formData,
                              pdf_filename_fields: [...formData.pdf_filename_fields, field.field_name],
                            });
                          } else {
                            setFormData({
                              ...formData,
                              pdf_filename_fields: formData.pdf_filename_fields.filter(
                                (f) => f !== field.field_name
                              ),
                            });
                          }
                        }}
                        className="rounded"
                      />
                      <span className="text-sm">
                        {field.display_name} <span className="text-gray-500">({field.field_name})</span>
                      </span>
                    </label>
                  ))
                )}
              </div>
            </div>

            {/* Filename Preview */}
            <div className="bg-blue-50 border-2 border-blue-200 rounded-lg p-4">
              <h5 className="text-sm font-semibold text-blue-900 mb-2">📄 Dosya Adı Önizlemesi</h5>
              <div className="bg-white rounded px-3 py-2 font-mono text-sm border border-blue-300">
                {formData.pdf_filename_fields.length > 0 ? (
                  <>
                    <span className="text-blue-600 font-bold">{'<kayıt_id>'}</span>
                    {formData.pdf_filename_fields.map((fieldName, index) => {
                      const field = fields.find(f => f.field_name === fieldName);
                      return (
                        <span key={index}>
                          <span className="text-green-600 font-bold">{'<'}{field?.display_name || fieldName}{'>'}</span>
                        </span>
                      );
                    })}
                    <span className="text-gray-600">.pdf</span>
                  </>
                ) : (
                  <span className="text-gray-400 italic">Dosya adı alanları seçilmedi</span>
                )}
              </div>
              <p className="text-xs text-blue-700 mt-2">
                <strong>Örnek:</strong> Kayıt ID: 123, Plaka: 34ABC456, Tarih: 2024-01-15
                → <code className="bg-white px-2 py-0.5 rounded">123<strong>34ABC456</strong><strong>20240115</strong>.pdf</code>
              </p>
            </div>
          </div>
        )}

        {/* SECTION: Options (for select/multiselect/radio/checkbox) */}
        {needsOptions && (
          <div className="bg-white rounded-lg p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-gray-900">Seçenekler</h4>
              <button
                type="button"
                onClick={addOption}
                className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                Seçenek Ekle
              </button>
            </div>

            {formData.options.length === 0 ? (
              <p className="text-sm text-gray-500 italic">
                Henüz seçenek eklenmemiş. "Seçenek Ekle" butonunu kullanın.
              </p>
            ) : (
              <div className="space-y-2">
                {formData.options.map((option, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Değer (value)"
                      value={option.value}
                      onChange={(e) => updateOption(index, 'value', e.target.value)}
                      className="flex-1 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                    <input
                      type="text"
                      placeholder="Etiket (label)"
                      value={option.label}
                      onChange={(e) => updateOption(index, 'label', e.target.value)}
                      className="flex-1 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => removeOption(index)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Submit Buttons */}
        <div className="flex gap-3 pt-4 border-t">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            İptal
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                {fieldId ? 'Güncelleniyor...' : 'Oluşturuluyor...'}
              </>
            ) : (
              <>
                <Check className="w-5 h-5" />
                {fieldId ? 'Güncelle' : 'Oluştur'}
              </>
            )}
          </button>
        </div>
      </form>

      {/* Folder Browser Modal */}
      <FolderBrowser
        isOpen={showFolderBrowser}
        onClose={() => setShowFolderBrowser(false)}
        onSelect={(path) => {
          setFormData({ ...formData, pdf_storage_path: path });
          setShowFolderBrowser(false);
        }}
        initialPath={formData.pdf_storage_path}
      />
    </div>
  );
}
