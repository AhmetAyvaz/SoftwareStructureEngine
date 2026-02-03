/**
 * Table Relationships Component
 * Manages table-to-table relationships (Foreign Keys)
 */
import { useState, useEffect } from 'react';
import { Plus, Search, Filter, Loader2, AlertCircle, Link2, CheckCircle, Clock, XCircle } from 'lucide-react';
import RelationshipCard from './RelationshipCard';
import CreateRelationshipModal from './CreateRelationshipModal';

interface TableRelationship {
  id: number;
  name: string;
  description: string;
  relationship_type: 'one_to_many' | 'many_to_many';
  source_table: number;
  source_table_name: string;
  source_table_display: string;
  source_column: string;
  target_table: number;
  target_table_name: string;
  target_table_display: string;
  target_column: string;
  junction_table_name?: string;
  on_delete: 'CASCADE' | 'SET_NULL' | 'PROTECT' | 'RESTRICT';
  is_active: boolean;
  is_applied_to_db: boolean;
  created_at: string;
}

interface Table {
  id: number;
  table_name: string;
  display_name: string;
}

export default function TableRelationships() {
  const [relationships, setRelationships] = useState<TableRelationship[]>([]);
  const [tables, setTables] = useState<Table[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [filterTable, setFilterTable] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  useEffect(() => {
    fetchRelationships();
    fetchTables();
  }, []);

  const fetchRelationships = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/metadata/table-relationships/');
      if (response.ok) {
        const data = await response.json();
        setRelationships(data);
      } else {
        console.error('Failed to fetch relationships');
      }
    } catch (error) {
      console.error('Error fetching relationships:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchTables = async () => {
    try {
      const response = await fetch('/api/metadata/tables/');
      if (response.ok) {
        const data = await response.json();
        setTables(data);
      }
    } catch (error) {
      console.error('Error fetching tables:', error);
    }
  };

  // Filter relationships
  const filteredRelationships = relationships.filter((rel) => {
    // Search filter
    if (searchTerm && !rel.name.toLowerCase().includes(searchTerm.toLowerCase())) {
      return false;
    }

    // Table filter
    if (filterTable !== 'all') {
      if (rel.source_table_name !== filterTable && rel.target_table_name !== filterTable) {
        return false;
      }
    }

    // Type filter
    if (filterType !== 'all' && rel.relationship_type !== filterType) {
      return false;
    }

    // Status filter
    if (filterStatus === 'applied' && !rel.is_applied_to_db) {
      return false;
    }
    if (filterStatus === 'pending' && rel.is_applied_to_db) {
      return false;
    }
    if (filterStatus === 'inactive' && rel.is_active) {
      return false;
    }

    return true;
  });

  // Stats
  const stats = {
    total: relationships.length,
    applied: relationships.filter(r => r.is_applied_to_db).length,
    pending: relationships.filter(r => !r.is_applied_to_db && r.is_active).length,
    oneToMany: relationships.filter(r => r.relationship_type === 'one_to_many').length,
    manyToMany: relationships.filter(r => r.relationship_type === 'many_to_many').length,
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <span className="ml-2 text-gray-600">İlişkiler yükleniyor...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
            <Link2 className="w-5 h-5" />
            Tablo İlişkileri
          </h3>
          <p className="text-sm text-gray-600 mt-1">
            Tablolar arası Foreign Key ilişkilerini yönetin
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Yeni İlişki
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <div className="bg-white border rounded-lg p-4">
          <div className="text-2xl font-bold text-gray-800">{stats.total}</div>
          <div className="text-xs text-gray-600">Toplam İlişki</div>
        </div>
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <div className="text-2xl font-bold text-green-700">{stats.applied}</div>
          <div className="text-xs text-green-600 flex items-center gap-1">
            <CheckCircle className="w-3 h-3" />
            Veritabanında
          </div>
        </div>
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="text-2xl font-bold text-yellow-700">{stats.pending}</div>
          <div className="text-xs text-yellow-600 flex items-center gap-1">
            <Clock className="w-3 h-3" />
            Beklemede
          </div>
        </div>
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="text-2xl font-bold text-blue-700">{stats.oneToMany}</div>
          <div className="text-xs text-blue-600">1-to-Many (1:N)</div>
        </div>
        <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
          <div className="text-2xl font-bold text-purple-700">{stats.manyToMany}</div>
          <div className="text-xs text-purple-600">Many-to-Many (M:N)</div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border rounded-lg p-4">
        <div className="flex items-center gap-2 mb-3">
          <Filter className="w-4 h-4 text-gray-600" />
          <span className="text-sm font-medium text-gray-700">Filtrele</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="İlişki adı ara..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Table Filter */}
          <select
            value={filterTable}
            onChange={(e) => setFilterTable(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">Tüm Tablolar</option>
            {tables.map((table) => (
              <option key={table.id} value={table.table_name}>
                {table.display_name}
              </option>
            ))}
          </select>

          {/* Type Filter */}
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">Tüm Tipler</option>
            <option value="one_to_many">1-to-Many (1:N)</option>
            <option value="many_to_many">Many-to-Many (M:N)</option>
          </select>

          {/* Status Filter */}
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">Tüm Durumlar</option>
            <option value="applied">✅ Veritabanında</option>
            <option value="pending">⏳ Beklemede</option>
            <option value="inactive">❌ Pasif</option>
          </select>
        </div>
      </div>

      {/* Relationship List */}
      {filteredRelationships.length === 0 ? (
        <div className="bg-white border rounded-lg p-12 text-center">
          <AlertCircle className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-600">
            {searchTerm || filterTable !== 'all' || filterType !== 'all' || filterStatus !== 'all'
              ? 'Filtreye uygun ilişki bulunamadı'
              : 'Henüz ilişki oluşturulmamış'}
          </p>
          {!searchTerm && filterTable === 'all' && (
            <button
              onClick={() => setShowCreateModal(true)}
              className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              İlk İlişkiyi Oluştur
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredRelationships.map((relationship) => (
            <RelationshipCard
              key={relationship.id}
              relationship={relationship}
              onRefresh={fetchRelationships}
            />
          ))}
        </div>
      )}

      {/* Create Modal */}
      {showCreateModal && (
        <CreateRelationshipModal
          onClose={() => setShowCreateModal(false)}
          onSuccess={fetchRelationships}
        />
      )}
    </div>
  );
}
