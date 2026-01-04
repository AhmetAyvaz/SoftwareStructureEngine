/**
 * Integration Form Component
 * Smart form for creating/editing integrations with step-by-step questions
 */
import { useState, useEffect } from 'react';
import { X, Check, Loader2, HelpCircle } from 'lucide-react';

interface IntegrationFormProps {
  integration?: any;
  onClose: () => void;
  onSuccess: () => void;
}

// Available Python functions from kolonentegrasyonlari.py
const PYTHON_FUNCTIONS = [
  'get_test_entegrasyon',  // 🧪 TEST - En üstte olsun
  'get_iot_temperature_with_integration_id',
  'get_currency_rates_with_integration_id',
  'calculate_price_with_integration_id',
  'get_current_timestamp',
  'get_month_start_end',
  'get_current_user_info',
  'get_user_ip_location',
  'calculate_discount_price',
  'calculate_vat',
  'calculate_total_from_items',
  'get_currency_rates',
  'get_weather_data',
  'get_iot_sensor_data',
  'get_stock_quantity',
  'get_product_price',
  'search_products',
  'search_customers',
  'get_warehouse_list',
  'generate_invoice_number',
  'generate_order_number',
];

export default function IntegrationForm({ integration, onClose, onSuccess }: IntegrationFormProps) {
  const isEditMode = !!integration;
  const [loading, setLoading] = useState(false);
  const [tables, setTables] = useState<any[]>([]);
  const [dialogs, setDialogs] = useState<any[]>([]);
  const [columns, setColumns] = useState<any[]>([]);
  const [dialogFields, setDialogFields] = useState<any[]>([]);
  const [dialogTables, setDialogTables] = useState<any[]>([]); // Tables in selected dialog
  const [selectedDialog, setSelectedDialog] = useState<any>(null);

  const [formData, setFormData] = useState({
    name: '',
    target_type: 'table' as 'table' | 'dialog',
    target_id: '',
    selected_table_id: '', // New: for dialog -> table -> column flow
    column_field_name: '',
    method: 'python_function' as 'json' | 'python_function',
    function_name: '',
    json_data: '',
    key_path: '',
    trigger: 'on_load',
    trigger_field: '',
    refresh_interval: 300,
    is_active: true,
  });

  // Fetch tables and dialogs
  useEffect(() => {
    fetchTables();
    fetchDialogs();
  }, []);

  // Populate form in edit mode
  useEffect(() => {
    if (integration) {
      setFormData({
        name: integration.name || '',
        target_type: integration.target_type || 'table',
        target_id: integration.target_id?.toString() || '',
        selected_table_id: integration.target_type === 'dialog' && integration.target_table
          ? integration.target_table.toString()
          : '',
        column_field_name: integration.column_field_name || '',
        method: integration.method || 'python_function',
        function_name: integration.function_name || '',
        json_data: integration.json_data ? JSON.stringify(integration.json_data, null, 2) : '',
        key_path: integration.key_path || '',
        trigger: integration.trigger || 'on_load',
        trigger_field: integration.trigger_field || '',
        refresh_interval: integration.refresh_interval || 300,
        is_active: integration.is_active ?? true,
      });
    }
  }, [integration]);

  // Fetch dialog details and its tables when dialog is selected
  useEffect(() => {
    if (formData.target_type === 'dialog' && formData.target_id) {
      fetchDialogWithTables(formData.target_id);
    } else {
      setDialogTables([]);
      setSelectedDialog(null);
    }
  }, [formData.target_type, formData.target_id]);

  // Fetch columns when table is selected (either directly or via dialog)
  useEffect(() => {
    if (formData.target_type === 'table' && formData.target_id) {
      fetchColumns(formData.target_id);
    } else if (formData.target_type === 'dialog' && formData.selected_table_id) {
      fetchColumns(formData.selected_table_id);
    } else {
      setColumns([]);
    }
  }, [formData.target_type, formData.target_id, formData.selected_table_id]);

  const fetchTables = async () => {
    try {
      // Fetch only page tables (display_location='page')
      const response = await fetch('/api/metadata/tables/?display_location=page');
      const data = await response.json();
      setTables(data);
    } catch (error) {
      console.error('Failed to fetch tables:', error);
    }
  };

  const fetchDialogs = async () => {
    try {
      // Fetch only dialog tables (display_location='dialog_only')
      const response = await fetch('/api/metadata/tables/?display_location=dialog_only');
      const data = await response.json();
      setDialogs(data);
    } catch (error) {
      console.error('Failed to fetch dialog tables:', error);
    }
  };

  const fetchColumns = async (tableId: string) => {
    try {
      const response = await fetch(`/api/metadata/columns/?table=${tableId}`);
      const data = await response.json();
      setColumns(data);
    } catch (error) {
      console.error('Failed to fetch columns:', error);
    }
  };

  const fetchDialogFields = async (dialogId: string) => {
    try {
      const response = await fetch(`/api/metadata/dialogs/${dialogId}/`);
      const data = await response.json();
      setDialogFields(data.fields || []);
    } catch (error) {
      console.error('Failed to fetch dialog fields:', error);
    }
  };

  const fetchDialogWithTables = async (dialogId: string) => {
    try {
      const response = await fetch(`/api/metadata/dialogs/${dialogId}/`);
      const dialog = await response.json();
      setSelectedDialog(dialog);

      // Collect all related tables
      const relatedTables: any[] = [];

      // Add linked_table if exists
      if (dialog.linked_table) {
        try {
          const tableResponse = await fetch(`/api/metadata/tables/${dialog.linked_table_name || dialog.linked_table}/`);
          const tableData = await tableResponse.json();
          relatedTables.push(tableData);
        } catch (err) {
          console.error('Failed to fetch linked table:', err);
        }
      }

      // Add table if exists (and different from linked_table)
      if (dialog.table && dialog.table !== dialog.linked_table) {
        try {
          const tableResponse = await fetch(`/api/metadata/tables/${dialog.own_table_name || dialog.table}/`);
          const tableData = await tableResponse.json();
          relatedTables.push(tableData);
        } catch (err) {
          console.error('Failed to fetch table:', err);
        }
      }

      setDialogTables(relatedTables);
    } catch (error) {
      console.error('Failed to fetch dialog with tables:', error);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Prepare payload
      const payload = {
        name: formData.name,
        target_type: formData.target_type,
        // For table type: send only target_table
        // For dialog type: send both target_dialog AND target_table (the selected table within the dialog)
        target_table: formData.target_type === 'table'
          ? parseInt(formData.target_id)
          : (formData.selected_table_id ? parseInt(formData.selected_table_id) : null),
        target_dialog: formData.target_type === 'dialog' ? parseInt(formData.target_id) : null,
        column_field_name: formData.column_field_name,
        method: formData.method,
        function_name: formData.method === 'python_function' ? formData.function_name : null,
        json_data: formData.method === 'json' ? JSON.parse(formData.json_data) : null,
        key_path: formData.key_path || null,
        trigger: formData.trigger,
        trigger_field: formData.trigger === 'on_field_change' ? formData.trigger_field : null,
        refresh_interval: formData.trigger === 'on_interval' ? formData.refresh_interval : null,
        is_active: formData.is_active,
      };

      const url = isEditMode
        ? `/api/metadata/integrations/${integration.id}/`
        : '/api/metadata/integrations/';

      const method = isEditMode ? 'PATCH' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        alert(isEditMode ? '✅ Entegrasyon güncellendi!' : '✅ Entegrasyon oluşturuldu!');
        onSuccess();
      } else {
        const error = await response.json();
        alert('❌ Hata: ' + JSON.stringify(error));
      }
    } catch (error) {
      alert('❌ Bağlantı hatası: ' + error);
    } finally {
      setLoading(false);
    }
  };

  const selectedTarget = formData.target_type === 'table'
    ? tables.find(t => t.id.toString() === formData.target_id)
    : dialogs.find(d => d.id.toString() === formData.target_id);

  const availableFields = formData.target_type === 'table' ? columns : dialogFields;

  return (
    <div className="bg-gray-50 rounded-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold">
          {isEditMode ? 'Entegrasyonu Düzenle' : 'Yeni Entegrasyon Ekle'}
        </h3>
        <button
          onClick={onClose}
          className="p-2 hover:bg-gray-200 rounded-lg transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Integration Name */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Entegrasyon Adı <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            placeholder="Örn: IoT Sıcaklık Sensörü"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        {/* Question 1: Table or Dialog? */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            <HelpCircle className="w-4 h-4 inline mr-1" />
            Hangi tip için entegrasyon oluşturuyorsunuz?
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setFormData({ ...formData, target_type: 'table', target_id: '', column_field_name: '' })}
              className={`p-4 border-2 rounded-lg transition-all ${
                formData.target_type === 'table'
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="font-semibold mb-1">Sayfa Tablosu</div>
              <div className="text-sm text-gray-600">Sayfa tablolarının kolonları için</div>
            </button>
            <button
              type="button"
              onClick={() => setFormData({ ...formData, target_type: 'dialog', target_id: '', column_field_name: '' })}
              className={`p-4 border-2 rounded-lg transition-all ${
                formData.target_type === 'dialog'
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="font-semibold mb-1">Dialog Tablosu</div>
              <div className="text-sm text-gray-600">Dialog tablolarının kolonları için</div>
            </button>
          </div>
        </div>

        {/* Question 2: Which Table/Dialog? */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            <HelpCircle className="w-4 h-4 inline mr-1" />
            {formData.target_type === 'table' ? 'Hangi sayfa tablosu?' : 'Hangi dialog tablosu?'}
            <span className="text-red-500 ml-1">*</span>
          </label>
          <select
            required
            value={formData.target_id}
            onChange={(e) => setFormData({ ...formData, target_id: e.target.value, selected_table_id: '', column_field_name: '' })}
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">Seçiniz...</option>
            {formData.target_type === 'table'
              ? tables.map((table) => (
                  <option key={table.id} value={table.id}>
                    {table.display_name} ({table.table_name})
                  </option>
                ))
              : dialogs.map((table) => (
                  <option key={table.id} value={table.id}>
                    {table.display_name} ({table.table_name})
                  </option>
                ))}
          </select>
        </div>

        {/* Question 2b: Which Table in Dialog? (Only for dialog type) */}
        {formData.target_type === 'dialog' && formData.target_id && dialogTables.length > 0 && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <HelpCircle className="w-4 h-4 inline mr-1" />
              Bu dialog ekranındaki hangi tabloya veri gönderilecek?
              <span className="text-red-500 ml-1">*</span>
            </label>
            <select
              required
              value={formData.selected_table_id}
              onChange={(e) => setFormData({ ...formData, selected_table_id: e.target.value, column_field_name: '' })}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">Seçiniz...</option>
              {dialogTables.map((table) => (
                <option key={table.id} value={table.id}>
                  {table.display_name} ({table.table_name})
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-500 mt-1">
              {selectedDialog?.title} dialog ekranında kullanılan tablolar
            </p>
          </div>
        )}

        {/* Question 3: Which Column/Field? */}
        {((formData.target_type === 'table' && formData.target_id) ||
          (formData.target_type === 'dialog' && formData.selected_table_id)) && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <HelpCircle className="w-4 h-4 inline mr-1" />
              Hangi kolona veri gönderilecek?
              <span className="text-red-500 ml-1">*</span>
            </label>
            <select
              required
              value={formData.column_field_name}
              onChange={(e) => setFormData({ ...formData, column_field_name: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">Seçiniz...</option>
              {columns.map((col) => (
                <option key={col.id} value={col.column_name}>
                  {col.display_name} ({col.column_name})
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-500 mt-1">
              {formData.target_type === 'dialog' && formData.selected_table_id
                ? `${dialogTables.find(t => t.id.toString() === formData.selected_table_id)?.display_name || ''} tablosunun kolonları`
                : 'Seçilen tablonun kolonları'}
            </p>
          </div>
        )}

        {/* Question 4: JSON or Python Function? */}
        {formData.column_field_name && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <HelpCircle className="w-4 h-4 inline mr-1" />
              Veri nasıl sağlanacak?
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setFormData({ ...formData, method: 'python_function' })}
                className={`p-4 border-2 rounded-lg transition-all ${
                  formData.method === 'python_function'
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="font-semibold mb-1">Python Fonksiyonu</div>
                <div className="text-sm text-gray-600">
                  kolonentegrasyonlari.py'den
                </div>
              </button>
              <button
                type="button"
                onClick={() => setFormData({ ...formData, method: 'json' })}
                className={`p-4 border-2 rounded-lg transition-all ${
                  formData.method === 'json'
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="font-semibold mb-1">JSON Veri</div>
                <div className="text-sm text-gray-600">Statik JSON verisi</div>
              </button>
            </div>
          </div>
        )}

        {/* Question 5a: Which Python Function? */}
        {formData.method === 'python_function' && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <HelpCircle className="w-4 h-4 inline mr-1" />
              Hangi fonksiyon kullanılacak?
              <span className="text-red-500 ml-1">*</span>
            </label>
            <select
              required
              value={formData.function_name}
              onChange={(e) => setFormData({ ...formData, function_name: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
            >
              <option value="">Seçiniz...</option>
              {PYTHON_FUNCTIONS.map((func) => (
                <option key={func} value={func}>
                  {func}
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-500 mt-1">
              kolonentegrasyonlari.py dosyasındaki fonksiyonlar
            </p>
          </div>
        )}

        {/* Question 5b: JSON Data */}
        {formData.method === 'json' && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              JSON Verisi <span className="text-red-500">*</span>
            </label>
            <textarea
              required
              placeholder={`{\n  "temperature": 25.5,\n  "humidity": 60\n}`}
              value={formData.json_data}
              onChange={(e) => setFormData({ ...formData, json_data: e.target.value })}
              rows={6}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
            />
          </div>
        )}

        {/* Question 6: Key Path (Optional) */}
        {formData.function_name || formData.json_data ? (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <HelpCircle className="w-4 h-4 inline mr-1" />
              Hangi anahtardaki değer alınacak? (Opsiyonel)
            </label>
            <input
              type="text"
              placeholder="Örn: data.temperature veya items[0].price"
              value={formData.key_path}
              onChange={(e) => setFormData({ ...formData, key_path: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
            />
            <p className="text-xs text-gray-500 mt-1">
              Boş bırakılırsa tüm response kullanılır
            </p>
          </div>
        ) : null}

        {/* Question 7: Trigger - When should integration execute? */}
        {formData.column_field_name && (
          <div className="border-t pt-6">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <HelpCircle className="w-4 h-4 inline mr-1" />
              Entegrasyon ne zaman çalışsın? <span className="text-red-500">*</span>
            </label>
            <select
              required
              value={formData.trigger}
              onChange={(e) => setFormData({ ...formData, trigger: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="on_load">
                📂 Kayıt Yüklendiğinde - Kullanıcı kaydı açtığında/görüntülediğinde
              </option>
              <option value="on_create">
                ➕ Yeni Kayıt Oluşturulduğunda - Sadece yeni kayıt eklendiğinde (bir kez)
              </option>
              <option value="on_update">
                ✏️ Kayıt Güncellendiğinde - Sadece mevcut kayıt güncellendiğinde
              </option>
              <option value="on_save">
                💾 Her Kaydetmede - Yeni kayıt VEYA güncelleme, her kaydetmede
              </option>
              <option value="on_field_change">
                🔄 Belirli Alan Değiştiğinde - Sadece seçilen alan değiştiğinde
              </option>
              <option value="on_interval">
                ⏱️ Belirli Aralıklarla - Otomatik, süre bazlı (örn: her 5 dakikada)
              </option>
              <option value="manual">
                👆 Manuel Tetikleme - Sadece kullanıcı butona bastığında
              </option>
            </select>
            <div className="mt-2 p-3 bg-blue-50 border border-blue-200 rounded text-sm text-blue-800">
              <strong>Seçilen:</strong> {
                formData.trigger === 'on_load' ? '📂 Kullanıcı kaydı her açtığında entegrasyon çalışacak (güncel veri gösterir)' :
                formData.trigger === 'on_create' ? '➕ Sadece yeni kayıt oluştururken çalışacak, daha sonra değişmeyecek' :
                formData.trigger === 'on_update' ? '✏️ Sadece mevcut kayıtları güncellerken çalışacak' :
                formData.trigger === 'on_save' ? '💾 Hem yeni kayıt hem de güncelleme yapıldığında çalışacak' :
                formData.trigger === 'on_field_change' ? '🔄 Sadece belirttiğiniz alan değiştiğinde çalışacak (verimli)' :
                formData.trigger === 'on_interval' ? '⏱️ Belirttiğiniz süre aralıklarında otomatik çalışacak (canlı veri)' :
                formData.trigger === 'manual' ? '👆 Sadece kullanıcı manuel olarak tetiklediğinde çalışacak' :
                ''
              }
            </div>
          </div>
        )}

        {/* Conditional: Trigger Field (for on_field_change) */}
        {formData.trigger === 'on_field_change' && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <HelpCircle className="w-4 h-4 inline mr-1" />
              Hangi alanın değişmesi tetikleyecek? <span className="text-red-500">*</span>
            </label>
            <select
              required
              value={formData.trigger_field}
              onChange={(e) => setFormData({ ...formData, trigger_field: e.target.value })}
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">Seçiniz...</option>
              {columns.map((col) => (
                <option key={col.id} value={col.column_name}>
                  {col.display_name} ({col.column_name})
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-500 mt-1">
              Bu alan değiştiğinde entegrasyon otomatik çalışacak
            </p>
          </div>
        )}

        {/* Conditional: Refresh Interval (for on_interval) */}
        {formData.trigger === 'on_interval' && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <HelpCircle className="w-4 h-4 inline mr-1" />
              Kaç saniyede bir çalışsın? <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <input
                  type="number"
                  required
                  min="10"
                  max="86400"
                  value={formData.refresh_interval}
                  onChange={(e) => setFormData({ ...formData, refresh_interval: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div className="flex items-center text-sm text-gray-600">
                = {Math.floor(formData.refresh_interval / 60)} dakika {formData.refresh_interval % 60} saniye
              </div>
            </div>
            <div className="mt-2 space-y-1">
              <button
                type="button"
                onClick={() => setFormData({ ...formData, refresh_interval: 60 })}
                className="text-xs text-blue-600 hover:underline mr-3"
              >
                Her 1 dakika
              </button>
              <button
                type="button"
                onClick={() => setFormData({ ...formData, refresh_interval: 300 })}
                className="text-xs text-blue-600 hover:underline mr-3"
              >
                Her 5 dakika
              </button>
              <button
                type="button"
                onClick={() => setFormData({ ...formData, refresh_interval: 600 })}
                className="text-xs text-blue-600 hover:underline mr-3"
              >
                Her 10 dakika
              </button>
              <button
                type="button"
                onClick={() => setFormData({ ...formData, refresh_interval: 1800 })}
                className="text-xs text-blue-600 hover:underline mr-3"
              >
                Her 30 dakika
              </button>
              <button
                type="button"
                onClick={() => setFormData({ ...formData, refresh_interval: 3600 })}
                className="text-xs text-blue-600 hover:underline"
              >
                Her 1 saat
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              ⚠️ Çok kısa aralıklar sistem yükünü artırır. API limitlerini kontrol edin.
            </p>
          </div>
        )}

        {/* Active Status */}
        <div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={formData.is_active}
              onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
              className="rounded"
            />
            <span className="text-sm text-gray-700">Entegrasyonu aktif et</span>
          </label>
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
                {isEditMode ? 'Güncelleniyor...' : 'Oluşturuluyor...'}
              </>
            ) : (
              <>
                <Check className="w-5 h-5" />
                {isEditMode ? 'Güncelle' : 'Oluştur'}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
