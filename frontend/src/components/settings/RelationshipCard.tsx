/**
 * Relationship Card Component
 * Displays a single table relationship with actions
 */
import { useState } from 'react';
import {
  ArrowRight,
  ArrowRightLeft,
  Edit,
  Trash2,
  CheckCircle,
  Clock,
  XCircle,
  Play,
  StopCircle,
  Loader2,
  AlertTriangle
} from 'lucide-react';

interface TableRelationship {
  id: number;
  name: string;
  description: string;
  relationship_type: 'one_to_many' | 'many_to_many';
  source_table_name: string;
  source_table_display: string;
  source_column: string;
  target_table_name: string;
  target_table_display: string;
  target_column: string;
  junction_table_name?: string;
  on_delete: 'CASCADE' | 'SET_NULL' | 'PROTECT' | 'RESTRICT';
  is_active: boolean;
  is_applied_to_db: boolean;
  created_at: string;
}

interface RelationshipCardProps {
  relationship: TableRelationship;
  onRefresh: () => void;
}

export default function RelationshipCard({ relationship, onRefresh }: RelationshipCardProps) {
  const [loading, setLoading] = useState(false);
  const [actionType, setActionType] = useState<string>('');

  const handleApply = async () => {
    if (!confirm(`"${relationship.name}" ilişkisini veritabanına uygulamak istediğinizden emin misiniz?\n\nBu işlem gerçek Foreign Key constraint oluşturacak.`)) {
      return;
    }

    try {
      setLoading(true);
      setActionType('apply');

      const response = await fetch(`/api/metadata/table-relationships/${relationship.id}/apply/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();

      if (response.ok) {
        alert(`✅ ${data.message}`);
        onRefresh();
      } else {
        alert(`❌ Hata: ${data.message}`);
      }
    } catch (error) {
      console.error('Error applying relationship:', error);
      alert('❌ Bağlantı hatası');
    } finally {
      setLoading(false);
      setActionType('');
    }
  };

  const handleRemove = async () => {
    if (!confirm(`"${relationship.name}" ilişkisini veritabanından kaldırmak istediğinizden emin misiniz?\n\nForeign Key constraint silinecek ancak metadata korunacak.`)) {
      return;
    }

    try {
      setLoading(true);
      setActionType('remove');

      const response = await fetch(`/api/metadata/table-relationships/${relationship.id}/remove/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      const data = await response.json();

      if (response.ok) {
        alert(`✅ ${data.message}`);
        onRefresh();
      } else {
        alert(`❌ Hata: ${data.message}`);
      }
    } catch (error) {
      console.error('Error removing relationship:', error);
      alert('❌ Bağlantı hatası');
    } finally {
      setLoading(false);
      setActionType('');
    }
  };

  const handleDelete = async () => {
    if (relationship.is_applied_to_db) {
      alert('❌ İlişki veritabanında aktif. Önce "Kaldır" butonuna basın.');
      return;
    }

    if (!confirm(`"${relationship.name}" ilişkisini kalıcı olarak silmek istediğinizden emin misiniz?\n\n⚠️ Bu işlem geri alınamaz!`)) {
      return;
    }

    try {
      setLoading(true);
      setActionType('delete');

      const response = await fetch(`/api/metadata/table-relationships/${relationship.id}/`, {
        method: 'DELETE',
      });

      if (response.ok || response.status === 204) {
        alert('✅ İlişki silindi');
        onRefresh();
      } else {
        const data = await response.json();
        alert(`❌ Hata: ${data.message || 'Silme başarısız'}`);
      }
    } catch (error) {
      console.error('Error deleting relationship:', error);
      alert('❌ Bağlantı hatası');
    } finally {
      setLoading(false);
      setActionType('');
    }
  };

  // Status badge
  const getStatusBadge = () => {
    if (relationship.is_applied_to_db) {
      return (
        <div className="flex items-center gap-1 px-2 py-1 bg-green-100 text-green-700 rounded text-xs font-medium">
          <CheckCircle className="w-3 h-3" />
          Veritabanında
        </div>
      );
    } else if (relationship.is_active) {
      return (
        <div className="flex items-center gap-1 px-2 py-1 bg-yellow-100 text-yellow-700 rounded text-xs font-medium">
          <Clock className="w-3 h-3" />
          Beklemede
        </div>
      );
    } else {
      return (
        <div className="flex items-center gap-1 px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs font-medium">
          <XCircle className="w-3 h-3" />
          Pasif
        </div>
      );
    }
  };

  // Relationship type badge
  const getTypeBadge = () => {
    if (relationship.relationship_type === 'one_to_many') {
      return (
        <div className="flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs font-medium">
          <ArrowRight className="w-3 h-3" />
          1:N
        </div>
      );
    } else {
      return (
        <div className="flex items-center gap-1 px-2 py-1 bg-purple-100 text-purple-700 rounded text-xs font-medium">
          <ArrowRightLeft className="w-3 h-3" />
          M:N
        </div>
      );
    }
  };

  // ON DELETE badge
  const getOnDeleteBadge = () => {
    const colors = {
      CASCADE: 'bg-red-100 text-red-700',
      SET_NULL: 'bg-orange-100 text-orange-700',
      PROTECT: 'bg-gray-100 text-gray-700',
      RESTRICT: 'bg-gray-100 text-gray-700',
    };

    return (
      <div className={`px-2 py-1 rounded text-xs font-medium ${colors[relationship.on_delete]}`}>
        {relationship.on_delete}
      </div>
    );
  };

  return (
    <div className="bg-white border rounded-lg p-4 hover:shadow-lg transition-shadow">
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex-1">
          <h4 className="font-semibold text-gray-800 mb-1">{relationship.name}</h4>
          {relationship.description && (
            <p className="text-xs text-gray-600 line-clamp-2">{relationship.description}</p>
          )}
        </div>
        <div className="flex gap-1">
          {getStatusBadge()}
          {getTypeBadge()}
        </div>
      </div>

      {/* Relationship Visualization */}
      <div className="bg-gray-50 rounded-lg p-3 mb-3">
        {relationship.relationship_type === 'one_to_many' ? (
          <div className="flex items-center gap-2 text-sm">
            <div className="flex-1 text-right">
              <div className="font-medium text-gray-800">{relationship.source_table_display}</div>
              <div className="text-xs text-gray-600">{relationship.source_column}</div>
            </div>
            <ArrowRight className="w-5 h-5 text-blue-600 flex-shrink-0" />
            <div className="flex-1">
              <div className="font-medium text-gray-800">{relationship.target_table_display}</div>
              <div className="text-xs text-gray-600">{relationship.target_column}</div>
            </div>
          </div>
        ) : (
          <div className="space-y-2 text-sm">
            <div className="flex items-center gap-2">
              <div className="font-medium text-gray-800">{relationship.source_table_display}</div>
              <ArrowRightLeft className="w-4 h-4 text-purple-600" />
              <div className="font-medium text-gray-800">{relationship.target_table_display}</div>
            </div>
            {relationship.junction_table_name && (
              <div className="text-xs text-gray-600 text-center">
                via: {relationship.junction_table_name}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Metadata */}
      <div className="flex items-center gap-2 mb-3 text-xs">
        {getOnDeleteBadge()}
        <span className="text-gray-500">
          {new Date(relationship.created_at).toLocaleDateString('tr-TR')}
        </span>
      </div>

      {/* Actions */}
      <div className="flex gap-2 pt-3 border-t">
        {!relationship.is_applied_to_db ? (
          <button
            onClick={handleApply}
            disabled={loading}
            className="flex-1 flex items-center justify-center gap-1 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-sm transition-colors"
          >
            {loading && actionType === 'apply' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Play className="w-4 h-4" />
            )}
            Uygula
          </button>
        ) : (
          <button
            onClick={handleRemove}
            disabled={loading}
            className="flex-1 flex items-center justify-center gap-1 px-3 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-sm transition-colors"
          >
            {loading && actionType === 'remove' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <StopCircle className="w-4 h-4" />
            )}
            Kaldır
          </button>
        )}

        <button
          onClick={handleDelete}
          disabled={loading || relationship.is_applied_to_db}
          className="px-3 py-2 border border-red-200 text-red-600 rounded-lg hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed text-sm transition-colors"
          title={relationship.is_applied_to_db ? 'Önce veritabanından kaldırın' : 'İlişkiyi sil'}
        >
          {loading && actionType === 'delete' ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Trash2 className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Warning for CASCADE */}
      {relationship.on_delete === 'CASCADE' && relationship.is_applied_to_db && (
        <div className="mt-3 flex items-start gap-2 p-2 bg-red-50 border border-red-200 rounded text-xs text-red-700">
          <AlertTriangle className="w-3 h-3 mt-0.5 flex-shrink-0" />
          <span>Parent silindiğinde ilişkili kayıtlar otomatik silinir!</span>
        </div>
      )}
    </div>
  );
}
