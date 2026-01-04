/**
 * Table Field List Component
 * Lists and manages tables for use in dialogs (display_location='dialog_only')
 */
import { useState, useEffect } from 'react';
import { Table as TableIcon, Edit, Trash2, Database, Columns } from 'lucide-react';
import DatabaseSchemaBuilder from './DatabaseSchemaBuilder';
import TableDisplayName from '../shared/TableDisplayName';

interface TableMetadata {
  id: number;
  table_name: string;
  display_name: string;
  actual_db_table: string;
  is_shared: boolean;
  description: string;
  display_location: string;
  column_count: number;
}

interface TableFieldListProps {
  showCreateForm?: boolean;
  onCloseCreateForm?: () => void;
}

export default function TableFieldList({ showCreateForm: externalShowCreateForm, onCloseCreateForm }: TableFieldListProps) {
  const [tables, setTables] = useState<TableMetadata[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingTableId, setEditingTableId] = useState<number | null>(null);
  const [internalShowCreateForm, setInternalShowCreateForm] = useState(false);

  const showCreateForm = externalShowCreateForm ?? internalShowCreateForm;

  useEffect(() => {
    fetchTables();
  }, []);

  const fetchTables = async () => {
    try {
      const token = localStorage.getItem('access_token');
      const res = await fetch('/api/metadata/tables/?display_location=dialog_only', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      const data = await res.json();
      setTables(data);
    } catch (error) {
      console.error('Failed to fetch dialog tables:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: number, tableName: string) => {
    if (!confirm(`"${tableName}" tablosunu silmek istediğinize emin misiniz? Bu işlem geri alınamaz!`)) return;

    try {
      const token = localStorage.getItem('access_token');
      await fetch(`/api/metadata/tables/${id}/`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      setTables(tables.filter((t) => t.id !== id));
      alert('✅ Tablo silindi');
    } catch (error) {
      alert('❌ Silme hatası: ' + error);
    }
  };

  const handleFormClose = () => {
    setEditingTableId(null);
    setInternalShowCreateForm(false);
    if (onCloseCreateForm) {
      onCloseCreateForm();
    }
    fetchTables(); // Refresh list
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <p className="text-gray-600 mt-2">Tablo alanları yükleniyor...</p>
      </div>
    );
  }

  if (editingTableId || showCreateForm) {
    return (
      <DatabaseSchemaBuilder
        tableId={editingTableId || undefined}
        onClose={handleFormClose}
        forceDisplayLocation="dialog_only"
      />
    );
  }

  return (
    <div className="space-y-4">
      {tables.length === 0 ? (
        <div className="text-center py-12 bg-gray-50 rounded-lg border-2 border-dashed">
          <Database className="w-12 h-12 text-gray-400 mx-auto mb-3" />
          <p className="text-gray-600 font-medium">Henüz dialog tablosu oluşturulmamış</p>
          <p className="text-gray-500 text-sm mt-1">
            Dialog'larda gösterilecek tablolar oluşturmak için yukarıdaki "Yeni Dialog Tablosu" butonuna tıklayın
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {tables.map((table) => (
            <div
              key={table.id}
              className="bg-white border rounded-lg p-4 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between">
                {/* Table Info */}
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <TableIcon className="w-5 h-5 text-blue-600" />
                    <h3 className="font-semibold text-gray-900">
                      <TableDisplayName
                        displayName={table.display_name}
                        actualDbTable={table.actual_db_table}
                        isShared={table.is_shared}
                        showBadge={true}
                      />
                    </h3>
                    <span className="px-2 py-1 rounded text-xs font-medium bg-blue-100 text-blue-700">
                      Dialog Tablosu
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
                    <div className="flex items-center gap-2 text-gray-600">
                      <Database className="w-4 h-4" />
                      <span className="font-mono text-xs">{table.table_name}</span>
                    </div>

                    <div className="flex items-center gap-2 text-gray-600">
                      <Columns className="w-4 h-4" />
                      <span>{table.column_count || 0} sütun</span>
                    </div>
                  </div>

                  {table.description && (
                    <p className="text-sm text-gray-500 mt-2">{table.description}</p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setEditingTableId(table.id)}
                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    title="Düzenle"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(table.id, table.display_name)}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Sil"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Summary */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm">
        <div className="flex items-start gap-2">
          <TableIcon className="w-5 h-5 text-blue-600 mt-0.5" />
          <div>
            <p className="font-medium text-blue-900">
              Toplam {tables.length} dialog tablosu tanımlı
            </p>
            <p className="text-blue-700 mt-1">
              Bu tablolar sadece dialog ekranlarında gösterilir ve sidebar'da listelenmez. Oluşturulan sütunlar "Sütunlar" sekmesinde de görünür.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
