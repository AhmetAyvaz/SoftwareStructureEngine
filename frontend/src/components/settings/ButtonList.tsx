/**
 * Button List Component
 * Shows all action buttons with their metadata
 */
import { useState, useEffect } from 'react';
import { MousePointerClick, Edit, Trash2, Table, X } from 'lucide-react';
import CreateButtonForm from './CreateButtonForm';
import TableDisplayName from '../shared/TableDisplayName';
import { renderIcon } from '@/utils/getIconComponent';

interface ButtonMetadata {
  id: number;
  table: number;
  ui_id?: string;
  integration_id?: string;
  button_name: string;
  display_text: string;
  button_type: string;
  button_style: string;
  icon: string;
  function_name: string;
  show_condition: string;
  requires_confirmation: boolean;
  order: number;
}

interface TableInfo {
  id: number;
  display_name: string;
  actual_db_table: string;
  is_shared: boolean;
}

const buttonStyleColors: Record<string, string> = {
  primary: 'bg-blue-100 text-blue-700 border-blue-300',
  secondary: 'bg-gray-100 text-gray-700 border-gray-300',
  success: 'bg-green-100 text-green-700 border-green-300',
  danger: 'bg-red-100 text-red-700 border-red-300',
  warning: 'bg-yellow-100 text-yellow-700 border-yellow-300',
  info: 'bg-cyan-100 text-cyan-700 border-cyan-300',
};

interface ButtonListProps {
  filterType?: 'page' | 'dialog';
}

