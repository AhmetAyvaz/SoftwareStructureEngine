/**
 * Create Column Form Component
 * Form for adding columns to tables
 */
import { useState, useEffect } from 'react';
import { X, Check, Loader2, Plus, Trash2 } from 'lucide-react';

interface CreateColumnFormProps {
  onClose: () => void;
  columnId?: number; // If provided, edit mode
}

interface Table {
  id: number;
  table_name: string;
  display_name: string;
  actual_db_table: string;
  is_shared: boolean;
  is_parent?: boolean;
  is_child?: boolean;
}

interface Button {
  id: number;
  button_name: string;
  display_name: string;
  table: number;
}

interface StatusOption {
  label: string;
  color: string;
  blink: boolean;
}

export default function CreateColumnForm({ onClose, columnId }: CreateColumnFormProps) {
  const [loading, setLoading] = useState(false);
  const [fetchingColumn, setFetchingColumn] = useState(false);
  const [tables, setTables] = useState<Table[]>([]);
  const [dialogs, setDialogs] = useState<Array<{id: number, dialog_name: string, integration_id: string}>>([]);
  const [buttons, setButtons] = useState<Button[]>([]);
  const [statusOptions, setStatusOptions] = useState<StatusOption[]>([]);
  const [tableColumns, setTableColumns] = useState<Array<{
    id: number;
    column_name: string;
    display_name: string;
    data_type: string;
  }>>([]);

  // Child table overrides
  const [childTables, setChildTables] = useState<any[]>([]);
  const [childOverrides, setChildOverrides] = useState<Record<number, {
    is_visible_in_table: boolean;
    is_visible_in_form: boolean;
    is_editable: boolean;
  }>>({});
  const [formData, setFormData] = useState({
    table: '',
    column_name: '',
    display_name: '',
    data_type: 'string',
    input_type: 'text',
    is_visible_in_table: true,
    is_visible_in_form: true,
    is_sortable: true,
    is_filterable: true,
    is_required: false,
    is_unique: false,
    max_length: '',
    min_value: '',
    max_value: '',
    validation_regex: '',
    default_value: '',
    order: 0,
    // Integration fields
    data_source: 'manual',
    source_function: '',
    field_mapping: null as Record<string, string> | null,
    refresh_interval: '',
    // Dropdown/Status fields
    is_dropdown: false,
    dropdown_options: '',
    is_status_column: false,
    // Calculation Column fields
    is_calculation_column: false,
    calculation_formula: [] as Array<{ column: string; operator?: string }>,
    // Auto Timestamp format
    timestamp_format: '%d/%m/%Y %H:%M:%S',
    auto_timestamp_on_button: false,
    auto_timestamp_button: '',
  });

  useEffect(() => {
    // Fetch tables, dialogs, and buttons
    Promise.all([
      fetch('/api/metadata/tables/').then((res) => res.json()),
      fetch('/api/metadata/dialogs/').then((res) => res.json()),
      fetch('/api/metadata/buttons/').then((res) => res.json()),
    ])
      .then(([tablesData, dialogsData, buttonsData]) => {
        setTables(tablesData);
        setDialogs(dialogsData);
        setButtons(buttonsData);
      })
      .catch((err) => console.error('Failed to fetch data:', err));

    // Fetch column data if editing
    if (columnId) {
      fetchColumnData(columnId);
    }
  }, [columnId]);

  // Fetch child tables when table is selected
  useEffect(() => {
    const fetchChildTables = async () => {
      if (formData.table && tables.length > 0) {
        const selectedTable = tables.find(t => t.id.toString() === formData.table);
        if (selectedTable?.is_parent) {
          try {
            // Fetch child tables that reference this parent
            const response = await fetch(`/api/metadata/tables/?parent_table=${selectedTable.id}`);
            const children = await response.json();
            setChildTables(children);

            // If editing a column, fetch existing overrides
            if (columnId) {
              const overridesResponse = await fetch(`/api/metadata/column-overrides/?column=${columnId}`);
              const overrides = await overridesResponse.json();

              // Build overrides map
              const overridesMap: Record<number, any> = {};
              overrides.forEach((override: any) => {
                overridesMap[override.table] = {
                  is_visible_in_table: override.is_visible_in_table ?? true,
                  is_visible_in_form: override.is_visible_in_form ?? true,
                  is_editable: override.is_editable ?? true,
                };
              });
              setChildOverrides(overridesMap);
            } else {
              // Default: all editable
              const defaultOverrides: Record<number, any> = {};
              children.forEach((child: any) => {
                defaultOverrides[child.id] = {
                  is_visible_in_table: true,
                  is_visible_in_form: true,
                  is_editable: true,
                };
              });
              setChildOverrides(defaultOverrides);
            }
          } catch (err) {
            console.error('Failed to fetch child tables:', err);
          }
        } else {
          setChildTables([]);
          setChildOverrides({});
        }
      }
    };

    fetchChildTables();
  }, [formData.table, tables, columnId]);

  // Fetch table columns for calculation formula dropdown
  useEffect(() => {
    const fetchTableColumns = async () => {
      if (formData.table) {
        try {
          const response = await fetch(`/api/metadata/columns/?table=${formData.table}`);
          const columns = await response.json();
          setTableColumns(columns);
        } catch (err) {
          console.error('Failed to fetch table columns:', err);
        }
      } else {
        setTableColumns([]);
      }
    };

    fetchTableColumns();
  }, [formData.table]);

  // Preset colors for status badges
  const presetColors = [
    { name: 'Sarı', value: '#FEF3C7' },
    { name: 'Turuncu', value: '#FED7AA' },
    { name: 'Kırmızı', value: '#FECACA' },
    { name: 'Yeşil', value: '#D1FAE5' },
    { name: 'Mavi', value: '#DBEAFE' },
    { name: 'İndigo', value: '#E0E7FF' },
    { name: 'Mor', value: '#E9D5FF' },
    { name: 'Pembe', value: '#FCE7F3' },
    { name: 'Gri', value: '#E5E7EB' },
    { name: 'Siyah', value: '#1F2937' },
  ];

  // Helper functions for status options
  const addStatusOption = () => {
    setStatusOptions([...statusOptions, { label: '', color: '#FEF3C7', blink: false }]);
  };

  const removeStatusOption = (index: number) => {
    setStatusOptions(statusOptions.filter((_, i) => i !== index));
  };

  const updateStatusOption = (index: number, field: keyof StatusOption, value: any) => {
    const updated = [...statusOptions];
    updated[index] = { ...updated[index], [field]: value };
    setStatusOptions(updated);
  };

  const fetchColumnData = async (id: number) => {
    try {
      setFetchingColumn(true);
      const response = await fetch(`/api/metadata/columns/${id}/`);
      const data = await response.json();

      console.log('📥 Loaded column data:', data);
      console.log('   is_dropdown:', data.is_dropdown);
      console.log('   dropdown_options:', data.dropdown_options);
      console.log('   is_status_column:', data.is_status_column);

      // Populate form with existing data
      setFormData({
        table: data.table?.toString() || '',
        column_name: data.column_name || '',
        display_name: data.display_name || '',
        data_type: data.data_type || 'string',
        input_type: data.input_type || 'text',
        is_visible_in_table: data.is_visible_in_table ?? true,
        is_visible_in_form: data.is_visible_in_form ?? true,
        is_sortable: data.is_sortable ?? true,
        is_filterable: data.is_filterable ?? true,
        is_required: data.is_required || false,
        is_unique: data.is_unique || false,
        max_length: data.max_length?.toString() || '',
        min_value: data.min_value?.toString() || '',
        max_value: data.max_value?.toString() || '',
        validation_regex: data.validation_regex || '',
        default_value: data.default_value || '',
        order: data.order || 0,
        data_source: data.data_source || 'manual',
        source_function: data.source_function || '',
        field_mapping: data.field_mapping || null,
        refresh_interval: data.refresh_interval?.toString() || '',
        is_dropdown: data.is_dropdown || false,
        dropdown_options: data.dropdown_options || '',
        is_status_column: data.is_status_column || false,
        is_calculation_column: data.is_calculation_column || false,
        calculation_formula: data.calculation_formula || [],
        timestamp_format: data.timestamp_format || '%d/%m/%Y %H:%M:%S',
        auto_timestamp_on_button: data.auto_timestamp_on_button ?? false,
        auto_timestamp_button: data.auto_timestamp_button?.toString() || '',
      });

      // Populate status options if it's a status column
      if (data.is_status_column && data.status_options) {
        setStatusOptions(data.status_options);
      }
    } catch (error) {
      console.error('Failed to fetch column:', error);
      alert('Kolon yüklenirken hata oluştu');
    } finally {
      setFetchingColumn(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Validation: can only be one special type
      const specialTypes = [formData.is_dropdown, formData.is_status_column, formData.is_calculation_column].filter(Boolean);
      if (specialTypes.length > 1) {
        alert('❌ Bir sütun yalnızca bir özel tip olabilir (droplist, statü veya işlem)!');
        setLoading(false);
        return;
      }

      // Clean up empty fields
      const cleanData: any = { ...formData };
      if (!cleanData.max_length) delete cleanData.max_length;
      if (!cleanData.min_value) delete cleanData.min_value;
      if (!cleanData.max_value) delete cleanData.max_value;
      if (!cleanData.validation_regex) delete cleanData.validation_regex;
      if (!cleanData.default_value) delete cleanData.default_value;

      // Clean up integration fields
      if (cleanData.data_source === 'manual') {
        delete cleanData.source_function;
        delete cleanData.field_mapping;
        delete cleanData.refresh_interval;
      } else if (cleanData.data_source === 'auto_timestamp') {
        // Auto timestamp doesn't need source_function
        delete cleanData.source_function;
        delete cleanData.field_mapping;
        delete cleanData.refresh_interval;
      } else {
        if (!cleanData.source_function) {
          alert('❌ Veri kaynağı manuel değilse fonksiyon adı gereklidir!');
          setLoading(false);
          return;
        }
        if (!cleanData.refresh_interval) delete cleanData.refresh_interval;
      }

      // Add status_options if it's a status column
      if (cleanData.is_status_column) {
        if (statusOptions.length === 0) {
          alert('❌ Statü sütunu için en az bir statü tanımlamalısınız!');
          setLoading(false);
          return;
        }
        cleanData.status_options = statusOptions;
      } else {
        cleanData.status_options = null;
      }

      // Clean dropdown options if not dropdown
      if (!cleanData.is_dropdown) {
        cleanData.dropdown_options = '';
      }

      // Clean calculation formula if not calculation column
      if (!cleanData.is_calculation_column) {
        cleanData.calculation_formula = null;
      } else {
        // Validate calculation formula
        if (!cleanData.calculation_formula || cleanData.calculation_formula.length === 0) {
          alert('❌ İşlem kolonu için en az bir kolon seçmelisiniz!');
          setLoading(false);
          return;
        }
        // Check if all columns are selected
        const hasEmptyColumn = cleanData.calculation_formula.some((item: any) => !item.column);
        if (hasEmptyColumn) {
          alert('❌ Tüm kolonları seçmelisiniz!');
          setLoading(false);
          return;
        }
      }

      const url = columnId
        ? `/api/metadata/columns/${columnId}/`
        : '/api/metadata/columns/';

      const method = columnId ? 'PUT' : 'POST';

      // Get auth token
      const token = localStorage.getItem('auth_token');
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      console.log('💾 Saving column:', {
        url,
        method,
        is_dropdown: cleanData.is_dropdown,
        dropdown_options: cleanData.dropdown_options,
        is_status_column: cleanData.is_status_column,
      });

      const response = await fetch(url, {
        method,
        headers,
        body: JSON.stringify(cleanData),
      });

      if (response.ok) {
        const result = await response.json();
        console.log('✅ Column saved successfully:', result);
        console.log('   is_dropdown:', result.is_dropdown);
        console.log('   dropdown_options:', result.dropdown_options);

        // Save column overrides for child tables
        if (childTables.length > 0 && Object.keys(childOverrides).length > 0) {
          console.log('💾 Saving column overrides for child tables:', childOverrides);

          try {
            // Save overrides for each child table
            const overridePromises = childTables.map(async (child) => {
              const override = childOverrides[child.id];
              if (!override) return;

              const overrideData = {
                table: child.id,
                column: result.id,
                is_visible_in_table: override.is_visible_in_table ?? true,
                is_visible_in_form: override.is_visible_in_form ?? true,
                is_editable: override.is_editable ?? true,
              };

              // Check if override already exists
              const checkResponse = await fetch(`/api/metadata/column-overrides/?table=${child.id}&column=${result.id}`);
              const existingOverrides = await checkResponse.json();

              const token = localStorage.getItem('auth_token');
              const headers: Record<string, string> = {
                'Content-Type': 'application/json',
              };
              if (token) {
                headers['Authorization'] = `Bearer ${token}`;
              }

              if (existingOverrides.length > 0) {
                // Update existing override
                return fetch(`/api/metadata/column-overrides/${existingOverrides[0].id}/`, {
                  method: 'PATCH',
                  headers,
                  body: JSON.stringify(overrideData),
                });
              } else {
                // Create new override
                return fetch('/api/metadata/column-overrides/', {
                  method: 'POST',
                  headers,
                  body: JSON.stringify(overrideData),
                });
              }
            });

            await Promise.all(overridePromises);
            console.log('✅ Column overrides saved successfully');
          } catch (overrideError) {
            console.error('⚠️ Failed to save column overrides:', overrideError);
            // Don't fail the whole operation, just warn
          }
        }

        alert(columnId ? '✅ Sütun başarıyla güncellendi!' : '✅ Sütun başarıyla oluşturuldu!');
        onClose();
      } else {
        const error = await response.json();
        console.error('❌ Column save failed:', error);
        console.error('   Sent data:', cleanData);
        alert('❌ Hata: ' + JSON.stringify(error));
      }
    } catch (error) {
      console.error('❌ Column save exception:', error);
      alert('❌ Bağlantı hatası: ' + error);
    } finally {
      setLoading(false);
    }
  };

  if (fetchingColumn) {
    return (
      <div className="bg-gray-50 rounded-lg p-6 max-h-[70vh] overflow-y-auto">
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          <span className="ml-3 text-gray-600">Sütun yükleniyor...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gray-50 rounded-lg p-6 max-h-[70vh] overflow-y-auto">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold">
          {columnId ? 'Sütun Güncelle' : 'Yeni Sütun Ekle'}
        </h3>
        <button
          onClick={onClose}
          className="p-2 hover:bg-gray-200 rounded-lg transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Table Selection */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Tablo <span className="text-red-500">*</span>
          </label>
          <select
            required
            value={formData.table}
            onChange={(e) => setFormData({ ...formData, table: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">Tablo seçin...</option>
            {tables.map((table) => (
              <option key={table.id} value={table.id}>
                {table.display_name} ({table.actual_db_table}){table.is_shared ? ' 🔗' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {/* Column Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Sütun Adı <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="name"
              value={formData.column_name}
              onChange={(e) =>
                setFormData({ ...formData, column_name: e.target.value })
              }
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Display Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Görünüm Adı <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="Ad Soyad"
              value={formData.display_name}
              onChange={(e) =>
                setFormData({ ...formData, display_name: e.target.value })
              }
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {/* Data Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Veri Tipi
            </label>
            <select
              value={formData.data_type}
              onChange={(e) =>
                setFormData({ ...formData, data_type: e.target.value })
              }
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="string">String</option>
              <option value="number">Number</option>
              <option value="boolean">Boolean</option>
              <option value="date">Date</option>
              <option value="datetime">DateTime</option>
              <option value="email">Email</option>
              <option value="url">URL</option>
              <option value="phone">Phone</option>
              <option value="json">JSON</option>
            </select>
          </div>

          {/* Input Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Input Tipi
            </label>
            <select
              value={formData.input_type}
              onChange={(e) =>
                setFormData({ ...formData, input_type: e.target.value })
              }
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="text">Text</option>
              <option value="textarea">TextArea</option>
              <option value="number">Number</option>
              <option value="email">Email</option>
              <option value="password">Password</option>
              <option value="date">Date</option>
              <option value="datetime">DateTime</option>
              <option value="select">Select</option>
              <option value="multiselect">Multi Select</option>
              <option value="checkbox">Checkbox</option>
              <option value="radio">Radio</option>
            </select>
          </div>
        </div>

        {/* Visibility Options */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={formData.is_visible_in_table}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    is_visible_in_table: e.target.checked,
                  })
                }
                className="rounded"
              />
              <span className="text-sm text-gray-700">Tabloda Göster</span>
            </label>

            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={formData.is_visible_in_form}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    is_visible_in_form: e.target.checked,
                  })
                }
                className="rounded"
              />
              <span className="text-sm text-gray-700">Formda Göster</span>
            </label>

            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={formData.is_sortable}
                onChange={(e) =>
                  setFormData({ ...formData, is_sortable: e.target.checked })
                }
                className="rounded"
              />
              <span className="text-sm text-gray-700">Sıralanabilir</span>
            </label>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={formData.is_filterable}
                onChange={(e) =>
                  setFormData({ ...formData, is_filterable: e.target.checked })
                }
                className="rounded"
              />
              <span className="text-sm text-gray-700">Filtrelenebilir</span>
            </label>

            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={formData.is_required}
                onChange={(e) =>
                  setFormData({ ...formData, is_required: e.target.checked })
                }
                className="rounded"
              />
              <span className="text-sm text-gray-700">Zorunlu</span>
            </label>

            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={formData.is_unique}
                onChange={(e) =>
                  setFormData({ ...formData, is_unique: e.target.checked })
                }
                className="rounded"
              />
              <span className="text-sm text-gray-700">Benzersiz</span>
            </label>
          </div>
        </div>

        {/* Dropdown/Status Column Configuration */}
        <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 space-y-4">
          <h4 className="font-semibold text-purple-900 flex items-center gap-2">
            <span className="text-lg">⚙️</span> Özel Kolon Tipleri
          </h4>

          <div className="space-y-4">
            {/* Dropdown Column Checkbox */}
            <div>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={formData.is_dropdown}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setFormData({
                      ...formData,
                      is_dropdown: checked,
                      is_status_column: checked ? false : formData.is_status_column,
                      is_calculation_column: checked ? false : formData.is_calculation_column,
                    });
                  }}
                  className="rounded"
                />
                <span className="text-sm font-medium text-gray-700">Droplist Özellikli Kolon</span>
              </label>
              <p className="text-xs text-gray-600 mt-1 ml-6">
                Bu kolonu dropdown olarak işaretle (kullanıcı önceden tanımlanmış seçeneklerden seçim yapar)
              </p>
            </div>

            {/* Dropdown Options Input */}
            {formData.is_dropdown && (
              <div className="ml-6 space-y-2">
                <label className="block text-sm font-medium text-gray-700">
                  Dropdown Seçenekleri <span className="text-red-500">*</span>
                </label>
                <textarea
                  required={formData.is_dropdown}
                  placeholder="Beklemede, Onaylandı, Reddedildi, Tamamlandı"
                  value={formData.dropdown_options}
                  onChange={(e) =>
                    setFormData({ ...formData, dropdown_options: e.target.value })
                  }
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 bg-white"
                  rows={3}
                />
                <p className="text-xs text-gray-600">
                  Virgülle ayırarak seçenekleri yazın. Örnek: "Seçenek1, Seçenek2, Seçenek3"
                </p>
              </div>
            )}

            {/* Child Table Overrides */}
            {formData.is_dropdown && childTables.length > 0 && (
              <div className="ml-6 mt-4 space-y-3 p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <h4 className="text-sm font-semibold text-blue-900 flex items-center gap-2">
                  📊 Child Tablolarda Davranış
                </h4>
                <p className="text-xs text-blue-700">
                  Bu parent tablonun kolonunu kullanan child tablolar için davranışı ayarlayın
                </p>
                <div className="space-y-3">
                  {childTables.map((child) => (
                    <div key={child.id} className="bg-white p-3 rounded-lg border border-blue-100 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-sm font-medium text-gray-800">
                          <span className="text-blue-600">🔹</span>
                          {child.display_name}
                        </div>

                        {/* Edit mode toggle */}
                        <div className="flex items-center gap-2 bg-gray-50 px-3 py-1 rounded-full">
                          <button
                            type="button"
                            onClick={() => {
                              setChildOverrides({
                                ...childOverrides,
                                [child.id]: {
                                  ...childOverrides[child.id],
                                  is_visible_in_table: true,
                                  is_visible_in_form: true,
                                  is_editable: true,
                                }
                              });
                            }}
                            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                              childOverrides[child.id]?.is_editable !== false
                                ? 'bg-green-500 text-white'
                                : 'bg-white text-gray-600 hover:bg-gray-100'
                            }`}
                          >
                            ✏️ Düzenlenebilir
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setChildOverrides({
                                ...childOverrides,
                                [child.id]: {
                                  ...childOverrides[child.id],
                                  is_visible_in_table: true,
                                  is_visible_in_form: true,
                                  is_editable: false,
                                }
                              });
                            }}
                            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                              childOverrides[child.id]?.is_editable === false
                                ? 'bg-orange-500 text-white'
                                : 'bg-white text-gray-600 hover:bg-gray-100'
                            }`}
                          >
                            🔒 Readonly
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Status Column Checkbox */}
            <div className="pt-2 border-t border-purple-200">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={formData.is_status_column}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setFormData({
                      ...formData,
                      is_status_column: checked,
                      is_dropdown: checked ? false : formData.is_dropdown,
                      is_calculation_column: checked ? false : formData.is_calculation_column,
                    });
                    if (checked && statusOptions.length === 0) {
                      addStatusOption();
                    }
                  }}
                  className="rounded"
                />
                <span className="text-sm font-medium text-gray-700">Statü Sütunu</span>
              </label>
              <p className="text-xs text-gray-600 mt-1 ml-6">
                Bu kolonu statü göstergesi olarak işaretle (renkli badge'ler ile gösterilir)
              </p>
            </div>

            {/* Status Options Builder */}
            {formData.is_status_column && (
              <div className="ml-6 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-medium text-gray-700">
                    Statü Seçenekleri <span className="text-red-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={addStatusOption}
                    className="flex items-center gap-1 px-3 py-1 text-sm bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Statü Ekle
                  </button>
                </div>

                {statusOptions.length === 0 && (
                  <div className="text-sm text-gray-500 italic text-center py-4 bg-gray-50 rounded border border-dashed">
                    Henüz statü eklenmedi. "Statü Ekle" butonuna tıklayın.
                  </div>
                )}

                {statusOptions.map((status, index) => (
                  <div
                    key={index}
                    className="bg-white border border-gray-200 rounded-lg p-3 space-y-2"
                  >
                    {/* Status Label */}
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">
                        Statü Adı
                      </label>
                      <input
                        type="text"
                        required={formData.is_status_column}
                        placeholder="Beklemede"
                        value={status.label}
                        onChange={(e) =>
                          updateStatusOption(index, 'label', e.target.value)
                        }
                        className="w-full px-2 py-1.5 text-sm border rounded focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                      />
                    </div>

                    {/* Color Selection and Blink Toggle */}
                    <div className="grid grid-cols-2 gap-3">
                      {/* Color Picker */}
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">
                          Renk
                        </label>
                        <select
                          value={status.color}
                          onChange={(e) =>
                            updateStatusOption(index, 'color', e.target.value)
                          }
                          className="w-full px-2 py-1.5 text-sm border rounded focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                        >
                          {presetColors.map((color) => (
                            <option key={color.value} value={color.value}>
                              {color.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Blink Toggle */}
                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={status.blink}
                            onChange={(e) =>
                              updateStatusOption(index, 'blink', e.target.checked)
                            }
                            className="rounded"
                          />
                          <span className="text-xs text-gray-700">Yanıp Sönsün</span>
                        </label>
                      </div>
                    </div>

                    {/* Preview Badge */}
                    <div className="flex items-center justify-between pt-2 border-t">
                      <div className="text-xs text-gray-600">Önizleme:</div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-3 py-1 text-xs font-medium rounded-full ${
                            status.blink ? 'animate-pulse' : ''
                          }`}
                          style={{
                            backgroundColor: status.color,
                            color: status.color === '#1F2937' ? '#fff' : '#1F2937',
                          }}
                        >
                          {status.label || 'Statü Adı'}
                        </span>

                        {/* Remove Button */}
                        <button
                          type="button"
                          onClick={() => removeStatusOption(index)}
                          className="p-1 text-red-600 hover:bg-red-50 rounded transition-colors"
                          title="Sil"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

                <div className="bg-yellow-50 border border-yellow-200 rounded p-2">
                  <p className="text-xs text-yellow-800">
                    <strong>💡 Not:</strong> Statülerin yazılış sırası önemlidir. İlk yazılan ilk statü, son yazılan son statüdür. "Statü Değiştir" butonları bu sıraya göre ileri/geri hareket eder.
                  </p>
                </div>
              </div>
            )}

            {/* Calculation Column - İşlem Kolonu */}
            <div className="pt-2 border-t border-purple-200">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={formData.is_calculation_column}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setFormData({
                      ...formData,
                      is_calculation_column: checked,
                      is_dropdown: checked ? false : formData.is_dropdown,
                      is_status_column: checked ? false : formData.is_status_column,
                      data_type: checked ? 'number' : formData.data_type,
                      calculation_formula: checked ? [] : [],
                    });
                  }}
                  className="rounded"
                />
                <span className="text-sm font-medium text-gray-700">İşlem Kolonu</span>
              </label>
              <p className="text-xs text-gray-600 mt-1 ml-6">
                Bu kolon diğer sayısal kolonlardan otomatik hesaplanır
              </p>
            </div>

            {/* Calculation Formula Builder */}
            {formData.is_calculation_column && (
              <div className="ml-6 space-y-3 p-3 bg-blue-50 rounded-lg border border-blue-200">
                <p className="text-xs text-blue-800 font-medium">Hesaplama Formülü:</p>

                {/* Formula Builder */}
                <div className="space-y-2">
                  {(formData.calculation_formula || []).map((item, index) => (
                    <div key={index} className="flex items-center gap-2">
                      {index > 0 && (
                        <select
                          value={(formData.calculation_formula || [])[index - 1]?.operator || '+'}
                          onChange={(e) => {
                            const newFormula = [...(formData.calculation_formula || [])];
                            newFormula[index - 1].operator = e.target.value;
                            setFormData({ ...formData, calculation_formula: newFormula });
                          }}
                          className="w-16 px-2 py-1 text-sm border rounded bg-white"
                        >
                          <option value="+">+</option>
                          <option value="-">-</option>
                          <option value="*">×</option>
                          <option value="/">÷</option>
                        </select>
                      )}
                      <select
                        value={item.column}
                        onChange={(e) => {
                          const newFormula = [...(formData.calculation_formula || [])];
                          newFormula[index].column = e.target.value;
                          setFormData({ ...formData, calculation_formula: newFormula });
                        }}
                        className="flex-1 px-2 py-1 text-sm border rounded bg-white"
                      >
                        <option value="">Kolon Seç...</option>
                        {tableColumns
                          .filter((c) => c.data_type === 'number' && c.column_name !== formData.column_name)
                          .map((c) => (
                            <option key={c.column_name} value={c.column_name}>
                              {c.display_name} ({c.column_name})
                            </option>
                          ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          const newFormula = (formData.calculation_formula || []).filter((_, i) => i !== index);
                          setFormData({ ...formData, calculation_formula: newFormula });
                        }}
                        className="p-1 text-red-600 hover:bg-red-50 rounded"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Add Column Button */}
                <button
                  type="button"
                  onClick={() => {
                    const newFormula = [...(formData.calculation_formula || []), { column: '', operator: '+' }];
                    setFormData({ ...formData, calculation_formula: newFormula });
                  }}
                  className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  Kolon Ekle
                </button>

                {/* Formula Preview */}
                {formData.calculation_formula && formData.calculation_formula.length > 0 && (
                  <div className="text-xs text-gray-600 bg-white p-2 rounded border">
                    <span className="font-medium">Önizleme: </span>
                    {formData.calculation_formula
                      .map((item, i) => {
                        const col = tableColumns.find((c) => c.column_name === item.column);
                        const displayName = col?.display_name || item.column || '?';
                        const prevOp = i > 0 ? (formData.calculation_formula?.[i - 1]?.operator || '+') : '';
                        return i === 0 ? displayName : ` ${prevOp} ${displayName}`;
                      })
                      .join('')}
                  </div>
                )}

                {tableColumns.filter(c => c.data_type === 'number').length === 0 && (
                  <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
                    ⚠️ Bu tabloda sayısal (number) tipinde kolon bulunamadı
                  </div>
                )}
              </div>
            )}

            {/* Mutual Exclusive Warning */}
            {[formData.is_dropdown, formData.is_status_column, formData.is_calculation_column].filter(Boolean).length > 1 && (
              <div className="bg-red-50 border border-red-200 rounded p-3">
                <p className="text-sm text-red-800 font-medium">
                  ⚠️ Bir sütun yalnızca bir özel tip olabilir (droplist, statü veya işlem)!
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Integration Section */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 space-y-4">
          <h4 className="font-semibold text-blue-900 flex items-center gap-2">
            <span className="text-lg">🔗</span> Entegrasyon Ayarları
          </h4>

          {/* Data Source Type */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Veri Kaynağı Tipi
            </label>
            <select
              value={formData.data_source}
              onChange={(e) =>
                setFormData({ ...formData, data_source: e.target.value })
              }
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
            >
              <option value="manual">📝 Manuel Giriş (Kullanıcı doldurur)</option>
              <option value="auto_func">⚙️ Otomatik Fonksiyon (Python fonksiyonu çalıştırır)</option>
              <option value="external_readonly">🌐 Dış Kaynak - Sadece Okunur</option>
              <option value="dynamic_select">🔄 Dinamik Seçim Listesi</option>
              <option value="auto_timestamp">📅 Otomatik Tarih/Saat</option>
            </select>
            <p className="text-xs text-gray-600 mt-1">
              Kullanıcı bu alanı formda manuel olarak doldurur.
            </p>
          </div>

          {/* Source Function (shown for non-manual and non-auto_timestamp) */}
          {formData.data_source !== 'manual' && formData.data_source !== 'auto_timestamp' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Python Fonksiyon Adı <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required={formData.data_source !== 'manual' && formData.data_source !== 'auto_timestamp'}
                placeholder="get_temperature_data"
                value={formData.source_function}
                onChange={(e) =>
                  setFormData({ ...formData, source_function: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
              />
              <p className="text-xs text-gray-600 mt-1">
                kolonentegrasyonlari.py, ozelbutonolustur.py veya entegrasyon.py içindeki fonksiyon adı
              </p>
            </div>
          )}

          {/* Timestamp Format (shown for auto_timestamp) */}
          {formData.data_source === 'auto_timestamp' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tarih Formatı
              </label>
              <select
                value={formData.timestamp_format || '%d/%m/%Y %H:%M:%S'}
                onChange={(e) =>
                  setFormData({ ...formData, timestamp_format: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
              >
                <option value="%d/%m/%Y %H:%M:%S">Gün/Ay/Yıl Saat:Dakika:Saniye (31/12/2025 15:30:45)</option>
                <option value="%d/%m/%Y">Gün/Ay/Yıl (31/12/2025)</option>
                <option value="%d/%m/%Y %H:%M">Gün/Ay/Yıl Saat:Dakika (31/12/2025 15:30)</option>
                <option value="%Y-%m-%d %H:%M:%S">SQL Format (2025-12-31 15:30:45)</option>
                <option value="%Y-%m-%d">SQL Tarih (2025-12-31)</option>
                <option value="%d.%m.%Y %H:%M:%S">Noktalı Format (31.12.2025 15:30:45)</option>
                <option value="%d.%m.%Y">Noktalı Tarih (31.12.2025)</option>
              </select>
              <p className="text-xs text-gray-600 mt-1">
                Her kayıt ekleme ve güncellemede otomatik olarak şu anki tarih/saat bu formatta eklenecek.
              </p>
            </div>
          )}

          {/* Integration ID Info (for non-manual and non-auto_timestamp) */}
          {formData.data_source !== 'manual' && formData.data_source !== 'auto_timestamp' && (
            <div className="bg-green-50 border border-green-200 rounded p-3">
              <p className="text-sm text-green-800 font-medium mb-1">
                ✅ integration_id Otomatik Oluşturulacak
              </p>
              <p className="text-xs text-green-700">
                Kaydettiğinizde otomatik olarak benzersiz bir <code className="bg-green-100 px-1 rounded">integration_id</code> oluşturulacak.
                Format: <code className="bg-green-100 px-1 rounded">{formData.column_name || 'kolon_adi'}_{formData.data_source}</code>
              </p>
              <p className="text-xs text-green-600 mt-1">
                Bu ID ile fonksiyonunuzdaki integration_mapping'den direkt veri eşleştirmesi yapılacak.
              </p>
            </div>
          )}

          {/* Refresh Interval (for auto_func) */}
          {formData.data_source === 'auto_func' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Yenileme Sıklığı (saniye)
              </label>
              <input
                type="number"
                min="0"
                placeholder="0 = Sadece kayıtta"
                value={formData.refresh_interval}
                onChange={(e) =>
                  setFormData({ ...formData, refresh_interval: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
              />
              <p className="text-xs text-gray-600 mt-1">
                0 = Sadece kayıt esnasında çalıştır, &gt;0 = Belirtilen sürede otomatik yenile
              </p>
            </div>
          )}

          {/* Field Mapping Info */}
          {(formData.data_source === 'auto_func' || formData.data_source === 'external_readonly') && (
            <div className="bg-yellow-50 border border-yellow-200 rounded p-3">
              <p className="text-sm text-yellow-800">
                <strong>💡 Not:</strong> Fonksiyondan dönen JSON verisinin bu kolona nasıl eşleştirileceğini
                kolon oluşturduktan sonra <strong>Field Mapper</strong> bölümünden ayarlayabilirsiniz.
              </p>
              <p className="text-xs text-yellow-700 mt-1">
                Örnek: API'den {`{temperature: 25, humidity: 60}`} geliyorsa,
                "temperature" → "sicaklik" kolonuna eşleştirilir.
              </p>
            </div>
          )}
        </div>

        {/* Timestamp Format (only show when data_source is auto_timestamp) */}
        {formData.data_source === 'auto_timestamp' && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                📅 Tarih Formatı
              </label>
              <input
                type="text"
                value={formData.timestamp_format}
                onChange={(e) =>
                  setFormData({ ...formData, timestamp_format: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-white font-mono text-sm"
                placeholder="%d/%m/%Y %H:%M:%S"
              />
              <div className="mt-2 space-y-1 text-xs text-gray-600">
                <p className="font-semibold text-gray-700">Örnek Formatlar:</p>
                <p>• <code className="bg-gray-100 px-1 rounded">%d/%m/%Y %H:%M:%S</code> → 31/12/2025 18:30:45</p>
                <p>• <code className="bg-gray-100 px-1 rounded">%Y-%m-%d %H:%M</code> → 2025-12-31 18:30</p>
                <p>• <code className="bg-gray-100 px-1 rounded">%d.%m.%Y</code> → 31.12.2025</p>
              </div>
            </div>

            {/* Button Trigger Checkbox */}
            <div className="border-t border-green-300 pt-4">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.auto_timestamp_on_button}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      auto_timestamp_on_button: e.target.checked,
                      auto_timestamp_button: e.target.checked ? formData.auto_timestamp_button : ''
                    })
                  }
                  className="w-4 h-4 text-green-600 rounded focus:ring-green-500"
                />
                <span className="text-sm font-medium text-gray-700">
                  🔘 Buton Tetiklemesi ile Güncelle
                </span>
              </label>
              <p className="text-xs text-gray-600 mt-1 ml-6">
                Seçili ise, belirtilen butona basıldığında bu kolona otomatik tarih/saat yazılır. Seçili değilse, yeni kayıt eklendiğinde otomatik tarih/saat yazılır.
              </p>

              {/* Button Selector (shown only when checkbox is checked) */}
              {formData.auto_timestamp_on_button && (
                <div className="mt-3 ml-6">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tetikleyici Buton
                  </label>
                  <select
                    value={formData.auto_timestamp_button}
                    onChange={(e) =>
                      setFormData({ ...formData, auto_timestamp_button: e.target.value })
                    }
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-white"
                    required={formData.auto_timestamp_on_button}
                  >
                    <option value="">Buton seçin...</option>
                    {buttons
                      .filter(btn => btn.table.toString() === formData.table)
                      .map((btn) => (
                        <option key={btn.id} value={btn.id}>
                          {btn.display_name} ({btn.button_name})
                        </option>
                      ))}
                  </select>
                  <p className="text-xs text-gray-600 mt-1">
                    Bu butona basıldığında, ilgili kayıt için otomatik tarih/saat güncellenecek.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Order */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Sıra Numarası
          </label>
          <input
            type="number"
            min="0"
            value={formData.order}
            onChange={(e) =>
              setFormData({ ...formData, order: parseInt(e.target.value) })
            }
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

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
                {columnId ? 'Güncelleniyor...' : 'Ekleniyor...'}
              </>
            ) : (
              <>
                <Check className="w-5 h-5" />
                {columnId ? 'Güncelle' : 'Ekle'}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
