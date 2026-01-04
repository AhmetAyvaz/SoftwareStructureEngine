/**
 * Dialog Creator Component
 * Creates dialog screens with table-based or custom fields
 */
import { useState, useEffect } from 'react';
import { Plus, Trash2, Layout, Save, X, Columns } from 'lucide-react';
import { cn } from '@/utils/cn';

interface DialogField {
  id: string;
  name: string;
  label: string;
  type: string;
  required: boolean;
  placeholder?: string;
  options?: string[];
  integration_id: string;
  column_mapping?: {
    column_id: number;
    column_name: string;
    table_id: number;
  };
}

interface NewColumnDefinition {
  id: string;
  column_name: string;
  display_name: string;
  data_type: string;
  input_type: string;
  is_required: boolean;
  is_visible_in_form: boolean;
  max_length?: number;
  default_value?: string;
  placeholder?: string;
  integration_id: string;
}

interface DialogAction {
  id: string;
  label: string;
  action_type: string;
  style: string;
  integration_id: string;
}

interface DialogCreatorProps {
  dialogId?: number;
  onSuccess?: () => void;
  onCancel?: () => void;
}

export default function DialogCreator({ dialogId, onSuccess, onCancel }: DialogCreatorProps) {
  const [dialogName, setDialogName] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');

  // Table selection for new architecture
  const [selectedTableId, setSelectedTableId] = useState<number | null>(null);
  const [availableTables, setAvailableTables] = useState<any[]>([]);

  // Dialog columns (old architecture - used when no table is selected)
  const [dialogColumns, setDialogColumns] = useState<NewColumnDefinition[]>([]);

  // Custom fields
  const [useCustomFields, setUseCustomFields] = useState(false);
  const [customFields, setCustomFields] = useState<DialogField[]>([]);
  const [isRowDetailDialog, setIsRowDetailDialog] = useState(false);
  const [actions, setActions] = useState<DialogAction[]>([
    {
      id: generateId(),
      label: 'İptal',
      action_type: 'close',
      style: 'secondary',
      integration_id: `BTN_CANCEL_${Date.now()}`,
    },
    {
      id: generateId(),
      label: 'Kaydet',
      action_type: 'submit',
      style: 'primary',
      integration_id: `BTN_SUBMIT_${Date.now()}`,
    },
  ]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Fetch available dialog_only tables
    fetchAvailableTables();

    // If editing, fetch dialog data
    if (dialogId) {
      fetchDialogData(dialogId);
    }
  }, [dialogId]);

  const fetchAvailableTables = async () => {
    try {
      const response = await fetch('/api/metadata/tables/?display_location=dialog_only');
      const data = await response.json();
      setAvailableTables(data);
    } catch (error) {
      console.error('Failed to fetch dialog tables:', error);
    }
  };

  const fetchDialogData = async (id: number) => {
    try {
      setLoading(true);
      const response = await fetch(`/api/metadata/dialogs/${id}/`);
      const data = await response.json();

      // Populate form with existing data
      setDialogName(data.dialog_name);
      setTitle(data.title);
      setDescription(data.description || '');
      setIsRowDetailDialog(data.is_row_detail_dialog || false);

      // Set linked table if exists (new architecture)
      if (data.linked_table) {
        setSelectedTableId(data.linked_table);
      }

      // Load fields
      if (data.fields && Array.isArray(data.fields)) {
        const dialogCols: NewColumnDefinition[] = [];
        const customFieldsList: DialogField[] = [];

        data.fields.forEach((field: any) => {
          const fieldSource = field.field_source;

          if (fieldSource === 'new_column') {
            // Dialog column
            const colDef = field.new_column_definition || {};
            dialogCols.push({
              id: generateId(),
              column_name: field.name || colDef.column_name,
              display_name: field.label || colDef.display_name,
              data_type: colDef.data_type || 'VARCHAR',
              input_type: colDef.input_type || field.type || 'text',
              is_required: field.required || colDef.is_required || false,
              is_visible_in_form: colDef.is_visible_in_form !== false,
              max_length: colDef.max_length,
              default_value: colDef.default_value,
              placeholder: field.placeholder,
              integration_id: field.integration_id || '',
            });
          } else if (fieldSource === 'custom_field') {
            // Custom field
            customFieldsList.push({
              ...field,
              id: field.id || generateId(),
            });
          }
        });

        // Set state
        setDialogColumns(dialogCols);
        setCustomFields(customFieldsList);
        if (customFieldsList.length > 0) setUseCustomFields(true);
      }

      if (data.actions && Array.isArray(data.actions)) {
        // Add unique IDs to actions if they don't have them
        const actionsWithIds = data.actions.map((action: any) => ({
          ...action,
          id: action.id || generateId(),
        }));
        setActions(actionsWithIds);
      }
    } catch (error) {
      console.error('Failed to fetch dialog:', error);
      alert('Dialog yüklenirken hata oluştu');
    } finally {
      setLoading(false);
    }
  };


  const addCustomField = () => {
    // Generate unique field name
    const fieldNum = customFields.length + 1;
    const fieldName = `field_${fieldNum}`;

    // Generate integration ID based on dialog name and field name
    const baseDialogName = dialogName || 'NEW_DIALOG';
    const integrationId = `FLD_${baseDialogName.toUpperCase()}_${fieldName.toUpperCase()}`;

    const newField: DialogField = {
      id: generateId(),
      name: fieldName,
      label: `Yeni Alan ${fieldNum}`,
      type: 'text',
      required: false,
      integration_id: integrationId,
    };
    setCustomFields([...customFields, newField]);
  };

  const removeCustomField = (id: string) => {
    setCustomFields(customFields.filter((field) => field.id !== id));
  };

  const addDialogColumn = () => {
    const colNum = dialogColumns.length + 1;
    const colName = `yeni_kolon_${colNum}`;
    const baseDialogName = dialogName || 'NEW_DIALOG';
    const integrationId = `COL_${baseDialogName.toUpperCase()}_${colName.toUpperCase()}`;

    const newColumn: NewColumnDefinition = {
      id: generateId(),
      column_name: colName,
      display_name: `Yeni Kolon ${colNum}`,
      data_type: 'VARCHAR',
      input_type: 'text',
      is_required: false,
      is_visible_in_form: true,
      max_length: 255,
      integration_id: integrationId,
    };
    setDialogColumns([...dialogColumns, newColumn]);
  };

  const removeDialogColumn = (id: string) => {
    setDialogColumns(dialogColumns.filter((col) => col.id !== id));
  };

  const updateDialogColumn = (id: string, updates: Partial<NewColumnDefinition>) => {
    setDialogColumns(
      dialogColumns.map((col) => {
        if (col.id === id) {
          const updatedCol = { ...col, ...updates };

          // Auto-update integration_id if column_name changed
          if (updates.column_name && updates.column_name !== col.column_name) {
            const baseDialogName = dialogName || 'NEW_DIALOG';
            updatedCol.integration_id = `COL_${baseDialogName.toUpperCase()}_${updates.column_name.toUpperCase()}`;
          }

          return updatedCol;
        }
        return col;
      })
    );
  };

  const updateCustomField = (id: string, updates: Partial<DialogField>) => {
    setCustomFields(
      customFields.map((field) => {
        if (field.id === id) {
          const updatedField = { ...field, ...updates };

          // Auto-update integration_id if name changed
          if (updates.name && updates.name !== field.name) {
            const baseDialogName = dialogName || 'NEW_DIALOG';
            updatedField.integration_id = `FLD_${baseDialogName.toUpperCase()}_${updates.name.toUpperCase()}`;
          }

          return updatedField;
        }
        return field;
      })
    );
  };

  const addAction = () => {
    const newAction: DialogAction = {
      id: generateId(),
      label: `Yeni Buton ${actions.length + 1}`,
      action_type: 'custom',
      style: 'secondary',
      integration_id: `BTN_${dialogName || 'DIALOG'}_ACTION_${Date.now()}`,
    };
    setActions([...actions, newAction]);
  };

  const removeAction = (id: string) => {
    setActions(actions.filter((action) => action.id !== id));
  };

  const updateAction = (id: string, updates: Partial<DialogAction>) => {
    setActions(
      actions.map((action) => (action.id === id ? { ...action, ...updates } : action))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation - Skip if table is selected (columns come from table)
    if (!selectedTableId && dialogColumns.length === 0 && customFields.length === 0) {
      alert('❌ Lütfen bir tablo seçin veya en az bir dialog kolonu/özel alan ekleyin!');
      return;
    }

    setLoading(true);

    console.log('🚀 Submit Debug:', {
      dialogColumns,
      customFields,
    });

    try {
      // Combine all fields from different sources
      const allFields: any[] = [];

      // Add dialog columns
      const dialogColFields = dialogColumns.map((col) => ({
        name: col.column_name,
        label: col.display_name,
        type: col.input_type,
        required: col.is_required,
        placeholder: col.placeholder,
        integration_id: col.integration_id,
        field_source: 'new_column',
        new_column_definition: {
          column_name: col.column_name,
          display_name: col.display_name,
          data_type: col.data_type,
          input_type: col.input_type,
          is_required: col.is_required,
          is_visible_in_form: col.is_visible_in_form,
          max_length: col.max_length,
          default_value: col.default_value,
        },
      }));
      allFields.push(...dialogColFields);

      // Add custom fields
      if (useCustomFields) {
        const customFieldsWithSource = customFields.map((field) => ({
          ...field,
          field_source: 'custom_field',
        }));
        allFields.push(...customFieldsWithSource);
      }

      const dialogData = {
        dialog_name: dialogName,
        title,
        description,
        dialog_type: 'modal',
        table: null, // No table selection
        linked_table: selectedTableId, // New architecture: link to existing table
        is_row_detail_dialog: isRowDetailDialog,
        fields: selectedTableId ? [] : allFields, // If table selected, no fields needed
        actions: actions,
        closable: true,
        close_on_backdrop: true,
        show_close_button: true,
        is_active: true,
      };

      console.log('📤 Sending Dialog Data:', {
        url: dialogId ? `/api/metadata/dialogs/${dialogId}/` : '/api/metadata/dialogs/',
        method: dialogId ? 'PUT' : 'POST',
        fieldsCount: allFields.length,
        fields: allFields,
        dialogData,
      });

      const url = dialogId
        ? `/api/metadata/dialogs/${dialogId}/`
        : '/api/metadata/dialogs/';

      const method = dialogId ? 'PUT' : 'POST';

      // Add timeout to prevent infinite pending
      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        controller.abort();
        console.error('❌ Request timeout after 30 seconds');
      }, 30000); // 30 second timeout

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dialogData),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      console.log('📥 Response:', {
        status: response.status,
        ok: response.ok,
      });

      if (response.ok) {
        alert(dialogId ? '✅ Dialog başarıyla güncellendi!' : '✅ Dialog başarıyla oluşturuldu!');

        // Reset form only if creating new
        if (!dialogId) {
          setDialogName('');
          setTitle('');
          setDescription('');
          setDialogColumns([]);
          setUseCustomFields(false);
          setCustomFields([]);
          setIsRowDetailDialog(false);
        }

        // Call onSuccess callback if provided
        if (onSuccess) {
          onSuccess();
        }
      } else {
        const error = await response.json();
        alert('❌ Hata: ' + JSON.stringify(error));
      }
    } catch (error) {
      alert(dialogId ? '❌ Dialog güncellenirken hata oluştu' : '❌ Dialog oluşturulurken hata oluştu');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const generatedIntegrationId = `DLG_${dialogName || 'NEW_DIALOG'}`;

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Info */}
        <div className="bg-white rounded-lg shadow p-6 space-y-4">
          <h3 className="text-lg font-semibold text-gray-900">Temel Bilgiler</h3>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Dialog Adı *
            </label>
            <input
              type="text"
              value={dialogName}
              onChange={(e) => setDialogName(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              placeholder="ornek_dialog"
              required
            />
            {dialogName && (
              <div className="mt-2">
                <span className="text-xs text-gray-500">Integration ID:</span>
                <code className="ml-2 text-xs bg-blue-50 text-blue-700 px-2 py-1 rounded font-mono border border-blue-200">
                  {generatedIntegrationId}
                </code>
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Başlık *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              placeholder="Dialog Başlığı"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Açıklama
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              rows={2}
              placeholder="Dialog açıklaması (opsiyonel)"
            />
          </div>

        </div>

        {/* Table Selection (New Architecture) */}
        <div className="bg-white rounded-lg shadow p-6 space-y-4">
          <h3 className="text-lg font-semibold text-gray-900">Tablo Seçimi</h3>
          <p className="text-sm text-gray-600">
            Dialog için mevcut bir tablo seçebilirsiniz. Tablo seçildiğinde kolonlar tablodan gelecektir.
          </p>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Bağlantılı Tablo (Opsiyonel)
            </label>
            <select
              value={selectedTableId || ''}
              onChange={(e) => setSelectedTableId(e.target.value ? Number(e.target.value) : null)}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="">-- Tablo Seçilmedi (Eski Yöntem) --</option>
              {availableTables.map((table) => (
                <option key={table.id} value={table.id}>
                  {table.display_name} ({table.table_name})
                </option>
              ))}
            </select>
            {availableTables.length === 0 && (
              <p className="mt-1 text-xs text-amber-600">
                ⚠️ Henüz dialog tablosu oluşturulmamış. Tablolar → "Dialog Tablosu" seçeneğiyle tablo oluşturun.
              </p>
            )}
            {selectedTableId && (
              <p className="mt-1 text-xs text-green-600">
                ✅ Bu dialog seçili tablonun kolonlarını kullanacak
              </p>
            )}
          </div>
        </div>

        {/* Field Configuration */}
        <div className="bg-white rounded-lg shadow p-6 space-y-6">
          <h3 className="text-lg font-semibold text-gray-900">Dialog Alanları</h3>

          {selectedTableId && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-800">
              ℹ️ Tablo seçildi: Kolonlar seçili tablodan gelecektir. İsterseniz ek özel alanlar ekleyebilirsiniz.
            </div>
          )}

          {/* Dialog Columns Section - Only show if no table selected */}
          {!selectedTableId && (
          <div className="border-2 border-blue-200 rounded-lg p-4 bg-blue-50/30">
            <div className="flex items-center gap-2 mb-4">
              <Columns className="text-blue-600" size={20} />
              <h4 className="font-semibold text-gray-800">Dialog Kolonları</h4>
            </div>

            <div className="space-y-4 bg-white rounded-lg p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-gray-600">
                  Bu kolonlar dialog'a özel veritabanı tablosunda saklanacaktır
                </p>
                <button
                  type="button"
                  onClick={addDialogColumn}
                  className="flex items-center gap-2 px-3 py-1.5 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700"
                >
                  <Plus size={16} />
                  Kolon Ekle
                </button>
              </div>

              {dialogColumns.length === 0 ? (
                <div className="text-center py-8 text-gray-500 border-2 border-dashed rounded-lg">
                  <Columns className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                  <p>Henüz kolon eklenmedi</p>
                  <p className="text-sm">Dialog kolonu eklemek için yukarıdaki butona tıklayın</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse bg-white rounded-lg overflow-hidden">
                    <thead>
                      <tr className="bg-gradient-to-r from-green-600 to-emerald-600 text-white">
                        <th className="px-3 py-2 text-left text-xs font-semibold">Kolon Adı</th>
                        <th className="px-3 py-2 text-left text-xs font-semibold">Görünüm Adı</th>
                        <th className="px-3 py-2 text-left text-xs font-semibold">Veri Tipi</th>
                        <th className="px-3 py-2 text-left text-xs font-semibold">Input Tipi</th>
                        <th className="px-3 py-2 text-left text-xs font-semibold">Uzunluk</th>
                        <th className="px-3 py-2 text-left text-xs font-semibold">Placeholder</th>
                        <th className="px-3 py-2 text-center text-xs font-semibold">Zorunlu</th>
                        <th className="px-3 py-2 text-center text-xs font-semibold">Formda</th>
                        <th className="px-3 py-2 text-center text-xs font-semibold">İşlem</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dialogColumns.map((col, idx) => (
                        <tr
                          key={col.id}
                          className={cn(
                            "border-b border-gray-200 hover:bg-green-50 transition-colors",
                            idx % 2 === 0 ? 'bg-gray-50' : 'bg-white'
                          )}
                        >
                          <td className="px-3 py-2">
                            <input
                              type="text"
                              value={col.column_name}
                              onChange={(e) => updateDialogColumn(col.id, { column_name: e.target.value })}
                              className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-green-500 focus:border-green-500"
                              placeholder="kolon_adi"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="text"
                              value={col.display_name}
                              onChange={(e) => updateDialogColumn(col.id, { display_name: e.target.value })}
                              className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-green-500 focus:border-green-500"
                              placeholder="Kolon Adı"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <select
                              value={col.data_type}
                              onChange={(e) => updateDialogColumn(col.id, { data_type: e.target.value })}
                              className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-green-500 focus:border-green-500 bg-white"
                            >
                              <option value="VARCHAR">VARCHAR</option>
                              <option value="INTEGER">INTEGER</option>
                              <option value="DECIMAL">DECIMAL</option>
                              <option value="BOOLEAN">BOOLEAN</option>
                              <option value="DATE">DATE</option>
                              <option value="DATETIME">DATETIME</option>
                              <option value="TEXT">TEXT</option>
                            </select>
                          </td>
                          <td className="px-3 py-2">
                            <select
                              value={col.input_type}
                              onChange={(e) => updateDialogColumn(col.id, { input_type: e.target.value })}
                              className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-green-500 focus:border-green-500 bg-white"
                            >
                              <option value="text">Text</option>
                              <option value="number">Number</option>
                              <option value="email">Email</option>
                              <option value="password">Password</option>
                              <option value="date">Date</option>
                              <option value="datetime-local">DateTime</option>
                              <option value="checkbox">Checkbox</option>
                              <option value="select">Select</option>
                              <option value="textarea">Textarea</option>
                            </select>
                          </td>
                          <td className="px-3 py-2">
                            {col.data_type === 'VARCHAR' ? (
                              <input
                                type="number"
                                value={col.max_length || ''}
                                onChange={(e) => updateDialogColumn(col.id, { max_length: Number(e.target.value) })}
                                className="w-20 px-2 py-1 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-green-500 focus:border-green-500"
                                placeholder="255"
                              />
                            ) : (
                              <span className="text-xs text-gray-400">-</span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="text"
                              value={col.placeholder || ''}
                              onChange={(e) => updateDialogColumn(col.id, { placeholder: e.target.value })}
                              className="w-full px-2 py-1 text-xs border border-gray-300 rounded focus:ring-1 focus:ring-green-500 focus:border-green-500"
                              placeholder="..."
                            />
                          </td>
                          <td className="px-3 py-2 text-center">
                            <input
                              type="checkbox"
                              checked={col.is_required}
                              onChange={(e) => updateDialogColumn(col.id, { is_required: e.target.checked })}
                              className="w-4 h-4 text-green-600 rounded cursor-pointer"
                            />
                          </td>
                          <td className="px-3 py-2 text-center">
                            <input
                              type="checkbox"
                              checked={col.is_visible_in_form}
                              onChange={(e) => updateDialogColumn(col.id, { is_visible_in_form: e.target.checked })}
                              className="w-4 h-4 text-green-600 rounded cursor-pointer"
                            />
                          </td>
                          <td className="px-3 py-2 text-center">
                            <button
                              type="button"
                              onClick={() => removeDialogColumn(col.id)}
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded transition-colors"
                              title="Kolonu Sil"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
          )}

          {/* Custom Fields Section Toggle */}
          <div className="flex items-center gap-3 p-4 bg-purple-50 border border-purple-200 rounded-lg">
            <input
              type="checkbox"
              id="useCustomFields"
              checked={useCustomFields}
              onChange={(e) => setUseCustomFields(e.target.checked)}
              className="w-5 h-5 text-purple-600 rounded focus:ring-2 focus:ring-purple-500"
            />
            <label htmlFor="useCustomFields" className="flex items-center gap-2 cursor-pointer">
              <Layout size={20} className="text-purple-600" />
              <span className="text-sm font-semibold text-gray-800">
                Özel Alanlar Ekle (Veritabanına kaydedilmez)
              </span>
            </label>
          </div>

          {/* Custom Fields Section */}
          {useCustomFields && (
            <div className="border-2 border-purple-200 rounded-lg p-4 bg-purple-50/30 space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <Layout className="text-purple-600" size={20} />
                <h4 className="font-semibold text-gray-800">Özel Alanlar</h4>
              </div>

              <div className="flex items-center justify-between bg-white rounded-lg p-3 border border-gray-200">
                <p className="text-sm font-medium text-gray-700">Özel Input Alanları</p>
                <button
                  type="button"
                  onClick={addCustomField}
                  className="flex items-center gap-2 px-3 py-1.5 bg-purple-600 text-white text-sm rounded-lg hover:bg-purple-700"
                >
                  <Plus size={16} />
                  Alan Ekle
                </button>
              </div>

              {customFields.length === 0 ? (
                <div className="text-center py-8 text-gray-500 border-2 border-dashed rounded-lg">
                  <Layout className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                  <p>Henüz alan eklenmedi</p>
                  <p className="text-sm">Özel input alanı eklemek için yukarıdaki butona tıklayın</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {customFields.map((field) => (
                    <div
                      key={field.id}
                      className="border rounded-lg p-4 space-y-3 bg-gray-50"
                    >
                      <div className="flex items-center justify-between">
                        <code className="text-xs bg-blue-50 text-blue-700 px-2 py-1 rounded font-mono border border-blue-200">
                          {field.integration_id}
                        </code>
                        <button
                          type="button"
                          onClick={() => removeCustomField(field.id)}
                          className="p-1 hover:bg-red-50 rounded text-red-600"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            Alan Adı
                          </label>
                          <input
                            type="text"
                            value={field.name}
                            onChange={(e) =>
                              updateCustomField(field.id, { name: e.target.value })
                            }
                            className="w-full px-2 py-1.5 text-sm border rounded"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            Etiket
                          </label>
                          <input
                            type="text"
                            value={field.label}
                            onChange={(e) =>
                              updateCustomField(field.id, { label: e.target.value })
                            }
                            className="w-full px-2 py-1.5 text-sm border rounded"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            Tip
                          </label>
                          <select
                            value={field.type}
                            onChange={(e) =>
                              updateCustomField(field.id, { type: e.target.value })
                            }
                            className="w-full px-2 py-1.5 text-sm border rounded"
                          >
                            <option value="text">Text</option>
                            <option value="number">Number</option>
                            <option value="email">Email</option>
                            <option value="date">Date</option>
                            <option value="textarea">Textarea</option>
                            <option value="select">Select</option>
                            <option value="checkbox">Checkbox</option>
                          </select>
                        </div>
                        <div className="flex items-end">
                          <label className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={field.required}
                              onChange={(e) =>
                                updateCustomField(field.id, {
                                  required: e.target.checked,
                                })
                              }
                              className="w-4 h-4 text-blue-600 rounded"
                            />
                            <span className="text-sm text-gray-700">Zorunlu</span>
                          </label>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Actions / Buttons */}
        <div className="bg-white rounded-lg shadow p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-gray-900">Dialog Butonları</h3>
            <button
              type="button"
              onClick={addAction}
              className="flex items-center gap-2 px-3 py-1.5 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700"
            >
              <Plus size={16} />
              Buton Ekle
            </button>
          </div>

          <div className="space-y-3">
            {actions.map((action) => (
              <div
                key={action.id}
                className="border rounded-lg p-4 space-y-3 bg-gray-50"
              >
                <div className="flex items-center justify-between">
                  <code className="text-xs bg-green-50 text-green-700 px-2 py-1 rounded font-mono border border-green-200">
                    {action.integration_id}
                  </code>
                  <button
                    type="button"
                    onClick={() => removeAction(action.id)}
                    className="p-1 hover:bg-red-50 rounded text-red-600"
                    disabled={actions.length <= 1}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Buton Metni
                    </label>
                    <input
                      type="text"
                      value={action.label}
                      onChange={(e) =>
                        updateAction(action.id, { label: e.target.value })
                      }
                      className="w-full px-2 py-1.5 text-sm border rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Aksiyon Tipi
                    </label>
                    <select
                      value={action.action_type}
                      onChange={(e) =>
                        updateAction(action.id, { action_type: e.target.value })
                      }
                      className="w-full px-2 py-1.5 text-sm border rounded"
                    >
                      <option value="submit">Submit</option>
                      <option value="close">Close</option>
                      <option value="custom">Custom</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      Stil
                    </label>
                    <select
                      value={action.style}
                      onChange={(e) =>
                        updateAction(action.id, { style: e.target.value })
                      }
                      className="w-full px-2 py-1.5 text-sm border rounded"
                    >
                      <option value="primary">Primary</option>
                      <option value="secondary">Secondary</option>
                      <option value="success">Success</option>
                      <option value="danger">Danger</option>
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Submit */}
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => {
              if (onCancel) {
                onCancel();
              } else if (confirm('Formu temizlemek istediğinize emin misiniz?')) {
                setDialogName('');
                setTitle('');
                setDescription('');
                setDialogColumns([]);
                setUseCustomFields(false);
                setCustomFields([]);
                setIsRowDetailDialog(false);
              }
            }}
            className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            <X size={18} />
            {onCancel ? 'İptal' : 'Temizle'}
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            <Save size={18} />
            {loading ? 'Kaydediliyor...' : dialogId ? 'Güncelle' : 'Dialog Oluştur'}
          </button>
        </div>
      </form>
    </div>
  );
}

function generateId(): string {
  return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}
