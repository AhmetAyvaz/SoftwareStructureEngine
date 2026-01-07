/**
 * Column List Component
 * Shows all columns with their metadata
 */
import { useState, useEffect } from 'react';
import { Columns, Edit, Trash2, Table, X, Link2 } from 'lucide-react';
import CreateColumnForm from './CreateColumnForm';
import TableDisplayName from '../shared/TableDisplayName';

interface ColumnMetadata {
  id: number;
  table: number;
  table_name?: string;
  dialog_name?: string;
  source_type?: 'table' | 'dialog';
  column_name: string;
  display_name: string;
  data_type: string;
  input_type: string;
  is_visible_in_table: boolean;
  is_visible_in_form: boolean;
  is_required: boolean;
  order: number;
  data_source?: string;
  integration_id?: string;
  ui_id?: string;
}

interface TableInfo {
  id: number;
  display_name: string;
  actual_db_table: string;
  is_shared: boolean;
}

export default function ColumnList() {
  const [columns, setColumns] = useState<ColumnMetadata[]>([]);
  const [tables, setTables] = useState<Record<number, TableInfo | string>>({});
  const [loading, setLoading] = useState(true);
  const [selectedTable, setSelectedTable] = useState<number | 'all'>('all');
  const [editingColumnId, setEditingColumnId] = useState<number | null>(null);

  // Yeni filtreler
  const [searchColumnName, setSearchColumnName] = useState('');
  const [searchDisplayName, setSearchDisplayName] = useState('');
  const [selectedDataType, setSelectedDataType] = useState<string>('all');
  const [filterVisibleInTable, setFilterVisibleInTable] = useState<string>('all');
  const [filterVisibleInForm, setFilterVisibleInForm] = useState<string>('all');
  const [filterRequired, setFilterRequired] = useState<string>('all');
  const [filterIntegration, setFilterIntegration] = useState<string>('all');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      // Fetch tables (including dialog tables)
      const tablesRes = await fetch('/api/metadata/tables/?display_location=all');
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

      // Fetch dialogs
      const dialogsRes = await fetch('/api/metadata/dialogs/');
      const dialogsData = await dialogsRes.json();

      // Create a map of column_id -> dialog_name
      const columnToDialogMap: Record<number, string> = {};
      dialogsData.forEach((dialog: any) => {
        if (dialog.fields && Array.isArray(dialog.fields)) {
          dialog.fields.forEach((field: any) => {
            if (field.column_mapping?.column_id) {
              columnToDialogMap[field.column_mapping.column_id] = dialog.title || dialog.dialog_name;
            }
          });
        }
      });

      // Fetch columns
      const columnsRes = await fetch('/api/metadata/columns/');
      const columnsData = await columnsRes.json();

      // Enrich columns with dialog info
      const enrichedColumns = columnsData.map((col: any) => ({
        ...col,
        dialog_name: columnToDialogMap[col.id],
        source_type: columnToDialogMap[col.id] ? 'dialog' : 'table',
        table_name: tablesMap[col.table]?.display_name
      }));

      setColumns(enrichedColumns);
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Bu sütunu silmek istediğinize emin misiniz?')) return;

    try {
      await fetch(`/api/metadata/columns/${id}/`, { method: 'DELETE' });
      setColumns(columns.filter((c) => c.id !== id));
      alert('✅ Sütun silindi');
    } catch (error) {
      alert('❌ Silme hatası: ' + error);
    }
  };

  const filteredColumns = columns.filter((column) => {
    // Tablo filtresi
    if (selectedTable !== 'all' && column.table !== selectedTable) {
      return false;
    }

    // Sütun adı filtresi
    if (searchColumnName && !column.column_name.toLowerCase().includes(searchColumnName.toLowerCase())) {
      return false;
    }

    // Görünüm adı filtresi
    if (searchDisplayName && !column.display_name.toLowerCase().includes(searchDisplayName.toLowerCase())) {
      return false;
    }

    // Veri tipi filtresi
    if (selectedDataType !== 'all' && column.data_type !== selectedDataType) {
      return false;
    }

    // Tabloda görünür filtresi
    if (filterVisibleInTable === 'yes' && !column.is_visible_in_table) {
      return false;
    }
    if (filterVisibleInTable === 'no' && column.is_visible_in_table) {
      return false;
    }

    // Formda görünür filtresi
    if (filterVisibleInForm === 'yes' && !column.is_visible_in_form) {
      return false;
    }
    if (filterVisibleInForm === 'no' && column.is_visible_in_form) {
      return false;
    }

    // Zorunlu filtresi
    if (filterRequired === 'yes' && !column.is_required) {
      return false;
    }
    if (filterRequired === 'no' && column.is_required) {
      return false;
    }

    // Entegrasyon filtresi
    if (filterIntegration !== 'all') {
      const hasIntegration = column.data_source && column.data_source !== 'manual';
      if (filterIntegration === 'yes' && !hasIntegration) {
        return false;
      }
      if (filterIntegration === 'no' && hasIntegration) {
        return false;
      }
    }

    return true;
  });

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <p className="text-gray-600 mt-2">Sütunlar yükleniyor...</p>
      </div>
    );
  }

  const uniqueTableIds = Array.from(new Set(columns.map((c) => c.table)));
  const uniqueDataTypes = Array.from(new Set(columns.map((c) => c.data_type)));

  return (
    <div className="space-y-4">
      {/* Gelişmiş Filtreler */}
      <div className="bg-gray-50 border rounded-lg p-4">
        <h4 className="text-sm font-semibold text-gray-700 mb-3">Filtreler</h4>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Tablo Filtresi */}
          <div>
            <label className="text-xs text-gray-600 mb-1 block">Tablo</label>
            <select
              value={selectedTable}
              onChange={(e) => setSelectedTable(e.target.value === 'all' ? 'all' : Number(e.target.value))}
              className="w-full px-3 py-1.5 border rounded-lg text-sm"
            >
              <option value="all">Tümü</option>
              {uniqueTableIds.map((tableId) => {
                const table = tables[tableId];
                if (!table) return null;
                const tableInfo = typeof table === 'string' ? { display_name: table, actual_db_table: '', is_shared: false } : table;
                return (
                  <option key={tableId} value={tableId}>
                    {tableInfo.display_name} {tableInfo.actual_db_table ? `(${tableInfo.actual_db_table})` : ''}{tableInfo.is_shared ? ' 🔗' : ''}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Sütun Adı Arama */}
          <div>
            <label className="text-xs text-gray-600 mb-1 block">Sütun Adı</label>
            <input
              type="text"
              placeholder="Ara..."
              value={searchColumnName}
              onChange={(e) => setSearchColumnName(e.target.value)}
              className="w-full px-3 py-1.5 border rounded-lg text-sm"
            />
          </div>

          {/* Görünüm Adı Arama */}
          <div>
            <label className="text-xs text-gray-600 mb-1 block">Görünüm Adı</label>
            <input
              type="text"
              placeholder="Ara..."
              value={searchDisplayName}
              onChange={(e) => setSearchDisplayName(e.target.value)}
              className="w-full px-3 py-1.5 border rounded-lg text-sm"
            />
          </div>

          {/* Veri Tipi */}
          <div>
            <label className="text-xs text-gray-600 mb-1 block">Veri Tipi</label>
            <select
              value={selectedDataType}
              onChange={(e) => setSelectedDataType(e.target.value)}
              className="w-full px-3 py-1.5 border rounded-lg text-sm"
            >
              <option value="all">Tümü</option>
              {uniqueDataTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          {/* Tabloda Görünür */}
          <div>
            <label className="text-xs text-gray-600 mb-1 block">Tabloda</label>
            <select
              value={filterVisibleInTable}
              onChange={(e) => setFilterVisibleInTable(e.target.value)}
              className="w-full px-3 py-1.5 border rounded-lg text-sm"
            >
              <option value="all">Tümü</option>
              <option value="yes">Görünür</option>
              <option value="no">Gizli</option>
            </select>
          </div>

          {/* Formda Görünür */}
          <div>
            <label className="text-xs text-gray-600 mb-1 block">Formda</label>
            <select
              value={filterVisibleInForm}
              onChange={(e) => setFilterVisibleInForm(e.target.value)}
              className="w-full px-3 py-1.5 border rounded-lg text-sm"
            >
              <option value="all">Tümü</option>
              <option value="yes">Görünür</option>
              <option value="no">Gizli</option>
            </select>
          </div>

          {/* Zorunlu */}
          <div>
            <label className="text-xs text-gray-600 mb-1 block">Zorunlu</label>
            <select
              value={filterRequired}
              onChange={(e) => setFilterRequired(e.target.value)}
              className="w-full px-3 py-1.5 border rounded-lg text-sm"
            >
              <option value="all">Tümü</option>
              <option value="yes">Evet</option>
              <option value="no">Hayır</option>
            </select>
          </div>

          {/* Entegrasyon */}
          <div>
            <label className="text-xs text-gray-600 mb-1 block">Entegrasyon</label>
            <select
              value={filterIntegration}
              onChange={(e) => setFilterIntegration(e.target.value)}
              className="w-full px-3 py-1.5 border rounded-lg text-sm"
            >
              <option value="all">Tümü</option>
              <option value="yes">Var</option>
              <option value="no">Yok</option>
            </select>
          </div>
        </div>

        {/* Sonuç Sayısı ve Temizle Butonu */}
        <div className="flex items-center justify-between mt-3 pt-3 border-t">
          <p className="text-sm text-gray-600">
            <span className="font-semibold">{filteredColumns.length}</span> sütun gösteriliyor
            {filteredColumns.length !== columns.length && (
              <span className="text-gray-500"> (toplam {columns.length})</span>
            )}
          </p>
          <button
            onClick={() => {
              setSelectedTable('all');
              setSearchColumnName('');
              setSearchDisplayName('');
              setSelectedDataType('all');
              setFilterVisibleInTable('all');
              setFilterVisibleInForm('all');
              setFilterRequired('all');
              setFilterIntegration('all');
            }}
            className="text-sm text-blue-600 hover:text-blue-700 font-medium flex items-center gap-1"
          >
            <X className="w-4 h-4" />
            Filtreleri Temizle
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border rounded-lg overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase">
                Tablo
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase">
                Sütun Adı
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase">
                Görünüm Adı
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase">
                Tip
              </th>
              <th className="px-4 py-3 text-center text-xs font-medium text-gray-600 uppercase">
                Tabloda
              </th>
              <th className="px-4 py-3 text-center text-xs font-medium text-gray-600 uppercase">
                Formda
              </th>
              <th className="px-4 py-3 text-center text-xs font-medium text-gray-600 uppercase">
                Zorunlu
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-600 uppercase">
                Entegrasyon
              </th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-600 uppercase">
                İşlemler
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filteredColumns.map((column) => {
              const tableEntry = tables[column.table];
              const tableName = column.table_name || (typeof tableEntry === 'string' ? tableEntry : (tableEntry as TableInfo)?.display_name || '');
              return (
              <tr key={column.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2 text-sm">
                      <Table className="w-4 h-4 text-gray-400" />
                      <span className="font-medium">{tableName}</span>
                    </div>
                    {column.dialog_name && (
                      <div className="flex items-center gap-1 text-xs text-purple-600 bg-purple-50 px-2 py-0.5 rounded w-fit">
                        <span className="font-medium">📋 Dialog:</span>
                        <span>{column.dialog_name}</span>
                      </div>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <code className="text-xs bg-gray-100 px-2 py-1 rounded">
                    {column.column_name}
                  </code>
                </td>
                <td className="px-4 py-3 text-sm font-medium">
                  {column.display_name}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-col gap-1">
                    <span className="text-xs text-gray-600">
                      {column.data_type}
                    </span>
                    <span className="text-xs text-gray-400">
                      ({column.input_type})
                    </span>
                  </div>
                </td>
                <td className="px-4 py-3 text-center">
                  {column.is_visible_in_table ? (
                    <span className="text-green-600">✓</span>
                  ) : (
                    <span className="text-gray-300">-</span>
                  )}
                </td>
                <td className="px-4 py-3 text-center">
                  {column.is_visible_in_form ? (
                    <span className="text-green-600">✓</span>
                  ) : (
                    <span className="text-gray-300">-</span>
                  )}
                </td>
                <td className="px-4 py-3 text-center">
                  {column.is_required ? (
                    <span className="text-red-600">*</span>
                  ) : (
                    <span className="text-gray-300">-</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-col gap-1">
                    <span className="text-xs font-medium">
                      {column.data_source === 'manual' && '📝 Manuel'}
                      {column.data_source === 'auto_func' && '⚙️ Otomatik'}
                      {column.data_source === 'external_readonly' && '🌐 Salt Okunur'}
                      {column.data_source === 'dynamic_select' && '🔍 Dinamik'}
                      {!column.data_source && '📝 Manuel'}
                    </span>
                    {column.ui_id && (
                      <code className="text-[10px] bg-purple-50 text-purple-700 px-1 py-0.5 rounded">
                        UI: {column.ui_id}
                      </code>
                    )}
                    {column.integration_id && (
                      <code className="text-[10px] bg-blue-50 text-blue-700 px-1 py-0.5 rounded">
                        INT: {column.integration_id}
                      </code>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={() => setEditingColumnId(column.id)}
                      className="p-1.5 hover:bg-blue-50 rounded transition-colors"
                      title="Düzenle"
                    >
                      <Edit className="w-4 h-4 text-blue-600" />
                    </button>
                    <button
                      onClick={() => handleDelete(column.id)}
                      className="p-1.5 hover:bg-red-50 rounded transition-colors"
                      title="Sil"
                    >
                      <Trash2 className="w-4 h-4 text-red-600" />
                    </button>
                  </div>
                </td>
              </tr>
            );
            })}
          </tbody>
        </table>

        {filteredColumns.length === 0 && (
          <div className="text-center py-12">
            <Columns className="w-16 h-16 mx-auto text-gray-300 mb-4" />
            <p className="text-gray-600">Henüz sütun eklenmemiş</p>
          </div>
        )}
      </div>

      {/* Edit Dialog */}
      {editingColumnId && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
            <CreateColumnForm
              columnId={editingColumnId}
              onClose={() => {
                setEditingColumnId(null);
                fetchData(); // Refresh list after edit
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
