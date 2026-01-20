/**
 * Table List Component
 * Shows all existing tables with their metadata
 */
import { useState, useEffect } from 'react';
import { Table, Eye, Columns, MousePointerClick, ExternalLink, Trash2, Edit } from 'lucide-react';
import DatabaseSchemaBuilder from './DatabaseSchemaBuilder';
import TableDisplayName from '../shared/TableDisplayName';
import { renderIcon } from '@/utils/getIconComponent';

interface TableMetadata {
  id: number;
  table_name: string;
  integration_id: string;
  display_name: string;
  description: string;
  database_alias: string;
  icon: string;
  default_page_size: number;
  created_at: string;
  actual_db_table: string;
  is_shared: boolean;
  is_parent?: boolean;
  is_child?: boolean;
  parent_table?: string;
}

interface TableListProps {
  filter?: 'all' | 'parent' | 'child' | 'independent';
}

export default function TableList({ filter = 'all' }: TableListProps) {
  const [tables, setTables] = useState<TableMetadata[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingTableId, setEditingTableId] = useState<number | null>(null);

  useEffect(() => {
    fetchTables();
  }, [filter]);

  const fetchTables = async () => {
    setLoading(true);
    try {
      // Only fetch page tables (not dialog_only)
      const response = await fetch('/api/metadata/tables/?display_location=page');
      const data = await response.json();

      // Apply client-side filtering based on table type
      let filteredData = data;
      if (filter === 'parent') {
        filteredData = data.filter((t: TableMetadata) => t.is_parent === true);
      } else if (filter === 'child') {
        filteredData = data.filter((t: TableMetadata) => t.is_child === true);
      } else if (filter === 'independent') {
        filteredData = data.filter((t: TableMetadata) => !t.is_parent && !t.is_child);
      }

      setTables(filteredData);
    } catch (error) {
      console.error('Failed to fetch tables:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (table: TableMetadata) => {
    const confirmed = window.confirm(
      `"${table.display_name}" sayfasını silmek istediğinizden emin misiniz?\n\n` +
      `⚠️ UYARI: Bu işlem:\n` +
      `- Sayfa metadata'sını siler\n` +
      `- Veritabanı tablosunu SİLMEZ (güvenlik için)\n` +
      `- Geri alınamaz!\n\n` +
      `Devam edilsin mi?`
    );

    if (!confirmed) return;

    try {
      const response = await fetch(`/api/metadata/tables/${table.table_name}/`, {
        method: 'DELETE',
      });

      if (response.ok) {
        alert(`✅ "${table.display_name}" sayfası silindi!`);
        fetchTables(); // Reload list
      } else {
        const errorData = await response.json().catch(() => ({}));
        alert(`❌ Silme işlemi başarısız! ${errorData.error || 'Lütfen tekrar deneyin.'}`);
      }
    } catch (error) {
      console.error('Delete failed:', error);
      alert('❌ Bir hata oluştu!');
    }
  };

  return (
    <div className="space-y-4">
      {loading ? (
        <div className="text-center py-12">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <p className="text-gray-600 mt-2">Tablolar yükleniyor...</p>
        </div>
      ) : tables.length === 0 ? (
        <div className="text-center py-12">
          <Table className="w-16 h-16 mx-auto text-gray-300 mb-4" />
          <p className="text-gray-600">Henüz sayfa tablosu eklenmemiş</p>
          <p className="text-sm text-gray-500 mt-1">
            Yeni tablo eklemek için yukarıdaki "Yeni Tablo" butonuna tıklayın
          </p>
        </div>
      ) : (
        <>
          <p className="text-sm text-gray-600">
            Toplam {tables.length} tablo bulundu
          </p>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {tables.map((table) => (
          <div
            key={table.id}
            className="bg-white border rounded-lg p-4 hover:shadow-lg transition-shadow"
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="text-blue-600">
                  {renderIcon(table.icon, "w-8 h-8")}
                </div>
                <div>
                  <h4 className="font-semibold text-gray-800">
                    <TableDisplayName
                      displayName={table.display_name}
                      actualDbTable={table.actual_db_table}
                      isShared={table.is_shared}
                    />
                  </h4>
                </div>
              </div>
              <div className="flex gap-1">
                <a
                  href={`/table/${table.table_name}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1 hover:bg-blue-50 rounded transition-colors"
                  title="Sayfayı Aç"
                >
                  <ExternalLink className="w-4 h-4 text-blue-600" />
                </a>
                <button
                  onClick={() => setEditingTableId(table.id)}
                  className="p-1 hover:bg-blue-50 rounded transition-colors"
                  title="Düzenle"
                >
                  <Edit className="w-4 h-4 text-blue-600" />
                </button>
                <button
                  onClick={() => handleDelete(table)}
                  className="p-1 hover:bg-red-50 rounded transition-colors"
                  title="Sayfayı Sil"
                >
                  <Trash2 className="w-4 h-4 text-red-600" />
                </button>
              </div>
            </div>

            {table.description && (
              <p className="text-sm text-gray-600 mb-3 line-clamp-2">
                {table.description}
              </p>
            )}

            {/* Table Type Badge */}
            <div className="flex gap-2 mb-3">
              {table.is_parent && (
                <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded font-medium">
                  🔷 Parent Table
                </span>
              )}
              {table.is_child && (
                <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded font-medium">
                  🔗 Child Table {table.parent_table && `→ ${table.parent_table}`}
                </span>
              )}
              {!table.is_parent && !table.is_child && (
                <span className="text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded font-medium">
                  📄 Independent
                </span>
              )}
            </div>

            {/* Integration ID Display */}
            <div className="mb-3">
              <div className="text-xs text-gray-500 mb-1">Integration ID:</div>
              <code className="text-xs bg-blue-50 text-blue-700 px-2 py-1 rounded font-mono border border-blue-200 inline-block">
                {table.integration_id}
              </code>
            </div>

            <div className="flex items-center gap-4 text-xs text-gray-500 mb-3">
              <div className="flex items-center gap-1">
                <Table className="w-3 h-3" />
                {table.database_alias}
              </div>
              <div className="flex items-center gap-1">
                <Eye className="w-3 h-3" />
                {table.default_page_size}/sayfa
              </div>
            </div>

            <div className="flex gap-2 pt-3 border-t">
              <button
                onClick={() => alert('Sütunları görüntüleme özelliği yakında...')}
                className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 text-xs border rounded hover:bg-gray-50 transition-colors"
              >
                <Columns className="w-3 h-3" />
                Sütunlar
              </button>
              <button
                onClick={() => alert('Butonları görüntüleme özelliği yakında...')}
                className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 text-xs border rounded hover:bg-gray-50 transition-colors"
              >
                <MousePointerClick className="w-3 h-3" />
                Butonlar
              </button>
            </div>
          </div>
        ))}
      </div>
        </>
      )}

      {/* Edit Dialog */}
      {editingTableId && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-5xl w-full max-h-[90vh] overflow-y-auto p-6">
            <DatabaseSchemaBuilder
              tableId={editingTableId}
              onClose={() => {
                setEditingTableId(null);
                fetchTables();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
