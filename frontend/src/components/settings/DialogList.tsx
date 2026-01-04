/**
 * Dialog List Component
 * Shows all existing dialogs with their metadata
 */
import { useState, useEffect } from 'react';
import { MessageSquare, Edit, Trash2, Table, X, Eye } from 'lucide-react';
import DialogCreatorNew from './DialogCreatorNew';
import TableDisplayName from '../shared/TableDisplayName';

interface DialogMetadata {
  id: number;
  dialog_name: string;
  integration_id: string;
  title: string;
  description?: string;
  dialog_type: string;
  table?: number;
  table_display_name?: string;
  table_actual_db_table?: string;
  table_is_shared?: boolean;
  table_is_parent?: boolean;
  table_is_child?: boolean;
  fields?: any[];
  actions?: any[];
  is_active: boolean;
  is_row_detail_dialog?: boolean;
  created_at: string;
  updated_at: string;
}

interface DialogListProps {
  showCreateDialog?: boolean;
  onCloseCreateDialog?: () => void;
}

export default function DialogList({ showCreateDialog = false, onCloseCreateDialog }: DialogListProps) {
  const [dialogs, setDialogs] = useState<DialogMetadata[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingDialogId, setEditingDialogId] = useState<number | null>(null);

  useEffect(() => {
    fetchDialogs();
  }, []);

  const fetchDialogs = async () => {
    try {
      const response = await fetch('/api/metadata/dialogs/');
      const data = await response.json();
      setDialogs(data);
    } catch (error) {
      console.error('Failed to fetch dialogs:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (dialog: DialogMetadata) => {
    const confirmed = window.confirm(
      `"${dialog.title}" dialog ekranını silmek istediğinizden emin misiniz?\n\n` +
      `Bu işlem geri alınamaz!`
    );

    if (!confirmed) return;

    try {
      const response = await fetch(`/api/metadata/dialogs/${dialog.id}/`, {
        method: 'DELETE',
      });

      if (response.ok) {
        alert(`✅ "${dialog.title}" dialog silindi!`);
        fetchDialogs(); // Reload list
      } else {
        alert('❌ Silme işlemi başarısız! Lütfen tekrar deneyin.');
      }
    } catch (error) {
      console.error('Delete failed:', error);
      alert('❌ Bir hata oluştu!');
    }
  };

  const handleCreateSuccess = () => {
    if (onCloseCreateDialog) {
      onCloseCreateDialog();
    }
    fetchDialogs();
  };

  const handleCancelCreate = () => {
    if (onCloseCreateDialog) {
      onCloseCreateDialog();
    }
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <p className="text-gray-600 mt-2">Dialoglar yükleniyor...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <p className="text-sm text-gray-600">
        Toplam {dialogs.length} dialog bulundu
      </p>

      {/* Dialog List */}
      {dialogs.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg border-2 border-dashed">
          <MessageSquare className="w-16 h-16 mx-auto text-gray-300 mb-4" />
          <p className="text-gray-600">Henüz dialog eklenmemiş</p>
          <p className="text-sm text-gray-500 mt-1">
            Yeni dialog eklemek için yukarıdaki "Yeni Dialog" butonuna tıklayın
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {dialogs.map((dialog) => (
            <div
              key={dialog.id}
              className="bg-white border rounded-lg p-4 hover:shadow-lg transition-shadow"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <MessageSquare className="text-blue-600" size={24} />
                  <div>
                    <h4 className="font-semibold text-gray-800">
                      {dialog.title}
                    </h4>
                    <p className="text-xs text-gray-500">{dialog.dialog_name}</p>
                  </div>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => setEditingDialogId(dialog.id)}
                    className="p-1 hover:bg-blue-50 rounded transition-colors"
                    title="Düzenle"
                  >
                    <Edit className="w-4 h-4 text-blue-600" />
                  </button>
                  <button
                    onClick={() => handleDelete(dialog)}
                    className="p-1 hover:bg-red-50 rounded transition-colors"
                    title="Dialog Sil"
                  >
                    <Trash2 className="w-4 h-4 text-red-600" />
                  </button>
                </div>
              </div>

              {dialog.description && (
                <p className="text-sm text-gray-600 mb-3 line-clamp-2">
                  {dialog.description}
                </p>
              )}

              {/* Integration ID Display */}
              <div className="mb-3">
                <div className="text-xs text-gray-500 mb-1">Integration ID:</div>
                <code className="text-xs bg-blue-50 text-blue-700 px-2 py-1 rounded font-mono border border-blue-200 inline-block">
                  {dialog.integration_id}
                </code>
              </div>

              <div className="flex items-center gap-4 text-xs text-gray-500 mb-3 flex-wrap">
                <div className="flex items-center gap-1">
                  <MessageSquare className="w-3 h-3" />
                  {dialog.dialog_type}
                </div>
                {dialog.table && dialog.table_display_name && dialog.table_actual_db_table && (
                  <div className="flex items-center gap-1">
                    <Table className="w-3 h-3" />
                    <TableDisplayName
                      displayName={dialog.table_display_name}
                      actualDbTable={dialog.table_actual_db_table}
                      isShared={dialog.table_is_shared || false}
                      showBadge={true}
                    />
                  </div>
                )}
                {dialog.table_is_parent && (
                  <div className="flex items-center gap-1 bg-blue-100 text-blue-700 px-2 py-0.5 rounded font-medium">
                    Dialog Parent
                  </div>
                )}
                {dialog.table_is_child && (
                  <div className="flex items-center gap-1 bg-green-100 text-green-700 px-2 py-0.5 rounded font-medium">
                    Dialog Child
                  </div>
                )}
                {dialog.is_row_detail_dialog && (
                  <div className="flex items-center gap-1 bg-purple-100 text-purple-700 px-2 py-0.5 rounded">
                    <Eye className="w-3 h-3" />
                    Kayıt Detayı
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-3 border-t">
                <div className="text-xs text-gray-500">
                  {dialog.fields?.length || 0} alan
                </div>
                <div className="text-xs text-gray-500">
                  {dialog.actions?.length || 0} aksiyon
                </div>
                <div className={`text-xs font-medium ${dialog.is_active ? 'text-green-600' : 'text-gray-400'}`}>
                  {dialog.is_active ? '● Aktif' : '○ Pasif'}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Dialog Modal */}
      {showCreateDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-5xl w-full max-h-[95vh] overflow-y-auto relative">
            <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between">
              <h3 className="text-xl font-bold text-gray-900">Yeni Dialog Oluştur</h3>
              <button
                onClick={handleCancelCreate}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6">
              <DialogCreatorNew onSuccess={handleCreateSuccess} onCancel={handleCancelCreate} />
            </div>
          </div>
        </div>
      )}

      {/* Edit Dialog Modal */}
      {editingDialogId && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-5xl w-full max-h-[95vh] overflow-y-auto relative">
            <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between">
              <h3 className="text-xl font-bold text-gray-900">Dialog Düzenle</h3>
              <button
                onClick={() => setEditingDialogId(null)}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6">
              <DialogCreatorNew
                dialogId={editingDialogId}
                onSuccess={() => {
                  setEditingDialogId(null);
                  fetchDialogs();
                }}
                onCancel={() => setEditingDialogId(null)}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
