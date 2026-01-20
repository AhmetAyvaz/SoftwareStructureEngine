/**
 * Edit Button Form Component
 * Form for editing existing action buttons
 */
import { useState, useEffect } from 'react';
import { X, Check, Loader2 } from 'lucide-react';

interface EditButtonFormProps {
  buttonId: number;
  onClose: () => void;
  onSuccess: () => void;
}

interface Table {
  id: number;
  table_name: string;
  display_name: string;
  actual_db_table: string;
  is_shared: boolean;
  is_parent?: boolean;
  is_child?: boolean;
  parent_table?: number;
}

export default function EditButtonForm({ buttonId, onClose, onSuccess }: EditButtonFormProps) {
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [tables, setTables] = useState<Table[]>([]);

  const [formData, setFormData] = useState({
    table: '',
    data_table: '', // Veri İşleme Tablosu
    button_name: '',
    display_text: '',
    button_type: 'row',
    button_style: 'primary',
    icon: '',
    function_name: '',
    show_condition: '',
    requires_confirmation: false,
    confirmation_message: '',
    order: 0,
    opens_dialog: false,
    dialog_id: '',
    dialog_title: '',
    dialog_config: null as any,
  });

  useEffect(() => {
    // Fetch tables and button data
    Promise.all([
      fetch('/api/metadata/tables/').then((res) => res.json()),
      fetch(`/api/metadata/buttons/${buttonId}/`).then((res) => res.json()),
    ])
      .then(([tablesData, buttonData]) => {
        setTables(tablesData);
        // Populate form with existing button data
        setFormData({
          table: buttonData.table?.toString() || '',
          data_table: buttonData.data_table?.toString() || '',
          button_name: buttonData.button_name || '',
          display_text: buttonData.display_text || '',
          button_type: buttonData.button_type || 'row',
          button_style: buttonData.button_style || 'primary',
          icon: buttonData.icon || '',
          function_name: buttonData.function_name || '',
          show_condition: buttonData.show_condition || '',
          requires_confirmation: buttonData.requires_confirmation ?? false,
          confirmation_message: buttonData.confirmation_message || '',
          order: buttonData.order || 0,
          opens_dialog: buttonData.opens_dialog ?? false,
          dialog_id: buttonData.dialog_id || '',
          dialog_title: buttonData.dialog_title || '',
          dialog_config: buttonData.dialog_config || null,
        });
      })
      .catch((err) => {
        console.error('Failed to fetch data:', err);
        alert('❌ Veri yüklenirken hata oluştu!');
      })
      .finally(() => setFetching(false));
  }, [buttonId]);

  // Clear table field when switching to dialog_button type
  useEffect(() => {
    if (formData.button_type === 'dialog_button') {
      setFormData(prev => ({ ...prev, table: '' }));
    }
  }, [formData.button_type]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const cleanData: any = { ...formData };

      // Dialog buttons don't need positioning table (table=NULL)
      if (cleanData.button_type === 'dialog_button') {
        cleanData.table = null;
      }

      if (!cleanData.show_condition) delete cleanData.show_condition;
      if (!cleanData.confirmation_message) delete cleanData.confirmation_message;
      if (!cleanData.icon) delete cleanData.icon;

      const response = await fetch(`/api/metadata/buttons/${buttonId}/`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(cleanData),
      });

      if (response.ok) {
        alert('✅ Buton başarıyla güncellendi!');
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
        <p className="text-gray-600">Buton bilgileri yükleniyor...</p>
      </div>
    );
  }

  return (
    <div className="bg-gray-50 rounded-lg p-6 max-h-[80vh] overflow-y-auto">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold">Butonu Düzenle</h3>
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
          <h4 className="font-medium text-gray-900">Temel Bilgiler</h4>

          {/* Table Selection - Hidden for dialog buttons */}
          {formData.button_type !== 'dialog_button' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Konumlandırma Tablosu (Buton Nerede Görünsün?) <span className="text-red-500">*</span>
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
          )}

          {/* Veri İşleme Tablosu (Data Table) - For dialog buttons */}
          {formData.button_type === 'dialog_button' && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <label className="block text-sm font-medium text-blue-900 mb-1">
                Veri İşleme Tablosu (Fiziksel Veritabanı Tablosu)
              </label>
              <select
                value={formData.data_table}
                onChange={(e) => setFormData({ ...formData, data_table: e.target.value })}
                className="w-full px-3 py-2 border border-blue-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
              >
                <option value="">Veri tablosu seçin...</option>
                {tables
                  .filter(table => table.is_parent || (!table.is_parent && !table.is_child))
                  .map((table) => (
                    <option key={table.id} value={table.id}>
                      {table.display_name} ({table.table_name})
                    </option>
                  ))}
              </select>
              <p className="text-xs text-blue-700 mt-1">
                ℹ️ Statü değiştirme, droplist onaylama gibi işlemler için veri tablosu seçin. Seçilen tablonun kolonları kullanılır.
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            {/* Button Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Buton Adı <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="approve_customer"
                value={formData.button_name}
                onChange={(e) =>
                  setFormData({ ...formData, button_name: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            {/* Display Text */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Buton Yazısı <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="Müşteriyi Onayla"
                value={formData.display_text}
                onChange={(e) =>
                  setFormData({ ...formData, display_text: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          {/* Function Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Python Fonksiyon Adı <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="approve_customer_action"
              value={formData.function_name}
              onChange={(e) =>
                setFormData({ ...formData, function_name: e.target.value })
              }
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
            <p className="text-xs text-gray-500 mt-1">
              ozelbutonolustur.py veya entegrasyon.py içindeki fonksiyon
            </p>
          </div>
        </div>

        {/* SECTION: Button Style */}
        <div className="bg-white rounded-lg p-4 space-y-4">
          <h4 className="font-medium text-gray-900">Görünüm</h4>

          <div className="grid grid-cols-3 gap-4">
            {/* Button Type */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Buton Tipi
              </label>
              <select
                value={formData.button_type}
                onChange={(e) =>
                  setFormData({ ...formData, button_type: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="row">Satır (Her kayıt için)</option>
                <option value="genel">Genel (Sayfa başında)</option>
                <option value="bulk">Toplu (Seçililer için)</option>
                <option value="dialog_button">Dialog Butonu</option>
              </select>
            </div>

            {/* Button Style */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Renk
              </label>
              <select
                value={formData.button_style}
                onChange={(e) =>
                  setFormData({ ...formData, button_style: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="primary">Primary (Mavi)</option>
                <option value="secondary">Secondary (Gri)</option>
                <option value="success">Success (Yeşil)</option>
                <option value="danger">Danger (Kırmızı)</option>
                <option value="warning">Warning (Sarı)</option>
                <option value="info">Info (Açık Mavi)</option>
              </select>
            </div>

            {/* Order */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Sıra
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
          </div>

          {/* Icon */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              İkon (Emoji)
            </label>
            <input
              type="text"
              placeholder="✓"
              value={formData.icon}
              onChange={(e) =>
                setFormData({ ...formData, icon: e.target.value })
              }
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
        </div>

        {/* SECTION: Behavior */}
        <div className="bg-white rounded-lg p-4 space-y-4">
          <h4 className="font-medium text-gray-900">Davranış</h4>

          {/* Show Condition */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Görünüm Koşulu
            </label>
            <input
              type="text"
              placeholder="status==active"
              value={formData.show_condition}
              onChange={(e) =>
                setFormData({ ...formData, show_condition: e.target.value })
              }
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
            <p className="text-xs text-gray-500 mt-1">
              Örnek: status==active, amount&gt;1000
            </p>
          </div>

          {/* Confirmation */}
          <div className="space-y-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={formData.requires_confirmation}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    requires_confirmation: e.target.checked,
                  })
                }
                className="rounded"
              />
              <span className="text-sm font-medium text-gray-700">
                Onay İste
              </span>
            </label>

            {formData.requires_confirmation && (
              <input
                type="text"
                placeholder="Bu işlemi yapmak istediğinize emin misiniz?"
                value={formData.confirmation_message}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    confirmation_message: e.target.value,
                  })
                }
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            )}
          </div>

          {/* Dialog */}
          <div className="space-y-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={formData.opens_dialog}
                onChange={(e) =>
                  setFormData({ ...formData, opens_dialog: e.target.checked })
                }
                className="rounded"
              />
              <span className="text-sm font-medium text-gray-700">
                Dialog Aç
              </span>
            </label>

            {formData.opens_dialog && (
              <div className="grid grid-cols-2 gap-4 mt-2">
                <input
                  type="text"
                  placeholder="Dialog ID"
                  value={formData.dialog_id}
                  onChange={(e) =>
                    setFormData({ ...formData, dialog_id: e.target.value })
                  }
                  className="px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
                <input
                  type="text"
                  placeholder="Dialog Başlığı"
                  value={formData.dialog_title}
                  onChange={(e) =>
                    setFormData({ ...formData, dialog_title: e.target.value })
                  }
                  className="px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            )}
          </div>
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
