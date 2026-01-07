/**
 * Dialog Creator Component (Simplified)
 * Creates dialog screens using reusable FieldMetadata
 */
import { useState, useEffect } from 'react';
import { Save, X, Loader2, Info, MessageSquare, Table as TableIcon, FormInput } from 'lucide-react';
import apiClient from '@/services/api';

interface DialogCreatorProps {
  dialogId?: number;
  onSuccess?: () => void;
  onCancel?: () => void;
}

interface Table {
  id: number;
  table_name: string;
  display_name: string;
  actual_db_table: string;
  is_shared: boolean;
}

interface FieldMetadata {
  id: number;
  field_name: string;
  display_name: string;
  field_type: string;
  table_name: string | null;
  table_display_name: string | null;
  actual_db_table: string | null;
  is_shared: boolean;
  is_required: boolean;
}

export default function DialogCreatorNew({ dialogId, onSuccess, onCancel }: DialogCreatorProps) {
  const [loading, setLoading] = useState(false);
  const [fetchingDialog, setFetchingDialog] = useState(false);
  const [tables, setTables] = useState<Table[]>([]);
  const [availableFields, setAvailableFields] = useState<FieldMetadata[]>([]);
  const [availableTables, setAvailableTables] = useState<Table[]>([]);

  const [formData, setFormData] = useState({
    dialog_name: '',
    title: '',
    description: '',
    linked_table: '',
    display_days_limit: undefined as number | undefined,
    selected_fields: [] as number[],
    selected_table_fields: [] as number[],
    is_row_detail_dialog: false,
    is_active: true,
  });

  useEffect(() => {
    fetchTablesAndFields();
    if (dialogId) {
      fetchDialogData(dialogId);
    }
  }, [dialogId]);

  const fetchTablesAndFields = async () => {
    try {
      // Fetch tables (dialog_only tables)
      // @ts-ignore
      const tablesRes = await apiClient.get('/metadata/tables/?display_location=dialog_only');
      setTables(tablesRes.data);
      setAvailableTables(tablesRes.data); // Also use for field selection

      // Fetch all available fields
      // @ts-ignore
      const fieldsRes = await apiClient.get('/metadata/fields/?is_active=true');
      setAvailableFields(fieldsRes.data);
    } catch (err) {
      console.error('Failed to fetch data:', err);
    }
  };

  const fetchDialogData = async (id: number) => {
    try {
      setFetchingDialog(true);
      // @ts-ignore
      const response = await apiClient.get(`/metadata/dialogs/${id}/`);
      const data = response.data;

      setFormData({
        dialog_name: data.dialog_name || '',
        title: data.title || '',
        description: data.description || '',
        linked_table: data.linked_table?.toString() || '',
        display_days_limit: data.display_days_limit,
        selected_fields: data.dialog_fields?.map((f: any) => f.id) || [],
        selected_table_fields: data.table_fields?.map((t: any) => t.id) || [],
        is_row_detail_dialog: data.is_row_detail_dialog || false,
        is_active: data.is_active !== false,
      });
    } catch (error) {
      console.error('Failed to fetch dialog:', error);
      alert('Dialog yüklenirken hata oluştu');
    } finally {
      setFetchingDialog(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const payload: any = {
        dialog_name: formData.dialog_name,
        title: formData.title,
        description: formData.description,
        linked_table: formData.linked_table ? parseInt(formData.linked_table) : null,
        is_row_detail_dialog: formData.is_row_detail_dialog,
        is_active: formData.is_active,
        // Send selected field IDs (form fields)
        field_ids: formData.selected_fields,
        // Send selected table IDs (table fields)
        table_ids: formData.selected_table_fields,
      };

      // @ts-ignore
      if (dialogId) {
        await apiClient.put(`/metadata/dialogs/${dialogId}/`, payload);
      } else {
        await apiClient.post('/metadata/dialogs/', payload);
      }

      alert(dialogId ? '✅ Dialog başarıyla güncellendi!' : '✅ Dialog başarıyla oluşturuldu!');
      if (onSuccess) onSuccess();
    } catch (error: any) {
      console.error('Error:', error);
      alert('❌ Hata: ' + (error.response?.data?.error || error.message || 'Bilinmeyen hata'));
    } finally {
      setLoading(false);
    }
  };

  const toggleField = (fieldId: number) => {
    setFormData((prev) => ({
      ...prev,
      selected_fields: prev.selected_fields.includes(fieldId)
        ? prev.selected_fields.filter((id) => id !== fieldId)
        : [...prev.selected_fields, fieldId],
    }));
  };

  const toggleTableField = (tableId: number) => {
    setFormData((prev) => ({
      ...prev,
      selected_table_fields: prev.selected_table_fields.includes(tableId)
        ? prev.selected_table_fields.filter((id) => id !== tableId)
        : [...prev.selected_table_fields, tableId],
    }));
  };

  if (fetchingDialog) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <span className="ml-3 text-gray-600">Dialog yükleniyor...</span>
      </div>
    );
  }

  // Filter fields by selected table (if any)
  const filteredFields = formData.linked_table
    ? availableFields.filter((f) => f.table_name === tables.find((t) => t.id.toString() === formData.linked_table)?.table_name)
    : availableFields;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* SECTION: Basic Info */}
      <div className="bg-white rounded-lg border p-4 space-y-4">
        <h4 className="font-medium text-gray-900 flex items-center gap-2">
          <Info className="w-4 h-4" />
          Temel Bilgiler
        </h4>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Dialog Adı <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="customer_details"
              value={formData.dialog_name}
              onChange={(e) => setFormData({ ...formData, dialog_name: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
            />
            <p className="text-xs text-gray-500 mt-1">Benzersiz ID (boşluksuz, küçük harf)</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Başlık <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="Müşteri Detayları"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Açıklama
          </label>
          <textarea
            placeholder="Dialog ekranı açıklaması..."
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            rows={2}
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Kayıt Gösterim Süresi (Gün)
          </label>
          <input
            type="number"
            min="1"
            placeholder="Boş = Tüm kayıtlar"
            value={formData.display_days_limit || ''}
            onChange={(e) => setFormData({ ...formData, display_days_limit: e.target.value ? parseInt(e.target.value) : undefined })}
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
          />
          <p className="text-xs text-gray-500 mt-1">
            Örn: 5 = son 5 gün. Boş = tüm kayıtlar.
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Bağlı Tablo
          </label>
          <select
            value={formData.linked_table}
            onChange={(e) => setFormData({ ...formData, linked_table: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
          >
            <option value="">Seçin (opsiyonel)...</option>
            {tables.map((table) => (
              <option key={table.id} value={table.id}>
                {table.display_name} ({table.actual_db_table}){table.is_shared ? ' 🔗' : ''}
              </option>
            ))}
          </select>
          <p className="text-xs text-gray-500 mt-1">
            📊 Dialog Tablosu: "Alanlar → Dialog Tabloları" sekmesinde oluşturulan tablolardan birini seçin. Bu tablo dialog'da gösterilecek.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="is_row_detail_dialog"
            checked={formData.is_row_detail_dialog}
            onChange={(e) => setFormData({ ...formData, is_row_detail_dialog: e.target.checked })}
            className="rounded"
          />
          <label htmlFor="is_row_detail_dialog" className="text-sm font-medium text-gray-700">
            Satır Detay Dialog'u (tabloda satıra tıklandığında açılır)
          </label>
        </div>
      </div>

      {/* SECTION: Field Selection */}
      <div className="bg-white rounded-lg border p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-medium text-gray-900 flex items-center gap-2">
            <FormInput className="w-4 h-4" />
            Dialog Alanları
          </h4>
          <span className="text-sm text-gray-600">
            {formData.selected_fields.length + formData.selected_table_fields.length} alan seçildi
            <span className="ml-2 text-xs">
              ({formData.selected_fields.length} form, {formData.selected_table_fields.length} tablo)
            </span>
          </span>
        </div>

        {filteredFields.length === 0 && availableTables.length === 0 ? (
          <div className="text-center py-8 bg-gray-50 rounded-lg border-2 border-dashed">
            <FormInput className="w-12 h-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-600 font-medium">Henüz alan tanımlanmamış</p>
            <p className="text-gray-500 text-sm mt-1">
              Önce "Alanlar" sekmesinden input alanları oluşturun
            </p>
          </div>
        ) : (
          <div className="space-y-4 max-h-96 overflow-y-auto">
            {/* Form Fields Section */}
            {filteredFields.length > 0 && (
              <div className="space-y-2">
                <h5 className="text-sm font-semibold text-gray-700 flex items-center gap-2 sticky top-0 bg-white py-1">
                  📝 Form Alanları ({filteredFields.length})
                </h5>
                {filteredFields.map((field) => {
                  const isSelected = formData.selected_fields.includes(field.id);
                  return (
                    <label
                      key={`field-${field.id}`}
                      className={`flex items-center gap-3 p-3 border-2 rounded-lg cursor-pointer transition-colors ${
                        isSelected
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-200 hover:border-blue-300 hover:bg-gray-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleField(field.id)}
                        className="rounded text-blue-600 focus:ring-blue-500"
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-gray-900">{field.display_name}</span>
                          <span className="px-2 py-0.5 rounded text-xs bg-blue-100 text-blue-700">
                            {field.field_type}
                          </span>
                          {field.is_required && (
                            <span className="px-2 py-0.5 rounded text-xs bg-red-100 text-red-700">
                              Zorunlu
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          {field.field_name}
                          {field.table_display_name && field.actual_db_table && (
                            <span className="ml-2">
                              • {field.table_display_name} ({field.actual_db_table}){field.is_shared ? ' 🔗' : ''}
                            </span>
                          )}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}

            {/* Table Fields Section */}
            {availableTables.length > 0 && (
              <div className="space-y-2">
                <h5 className="text-sm font-semibold text-gray-700 flex items-center gap-2 sticky top-0 bg-white py-1">
                  📊 Tablo Alanları ({availableTables.length})
                </h5>
                {availableTables.map((table) => {
                  const isSelected = formData.selected_table_fields.includes(table.id);
                  return (
                    <label
                      key={`table-${table.id}`}
                      className={`flex items-center gap-3 p-3 border-2 rounded-lg cursor-pointer transition-colors ${
                        isSelected
                          ? 'border-green-500 bg-green-50'
                          : 'border-gray-200 hover:border-green-300 hover:bg-gray-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleTableField(table.id)}
                        className="rounded text-green-600 focus:ring-green-500"
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-gray-900">
                            {table.display_name} ({table.actual_db_table}){table.is_shared ? ' 🔗' : ''}
                          </span>
                          <span className="px-2 py-0.5 rounded text-xs bg-green-100 text-green-700">
                            📊 Tablo
                          </span>
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          {table.table_name}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm">
          <p className="text-blue-900">
            💡 <strong>İpucu:</strong> Dialog'da gösterilecek alanları seçin:
          </p>
          <ul className="list-disc list-inside text-blue-800 mt-1 ml-2">
            <li><strong>Form Alanları:</strong> Input, select, textarea gibi form elemanları</li>
            <li><strong>Tablo Alanları:</strong> Dialog içinde gösterilecek tablolar</li>
          </ul>
          <p className="text-blue-800 mt-1">
            Tüm alanlar "Alanlar" sekmesinden merkezi olarak yönetilir.
          </p>
        </div>
      </div>

      {/* Submit Buttons */}
      <div className="flex gap-3 pt-4 border-t">
        <button
          type="button"
          onClick={onCancel}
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
              {dialogId ? 'Güncelleniyor...' : 'Oluşturuluyor...'}
            </>
          ) : (
            <>
              <Save className="w-5 h-5" />
              {dialogId ? 'Güncelle' : 'Oluştur'}
            </>
          )}
        </button>
      </div>
    </form>
  );
}
