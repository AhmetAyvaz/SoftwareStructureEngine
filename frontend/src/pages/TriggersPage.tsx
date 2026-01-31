import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Zap, Plus, Trash2, Edit2, Play, Check, X, Settings,
  Activity, AlertCircle, CheckCircle, Clock, Filter,
  ChevronDown, ChevronUp, RefreshCw, Eye, BarChart3,
  AlertTriangle, Info
} from 'lucide-react';
import { apiClient } from '@/services/api';
import type { TriggerConfig, TriggerConfigList, TriggerLog, TriggerStats } from '@/types';
import TriggerForm from '@/components/settings/TriggerForm';

const TriggersPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [selectedTrigger, setSelectedTrigger] = useState<TriggerConfig | null>(null);
  const [showLogs, setShowLogs] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingTriggerId, setEditingTriggerId] = useState<number | null>(null);
  const [selectedLogFilter, setSelectedLogFilter] = useState<{
    config?: number;
    status?: string;
  }>({});

  // Fetch triggers list
  const { data: triggers = [], isLoading: triggersLoading } = useQuery({
    queryKey: ['triggers'],
    queryFn: () => apiClient.getTriggers(),
  });

  // Fetch trigger stats
  const { data: stats } = useQuery({
    queryKey: ['trigger-stats'],
    queryFn: () => apiClient.getTriggerStats(),
  });

  // Fetch trigger logs
  const { data: logsData, isLoading: logsLoading } = useQuery({
    queryKey: ['trigger-logs', selectedLogFilter],
    queryFn: async () => {
      const response = await apiClient.getTriggerLogs(selectedLogFilter);
      // Handle both paginated {count, results} and plain array responses
      if (Array.isArray(response)) {
        return { count: response.length, results: response };
      }
      return response;
    },
    enabled: showLogs,
  });

  // Delete trigger mutation
  const deleteTriggerMutation = useMutation({
    mutationFn: (id: number) => apiClient.deleteTrigger(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['triggers'] });
      queryClient.invalidateQueries({ queryKey: ['trigger-stats'] });
      setSelectedTrigger(null);
    },
  });

  const handleDeleteTrigger = (id: number) => {
    if (confirm('Bu tetiklemeyi silmek istediğinizden emin misiniz?')) {
      deleteTriggerMutation.mutate(id);
    }
  };

  const handleViewDetails = async (triggerId: number) => {
    const fullTrigger = await apiClient.getTrigger(triggerId);
    setSelectedTrigger(fullTrigger);
  };

  const getStatusBadge = (status: string) => {
    const badges: Record<string, { color: string; icon: React.ReactNode }> = {
      success: { color: 'bg-green-100 text-green-800', icon: <CheckCircle className="w-3 h-3" /> },
      partial_success: { color: 'bg-yellow-100 text-yellow-800', icon: <AlertTriangle className="w-3 h-3" /> },
      failed: { color: 'bg-red-100 text-red-800', icon: <AlertCircle className="w-3 h-3" /> },
      skipped: { color: 'bg-gray-100 text-gray-800', icon: <Info className="w-3 h-3" /> },
    };
    const badge = badges[status] || badges.skipped;
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${badge.color}`}>
        {badge.icon}
        {status}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 rounded-lg">
                <Zap className="w-6 h-6 text-purple-600" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Tetiklemeler</h1>
                <p className="text-sm text-gray-600">
                  Entegrasyon webhook'larını izleyin, koşullar tanımlayın ve aksiyonlar tetikleyin
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowCreateForm(true)}
              className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Yeni Tetikleme
            </button>
          </div>
        </div>

        {/* Stats Dashboard */}
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-white rounded-lg shadow p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Toplam Tetikleme</p>
                  <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
                </div>
                <BarChart3 className="w-8 h-8 text-blue-500" />
              </div>
            </div>
            <div className="bg-white rounded-lg shadow p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Başarılı</p>
                  <p className="text-2xl font-bold text-green-600">{stats.success}</p>
                </div>
                <CheckCircle className="w-8 h-8 text-green-500" />
              </div>
            </div>
            <div className="bg-white rounded-lg shadow p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Başarısız</p>
                  <p className="text-2xl font-bold text-red-600">{stats.failed}</p>
                </div>
                <AlertCircle className="w-8 h-8 text-red-500" />
              </div>
            </div>
            <div className="bg-white rounded-lg shadow p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Ort. Süre</p>
                  <p className="text-2xl font-bold text-gray-900">{stats.avg_execution_time != null ? stats.avg_execution_time.toFixed(0) : '0'}ms</p>
                </div>
                <Clock className="w-8 h-8 text-orange-500" />
              </div>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="bg-white rounded-lg shadow mb-6">
          <div className="border-b border-gray-200">
            <div className="flex">
              <button
                onClick={() => setShowLogs(false)}
                className={`px-6 py-3 text-sm font-medium border-b-2 transition-colors ${
                  !showLogs
                    ? 'border-purple-600 text-purple-600'
                    : 'border-transparent text-gray-600 hover:text-gray-900'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Settings className="w-4 h-4" />
                  Tetikleme Yapılandırmaları
                </div>
              </button>
              <button
                onClick={() => setShowLogs(true)}
                className={`px-6 py-3 text-sm font-medium border-b-2 transition-colors ${
                  showLogs
                    ? 'border-purple-600 text-purple-600'
                    : 'border-transparent text-gray-600 hover:text-gray-900'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4" />
                  Çalıştırma Logları
                </div>
              </button>
            </div>
          </div>

          <div className="p-6">
            {!showLogs ? (
              /* Triggers List */
              <div className="space-y-4">
                {triggersLoading ? (
                  <div className="text-center py-8">
                    <RefreshCw className="w-8 h-8 animate-spin mx-auto text-gray-400" />
                    <p className="text-gray-600 mt-2">Yükleniyor...</p>
                  </div>
                ) : triggers.length === 0 ? (
                  <div className="text-center py-12">
                    <Zap className="w-12 h-12 mx-auto text-gray-400 mb-3" />
                    <p className="text-gray-600">Henüz tetikleme tanımlanmamış</p>
                    <p className="text-sm text-gray-500 mt-1">
                      Webhook'ları izlemek için yeni bir tetikleme oluşturun
                    </p>
                  </div>
                ) : (
                  triggers.map((trigger: TriggerConfigList) => (
                    <div
                      key={trigger.id}
                      className="border border-gray-200 rounded-lg p-4 hover:border-purple-300 transition-colors"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="font-semibold text-gray-900">{trigger.display_name}</h3>
                            {trigger.is_active ? (
                              <span className="px-2 py-1 bg-green-100 text-green-800 text-xs font-medium rounded-full">
                                Aktif
                              </span>
                            ) : (
                              <span className="px-2 py-1 bg-gray-100 text-gray-800 text-xs font-medium rounded-full">
                                Pasif
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-gray-600 mb-3">
                            <span className="font-medium">Kaynak:</span> {trigger.trigger_source_display}
                            {trigger.integration_name && (
                              <span className="ml-2">
                                • <span className="font-medium">Entegrasyon:</span> {trigger.integration_name}
                              </span>
                            )}
                          </p>
                          <div className="flex items-center gap-4 text-sm text-gray-600">
                            <div className="flex items-center gap-1">
                              <Activity className="w-4 h-4" />
                              <span>{trigger.trigger_count} tetikleme</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Filter className="w-4 h-4" />
                              <span>{trigger.condition_count} koşul</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Zap className="w-4 h-4" />
                              <span>{trigger.action_count} aksiyon</span>
                            </div>
                            {trigger.last_triggered_at && (
                              <div className="flex items-center gap-1">
                                <Clock className="w-4 h-4" />
                                <span>Son: {new Date(trigger.last_triggered_at).toLocaleString('tr-TR')}</span>
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleViewDetails(trigger.id)}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Detayları Görüntüle"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setEditingTriggerId(trigger.id)}
                            className="p-2 text-orange-600 hover:bg-orange-50 rounded-lg transition-colors"
                            title="Düzenle"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteTrigger(trigger.id)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Sil"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : (
              /* Logs View */
              <div className="space-y-4">
                <div className="flex items-center gap-4 mb-4">
                  <select
                    value={selectedLogFilter.status || ''}
                    onChange={(e) =>
                      setSelectedLogFilter({ ...selectedLogFilter, status: e.target.value || undefined })
                    }
                    className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
                  >
                    <option value="">Tüm Durumlar</option>
                    <option value="success">Başarılı</option>
                    <option value="partial_success">Kısmi Başarı</option>
                    <option value="failed">Başarısız</option>
                    <option value="skipped">Atlandı</option>
                  </select>
                  <button
                    onClick={() => queryClient.invalidateQueries({ queryKey: ['trigger-logs'] })}
                    className="flex items-center gap-2 px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Yenile
                  </button>
                </div>

                {logsLoading ? (
                  <div className="text-center py-8">
                    <RefreshCw className="w-8 h-8 animate-spin mx-auto text-gray-400" />
                    <p className="text-gray-600 mt-2">Loglar yükleniyor...</p>
                  </div>
                ) : !logsData?.results || logsData.results.length === 0 ? (
                  <div className="text-center py-12">
                    <Activity className="w-12 h-12 mx-auto text-gray-400 mb-3" />
                    <p className="text-gray-600">Henüz log kaydı yok</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {logsData.results.map((log: TriggerLog) => (
                      <div
                        key={log.id}
                        className="border border-gray-200 rounded-lg p-4 hover:border-purple-300 transition-colors"
                      >
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <h4 className="font-medium text-gray-900">
                              {log.config_display_name || 'Bilinmeyen Tetikleme'}
                            </h4>
                            {getStatusBadge(log.status)}
                          </div>
                          <div className="text-sm text-gray-600">
                            {new Date(log.triggered_at).toLocaleString('tr-TR')}
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-4 text-sm">
                          <div>
                            <span className="text-gray-600">Entegrasyon:</span>
                            <span className="ml-2 font-medium">{log.integration_name || '-'}</span>
                          </div>
                          <div>
                            <span className="text-gray-600">Sonuç:</span>
                            <span className="ml-2 font-medium">
                              {log.final_result ? 'Tetiklendi' : 'Tetiklenmedi'}
                            </span>
                          </div>
                          <div>
                            <span className="text-gray-600">Süre:</span>
                            <span className="ml-2 font-medium">{log.execution_time_ms}ms</span>
                          </div>
                        </div>
                        {log.error_message && (
                          <div className="mt-3 p-2 bg-red-50 border border-red-200 rounded text-sm text-red-800">
                            <strong>Hata:</strong> {log.error_message}
                          </div>
                        )}
                        {log.actions_taken && log.actions_taken.length > 0 && (
                          <div className="mt-3">
                            <p className="text-sm font-medium text-gray-700 mb-1">Alınan Aksiyonlar:</p>
                            <ul className="list-disc list-inside text-sm text-gray-600">
                              {log.actions_taken.map((action: any, idx: number) => (
                                <li key={idx}>{action.type || action.action_type}: {action.status || 'completed'}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Selected Trigger Details Modal */}
        {selectedTrigger && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-900">{selectedTrigger.display_name}</h2>
                <button
                  onClick={() => setSelectedTrigger(null)}
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-6 space-y-6">
                {/* Basic Info */}
                <div>
                  <h3 className="font-semibold text-gray-900 mb-3">Temel Bilgiler</h3>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="text-gray-600">Tetikleme Adı:</span>
                      <span className="ml-2 font-medium">{selectedTrigger.trigger_name}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">Kaynak:</span>
                      <span className="ml-2 font-medium">{selectedTrigger.trigger_source_display}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">Tetikleme Mantığı:</span>
                      <span className="ml-2 font-medium">{selectedTrigger.trigger_logic_display}</span>
                    </div>
                    <div>
                      <span className="text-gray-600">Öncelik:</span>
                      <span className="ml-2 font-medium">{selectedTrigger.priority}</span>
                    </div>
                  </div>
                  {selectedTrigger.description && (
                    <p className="mt-3 text-sm text-gray-600">{selectedTrigger.description}</p>
                  )}
                </div>

                {/* Condition Groups */}
                <div>
                  <h3 className="font-semibold text-gray-900 mb-3">Koşullar</h3>
                  <div className="space-y-3">
                    {selectedTrigger.condition_groups.map((group, groupIdx) => (
                      <div key={group.id || groupIdx} className="border border-gray-200 rounded-lg p-4">
                        <div className="font-medium text-sm text-gray-700 mb-2">
                          Grup {groupIdx + 1} ({group.group_type_display})
                        </div>
                        <div className="space-y-2">
                          {group.conditions.map((condition, condIdx) => (
                            <div key={condition.id || condIdx} className="text-sm bg-gray-50 p-3 rounded">
                              <span className="font-medium">{condition.condition_type_display}:</span>{' '}
                              <span className="text-gray-600">{condition.payload_field_path}</span>
                              {condition.operator && (
                                <>
                                  {' '}<span className="text-purple-600">{condition.operator_display}</span>{' '}
                                  <span className="text-gray-600">{condition.comparison_value}</span>
                                </>
                              )}
                              {condition.check_table_name && (
                                <>
                                  {' '}in <span className="text-blue-600">{condition.check_table_name}.{condition.check_table_column}</span>
                                </>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Actions */}
                <div>
                  <h3 className="font-semibold text-gray-900 mb-3">Aksiyonlar</h3>
                  <div className="space-y-3">
                    {selectedTrigger.actions.map((action, actionIdx) => (
                      <div key={action.id || actionIdx} className="border border-gray-200 rounded-lg p-4">
                        <div className="font-medium text-sm text-gray-900 mb-2">
                          {action.action_type_display}
                        </div>
                        {action.popup_template && (
                          <div className="text-sm text-gray-600">
                            <strong>Şablon:</strong> {action.popup_template}
                          </div>
                        )}
                        {action.log_message_template && (
                          <div className="text-sm text-gray-600">
                            <strong>Log Mesajı:</strong> {action.log_message_template}
                          </div>
                        )}
                        {action.email_subject && (
                          <div className="text-sm text-gray-600">
                            <strong>Email Konusu:</strong> {action.email_subject}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Create/Edit Form */}
        {(showCreateForm || editingTriggerId !== null) && (
          <TriggerForm
            triggerId={editingTriggerId ?? undefined}
            onClose={() => {
              setShowCreateForm(false);
              setEditingTriggerId(null);
            }}
            onSuccess={() => {
              queryClient.invalidateQueries({ queryKey: ['triggers'] });
              queryClient.invalidateQueries({ queryKey: ['trigger-stats'] });
              setEditingTriggerId(null);
            }}
          />
        )}
      </div>
    </div>
  );
};

export default TriggersPage;
