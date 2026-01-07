import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import {
  Link2, Plus, Trash2, Edit2, Play, RefreshCw, Settings,
  Activity, AlertCircle, CheckCircle, Clock, Database, Filter,
  ChevronDown, ChevronUp, BarChart3, Table2, GitBranch, XCircle,
  Loader2, Target, Box, TrendingUp, Calendar, Users, Eye, X
} from 'lucide-react';

const API_BASE_URL = 'http://localhost:8000/api';

// ============================================================================
// INTERFACES
// ============================================================================

interface TableMetadata {
  id: number;
  table_name: string;
  display_name: string;
}

interface TableMatchingConfig {
  id: number;
  name: string;
  description: string;
  target_table: number;
  target_table_name: string;
  target_table_display: string;
  source_tables: number[];
  source_tables_data: TableMetadata[];
  min_score_threshold: number;
  auto_match_enabled: boolean;
  trigger_on_new_record: boolean;
  trigger_on_update: boolean;
  trigger_on_page_refresh: boolean;
  periodic_matching_enabled: boolean;
  periodic_interval_minutes: number;
  on_multiple_matches: string;
  on_no_match: string;
  is_active: boolean;
  total_attempts: number;
  successful_matches: number;
  failed_matches: number;
  queued_records: number;
  last_execution: string | null;
  match_success_rate: number;
  rules: TableMatchingRule[];
}

interface TableMatchingRule {
  id?: number;
  config: number;
  source_table: number;
  source_table_name?: string;
  source_table_display?: string;
  source_field: string;
  target_field: string;
  operator: string;
  compare_value: string;
  weight: number;
  is_required: boolean;
  group_id: number;
  group_operator: string;
  apply_transformations: boolean;
  transformations: string[];
  order: number;
  is_active: boolean;
}

interface TableMatchingLog {
  id: number;
  config_name: string;
  source_table_name: string;
  target_table_name: string;
  target_record_id: number;
  source_record_id: number | null;
  status: string;
  match_score: number | null;
  triggered_by: string;
  created_at: string;
}

interface QueueStats {
  total_pending: number;
  by_source_table: {
    [key: string]: {
      count: number;
      column: string;
    };
  };
}

const OPERATORS = [
  { value: 'equals', label: 'Equals (=)' },
  { value: 'not_equals', label: 'Not Equals (!=)' },
  { value: 'greater_than', label: 'Greater Than (>)' },
  { value: 'less_than', label: 'Less Than (<)' },
  { value: 'greater_equal', label: '>=' },
  { value: 'less_equal', label: '<=' },
  { value: 'between', label: 'Between' },
  { value: 'contains', label: 'Contains' },
  { value: 'starts_with', label: 'Starts With' },
  { value: 'ends_with', label: 'Ends With' },
  { value: 'regex', label: 'Regex' },
  { value: 'is_null', label: 'Is NULL' },
  { value: 'is_not_null', label: 'Is Not NULL' },
  { value: 'time_diff', label: 'Time Difference' },
];

// ============================================================================
// MAIN COMPONENT
// ============================================================================

