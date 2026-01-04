/**
 * Edit Column Form Component
 * Form for editing existing columns
 */
import { useState, useEffect } from 'react';
import { X, Check, Loader2 } from 'lucide-react';

interface EditColumnFormProps {
  columnId: number;
  onClose: () => void;
  onSuccess: () => void;
}

interface Table {
  id: number;
  table_name: string;
  display_name: string;
}

interface Button {
  id: number;
  button_name: string;
  display_name: string;
  table: number;
}

export default function EditColumnForm({ columnId, onClose, onSuccess }: EditColumnFormProps) {
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [tables, setTables] = useState<Table[]>([]);
  const [dialogs, setDialogs] = useState<Array<{id: number, dialog_name: string, integration_id: string}>>([]);
  const [buttons, setButtons] = useState<Button[]>([]);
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
    integration_id: '',
    source_function: '',
    field_mapping: null as Record<string, string> | null,
    refresh_interval: '',
    // Auto Timestamp format
    timestamp_format: '%d/%m/%Y %H:%M:%S',
    auto_timestamp_on_button: false,
    auto_timestamp_button: '',
  });

  useEffect(() => {
    // Fetch tables, dialogs, buttons, and column data
    Promise.all([
      fetch('/api/metadata/tables/').then((res) => res.json()),
      fetch('/api/metadata/dialogs/').then((res) => res.json()),
      fetch('/api/metadata/buttons/').then((res) => res.json()),
      fetch(`/api/metadata/columns/${columnId}/`).then((res) => res.json()),
    ])
      .then(([tablesData, dialogsData, buttonsData, columnData]) => {
        setTables(tablesData);
        setDialogs(dialogsData);
        setButtons(buttonsData);
        // Populate form with existing column data
        setFormData({
          table: columnData.table?.toString() || '',
          column_name: columnData.column_name || '',
          display_name: columnData.display_name || '',
          data_type: columnData.data_type || 'string',
          input_type: columnData.input_type || 'text',
          is_visible_in_table: columnData.is_visible_in_table ?? true,
          is_visible_in_form: columnData.is_visible_in_form ?? true,
          is_sortable: columnData.is_sortable ?? true,
          is_filterable: columnData.is_filterable ?? true,
          is_required: columnData.is_required ?? false,
          is_unique: columnData.is_unique ?? false,
          max_length: columnData.max_length?.toString() || '',
          min_value: columnData.min_value?.toString() || '',
          max_value: columnData.max_value?.toString() || '',
          validation_regex: columnData.validation_regex || '',
          default_value: columnData.default_value || '',
          order: columnData.order || 0,
          data_source: columnData.data_source || 'manual',
          integration_id: columnData.integration_id || '',
          source_function: columnData.source_function || '',
          field_mapping: columnData.field_mapping || null,
          refresh_interval: columnData.refresh_interval?.toString() || '',
          timestamp_format: columnData.timestamp_format || '%d/%m/%Y %H:%M:%S',
          auto_timestamp_on_button: columnData.auto_timestamp_on_button ?? false,
          auto_timestamp_button: columnData.auto_timestamp_button?.toString() || '',
        });
      })
      .catch((err) => {
        console.error('Failed to fetch data:', err);
        alert('❌ Veri yüklenirken hata oluştu!');
      })
      .finally(() => setFetching(false));
  }, [columnId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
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

      const response = await fetch(`/api/metadata/columns/${columnId}/`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(cleanData),
      });

      if (response.ok) {
        alert('✅ Sütun başarıyla güncellendi!');
        onSuccess();
        onClose();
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

  if (fetching) {
    return (
      <div className="bg-gray-50 rounded-lg p-6 text-center">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600 mb-2" />
        <p className="text-gray-600">Sütun bilgileri yükleniyor...</p>
      </div>
    );
  }

  return (
    <div className="bg-gray-50 rounded-lg p-6 max-h-[70vh] overflow-y-auto">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold">Sütunu Düzenle</h3>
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
                {table.display_name} ({table.table_name})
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
          </div>

          {/* Integration ID Display (for non-manual and non-auto_timestamp) */}
          {formData.data_source !== 'manual' && formData.data_source !== 'auto_timestamp' && formData.integration_id && (
            <div className="bg-blue-50 border border-blue-200 rounded p-3">
              <p className="text-sm text-blue-800 font-medium mb-1">
                🆔 integration_id
              </p>
              <code className="text-sm bg-blue-100 text-blue-900 px-2 py-1 rounded block">
                {formData.integration_id}
              </code>
              <p className="text-xs text-blue-600 mt-2">
                Bu ID ile kolonentegrasyonlari.py'deki integration_mapping'den veri eşleştirilir.
              </p>
            </div>
          )}

          {/* Source Function (shown for non-manual and non-auto_timestamp) */}
          {formData.data_source !== 'manual' && formData.data_source !== 'auto_timestamp' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Python Fonksiyon Adı <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required={formData.data_source !== 'manual' && formData.data_source !== 'auto_timestamp'}
                placeholder="get_current_timestamp"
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
                Güncelleniyor...
              </>
            ) : (
              <>
                <Check className="w-5 h-5" />
                Güncelle
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