export default function ButtonList({ filterType = 'page' }: ButtonListProps) {
  const [buttons, setButtons] = useState<ButtonMetadata[]>([]);
  const [tables, setTables] = useState<Record<number, TableInfo>>({});
  const [loading, setLoading] = useState(true);
  const [selectedTable, setSelectedTable] = useState<number | 'all'>('all');
  const [editingButtonId, setEditingButtonId] = useState<number | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      // Fetch tables
      const tablesRes = await fetch('/api/metadata/tables/');
      const tablesData = await tablesRes.json();
      const tablesMap: Record<number, TableInfo> = {};
      tablesData.forEach((t: any) => {
        tablesMap[t.id] = {
          id: t.id,
          display_name: t.display_name,
          actual_db_table: t.actual_db_table,
          is_shared: t.is_shared
        };
      });
      setTables(tablesMap);

      // Fetch buttons
      const buttonsRes = await fetch('/api/metadata/buttons/');
      const buttonsData = await buttonsRes.json();
      setButtons(buttonsData);
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Bu butonu silmek istediğinize emin misiniz?')) return;

    try {
      await fetch(`/api/metadata/buttons/${id}/`, { method: 'DELETE' });
      setButtons(buttons.filter((b) => b.id !== id));
      alert('✅ Buton silindi');
    } catch (error) {
      alert('❌ Silme hatası: ' + error);
    }
  };

  // Filter by button type first
  const buttonsByType = filterType === 'dialog'
    ? buttons.filter((b) => b.button_type === 'dialog_button')
    : buttons.filter((b) => b.button_type !== 'dialog_button');

  // Then filter by selected table
  const filteredButtons = selectedTable === 'all'
    ? buttonsByType
    : buttonsByType.filter((b) => b.table === selectedTable);

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <p className="text-gray-600 mt-2">Butonlar yükleniyor...</p>
      </div>
    );
  }

  const uniqueTableIds = Array.from(new Set(buttonsByType.map((b) => b.table)));

  return (
    <div className="space-y-4">
      {/* Filter */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <label className="text-sm text-gray-600">Tablo Filtrele:</label>
          <select
            value={selectedTable}
            onChange={(e) => setSelectedTable(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            className="px-3 py-1.5 border rounded-lg text-sm"
          >
            <option value="all">Tümü ({buttonsByType.length})</option>
            {uniqueTableIds.map((tableId) => {
              const table = tables[tableId];
              if (!table) return null;
              return (
                <option key={tableId} value={tableId}>
                  {table.display_name} ({table.actual_db_table}){table.is_shared ? ' 🔗' : ''}
                </option>
              );
            })}
          </select>
        </div>
        <p className="text-sm text-gray-600">
          {filteredButtons.length} buton gösteriliyor
        </p>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredButtons.map((button) => (
          <div
            key={button.id}
            className="bg-white border rounded-lg p-4 hover:shadow-lg transition-shadow"
          >
            {/* Header */}
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-2">
                  <Table className="w-4 h-4 text-gray-400" />
                  <span className="text-xs text-gray-600">
                    {tables[button.table] && (
                      <TableDisplayName
                        displayName={tables[button.table].display_name}
                        actualDbTable={tables[button.table].actual_db_table}
                        isShared={tables[button.table].is_shared}
                        showBadge={true}
                      />
                    )}
                  </span>
                </div>
              </div>
              <div className="flex gap-1">
                <button
                  onClick={() => setEditingButtonId(button.id)}
                  className="p-1 hover:bg-blue-50 rounded transition-colors"
                  title="Düzenle"
                >
                  <Edit className="w-3.5 h-3.5 text-blue-600" />
                </button>
                <button
                  onClick={() => handleDelete(button.id)}
                  className="p-1 hover:bg-red-50 rounded transition-colors"
                  title="Sil"
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-600" />
                </button>
              </div>
            </div>

            {/* Button Preview */}
            <div className="mb-3">
              <button
                className={`
                  w-full px-3 py-2 rounded-lg border text-sm font-medium flex items-center justify-center gap-2
                  ${buttonStyleColors[button.button_style] || buttonStyleColors.primary}
                `}
                disabled
              >
                {renderIcon(button.icon, "w-4 h-4")}
                {button.display_text}
              </button>
            </div>

            {/* Details */}
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-gray-600">ID:</span>
                <code className="bg-gray-100 px-2 py-0.5 rounded">
                  {button.button_name}
                </code>
              </div>
              {button.ui_id && (
                <div className="flex justify-between">
                  <span className="text-gray-600">UI ID:</span>
                  <code className="bg-purple-50 text-purple-700 px-2 py-0.5 rounded">
                    {button.ui_id}
                  </code>
                </div>
              )}
              {button.integration_id && (
                <div className="flex justify-between">
                  <span className="text-gray-600">Integration ID:</span>
                  <code className="bg-blue-50 text-blue-700 px-2 py-0.5 rounded">
                    {button.integration_id}
                  </code>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-gray-600">Tip:</span>
                <span className="font-medium">
                  {button.button_type === 'row' && '📄 Satır'}
                  {button.button_type === 'genel' && '🌐 Genel'}
                  {button.button_type === 'bulk' && '📦 Toplu'}
                  {button.button_type === 'dialog_button' && '💬 Dialog Butonu'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Fonksiyon:</span>
                <code className="bg-gray-100 px-2 py-0.5 rounded text-xs">
                  {button.function_name}
                </code>
              </div>
              {button.show_condition && (
                <div className="flex justify-between">
                  <span className="text-gray-600">Koşul:</span>
                  <code className="bg-yellow-50 px-2 py-0.5 rounded text-xs">
                    {button.show_condition}
                  </code>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-gray-600">Onay:</span>
                <span>
                  {button.requires_confirmation ? (
                    <span className="text-green-600">✓ Evet</span>
                  ) : (
                    <span className="text-gray-400">- Hayır</span>
                  )}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Sıra:</span>
                <span className="font-medium">{button.order}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {filteredButtons.length === 0 && (
        <div className="text-center py-12 bg-white border rounded-lg">
          <MousePointerClick className="w-16 h-16 mx-auto text-gray-300 mb-4" />
          <p className="text-gray-600">Henüz buton eklenmemiş</p>
        </div>
      )}

      {/* Edit Dialog */}
      {editingButtonId && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] overflow-hidden">
            <CreateButtonForm
              buttonId={editingButtonId}
              onClose={() => {
                setEditingButtonId(null);
                fetchData(); // Refresh list after edit
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