const TableMatchingsPage: React.FC = () => {
  const queryClient = useQueryClient();

  // Tabs
  const [activeTab, setActiveTab] = useState<'dashboard' | 'configs' | 'logs'>('dashboard');

  // Selected config
  const [selectedConfig, setSelectedConfig] = useState<TableMatchingConfig | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  // UI states
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showRulesDialog, setShowRulesDialog] = useState(false);
  const [showViewDialog, setShowViewDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [viewingConfig, setViewingConfig] = useState<TableMatchingConfig | null>(null);
  const [expandedConfigs, setExpandedConfigs] = useState<Set<number>>(new Set());

  // Rules management state
  const [rules, setRules] = useState<TableMatchingRule[]>([]);
  const [selectedSourceTable, setSelectedSourceTable] = useState<number | null>(null);

  // Form data state for create/edit dialog
  const [formData, setFormData] = useState<Partial<TableMatchingConfig>>({
    name: '',
    description: '',
    target_table: 0,
    source_tables: [],
    min_score_threshold: 70,
    auto_match_enabled: true,
    trigger_on_new_record: true,
    trigger_on_update: false,
    trigger_on_page_refresh: true,
    periodic_matching_enabled: true,
    periodic_interval_minutes: 5,
    on_multiple_matches: 'best_match',
    on_no_match: 'queue',
    is_active: true,
  });

  // ============================================================================
  // DATA FETCHING
  // ============================================================================

  // Fetch all configs
  const { data: configs = [], isLoading: configsLoading } = useQuery({
    queryKey: ['table-matching-configs'],
    queryFn: async () => {
      const response = await axios.get(`${API_BASE_URL}/metadata/table-matchings/`);
      return response.data;
    },
  });

  // Fetch all tables for selects
  const { data: tables = [] } = useQuery({
    queryKey: ['tables'],
    queryFn: async () => {
      const response = await axios.get(`${API_BASE_URL}/metadata/tables/`);
      return response.data;
    },
  });

  // Fetch logs
  const { data: logs = [] } = useQuery({
    queryKey: ['table-matching-logs'],
    queryFn: async () => {
      const response = await axios.get(`${API_BASE_URL}/metadata/table-matching-logs/`);
      return response.data;
    },
    enabled: activeTab === 'logs',
  });

  // Fetch queue stats for selected config
  const { data: queueStats, refetch: refetchQueueStats} = useQuery({
    queryKey: ['queue-stats', selectedConfig?.id],
    queryFn: async () => {
      const response = await axios.get(
        `${API_BASE_URL}/metadata/table-matchings/${selectedConfig!.id}/queue_stats/`
      );
      return response.data as QueueStats;
    },
    enabled: !!selectedConfig,
  });

  // Fetch target table columns for rules
  const { data: targetTableColumns = [] } = useQuery({
    queryKey: ['table-columns', selectedConfig?.target_table],
    queryFn: async () => {
      if (!selectedConfig?.target_table_name) return [];
      const response = await axios.get(`${API_BASE_URL}/metadata/tables/${selectedConfig.target_table_name}/schema/`);
      return response.data.columns || [];
    },
    enabled: !!selectedConfig?.target_table_name && showRulesDialog,
  });

  // Fetch source table columns for rules
  const { data: sourceTableColumns = [] } = useQuery({
    queryKey: ['source-table-columns', selectedSourceTable],
    queryFn: async () => {
      if (!selectedSourceTable) return [];
      const sourceTable = selectedConfig?.source_tables_data?.find(t => t.id === selectedSourceTable);
      if (!sourceTable) return [];
      const response = await axios.get(`${API_BASE_URL}/metadata/tables/${sourceTable.table_name}/schema/`);
      return response.data.columns || [];
    },
    enabled: !!selectedSourceTable && showRulesDialog,
  });

  // ============================================================================
  // MUTATIONS
  // ============================================================================

  // Create/Update config
  const saveConfigMutation = useMutation({
    mutationFn: async (data: Partial<TableMatchingConfig>) => {
      if (data.id) {
        return axios.put(`${API_BASE_URL}/metadata/table-matchings/${data.id}/`, data);
      } else {
        return axios.post(`${API_BASE_URL}/metadata/table-matchings/`, data);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['table-matching-configs'] });
      setShowCreateDialog(false);
      setIsEditing(false);
      setSelectedConfig(null);
    },
  });

  // Delete config
  const deleteConfigMutation = useMutation({
    mutationFn: async (id: number) => {
      return axios.delete(`${API_BASE_URL}/metadata/table-matchings/${id}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['table-matching-configs'] });
      setSelectedConfig(null);
    },
  });

  // Match pending records
  const matchPendingMutation = useMutation({
    mutationFn: async (configId: number) => {
      return axios.post(`${API_BASE_URL}/metadata/table-matchings/${configId}/match_pending/`, {
        limit: 100,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['table-matching-configs'] });
      queryClient.invalidateQueries({ queryKey: ['queue-stats'] });
      queryClient.invalidateQueries({ queryKey: ['table-matching-logs'] });
    },
  });

  // Clear queue
  const clearQueueMutation = useMutation({
    mutationFn: async ({ configId, action }: { configId: number; action: string }) => {
      return axios.post(`${API_BASE_URL}/metadata/table-matchings/${configId}/clear_queue/`, {
        action,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['queue-stats'] });
    },
  });

  // Save rules
  const saveRulesMutation = useMutation({
    mutationFn: async (configId: number) => {
      // Delete existing rules
      const existingRules = selectedConfig?.rules || [];
      await Promise.all(
        existingRules.map(rule =>
          axios.delete(`${API_BASE_URL}/metadata/table-matching-rules/${rule.id}/`).catch(() => {})
        )
      );

      // Create new rules
      await Promise.all(
        rules.map(rule =>
          axios.post(`${API_BASE_URL}/metadata/table-matching-rules/`, {
            ...rule,
            config: configId,
          }).catch(() => {})
        )
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['table-matching-configs'] });
      setShowRulesDialog(false);
      setRules([]);
      setSelectedConfig(null);
      setSelectedSourceTable(null);
    },
  });

  // ============================================================================
  // RULE MANAGEMENT FUNCTIONS
  // ============================================================================

  const addRule = () => {
    if (!selectedSourceTable) {
      alert('Lütfen önce kaynak tablo seçin');
      return;
    }

    setRules([...rules, {
      config: selectedConfig!.id,
      source_table: selectedSourceTable,
      source_field: '',
      target_field: '',
      operator: 'equals',
      compare_value: '',
      weight: 1,
      is_required: false,
      group_id: 0,
      group_operator: 'AND',
      apply_transformations: true,
      transformations: [],
      order: rules.length,
      is_active: true,
    }]);
  };

  const removeRule = (index: number) => {
    setRules(rules.filter((_, i) => i !== index));
  };

  const updateRule = (index: number, field: keyof TableMatchingRule, value: any) => {
    const newRules = [...rules];
    newRules[index] = { ...newRules[index], [field]: value };
    setRules(newRules);
  };

  // Load rules when opening dialog
  React.useEffect(() => {
    if (showRulesDialog && selectedConfig) {
      setRules(selectedConfig.rules || []);
      // Select first source table if available
      if (selectedConfig.source_tables_data && selectedConfig.source_tables_data.length > 0) {
        setSelectedSourceTable(selectedConfig.source_tables_data[0].id);
      }
    }
  }, [showRulesDialog, selectedConfig]);

  // Load form data when editing
  React.useEffect(() => {
    if (isEditing && selectedConfig) {
      setFormData({
        name: selectedConfig.name,
        description: selectedConfig.description,
        target_table: selectedConfig.target_table,
        source_tables: selectedConfig.source_tables,
        min_score_threshold: selectedConfig.min_score_threshold,
        auto_match_enabled: selectedConfig.auto_match_enabled,
        trigger_on_new_record: selectedConfig.trigger_on_new_record,
        trigger_on_update: selectedConfig.trigger_on_update,
        trigger_on_page_refresh: selectedConfig.trigger_on_page_refresh,
        periodic_matching_enabled: selectedConfig.periodic_matching_enabled,
        periodic_interval_minutes: selectedConfig.periodic_interval_minutes,
        on_multiple_matches: selectedConfig.on_multiple_matches,
        on_no_match: selectedConfig.on_no_match,
        is_active: selectedConfig.is_active,
      });
    } else if (showCreateDialog && !isEditing) {
      // Reset form data for new config
      setFormData({
        name: '',
        description: '',
        target_table: 0,
        source_tables: [],
        min_score_threshold: 70,
        auto_match_enabled: true,
        trigger_on_new_record: true,
        trigger_on_update: false,
        trigger_on_page_refresh: true,
        periodic_matching_enabled: true,
        periodic_interval_minutes: 5,
        on_multiple_matches: 'best_match',
        on_no_match: 'queue',
        is_active: true,
      });
    }
  }, [isEditing, selectedConfig, showCreateDialog]);

  // ============================================================================
  // RENDER FUNCTIONS
  // ============================================================================

  const renderDashboard = () => {
    const totalConfigs = configs.length;
    const activeConfigs = configs.filter((c: TableMatchingConfig) => c.is_active).length;
    const totalAttempts = configs.reduce((sum: number, c: TableMatchingConfig) => sum + c.total_attempts, 0);
    const totalMatches = configs.reduce((sum: number, c: TableMatchingConfig) => sum + c.successful_matches, 0);
    const totalQueued = configs.reduce((sum: number, c: TableMatchingConfig) => sum + c.queued_records, 0);
    const avgSuccessRate = totalConfigs > 0
      ? configs.reduce((sum: number, c: TableMatchingConfig) => sum + c.match_success_rate, 0) / totalConfigs
      : 0;

    return (
      <div className="space-y-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-lg shadow p-6 border-l-4 border-blue-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Toplam Konfigürasyon</p>
                <p className="text-3xl font-bold text-gray-900">{totalConfigs}</p>
                <p className="text-xs text-gray-500 mt-1">{activeConfigs} aktif</p>
              </div>
              <Settings className="w-12 h-12 text-blue-500 opacity-20" />
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6 border-l-4 border-green-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Başarılı Eşleşme</p>
                <p className="text-3xl font-bold text-gray-900">{totalMatches}</p>
                <p className="text-xs text-gray-500 mt-1">%{avgSuccessRate.toFixed(1)} başarı oranı</p>
              </div>
              <CheckCircle className="w-12 h-12 text-green-500 opacity-20" />
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6 border-l-4 border-orange-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Kuyrukta Bekleyen</p>
                <p className="text-3xl font-bold text-gray-900">{totalQueued}</p>
                <p className="text-xs text-gray-500 mt-1">Eşleşme bekliyor</p>
              </div>
              <Clock className="w-12 h-12 text-orange-500 opacity-20" />
            </div>
          </div>

          <div className="bg-white rounded-lg shadow p-6 border-l-4 border-purple-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Toplam Deneme</p>
                <p className="text-3xl font-bold text-gray-900">{totalAttempts}</p>
                <p className="text-xs text-gray-500 mt-1">Tüm zamanlar</p>
              </div>
              <Activity className="w-12 h-12 text-purple-500 opacity-20" />
            </div>
          </div>
        </div>

        {/* Active Configs List */}
        <div className="bg-white rounded-lg shadow">
          <div className="p-4 border-b">
            <h3 className="text-lg font-semibold">Aktif Konfigürasyonlar</h3>
          </div>
          <div className="p-4">
            {configs.filter((c: TableMatchingConfig) => c.is_active).length === 0 ? (
              <p className="text-gray-500 text-center py-8">Aktif konfigürasyon bulunamadı</p>
            ) : (
              <div className="space-y-4">
                {configs
                  .filter((c: TableMatchingConfig) => c.is_active)
                  .map((config: TableMatchingConfig) => (
                    <div
                      key={config.id}
                      className="border rounded-lg p-4 hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h4 className="font-semibold text-gray-900">{config.name}</h4>
                          <p className="text-sm text-gray-600 mt-1">{config.description}</p>
                          <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                            <span className="flex items-center gap-1">
                              <Target className="w-3 h-3" />
                              Hedef: {config.target_table_display}
                            </span>
                            <span className="flex items-center gap-1">
                              <Box className="w-3 h-3" />
                              Kaynak: {config.source_tables_data?.length || 0} tablo
                            </span>
                            <span className="flex items-center gap-1">
                              <TrendingUp className="w-3 h-3" />
                              %{config.match_success_rate} başarı
                            </span>
                          </div>
                          {/* Action Buttons */}
                          <div className="flex items-center gap-2 mt-3">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setViewingConfig(config);
                                setShowViewDialog(true);
                              }}
                              className="flex items-center gap-1 px-3 py-1.5 text-sm bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-colors"
                            >
                              <Eye className="w-4 h-4" />
                              Aç
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setViewingConfig(config);
                                setFormData({
                                  name: config.name,
                                  description: config.description,
                                  target_table: config.target_table,
                                  source_tables: config.source_tables,
                                  min_score_threshold: config.min_score_threshold,
                                  auto_match_enabled: config.auto_match_enabled,
                                  trigger_on_new_record: config.trigger_on_new_record,
                                  trigger_on_update: config.trigger_on_update,
                                  trigger_on_page_refresh: config.trigger_on_page_refresh,
                                  periodic_matching_enabled: config.periodic_matching_enabled,
                                  periodic_interval_minutes: config.periodic_interval_minutes,
                                  on_multiple_matches: config.on_multiple_matches,
                                  on_no_match: config.on_no_match,
                                  is_active: config.is_active,
                                });
                                setRules(config.rules || []);
                                setShowEditDialog(true);
                              }}
                              className="flex items-center gap-1 px-3 py-1.5 text-sm bg-amber-100 text-amber-700 rounded-lg hover:bg-amber-200 transition-colors"
                            >
                              <Edit2 className="w-4 h-4" />
                              Güncelle
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                matchPendingMutation.mutate(config.id);
                              }}
                              className="flex items-center gap-1 px-3 py-1.5 text-sm bg-green-100 text-green-700 rounded-lg hover:bg-green-200 transition-colors"
                            >
                              <Play className="w-4 h-4" />
                              Eşleştir
                            </button>
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <span className="px-2 py-1 text-xs rounded-full bg-green-100 text-green-800">
                            Aktif
                          </span>
                          {config.queued_records > 0 && (
                            <span className="px-2 py-1 text-xs rounded-full bg-orange-100 text-orange-800">
                              {config.queued_records} kuyrukta
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent Logs Preview */}
        <div className="bg-white rounded-lg shadow">
          <div className="p-4 border-b flex items-center justify-between">
            <h3 className="text-lg font-semibold">Son Eşleştirmeler</h3>
            <button
              onClick={() => setActiveTab('logs')}
              className="text-sm text-blue-600 hover:text-blue-700"
            >
              Tümünü Gör →
            </button>
          </div>
          <div className="p-4">
            {logs.slice(0, 5).map((log: TableMatchingLog) => (
              <div key={log.id} className="flex items-center justify-between py-2 border-b last:border-0">
                <div className="flex items-center gap-3">
                  {log.status === 'matched' ? (
                    <CheckCircle className="w-5 h-5 text-green-500" />
                  ) : (
                    <XCircle className="w-5 h-5 text-red-500" />
                  )}
                  <div>
                    <p className="text-sm font-medium">{log.config_name}</p>
                    <p className="text-xs text-gray-500">
                      {log.source_table_name} → {log.target_table_name}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  {log.match_score && (
                    <p className="text-sm font-semibold">%{log.match_score.toFixed(1)}</p>
                  )}
                  <p className="text-xs text-gray-500">
                    {new Date(log.created_at).toLocaleString('tr-TR')}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const renderConfigs = () => {
    return (
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold">Eşleştirme Konfigürasyonları</h2>
          <button
            onClick={() => setShowCreateDialog(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" />
            Yeni Konfigürasyon
          </button>
        </div>

        {/* Configs List */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
          {configsLoading ? (
            <div className="p-8 text-center">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600" />
              <p className="mt-2 text-gray-600">Yükleniyor...</p>
            </div>
          ) : configs.length === 0 ? (
            <div className="p-8 text-center">
              <Database className="w-12 h-12 mx-auto text-gray-400" />
              <p className="mt-2 text-gray-600">Henüz konfigürasyon oluşturulmamış</p>
              <button
                onClick={() => setShowCreateDialog(true)}
                className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                İlk Konfigürasyonu Oluştur
              </button>
            </div>
          ) : (
            <div className="divide-y">
              {configs.map((config: TableMatchingConfig) => (
                <div key={config.id} className="p-4 hover:bg-gray-50">
                  <div className="flex items-start justify-between">
                    {/* Config Info */}
                    <div className="flex-1">
                      <div className="flex items-center gap-3">
                        <h3 className="text-lg font-semibold">{config.name}</h3>
                        <span
                          className={`px-2 py-1 text-xs rounded-full ${
                            config.is_active
                              ? 'bg-green-100 text-green-800'
                              : 'bg-gray-100 text-gray-800'
                          }`}
                        >
                          {config.is_active ? 'Aktif' : 'Pasif'}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 mt-1">{config.description}</p>

                      {/* Stats */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-3">
                        <div>
                          <p className="text-xs text-gray-500">Başarı Oranı</p>
                          <p className="text-sm font-semibold">%{config.match_success_rate}</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Toplam Deneme</p>
                          <p className="text-sm font-semibold">{config.total_attempts}</p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Başarılı</p>
                          <p className="text-sm font-semibold text-green-600">
                            {config.successful_matches}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Kuyrukta</p>
                          <p className="text-sm font-semibold text-orange-600">
                            {config.queued_records}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 ml-4">
                      <button
                        onClick={() => matchPendingMutation.mutate(config.id)}
                        className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
                        title="Kuyrukta Bekleyenleri Eşleştir"
                      >
                        <Play className="w-4 h-4" />
                      </button>
                      <button
                        onClick={async () => {
                          // Fetch full config details before opening rules dialog
                          try {
                            const response = await axios.get(`${API_BASE_URL}/metadata/table-matchings/${config.id}/`);
                            setSelectedConfig(response.data);
                            setShowRulesDialog(true);
                          } catch (error) {
                            console.error('Error fetching config details:', error);
                            alert('Konfigürasyon detayları yüklenemedi');
                          }
                        }}
                        className="p-2 text-purple-600 hover:bg-purple-50 rounded-lg"
                        title="Eşleştirme Kuralları"
                      >
                        <GitBranch className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          setSelectedConfig(config);
                          setIsEditing(true);
                          setShowCreateDialog(true);
                        }}
                        className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg"
                        title="Düzenle"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          if (confirm(`${config.name} konfigürasyonunu silmek istediğinize emin misiniz?`)) {
                            deleteConfigMutation.mutate(config.id);
                          }
                        }}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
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
        </div>
      </div>
    );
  };

  const renderLogs = () => {
    return (
      <div className="space-y-4">
        <h2 className="text-2xl font-bold">Eşleştirme Logları</h2>

        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Durum</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Konfigürasyon</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Kaynak → Hedef</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Skor</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Tetikleyen</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Tarih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {logs.map((log: TableMatchingLog) => (
                  <tr key={log.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      {log.status === 'matched' ? (
                        <span className="flex items-center gap-1 text-green-600">
                          <CheckCircle className="w-4 h-4" />
                          <span className="text-xs">Eşleşti</span>
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-red-600">
                          <XCircle className="w-4 h-4" />
                          <span className="text-xs">{log.status}</span>
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm">{log.config_name}</td>
                    <td className="px-4 py-3 text-sm">
                      {log.source_table_name} → {log.target_table_name}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {log.match_score ? `%${log.match_score.toFixed(1)}` : '-'}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">{log.triggered_by}</td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      {new Date(log.created_at).toLocaleString('tr-TR')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  // ============================================================================
  // DIALOGS
  // ============================================================================

  const renderCreateEditDialog = () => {
    if (!showCreateDialog && !isEditing) return null;

    const handleSubmit = () => {
      if (isEditing && selectedConfig) {
        saveConfigMutation.mutate({ ...formData, id: selectedConfig.id });
      } else {
        saveConfigMutation.mutate(formData);
      }
    };

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
          <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between">
            <h2 className="text-xl font-bold">
              {isEditing ? 'Konfigürasyon Düzenle' : 'Yeni Konfigürasyon Oluştur'}
            </h2>
            <button
              onClick={() => {
                setShowCreateDialog(false);
                setIsEditing(false);
                setSelectedConfig(null);
              }}
              className="p-2 hover:bg-gray-100 rounded-lg"
            >
              <XCircle className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 space-y-6">
            {/* Basic Info */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold border-b pb-2">Temel Bilgiler</h3>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Konfigürasyon Adı *
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="Örn: Müşteri-Sipariş Eşleştirme"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Açıklama
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  rows={2}
                  placeholder="Konfigürasyon açıklaması"
                />
              </div>
            </div>

            {/* Table Selection */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold border-b pb-2">Tablo Seçimi</h3>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Hedef Tablo * <span className="text-xs text-gray-500">(Kayıtlar buraya eşleştirilecek)</span>
                </label>
                <select
                  value={formData.target_table}
                  onChange={(e) => setFormData({ ...formData, target_table: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value={0}>Hedef Tablo Seçin...</option>
                  {tables.map((table: TableMetadata) => (
                    <option key={table.id} value={table.id}>
                      {table.display_name} ({table.table_name})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Kaynak Tablolar * <span className="text-xs text-gray-500">(Buradan kayıtlar aranacak)</span>
                </label>
                <div className="border rounded-lg p-3 max-h-40 overflow-y-auto space-y-2">
                  {tables
                    .filter((t: TableMetadata) => t.id !== formData.target_table)
                    .map((table: TableMetadata) => (
                      <label key={table.id} className="flex items-center gap-2 hover:bg-gray-50 p-2 rounded cursor-pointer">
                        <input
                          type="checkbox"
                          checked={formData.source_tables?.includes(table.id)}
                          onChange={(e) => {
                            const newSourceTables = e.target.checked
                              ? [...(formData.source_tables || []), table.id]
                              : (formData.source_tables || []).filter(id => id !== table.id);
                            setFormData({ ...formData, source_tables: newSourceTables });
                          }}
                          className="rounded"
                        />
                        <span className="text-sm">{table.display_name} ({table.table_name})</span>
                      </label>
                    ))}
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  Seçilen tablolar için otomatik olarak <code className="bg-gray-100 px-1">{'{tablo_adı}_id'}</code> kolonları oluşturulacak
                </p>
              </div>
            </div>

            {/* Matching Settings */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold border-b pb-2">Eşleştirme Ayarları</h3>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Minimum Skor Eşiği (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={formData.min_score_threshold}
                  onChange={(e) => setFormData({ ...formData, min_score_threshold: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Bu değerin altındaki skorlar eşleşme olarak kabul edilmez
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Birden Fazla Eşleşme Durumunda
                  </label>
                  <select
                    value={formData.on_multiple_matches}
                    onChange={(e) => setFormData({ ...formData, on_multiple_matches: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="best_match">En İyi Eşleşme (En yüksek skor)</option>
                    <option value="manual">Manuel İnceleme İçin İşaretle</option>
                    <option value="skip">Atla - Eşleşmemiş Bırak</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Eşleşme Bulunamadığında
                  </label>
                  <select
                    value={formData.on_no_match}
                    onChange={(e) => setFormData({ ...formData, on_no_match: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="queue">Kuyruğa Ekle (Daha sonra tekrar dene)</option>
                    <option value="skip">Atla - Eşleşmemiş Olarak İşaretle</option>
                    <option value="manual">Manuel İnceleme İçin İşaretle</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Triggers */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold border-b pb-2">Tetikleyiciler</h3>

              <div className="space-y-3">
                <label className="flex items-center gap-3 p-3 border rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.auto_match_enabled}
                    onChange={(e) => setFormData({ ...formData, auto_match_enabled: e.target.checked })}
                    className="rounded"
                  />
                  <div className="flex-1">
                    <p className="font-medium text-sm">Otomatik Eşleştirme</p>
                    <p className="text-xs text-gray-500">Kayıt oluşturulduğunda/güncellendiğinde otomatik eşleştir</p>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3 border rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.trigger_on_new_record}
                    onChange={(e) => setFormData({ ...formData, trigger_on_new_record: e.target.checked })}
                    className="rounded"
                  />
                  <div className="flex-1">
                    <p className="font-medium text-sm">Yeni Kayıt</p>
                    <p className="text-xs text-gray-500">Hedef tabloda yeni kayıt oluşturulduğunda tetikle</p>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3 border rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.trigger_on_update}
                    onChange={(e) => setFormData({ ...formData, trigger_on_update: e.target.checked })}
                    className="rounded"
                  />
                  <div className="flex-1">
                    <p className="font-medium text-sm">Kayıt Güncelleme</p>
                    <p className="text-xs text-gray-500">Hedef tabloda kayıt güncellendiğinde tetikle</p>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3 border rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.trigger_on_page_refresh}
                    onChange={(e) => setFormData({ ...formData, trigger_on_page_refresh: e.target.checked })}
                    className="rounded"
                  />
                  <div className="flex-1">
                    <p className="font-medium text-sm">Sayfa Yenileme</p>
                    <p className="text-xs text-gray-500">Sayfa yenilendiğinde bekleyen kayıtları eşleştir</p>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3 border rounded-lg hover:bg-gray-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.periodic_matching_enabled}
                    onChange={(e) => setFormData({ ...formData, periodic_matching_enabled: e.target.checked })}
                    className="rounded"
                  />
                  <div className="flex-1">
                    <p className="font-medium text-sm">Periyodik Eşleştirme</p>
                    <p className="text-xs text-gray-500">Belirlenen aralıklarla otomatik eşleştir</p>
                  </div>
                </label>

                {formData.periodic_matching_enabled && (
                  <div className="ml-12">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Periyot (Dakika)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={formData.periodic_interval_minutes}
                      onChange={(e) => setFormData({ ...formData, periodic_interval_minutes: parseInt(e.target.value) })}
                      className="w-32 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Status */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold border-b pb-2">Durum</h3>

              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="rounded"
                />
                <span className="font-medium text-sm">Aktif</span>
              </label>
            </div>
          </div>

          {/* Footer */}
          <div className="sticky bottom-0 bg-gray-50 border-t px-6 py-4 flex items-center justify-end gap-3">
            <button
              onClick={() => {
                setShowCreateDialog(false);
                setIsEditing(false);
                setSelectedConfig(null);
              }}
              className="px-4 py-2 border rounded-lg hover:bg-gray-100"
            >
              İptal
            </button>
            <button
              onClick={handleSubmit}
              disabled={!formData.name || !formData.target_table || !formData.source_tables?.length}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isEditing ? 'Güncelle' : 'Oluştur'}
            </button>
          </div>
        </div>
      </div>
    );
  };

  // ============================================================================
  // VIEW CONFIG DIALOG - Konfigürasyon Detaylarını Görüntüleme
  // ============================================================================
  const renderViewDialog = () => {
    if (!showViewDialog || !viewingConfig) return null;

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-auto">
          {/* Header */}
          <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white px-6 py-4 flex items-center justify-between rounded-t-lg">
            <div className="flex items-center gap-3">
              <Eye className="w-6 h-6" />
              <div>
                <h2 className="text-xl font-bold">{viewingConfig.name}</h2>
                <p className="text-blue-100 text-sm">Konfigürasyon Detayları</p>
              </div>
            </div>
            <button
              onClick={() => {
                setShowViewDialog(false);
                setViewingConfig(null);
              }}
              className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="p-6 space-y-6">
            {/* Genel Bilgiler */}
            <div className="bg-gray-50 rounded-lg p-4">
              <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
                <Settings className="w-4 h-4" />
                Genel Bilgiler
              </h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-500">Konfigürasyon Adı:</span>
                  <p className="font-medium">{viewingConfig.name}</p>
                </div>
                <div>
                  <span className="text-gray-500">Durum:</span>
                  <p className={`font-medium ${viewingConfig.is_active ? 'text-green-600' : 'text-red-600'}`}>
                    {viewingConfig.is_active ? '✓ Aktif' : '✗ Pasif'}
                  </p>
                </div>
                <div className="col-span-2">
                  <span className="text-gray-500">Açıklama:</span>
                  <p className="font-medium">{viewingConfig.description || '-'}</p>
                </div>
              </div>
            </div>

            {/* Tablo Bilgileri */}
            <div className="bg-blue-50 rounded-lg p-4">
              <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
                <Table2 className="w-4 h-4" />
                Tablo Bilgileri
              </h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-500">Hedef Tablo:</span>
                  <p className="font-medium text-blue-700">{viewingConfig.target_table_display}</p>
                </div>
                <div>
                  <span className="text-gray-500">Kaynak Tablolar:</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {viewingConfig.source_tables_data?.map((t: TableMetadata) => (
                      <span key={t.id} className="px-2 py-0.5 bg-blue-200 text-blue-800 rounded text-xs">
                        {t.display_name || t.table_name}
                      </span>
                    )) || <span className="text-gray-400">-</span>}
                  </div>
                </div>
              </div>
            </div>

            {/* Eşleştirme Ayarları */}
            <div className="bg-green-50 rounded-lg p-4">
              <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
                <Target className="w-4 h-4" />
                Eşleştirme Ayarları
              </h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-500">Minimum Skor Eşiği:</span>
                  <p className="font-medium">%{viewingConfig.min_score_threshold}</p>
                </div>
                <div>
                  <span className="text-gray-500">Çoklu Eşleşme:</span>
                  <p className="font-medium">
                    {viewingConfig.on_multiple_matches === 'best_match' ? 'En iyi eşleşme' :
                     viewingConfig.on_multiple_matches === 'first_match' ? 'İlk eşleşme' :
                     viewingConfig.on_multiple_matches === 'all_matches' ? 'Tüm eşleşmeler' : viewingConfig.on_multiple_matches}
                  </p>
                </div>
                <div>
                  <span className="text-gray-500">Eşleşme Yoksa:</span>
                  <p className="font-medium">
                    {viewingConfig.on_no_match === 'queue' ? 'Kuyruğa al' :
                     viewingConfig.on_no_match === 'log_error' ? 'Hata logla' :
                     viewingConfig.on_no_match === 'skip' ? 'Atla' : viewingConfig.on_no_match}
                  </p>
                </div>
                <div>
                  <span className="text-gray-500">Periyodik Interval:</span>
                  <p className="font-medium">{viewingConfig.periodic_interval_minutes} dakika</p>
                </div>
              </div>
            </div>

            {/* Tetikleyiciler */}
            <div className="bg-amber-50 rounded-lg p-4">
              <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
                <Activity className="w-4 h-4" />
                Tetikleyiciler
              </h3>
              <div className="flex flex-wrap gap-3">
                <span className={`px-3 py-1.5 rounded-full text-sm ${viewingConfig.auto_match_enabled ? 'bg-green-200 text-green-800' : 'bg-gray-200 text-gray-600'}`}>
                  {viewingConfig.auto_match_enabled ? '✓' : '✗'} Otomatik Eşleştirme
                </span>
                <span className={`px-3 py-1.5 rounded-full text-sm ${viewingConfig.trigger_on_new_record ? 'bg-green-200 text-green-800' : 'bg-gray-200 text-gray-600'}`}>
                  {viewingConfig.trigger_on_new_record ? '✓' : '✗'} Yeni Kayıtta
                </span>
                <span className={`px-3 py-1.5 rounded-full text-sm ${viewingConfig.trigger_on_update ? 'bg-green-200 text-green-800' : 'bg-gray-200 text-gray-600'}`}>
                  {viewingConfig.trigger_on_update ? '✓' : '✗'} Güncelleme
                </span>
                <span className={`px-3 py-1.5 rounded-full text-sm ${viewingConfig.trigger_on_page_refresh ? 'bg-green-200 text-green-800' : 'bg-gray-200 text-gray-600'}`}>
                  {viewingConfig.trigger_on_page_refresh ? '✓' : '✗'} Sayfa Yenileme
                </span>
                <span className={`px-3 py-1.5 rounded-full text-sm ${viewingConfig.periodic_matching_enabled ? 'bg-green-200 text-green-800' : 'bg-gray-200 text-gray-600'}`}>
                  {viewingConfig.periodic_matching_enabled ? '✓' : '✗'} Periyodik
                </span>
              </div>
            </div>

            {/* İstatistikler */}
            <div className="bg-purple-50 rounded-lg p-4">
              <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
                <BarChart3 className="w-4 h-4" />
                İstatistikler
              </h3>
              <div className="grid grid-cols-4 gap-4 text-center">
                <div className="bg-white rounded-lg p-3">
                  <p className="text-2xl font-bold text-gray-800">{viewingConfig.total_attempts}</p>
                  <p className="text-xs text-gray-500">Toplam Deneme</p>
                </div>
                <div className="bg-white rounded-lg p-3">
                  <p className="text-2xl font-bold text-green-600">{viewingConfig.successful_matches}</p>
                  <p className="text-xs text-gray-500">Başarılı</p>
                </div>
                <div className="bg-white rounded-lg p-3">
                  <p className="text-2xl font-bold text-red-600">{viewingConfig.failed_matches}</p>
                  <p className="text-xs text-gray-500">Başarısız</p>
                </div>
                <div className="bg-white rounded-lg p-3">
                  <p className="text-2xl font-bold text-orange-600">{viewingConfig.queued_records}</p>
                  <p className="text-xs text-gray-500">Kuyrukta</p>
                </div>
              </div>
              <div className="mt-3 text-center">
                <p className="text-sm text-gray-600">
                  Başarı Oranı: <span className="font-bold text-purple-700">%{viewingConfig.match_success_rate.toFixed(1)}</span>
                </p>
                {viewingConfig.last_execution && (
                  <p className="text-xs text-gray-500 mt-1">
                    Son Çalışma: {new Date(viewingConfig.last_execution).toLocaleString('tr-TR')}
                  </p>
                )}
              </div>
            </div>

            {/* Eşleştirme Kuralları */}
            <div className="bg-gray-50 rounded-lg p-4">
              <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
                <GitBranch className="w-4 h-4" />
                Eşleştirme Kuralları ({viewingConfig.rules?.length || 0})
              </h3>
              {viewingConfig.rules && viewingConfig.rules.length > 0 ? (
                <div className="space-y-2">
                  {viewingConfig.rules.map((rule: TableMatchingRule, idx: number) => (
                    <div key={rule.id || idx} className="bg-white border rounded-lg p-3 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-bold">
                          {idx + 1}
                        </span>
                        <div>
                          <p className="font-medium text-sm">
                            <span className="text-blue-600">{rule.source_field}</span>
                            <span className="mx-2 text-gray-400">{OPERATORS.find(o => o.value === rule.operator)?.label || rule.operator}</span>
                            <span className="text-green-600">{rule.target_field}</span>
                          </p>
                          <p className="text-xs text-gray-500">
                            Kaynak: {rule.source_table_display || rule.source_table_name || `Tablo #${rule.source_table}`} |
                            Ağırlık: {rule.weight} |
                            {rule.is_required ? ' Zorunlu' : ' Opsiyonel'}
                          </p>
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-xs ${rule.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                        {rule.is_active ? 'Aktif' : 'Pasif'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 text-center py-4">Henüz kural tanımlanmamış</p>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="border-t px-6 py-4 flex justify-end gap-3">
            <button
              onClick={() => {
                setShowViewDialog(false);
                setFormData({
                  name: viewingConfig.name,
                  description: viewingConfig.description,
                  target_table: viewingConfig.target_table,
                  source_tables: viewingConfig.source_tables,
                  min_score_threshold: viewingConfig.min_score_threshold,
                  auto_match_enabled: viewingConfig.auto_match_enabled,
                  trigger_on_new_record: viewingConfig.trigger_on_new_record,
                  trigger_on_update: viewingConfig.trigger_on_update,
                  trigger_on_page_refresh: viewingConfig.trigger_on_page_refresh,
                  periodic_matching_enabled: viewingConfig.periodic_matching_enabled,
                  periodic_interval_minutes: viewingConfig.periodic_interval_minutes,
                  on_multiple_matches: viewingConfig.on_multiple_matches,
                  on_no_match: viewingConfig.on_no_match,
                  is_active: viewingConfig.is_active,
                });
                setRules(viewingConfig.rules || []);
                setShowEditDialog(true);
              }}
              className="px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 flex items-center gap-2"
            >
              <Edit2 className="w-4 h-4" />
              Düzenle
            </button>
            <button
              onClick={() => {
                setShowViewDialog(false);
                setViewingConfig(null);
              }}
              className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
            >
              Kapat
            </button>
          </div>
        </div>
      </div>
    );
  };

  // ============================================================================
  // EDIT CONFIG DIALOG - Konfigürasyon Düzenleme
  // ============================================================================
  const renderEditDialog = () => {
    if (!showEditDialog || !viewingConfig) return null;

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-auto">
          {/* Header */}
          <div className="bg-gradient-to-r from-amber-500 to-amber-600 text-white px-6 py-4 flex items-center justify-between rounded-t-lg">
            <div className="flex items-center gap-3">
              <Edit2 className="w-6 h-6" />
              <div>
                <h2 className="text-xl font-bold">Konfigürasyon Güncelle</h2>
                <p className="text-amber-100 text-sm">{viewingConfig.name}</p>
              </div>
            </div>
            <button
              onClick={() => {
                setShowEditDialog(false);
                setViewingConfig(null);
              }}
              className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="p-6 space-y-6">
            {/* Temel Bilgiler */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Konfigürasyon Adı</label>
                <input
                  type="text"
                  value={formData.name || ''}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Minimum Skor Eşiği (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={formData.min_score_threshold || 70}
                  onChange={(e) => setFormData({ ...formData, min_score_threshold: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Açıklama</label>
              <textarea
                value={formData.description || ''}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={2}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
              />
            </div>

            {/* Tablolar */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Hedef Tablo</label>
                <select
                  value={formData.target_table || 0}
                  onChange={(e) => setFormData({ ...formData, target_table: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                >
                  <option value={0}>Seçiniz...</option>
                  {tables.map((t: TableMetadata) => (
                    <option key={t.id} value={t.id}>{t.display_name || t.table_name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Kaynak Tablolar</label>
                <select
                  multiple
                  value={(formData.source_tables || []).map(String)}
                  onChange={(e) => {
                    const selected = Array.from(e.target.selectedOptions, option => parseInt(option.value));
                    setFormData({ ...formData, source_tables: selected });
                  }}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500 min-h-[100px]"
                >
                  {tables.map((t: TableMetadata) => (
                    <option key={t.id} value={t.id}>{t.display_name || t.table_name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Davranış Ayarları */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Çoklu Eşleşmede</label>
                <select
                  value={formData.on_multiple_matches || 'best_match'}
                  onChange={(e) => setFormData({ ...formData, on_multiple_matches: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                >
                  <option value="best_match">En iyi eşleşmeyi seç</option>
                  <option value="first_match">İlk eşleşmeyi seç</option>
                  <option value="all_matches">Tüm eşleşmeleri kaydet</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Eşleşme Yoksa</label>
                <select
                  value={formData.on_no_match || 'queue'}
                  onChange={(e) => setFormData({ ...formData, on_no_match: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                >
                  <option value="queue">Kuyruğa al</option>
                  <option value="log_error">Hata logla</option>
                  <option value="skip">Atla</option>
                </select>
              </div>
            </div>

            {/* Tetikleyiciler */}
            <div className="bg-gray-50 rounded-lg p-4">
              <h4 className="font-medium text-gray-700 mb-3">Tetikleyiciler</h4>
              <div className="grid grid-cols-3 gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.auto_match_enabled}
                    onChange={(e) => setFormData({ ...formData, auto_match_enabled: e.target.checked })}
                    className="w-4 h-4 text-amber-600 rounded focus:ring-amber-500"
                  />
                  <span className="text-sm">Otomatik Eşleştirme</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.trigger_on_new_record}
                    onChange={(e) => setFormData({ ...formData, trigger_on_new_record: e.target.checked })}
                    className="w-4 h-4 text-amber-600 rounded focus:ring-amber-500"
                  />
                  <span className="text-sm">Yeni Kayıtta Tetikle</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.trigger_on_update}
                    onChange={(e) => setFormData({ ...formData, trigger_on_update: e.target.checked })}
                    className="w-4 h-4 text-amber-600 rounded focus:ring-amber-500"
                  />
                  <span className="text-sm">Güncellemede Tetikle</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.trigger_on_page_refresh}
                    onChange={(e) => setFormData({ ...formData, trigger_on_page_refresh: e.target.checked })}
                    className="w-4 h-4 text-amber-600 rounded focus:ring-amber-500"
                  />
                  <span className="text-sm">Sayfa Yenilemede</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.periodic_matching_enabled}
                    onChange={(e) => setFormData({ ...formData, periodic_matching_enabled: e.target.checked })}
                    className="w-4 h-4 text-amber-600 rounded focus:ring-amber-500"
                  />
                  <span className="text-sm">Periyodik Çalıştır</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                    className="w-4 h-4 text-amber-600 rounded focus:ring-amber-500"
                  />
                  <span className="text-sm">Aktif</span>
                </label>
              </div>
              {formData.periodic_matching_enabled && (
                <div className="mt-3">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Periyodik Interval (dakika)</label>
                  <input
                    type="number"
                    min="1"
                    value={formData.periodic_interval_minutes || 5}
                    onChange={(e) => setFormData({ ...formData, periodic_interval_minutes: parseInt(e.target.value) })}
                    className="w-32 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                  />
                </div>
              )}
            </div>

            {/* Mevcut Kurallar */}
            <div className="bg-blue-50 rounded-lg p-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-medium text-gray-700">Eşleştirme Kuralları ({rules.length})</h4>
                <button
                  onClick={() => {
                    setSelectedConfig(viewingConfig);
                    setShowRulesDialog(true);
                  }}
                  className="text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1"
                >
                  <Settings className="w-4 h-4" />
                  Kuralları Düzenle
                </button>
              </div>
              {rules.length > 0 ? (
                <div className="space-y-2 max-h-48 overflow-auto">
                  {rules.map((rule, idx) => (
                    <div key={rule.id || idx} className="bg-white border rounded p-2 text-sm flex items-center justify-between">
                      <span>
                        <span className="text-blue-600 font-medium">{rule.source_field}</span>
                        <span className="mx-1 text-gray-400">=</span>
                        <span className="text-green-600 font-medium">{rule.target_field}</span>
                      </span>
                      <span className="text-xs text-gray-500">Ağırlık: {rule.weight}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 text-sm text-center py-2">Kural yok</p>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="border-t px-6 py-4 flex justify-end gap-3">
            <button
              onClick={() => {
                setShowEditDialog(false);
                setViewingConfig(null);
              }}
              className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
            >
              İptal
            </button>
            <button
              onClick={() => {
                // Update mutation
                saveConfigMutation.mutate({
                  id: viewingConfig.id,
                  ...formData,
                  rules: rules
                });
                setShowEditDialog(false);
                setViewingConfig(null);
              }}
              disabled={saveConfigMutation.isPending}
              className="px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 flex items-center gap-2 disabled:opacity-50"
            >
              {saveConfigMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle className="w-4 h-4" />
              )}
              Güncelle
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderRulesDialog = () => {
    if (!showRulesDialog || !selectedConfig) return null;

    const currentSourceTableRules = rules.filter(r => r.source_table === selectedSourceTable);

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-lg shadow-xl max-w-7xl w-full max-h-[90vh] flex flex-col">
          {/* Header */}
          <div className="bg-white border-b px-6 py-4 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold">Eşleştirme Kuralları</h2>
              <p className="text-sm text-gray-600">{selectedConfig.name}</p>
            </div>
            <button
              onClick={() => {
                setShowRulesDialog(false);
                setSelectedConfig(null);
                setSelectedSourceTable(null);
                setRules([]);
              }}
              className="p-2 hover:bg-gray-100 rounded-lg"
            >
              <XCircle className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Info Banner */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <p className="text-sm text-blue-900 font-semibold mb-1">
                📌 Eşleştirme Kuralları Nedir?
              </p>
              <p className="text-xs text-blue-800">
                Kaynak tablodaki kayıtların hedef tablodaki hangi kayıtlarla eşleşeceğini belirleyen kurallardır.
                Her kural için ağırlık belirleyerek skorlama yapılır. Toplam skor minimum eşik değerini geçerse eşleşme gerçekleşir.
              </p>
            </div>

            {/* Source Table Selection */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Kaynak Tablo Seçin *
              </label>
              <select
                value={selectedSourceTable || ''}
                onChange={(e) => setSelectedSourceTable(parseInt(e.target.value))}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="">-- Kaynak Tablo Seçin --</option>
                {selectedConfig.source_tables_data?.map((table) => (
                  <option key={table.id} value={table.id}>
                    {table.display_name} ({table.table_name})
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-500 mt-1">
                Kuralları tanımlamak için önce bir kaynak tablo seçin
              </p>
            </div>

            {/* Rules List */}
            {selectedSourceTable && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">
                    Kurallar ({currentSourceTableRules.length})
                  </h3>
                  <button
                    onClick={addRule}
                    className="flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                  >
                    <Plus className="w-4 h-4" />
                    Yeni Kural
                  </button>
                </div>

                {currentSourceTableRules.length === 0 ? (
                  <div className="text-center py-8 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
                    <GitBranch className="w-12 h-12 text-gray-400 mx-auto mb-2" />
                    <p className="text-gray-600">Henüz kural eklenmedi</p>
                    <p className="text-sm text-gray-500 mt-1">
                      "Yeni Kural" butonuna tıklayarak kural ekleyin
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {rules.map((rule, index) => {
                      if (rule.source_table !== selectedSourceTable) return null;

                      return (
                        <div key={index} className="p-4 bg-gray-50 rounded-lg border-2 border-gray-200">
                          <div className="flex items-center justify-between mb-3">
                            <span className="font-semibold text-gray-700">Kural #{index + 1}</span>
                            <button
                              type="button"
                              onClick={() => removeRule(index)}
                              className="text-red-500 hover:text-red-700 p-2 hover:bg-red-50 rounded-lg"
                              title="Sil"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            {/* Source Field */}
                            <div>
                              <label className="block text-xs font-semibold text-gray-600 mb-1">
                                Kaynak Alan (Source Field) *
                              </label>
                              {sourceTableColumns.length > 0 ? (
                                <select
                                  value={rule.source_field}
                                  onChange={(e) => updateRule(index, 'source_field', e.target.value)}
                                  className="w-full p-2 border border-gray-300 rounded text-sm"
                                >
                                  <option value="">-- Alan Seçin --</option>
                                  {sourceTableColumns.map((col: any) => (
                                    <option key={col.column_name} value={col.column_name}>
                                      {col.display_name || col.column_name} ({col.data_type})
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <input
                                  type="text"
                                  value={rule.source_field}
                                  onChange={(e) => updateRule(index, 'source_field', e.target.value)}
                                  placeholder="Alan adı"
                                  className="w-full p-2 border border-gray-300 rounded text-sm"
                                />
                              )}
                              <p className="mt-0.5 text-[10px] text-gray-500 italic">
                                Kaynak tablodaki kolon
                              </p>
                            </div>

                            {/* Target Field */}
                            <div>
                              <label className="block text-xs font-semibold text-gray-600 mb-1">
                                Hedef Alan (Target Field) *
                              </label>
                              {targetTableColumns.length > 0 ? (
                                <select
                                  value={rule.target_field}
                                  onChange={(e) => updateRule(index, 'target_field', e.target.value)}
                                  className="w-full p-2 border border-gray-300 rounded text-sm"
                                >
                                  <option value="">-- Alan Seçin --</option>
                                  {targetTableColumns.map((col: any) => (
                                    <option key={col.column_name} value={col.column_name}>
                                      {col.display_name || col.column_name} ({col.data_type})
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <input
                                  type="text"
                                  value={rule.target_field}
                                  onChange={(e) => updateRule(index, 'target_field', e.target.value)}
                                  placeholder="Alan adı"
                                  className="w-full p-2 border border-gray-300 rounded text-sm"
                                />
                              )}
                              <p className="mt-0.5 text-[10px] text-gray-500 italic">
                                Hedef tablodaki kolon
                              </p>
                            </div>

                            {/* Operator */}
                            <div>
                              <label className="block text-xs font-semibold text-gray-600 mb-1">
                                Operatör
                              </label>
                              <select
                                value={rule.operator}
                                onChange={(e) => updateRule(index, 'operator', e.target.value)}
                                className="w-full p-2 border border-gray-300 rounded text-sm"
                              >
                                {OPERATORS.map(op => (
                                  <option key={op.value} value={op.value}>{op.label}</option>
                                ))}
                              </select>
                              <p className="mt-0.5 text-[10px] text-gray-500 italic">
                                Karşılaştırma yöntemi
                              </p>
                            </div>

                            {/* Weight */}
                            <div>
                              <label className="block text-xs font-semibold text-gray-600 mb-1">
                                Ağırlık (1-10)
                              </label>
                              <input
                                type="number"
                                min="1"
                                max="10"
                                value={rule.weight}
                                onChange={(e) => updateRule(index, 'weight', parseInt(e.target.value) || 1)}
                                className="w-full p-2 border border-gray-300 rounded text-sm"
                              />
                              <p className="mt-0.5 text-[10px] text-gray-500 italic">
                                Skorlamadaki önemi
                              </p>
                            </div>

                            {/* Group ID */}
                            <div>
                              <label className="block text-xs font-semibold text-gray-600 mb-1">
                                Grup ID
                              </label>
                              <input
                                type="number"
                                min="0"
                                value={rule.group_id}
                                onChange={(e) => updateRule(index, 'group_id', parseInt(e.target.value) || 0)}
                                className="w-full p-2 border border-gray-300 rounded text-sm"
                              />
                              <p className="mt-0.5 text-[10px] text-gray-500 italic">
                                Aynı grup ID'li kurallar birlikte değerlendirilir
                              </p>
                            </div>

                            {/* Group Operator */}
                            <div>
                              <label className="block text-xs font-semibold text-gray-600 mb-1">
                                Grup Operatörü
                              </label>
                              <select
                                value={rule.group_operator}
                                onChange={(e) => updateRule(index, 'group_operator', e.target.value)}
                                className="w-full p-2 border border-gray-300 rounded text-sm"
                              >
                                <option value="AND">AND (Hepsi)</option>
                                <option value="OR">OR (Herhangi Biri)</option>
                              </select>
                              <p className="mt-0.5 text-[10px] text-gray-500 italic">
                                Grup içi kuralların birleştirilmesi
                              </p>
                            </div>
                          </div>

                          {/* Checkboxes */}
                          <div className="flex items-center gap-6 mt-3 pt-3 border-t border-gray-300">
                            <label className="flex items-center gap-2 text-xs">
                              <input
                                type="checkbox"
                                checked={rule.is_required}
                                onChange={(e) => updateRule(index, 'is_required', e.target.checked)}
                                className="w-3 h-3"
                              />
                              <span className="font-semibold">Zorunlu</span>
                              <span className="text-[10px] text-gray-500 italic">(Mutlaka eşleşmeli)</span>
                            </label>

                            <label className="flex items-center gap-2 text-xs">
                              <input
                                type="checkbox"
                                checked={rule.apply_transformations}
                                onChange={(e) => updateRule(index, 'apply_transformations', e.target.checked)}
                                className="w-3 h-3"
                              />
                              <span className="font-semibold">Dönüşüm Uygula</span>
                              <span className="text-[10px] text-gray-500 italic">(Trim, lowercase vb.)</span>
                            </label>

                            <label className="flex items-center gap-2 text-xs">
                              <input
                                type="checkbox"
                                checked={rule.is_active}
                                onChange={(e) => updateRule(index, 'is_active', e.target.checked)}
                                className="w-3 h-3"
                              />
                              <span className="font-semibold">Aktif</span>
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="bg-gray-50 border-t px-6 py-4 flex items-center justify-between">
            <div className="text-sm text-gray-600">
              Toplam {rules.length} kural tanımlandı
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  setShowRulesDialog(false);
                  setSelectedConfig(null);
                  setSelectedSourceTable(null);
                  setRules([]);
                }}
                className="px-4 py-2 border rounded-lg hover:bg-gray-100"
              >
                İptal
              </button>
              <button
                onClick={() => saveRulesMutation.mutate(selectedConfig.id)}
                disabled={saveRulesMutation.isPending}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {saveRulesMutation.isPending ? 'Kaydediliyor...' : 'Kaydet'}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // ============================================================================
  // MAIN RENDER
  // ============================================================================

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
          <Link2 className="w-8 h-8 text-blue-600" />
          Tablo Eşleştirmeleri
        </h1>
        <p className="text-gray-600 mt-1">
          Kaynak tablolardan hedef tablolara otomatik kayıt eşleştirme sistemi
        </p>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 mb-6">
        <nav className="flex gap-4">
          {[
            { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
            { id: 'configs', label: 'Konfigürasyonlar', icon: Settings },
            { id: 'logs', label: 'Loglar', icon: Activity },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id as any)}
              className={`flex items-center gap-2 px-4 py-2 border-b-2 transition-colors ${
                activeTab === id
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-600 hover:text-gray-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </nav>
      </div>

      {/* Tab Content */}
      {activeTab === 'dashboard' && renderDashboard()}
      {activeTab === 'configs' && renderConfigs()}
      {activeTab === 'logs' && renderLogs()}

      {/* Dialogs */}
      {renderCreateEditDialog()}
      {renderRulesDialog()}
      {renderViewDialog()}
      {renderEditDialog()}
    </div>
  );
};

export default TableMatchingsPage;
