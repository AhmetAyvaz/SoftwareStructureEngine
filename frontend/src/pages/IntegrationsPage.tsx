import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import {
  Webhook, Plus, Trash2, Edit2, Play, Copy, Check, X,
  Settings, Code, FileJson, Activity, AlertCircle, CheckCircle,
  Clock, Database, GitBranch, Filter, ChevronDown, ChevronUp, Link2
} from 'lucide-react';
import MatchingManagement from '../components/matching/MatchingManagement';

const API_BASE_URL = 'http://localhost:8000/api';

interface IntegrationConfig {
  id: number;
  name: string;
  description: string;
  webhook_token: string;
  custom_base_url: string | null;
  webhook_url: string;
  target_table: string;
  target_model: string;
  is_active: boolean;
  field_mapping: { [key: string]: string };
  field_transformations: { [key: string]: string[] };
  matching_strategy: string;
  on_no_match: string;
  on_multiple_matches: string;
  time_tolerance_minutes: number;
  total_calls: number;
  successful_calls: number;
  failed_calls: number;
  last_call_at: string | null;
  rules: IntegrationRule[];
}

interface IntegrationRule {
  id?: number;
  integration: number;
  rule_type: string;
  group_id: number;
  group_operator: string;
  source_field: string;
  target_field: string;
  operator: string;
  compare_value: string;
  weight: number;
  is_required: boolean;
  apply_transformations: boolean;
  order: number;
}

interface IntegrationLog {
  id: number;
  integration_name: string;
  payload: any;
  status: string;
  matched_records: any[];
  updated_records: any[];
  match_score: number | null;
  error_message: string;
  processing_time_ms: number | null;
  created_at: string;
}

const OPERATORS = [
  { value: 'equals', label: 'Equals (=)' },
  { value: 'not_equals', label: 'Not Equals (!=)' },
  { value: 'greater_than', label: 'Greater Than (>)' },
  { value: 'less_than', label: 'Less Than (<)' },
  { value: 'greater_equal', label: 'Greater or Equal (>=)' },
  { value: 'less_equal', label: 'Less or Equal (<=)' },
  { value: 'between', label: 'Between' },
  { value: 'contains', label: 'Contains' },
  { value: 'starts_with', label: 'Starts With' },
  { value: 'ends_with', label: 'Ends With' },
  { value: 'regex', label: 'Regex Match' },
  { value: 'is_null', label: 'Is NULL' },
  { value: 'is_not_null', label: 'Is Not NULL' },
  { value: 'time_diff', label: 'Time Difference' },
];

const IntegrationsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'integrations' | 'matching'>('integrations');
  const [selectedIntegration, setSelectedIntegration] = useState<IntegrationConfig | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [showLogs, setShowLogs] = useState(false);
  const [showTest, setShowTest] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);
  const [expandedSections, setExpandedSections] = useState({
    basic: true,
    fieldMapping: false,
    rules: false,
    settings: false,
  });

  // Form state (MUST be declared before useQuery that depends on it)
  const [formData, setFormData] = useState<Partial<IntegrationConfig>>({
    name: '',
    description: '',
    target_table: '',
    target_model: '',
    is_active: true,
    field_mapping: {},
    field_transformations: {},
    matching_strategy: 'best_match',
    on_no_match: 'log_error',
    on_multiple_matches: 'update_best',
    time_tolerance_minutes: 240,
  });

  const [rules, setRules] = useState<IntegrationRule[]>([]);
  const [testPayload, setTestPayload] = useState('{\n  "field1": "value1",\n  "field2": "value2"\n}');
  const [testResult, setTestResult] = useState<any>(null);
  const [selectedTableColumns, setSelectedTableColumns] = useState<any[]>([]);

  // Field Mapping state (JSON key → DB column)
  const [fieldMappings, setFieldMappings] = useState<Array<{jsonKey: string, dbColumn: string}>>([]);

  // Fetch available tables (parent and independent tables + dialog tables)
  const { data: availableTables } = useQuery({
    queryKey: ['tables-for-integration'],
    queryFn: async () => {
      // Fetch regular tables
      const tablesResponse = await axios.get(`${API_BASE_URL}/metadata/tables/`);
      const allTables = tablesResponse.data;
      // Filter to show only parent and independent tables (exclude child tables)
      const regularTables = allTables.filter((table: any) => !table.is_child);

      // Fetch dialog tables
      const dialogsResponse = await axios.get(`${API_BASE_URL}/metadata/dialogs/`);
      const allDialogs = dialogsResponse.data;
      // Filter dialogs that have a table association (either table or linked_table)
      const dialogTables = allDialogs
        .filter((dialog: any) => dialog.table || dialog.linked_table)
        .map((dialog: any) => ({
          ...dialog,
          // Use table_actual_db_table if it exists, otherwise use linked_table_name
          table_name: dialog.table_actual_db_table || dialog.linked_table_name,
          display_name: `${dialog.title} (Dialog)`,
          is_dialog: true, // Flag to identify this as a dialog table
        }));

      // Combine both lists
      return [...regularTables, ...dialogTables];
    },
  });

  // Fetch columns for selected table (handles both regular tables and dialog tables)
  const { data: tableSchema } = useQuery({
    queryKey: ['table-schema', formData.target_table, availableTables],
    queryFn: async () => {
      if (!formData.target_table || !availableTables) return null;

      // Check if selected table is a dialog table
      const selectedTable = availableTables.find((t: any) => t.table_name === formData.target_table);

      if (!selectedTable) return null;

      // Check if it's a dialog table using the is_dialog flag we set
      const isDialogTable = selectedTable.is_dialog === true;

      if (isDialogTable) {
        // Fetch dialog fields
        const response = await axios.get(`${API_BASE_URL}/metadata/fields/?dialog=${selectedTable.id}`);
        const fields = response.data;
        // Transform fields to match table schema format
        return {
          columns: fields.map((field: any) => ({
            column_name: field.field_name,
            data_type: field.field_type,
            is_nullable: !field.is_required,
            column_default: field.default_value,
          }))
        };
      } else {
        // Fetch regular table schema
        const response = await axios.get(`${API_BASE_URL}/metadata/tables/${formData.target_table}/schema/`);
        return response.data;
      }
    },
    enabled: !!formData.target_table && !!availableTables,
  });

  // Update columns when schema changes
  React.useEffect(() => {
    if (tableSchema && tableSchema.columns) {
      setSelectedTableColumns(tableSchema.columns);
    } else {
      setSelectedTableColumns([]);
    }
  }, [tableSchema]);

  // Fetch integrations
  const { data: integrations, isLoading } = useQuery({
    queryKey: ['integrations'],
    queryFn: async () => {
      const response = await axios.get(`${API_BASE_URL}/metadata/integration-configs/`);
      return response.data as IntegrationConfig[];
    },
  });

  // Fetch logs
  const { data: logs } = useQuery({
    queryKey: ['integration-logs', selectedIntegration?.id],
    queryFn: async () => {
      if (!selectedIntegration) return [];
      const response = await axios.get(`${API_BASE_URL}/metadata/integration-logs/?integration_id=${selectedIntegration.id}`);
      return response.data as IntegrationLog[];
    },
    enabled: !!selectedIntegration && showLogs,
  });

  // Create integration mutation
  const createMutation = useMutation({
    mutationFn: async (data: Partial<IntegrationConfig>) => {
      const response = await axios.post(`${API_BASE_URL}/metadata/integration-configs/`, data);
      return response.data;
    },
    onSuccess: (newIntegration) => {
      queryClient.invalidateQueries({ queryKey: ['integrations'] });
      // Create rules for the new integration
      if (rules.length > 0) {
        rules.forEach(rule => {
          axios.post(`${API_BASE_URL}/metadata/integration-rules/`, {
            ...rule,
            integration: newIntegration.id,
          });
        });
      }
      setIsEditing(false);
      setFormData({
        name: '',
        description: '',
        target_table: '',
        target_model: '',
        is_active: true,
        field_mapping: {},
        field_transformations: {},
        matching_strategy: 'best_match',
        on_no_match: 'log_error',
        on_multiple_matches: 'update_best',
        time_tolerance_minutes: 240,
      });
      setRules([]);
      setFieldMappings([]);
    },
  });

  // Update integration mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<IntegrationConfig> }) => {
      const response = await axios.patch(`${API_BASE_URL}/metadata/integration-configs/${id}/`, data);
      return response.data;
    },
    onSuccess: async (updatedIntegration) => {
      // Delete old rules and create new ones
      if (selectedIntegration) {
        // Delete all existing rules for this integration
        const existingRules = selectedIntegration.rules || [];
        await Promise.all(
          existingRules.map(rule =>
            axios.delete(`${API_BASE_URL}/metadata/integration-rules/${rule.id}/`).catch(() => {})
          )
        );

        // Create new rules
        if (rules.length > 0) {
          await Promise.all(
            rules.map(rule =>
              axios.post(`${API_BASE_URL}/metadata/integration-rules/`, {
                ...rule,
                integration: updatedIntegration.id,
              }).catch(() => {})
            )
          );
        }
      }

      queryClient.invalidateQueries({ queryKey: ['integrations'] });
      setIsEditing(false);
      setSelectedIntegration(null);
    },
  });

  // Delete integration mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await axios.delete(`${API_BASE_URL}/metadata/integration-configs/${id}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['integrations'] });
      setSelectedIntegration(null);
    },
  });

  // Test integration mutation
  const testMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: number; payload: any }) => {
      const response = await axios.post(`${API_BASE_URL}/metadata/integration-configs/${id}/test/`, { payload });
      return response.data;
    },
    onSuccess: (data) => {
      setTestResult(data);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // Convert field mappings array to object
    const fieldMappingObject = fieldMappings.reduce((acc, mapping) => {
      if (mapping.jsonKey && mapping.dbColumn) {
        acc[mapping.jsonKey] = mapping.dbColumn;
      }
      return acc;
    }, {} as { [key: string]: string });

    const submitData = {
      ...formData,
      field_mapping: fieldMappingObject
    };

    if (selectedIntegration) {
      updateMutation.mutate({ id: selectedIntegration.id, data: submitData });
    } else {
      createMutation.mutate(submitData);
    }
  };

  const handleEdit = (integration: IntegrationConfig) => {
    setSelectedIntegration(integration);
    setFormData(integration);

    // Ensure rules have valid number values
    const validatedRules = (integration.rules || []).map(rule => ({
      ...rule,
      weight: isNaN(rule.weight) ? 1 : rule.weight,
      group_id: isNaN(rule.group_id) ? 0 : rule.group_id,
      order: isNaN(rule.order) ? 0 : rule.order,
    }));
    setRules(validatedRules);

    // Convert field_mapping object to array for UI
    const mappings = Object.entries(integration.field_mapping || {}).map(([jsonKey, dbColumn]) => ({
      jsonKey,
      dbColumn: dbColumn as string
    }));
    setFieldMappings(mappings);

    setIsEditing(true);
    setExpandedSections({ basic: true, fieldMapping: true, rules: true, settings: true });
  };

  const handleCopyWebhookUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 2000);
  };

  const handleTest = () => {
    if (!selectedIntegration) return;
    try {
      const payload = JSON.parse(testPayload);
      testMutation.mutate({ id: selectedIntegration.id, payload });
    } catch (e) {
      alert('Invalid JSON payload');
    }
  };

  const addRule = () => {
    setRules([...rules, {
      integration: selectedIntegration?.id || 0,
      rule_type: 'matching',
      group_id: 0,
      group_operator: 'AND',
      source_field: '',
      target_field: '',
      operator: 'equals',
      compare_value: '',
      weight: 1,
      is_required: false,
      apply_transformations: true,
      order: rules.length,
    }]);
  };

  const removeRule = (index: number) => {
    setRules(rules.filter((_, i) => i !== index));
  };

  const updateRule = (index: number, field: string, value: any) => {
    const newRules = [...rules];
    newRules[index] = { ...newRules[index], [field]: value };
    setRules(newRules);
  };

  // Field Mapping functions
  const addFieldMapping = () => {
    setFieldMappings([...fieldMappings, { jsonKey: '', dbColumn: '' }]);
  };

  const removeFieldMapping = (index: number) => {
    setFieldMappings(fieldMappings.filter((_, i) => i !== index));
  };

  const updateFieldMapping = (index: number, field: 'jsonKey' | 'dbColumn', value: string) => {
    const newMappings = [...fieldMappings];
    newMappings[index] = { ...newMappings[index], [field]: value };
    setFieldMappings(newMappings);
  };

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-xl text-gray-600">Yükleniyor...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <Webhook className="w-8 h-8 text-purple-600" />
            <h1 className="text-4xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
              Entegrasyonlar & Eşleştirmeler
            </h1>
          </div>
          <p className="text-gray-600">
            Webhook entegrasyonları ve akıllı eşleştirme yönetimi
          </p>
        </div>

        {/* Tab Navigation */}
        <div className="bg-white rounded-xl shadow-lg mb-6">
          <div className="flex border-b">
            <button
              onClick={() => setActiveTab('integrations')}
              className={`flex-1 px-6 py-4 font-semibold text-lg transition-all flex items-center justify-center gap-2 ${
                activeTab === 'integrations'
                  ? 'text-purple-600 border-b-4 border-purple-600 bg-purple-50'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              <Webhook className="w-5 h-5" />
              Webhook Entegrasyonları
            </button>
            <button
              onClick={() => setActiveTab('matching')}
              className={`flex-1 px-6 py-4 font-semibold text-lg transition-all flex items-center justify-center gap-2 ${
                activeTab === 'matching'
                  ? 'text-purple-600 border-b-4 border-purple-600 bg-purple-50'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              <Link2 className="w-5 h-5" />
              Eşleştirme Yönetimi
            </button>
          </div>
        </div>

        {/* Tab Content */}
        {activeTab === 'matching' ? (
          <MatchingManagement />
        ) : (
          <div className="grid grid-cols-12 gap-6">
          {/* Integration List - Left Sidebar */}
          <div className="col-span-3">
            <div className="bg-white rounded-xl shadow-lg p-6 sticky top-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-gray-800">Entegrasyonlar</h2>
                <button
                  onClick={() => {
                    setIsEditing(true);
                    setSelectedIntegration(null);
                    setFormData({
                      name: '',
                      description: '',
                      target_table: '',
                      target_model: '',
                      is_active: true,
                      field_mapping: {},
                      field_transformations: {},
                      matching_strategy: 'best_match',
                      on_no_match: 'log_error',
                      on_multiple_matches: 'update_best',
                      time_tolerance_minutes: 240,
                    });
                    setRules([]);
                    setFieldMappings([]);
                  }}
                  className="p-2 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-lg hover:from-purple-600 hover:to-pink-600 transition-all"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-2 max-h-[calc(100vh-200px)] overflow-y-auto">
                {integrations?.map((integration) => (
                  <div
                    key={integration.id}
                    onClick={() => {
                      setSelectedIntegration(integration);
                      setShowLogs(false);
                      setShowTest(false);
                    }}
                    className={`p-3 rounded-lg cursor-pointer transition-all ${
                      selectedIntegration?.id === integration.id
                        ? 'bg-gradient-to-r from-purple-100 to-pink-100 border-2 border-purple-300'
                        : 'bg-gray-50 hover:bg-gray-100'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className={`w-2 h-2 rounded-full ${integration.is_active ? 'bg-green-500' : 'bg-gray-400'}`} />
                        <span className="font-semibold text-gray-800">{integration.name}</span>
                      </div>
                    </div>
                    <div className="text-xs text-gray-600 mt-1">
                      {integration.total_calls} calls • {integration.successful_calls} success
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Main Content Area */}
          <div className="col-span-9">
            {!isEditing && !selectedIntegration && (
              <div className="bg-white rounded-xl shadow-lg p-12 text-center">
                <Webhook className="w-24 h-24 text-gray-300 mx-auto mb-4" />
                <h2 className="text-2xl font-bold text-gray-400 mb-2">Entegrasyon Seçin</h2>
                <p className="text-gray-500">Soldaki listeden bir entegrasyon seçin veya yeni bir tane oluşturun</p>
              </div>
            )}

            {/* Edit/Create Form */}
            {isEditing && (
              <div className="bg-white rounded-xl shadow-lg p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-2xl font-bold text-gray-800">
                    {selectedIntegration ? 'Entegrasyonu Düzenle' : 'Yeni Entegrasyon'}
                  </h2>
                  <button
                    onClick={() => setIsEditing(false)}
                    className="text-gray-500 hover:text-gray-700"
                  >
                    <X className="w-6 h-6" />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                  {/* Basic Info Section */}
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleSection('basic')}
                      className="flex items-center justify-between w-full p-4 bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg mb-3"
                    >
                      <div className="flex items-center gap-2">
                        <Settings className="w-5 h-5 text-purple-600" />
                        <span className="font-bold text-gray-800">Temel Bilgiler</span>
                      </div>
                      {expandedSections.basic ? <ChevronUp /> : <ChevronDown />}
                    </button>

                    {expandedSections.basic && (
                      <div className="space-y-4 pl-4">
                        <div>
                          <label className="block text-sm font-semibold text-gray-700 mb-2">
                            Entegrasyon Adı *
                          </label>
                          <input
                            type="text"
                            value={formData.name || ''}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-purple-400 focus:outline-none"
                            placeholder="Örn: IoT Araç Çıkış Entegrasyonu"
                            required
                          />
                          <p className="mt-1 text-xs text-gray-500 italic">
                            💡 Bu entegrasyonu tanımlayan benzersiz bir isim verin. Bu isim loglar ve raporlarda görünecektir.
                          </p>
                        </div>

                        <div>
                          <label className="block text-sm font-semibold text-gray-700 mb-2">
                            Açıklama
                          </label>
                          <textarea
                            value={formData.description || ''}
                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-purple-400 focus:outline-none"
                            placeholder="Örn: Kantardan gelen araç çıkış verilerini sevkiyat tablosuna kaydeder"
                            rows={3}
                          />
                          <p className="mt-1 text-xs text-gray-500 italic">
                            💡 Bu entegrasyonun ne işe yaradığını ve hangi sistem/kaynaktan veri aldığını açıklayın.
                          </p>
                        </div>

                        <div>
                          <label className="block text-sm font-semibold text-gray-700 mb-2">
                            Hedef Tablo *
                          </label>
                          <select
                            value={formData.target_table || ''}
                            onChange={(e) => {
                              const selectedTable = availableTables?.find((t: any) => t.table_name === e.target.value);
                              setFormData({
                                ...formData,
                                target_table: e.target.value,
                                target_model: selectedTable?.table_name.charAt(0).toUpperCase() + selectedTable?.table_name.slice(1) || ''
                              });
                              // Clear columns and rules when table changes
                              setSelectedTableColumns([]);
                              setRules([]);
                            }}
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-purple-400 focus:outline-none"
                            required
                          >
                            <option value="">-- Tablo Seçin --</option>
                            {availableTables?.map((table: any) => (
                              <option key={table.table_name} value={table.table_name}>
                                {table.display_name || table.table_name} ({table.table_name})
                              </option>
                            ))}
                          </select>
                          <p className="mt-1 text-xs text-gray-500 italic">
                            💡 Webhook ile gelen JSON verisinin yazılacağı veritabanı tablosunu seçin. Sadece ana tablolar (Parent/Independent) listelenir.
                          </p>
                        </div>

                        <div>
                          <label className="block text-sm font-semibold text-gray-700 mb-2">
                            Model Adı *
                          </label>
                          <input
                            type="text"
                            value={formData.target_model || ''}
                            onChange={(e) => setFormData({ ...formData, target_model: e.target.value })}
                            placeholder="Otomatik doldurulur"
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-purple-400 focus:outline-none bg-gray-50"
                            required
                            readOnly
                          />
                          <p className="mt-1 text-xs text-gray-500 italic">
                            💡 Django model adı - Tablo seçtiğinizde otomatik olarak doldurulur (örn: Shipment, Customer).
                          </p>
                        </div>

                        <div>
                          <label className="block text-sm font-semibold text-gray-700 mb-2">
                            Zaman Toleransı (Dakika)
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={formData.time_tolerance_minutes || 240}
                            onChange={(e) => {
                              const val = parseInt(e.target.value);
                              setFormData({ ...formData, time_tolerance_minutes: isNaN(val) ? 240 : val });
                            }}
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-purple-400 focus:outline-none"
                          />
                          <p className="mt-1 text-xs text-gray-500 italic">
                            💡 Zaman bazlı eşleştirmelerde kabul edilebilir maksimum fark (varsayılan: 240 dakika = 4 saat). Örnek: Giriş saati ile çıkış saati arasındaki fark bu değerden azsa eşleşir.
                          </p>
                        </div>

                        <div>
                          <label className="block text-sm font-semibold text-gray-700 mb-2">
                            Eşleştirme Stratejisi
                          </label>
                          <select
                            value={formData.matching_strategy || 'best_match'}
                            onChange={(e) => setFormData({ ...formData, matching_strategy: e.target.value })}
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-purple-400 focus:outline-none"
                          >
                            <option value="best_match">En İyi Eşleşme (En yüksek skor)</option>
                            <option value="first_match">İlk Eşleşme</option>
                            <option value="all_matches">Tüm Eşleşmeler</option>
                          </select>
                          <p className="mt-1 text-xs text-gray-500 italic">
                            💡 Birden fazla kayıt kurallara uyduğunda hangisinin seçileceğini belirler. "En İyi Eşleşme" önerilir.
                          </p>
                        </div>

                        <div>
                          <label className="block text-sm font-semibold text-gray-700 mb-2">
                            Eşleşme Bulunamazsa
                          </label>
                          <select
                            value={formData.on_no_match || 'log_error'}
                            onChange={(e) => setFormData({ ...formData, on_no_match: e.target.value })}
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-purple-400 focus:outline-none"
                          >
                            <option value="log_error">Hata Logla</option>
                            <option value="create_new">Yeni Kayıt Oluştur</option>
                            <option value="ignore">Yok Say</option>
                          </select>
                          <p className="mt-1 text-xs text-gray-500 italic">
                            💡 Gelen veri için hiçbir kayıt eşleşmediğinde ne yapılacağını belirler.
                          </p>
                        </div>

                        <div>
                          <label className="block text-sm font-semibold text-gray-700 mb-2">
                            Çoklu Eşleşmede
                          </label>
                          <select
                            value={formData.on_multiple_matches || 'update_best'}
                            onChange={(e) => setFormData({ ...formData, on_multiple_matches: e.target.value })}
                            className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-purple-400 focus:outline-none"
                          >
                            <option value="update_best">En İyisini Güncelle</option>
                            <option value="update_all">Hepsini Güncelle</option>
                            <option value="log_error">Hata Logla</option>
                          </select>
                          <p className="mt-1 text-xs text-gray-500 italic">
                            💡 Birden fazla kayıt eşleştiğinde ne yapılacağını belirler. "En İyisini Güncelle" önerilir.
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            id="is_active"
                            checked={formData.is_active || false}
                            onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                            className="w-4 h-4 text-purple-600"
                          />
                          <label htmlFor="is_active" className="text-sm font-semibold text-gray-700">
                            Aktif
                          </label>
                          <p className="ml-2 text-xs text-gray-500 italic">
                            (Pasif entegrasyonlar webhook çağrılarını kabul etmez)
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Field Mapping Section */}
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleSection('fieldMapping')}
                      className="flex items-center justify-between w-full p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg mb-3"
                    >
                      <div className="flex items-center gap-2">
                        <Database className="w-5 h-5 text-blue-600" />
                        <span className="font-bold text-gray-800">Alan Eşleştirme ({fieldMappings.length})</span>
                      </div>
                      {expandedSections.fieldMapping ? <ChevronUp /> : <ChevronDown />}
                    </button>

                    {expandedSections.fieldMapping && (
                      <div className="space-y-3 pl-4">
                        <div className="p-3 bg-blue-50 border-l-4 border-blue-400 rounded-r mb-4">
                          <p className="text-sm text-blue-900 font-semibold mb-1">
                            📌 Alan Eşleştirme Nedir?
                          </p>
                          <p className="text-xs text-blue-800 mb-2">
                            Webhook'tan gelen JSON verisindeki alanların (key'lerin) veritabanındaki hangi kolonlara
                            yazılacağını belirler.
                          </p>
                          <p className="text-xs text-blue-800 font-mono bg-white p-2 rounded">
                            <strong>Örnek:</strong> JSON: {`{ "a": 10, "b": 123 }`}<br/>
                            Eşleştirme: a → z, b → c<br/>
                            Sonuç: DB'de z=10, c=123 olarak yazılır
                          </p>
                        </div>

                        {!formData.target_table && (
                          <div className="p-3 bg-yellow-50 border-l-4 border-yellow-400 rounded-r mb-4">
                            <p className="text-sm text-yellow-900 font-semibold mb-1">
                              ⚠️ Önce Hedef Tablo Seçin
                            </p>
                            <p className="text-xs text-yellow-800">
                              Alan eşleştirmesi yapabilmek için önce yukarıdan "Hedef Tablo" seçmeniz gerekiyor.
                            </p>
                          </div>
                        )}

                        {formData.target_table && selectedTableColumns.length > 0 && (
                          <div className="p-3 bg-green-50 border-l-4 border-green-400 rounded-r mb-4">
                            <p className="text-sm text-green-900 font-semibold mb-1">
                              ✓ Hedef Tablo: {formData.target_table}
                            </p>
                            <p className="text-xs text-green-800">
                              {selectedTableColumns.length} kolon yüklendi. JSON key'lerinizi bu kolonlara eşleştirebilirsiniz.
                            </p>
                          </div>
                        )}

                        {fieldMappings.map((mapping, index) => (
                          <div key={index} className="p-4 bg-gray-50 rounded-lg border-2 border-gray-200">
                            <div className="flex items-center justify-between mb-3">
                              <span className="font-semibold text-gray-700">Eşleştirme #{index + 1}</span>
                              <button
                                type="button"
                                onClick={() => removeFieldMapping(index)}
                                className="text-red-500 hover:text-red-700"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <label className="block text-xs font-semibold text-gray-600 mb-1">
                                  JSON Key (Gelen Veri) *
                                </label>
                                <input
                                  type="text"
                                  value={mapping.jsonKey}
                                  onChange={(e) => updateFieldMapping(index, 'jsonKey', e.target.value)}
                                  placeholder="a, b, vehicle_plate"
                                  className="w-full p-2 border border-gray-300 rounded text-sm font-mono"
                                />
                                <p className="mt-0.5 text-[10px] text-gray-500 italic">
                                  Webhook JSON'unda gelen key adı
                                </p>
                              </div>

                              <div>
                                <label className="block text-xs font-semibold text-gray-600 mb-1">
                                  DB Kolonu (Yazılacak Alan) *
                                </label>
                                {selectedTableColumns.length > 0 ? (
                                  <select
                                    value={mapping.dbColumn}
                                    onChange={(e) => updateFieldMapping(index, 'dbColumn', e.target.value)}
                                    className="w-full p-2 border border-gray-300 rounded text-sm"
                                  >
                                    <option value="">-- Kolon Seçin --</option>
                                    {selectedTableColumns.map((col: any) => (
                                      <option key={col.column_name} value={col.column_name}>
                                        {col.display_name || col.column_name} ({col.data_type})
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <input
                                    type="text"
                                    value={mapping.dbColumn}
                                    onChange={(e) => updateFieldMapping(index, 'dbColumn', e.target.value)}
                                    placeholder="Önce hedef tablo seçin..."
                                    className="w-full p-2 border border-gray-300 rounded text-sm bg-gray-100"
                                    disabled
                                  />
                                )}
                                <p className="mt-0.5 text-[10px] text-gray-500 italic">
                                  {selectedTableColumns.length > 0
                                    ? 'Değerin yazılacağı DB kolonu'
                                    : '⚠️ Önce "Hedef Tablo" seçin'}
                                </p>
                              </div>
                            </div>

                            <div className="mt-2 pt-2 border-t border-gray-300">
                              <p className="text-[10px] text-blue-600 italic">
                                💡 JSON'da <code className="bg-white px-1 rounded">{mapping.jsonKey || 'key'}</code> değeri
                                → DB'de <code className="bg-white px-1 rounded">{mapping.dbColumn || 'column'}</code> kolonuna yazılır
                              </p>
                            </div>
                          </div>
                        ))}

                        <button
                          type="button"
                          onClick={addFieldMapping}
                          disabled={!formData.target_table || selectedTableColumns.length === 0}
                          className={`w-full p-3 rounded-lg flex items-center justify-center gap-2 font-semibold ${
                            formData.target_table && selectedTableColumns.length > 0
                              ? 'bg-gradient-to-r from-blue-500 to-indigo-500 text-white hover:from-blue-600 hover:to-indigo-600 cursor-pointer'
                              : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                          }`}
                          title={!formData.target_table ? 'Önce hedef tablo seçin' : 'Yeni alan eşleştirmesi ekle'}
                        >
                          <Plus className="w-5 h-5" />
                          {formData.target_table && selectedTableColumns.length > 0
                            ? 'Yeni Alan Eşleştirmesi Ekle'
                            : 'Önce Hedef Tablo Seçin'}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Matching Rules Section */}
                  <div>
                    <button
                      type="button"
                      onClick={() => toggleSection('rules')}
                      className="flex items-center justify-between w-full p-4 bg-gradient-to-r from-green-50 to-teal-50 rounded-lg mb-3"
                    >
                      <div className="flex items-center gap-2">
                        <GitBranch className="w-5 h-5 text-green-600" />
                        <span className="font-bold text-gray-800">Kayıt Eşleştirme Kuralları ({rules.length})</span>
                      </div>
                      {expandedSections.rules ? <ChevronUp /> : <ChevronDown />}
                    </button>

                    {expandedSections.rules && (
                      <div className="space-y-3 pl-4">
                        <div className="p-3 bg-green-50 border-l-4 border-green-400 rounded-r mb-4">
                          <p className="text-sm text-green-900 font-semibold mb-1">
                            📌 Kayıt Eşleştirme Kuralları Nedir?
                          </p>
                          <p className="text-xs text-green-800 mb-2">
                            Bu kurallar, gelen JSON verisinin veritabanında <strong>HANGI KAYDI</strong> bulup güncelleyeceğini belirler.
                            Her kural bir skorlama yapar, en yüksek skorlu kayıt güncellenir.
                          </p>
                          <p className="text-xs text-green-800 font-mono bg-white p-2 rounded">
                            <strong>Örnek:</strong> JSON: {`{ "a": 10, "b": 123 }`}<br/>
                            Kural: b (JSON key) = c (DB kolonu) operatör: equals<br/>
                            Sonuç: DB'de WHERE c = 123 olan kayıt bulunur ve güncellenir
                          </p>
                        </div>

                        {formData.target_table && selectedTableColumns.length > 0 && (
                          <div className="p-3 bg-green-50 border-l-4 border-green-400 rounded-r mb-4">
                            <p className="text-sm text-green-900 font-semibold mb-1">
                              ✓ Hedef Tablo: {formData.target_table}
                            </p>
                            <p className="text-xs text-green-800">
                              {selectedTableColumns.length} kolon yüklendi. "Veritabanı Alan" dropdown'ından seçebilirsiniz.
                            </p>
                          </div>
                        )}

                        {!formData.target_table && (
                          <div className="p-3 bg-yellow-50 border-l-4 border-yellow-400 rounded-r mb-4">
                            <p className="text-sm text-yellow-900 font-semibold mb-1">
                              ⚠️ Önce Hedef Tablo Seçin
                            </p>
                            <p className="text-xs text-yellow-800">
                              Kural ekleyebilmek için önce yukarıdan "Hedef Tablo" seçmeniz gerekiyor.
                              Tablo seçildiğinde kolonlar otomatik yüklenecektir.
                            </p>
                          </div>
                        )}
                        {rules.map((rule, index) => (
                          <div key={index} className="p-4 bg-gray-50 rounded-lg border-2 border-gray-200">
                            <div className="flex items-center justify-between mb-3">
                              <span className="font-semibold text-gray-700">Kural #{index + 1}</span>
                              <button
                                type="button"
                                onClick={() => removeRule(index)}
                                className="text-red-500 hover:text-red-700"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="space-y-3">
                              <div className="grid grid-cols-2 gap-3">
                                <div>
                                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                                    JSON Key (Kontrol Edilecek) *
                                  </label>
                                  <input
                                    type="text"
                                    value={rule.source_field}
                                    onChange={(e) => updateRule(index, 'source_field', e.target.value)}
                                    placeholder="b, vehicle_plate"
                                    className="w-full p-2 border border-gray-300 rounded text-sm font-mono"
                                  />
                                  <p className="mt-0.5 text-[10px] text-gray-500 italic">
                                    Gelen JSON'daki key adı (eşleşme için kontrol edilecek)
                                  </p>
                                </div>

                                <div>
                                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                                    DB Kolonu (Karşılaştırılacak) *
                                  </label>
                                  {selectedTableColumns.length > 0 ? (
                                    <select
                                      value={rule.target_field}
                                      onChange={(e) => updateRule(index, 'target_field', e.target.value)}
                                      className="w-full p-2 border border-gray-300 rounded text-sm"
                                    >
                                      <option value="">-- Kolon Seçin --</option>
                                      {selectedTableColumns.map((col: any) => (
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
                                      placeholder="Önce hedef tablo seçin..."
                                      className="w-full p-2 border border-gray-300 rounded text-sm bg-gray-100"
                                      disabled
                                    />
                                  )}
                                  <p className="mt-0.5 text-[10px] text-gray-500 italic">
                                    {selectedTableColumns.length > 0
                                      ? 'DB kolonunda bu değer aranacak (WHERE koşulu)'
                                      : '⚠️ Önce "Hedef Tablo" seçin'}
                                  </p>
                                </div>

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
                                    Karşılaştırma yöntemi (Equals önerilir)
                                  </p>
                                </div>

                                <div>
                                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                                    Ağırlık (1-10)
                                  </label>
                                  <input
                                    type="number"
                                    min="1"
                                    max="10"
                                    value={rule.weight || 1}
                                    onChange={(e) => {
                                      const val = parseInt(e.target.value);
                                      updateRule(index, 'weight', isNaN(val) ? 1 : val);
                                    }}
                                    className="w-full p-2 border border-gray-300 rounded text-sm"
                                  />
                                  <p className="mt-0.5 text-[10px] text-gray-500 italic">
                                    Kuralın skorlamadaki önemi (10=en önemli)
                                  </p>
                                </div>

                                <div>
                                  <label className="block text-xs font-semibold text-gray-600 mb-1">
                                    Grup Operatörü
                                  </label>
                                  <select
                                    value={rule.group_operator}
                                    onChange={(e) => updateRule(index, 'group_operator', e.target.value)}
                                    className="w-full p-2 border border-gray-300 rounded text-sm"
                                  >
                                    <option value="AND">AND</option>
                                    <option value="OR">OR</option>
                                  </select>
                                  <p className="mt-0.5 text-[10px] text-gray-500 italic">
                                    Kuralların birleştirilme mantığı (AND=hepsi, OR=herhangi biri)
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-6 pt-2">
                                <label className="flex items-center gap-1.5 text-xs">
                                  <input
                                    type="checkbox"
                                    checked={rule.is_required}
                                    onChange={(e) => updateRule(index, 'is_required', e.target.checked)}
                                    className="w-3 h-3"
                                  />
                                  <span className="font-semibold">Zorunlu</span>
                                  <span className="text-[10px] text-gray-500 italic">(Kayıt MUTLAKA bu kurala uymalı)</span>
                                </label>

                                <label className="flex items-center gap-1.5 text-xs">
                                  <input
                                    type="checkbox"
                                    checked={rule.apply_transformations}
                                    onChange={(e) => updateRule(index, 'apply_transformations', e.target.checked)}
                                    className="w-3 h-3"
                                  />
                                  <span className="font-semibold">Dönüşüm</span>
                                  <span className="text-[10px] text-gray-500 italic">(Trim, lowercase vb. uygula)</span>
                                </label>
                              </div>

                              <div className="pt-2 border-t border-gray-300">
                                <p className="text-[10px] text-green-600 italic">
                                  💡 <strong>Örnek:</strong> JSON'da <code className="bg-white px-1 rounded">b: 123</code> gelirse
                                  → <code className="bg-white px-1 rounded">b</code> (JSON key) = <code className="bg-white px-1 rounded">c</code> (DB kolonu)
                                  → WHERE c = 123 olan kayıt bulunur
                                </p>
                              </div>
                            </div>
                          </div>
                        ))}

                        <button
                          type="button"
                          onClick={addRule}
                          disabled={!formData.target_table || selectedTableColumns.length === 0}
                          className={`w-full p-3 rounded-lg flex items-center justify-center gap-2 font-semibold ${
                            formData.target_table && selectedTableColumns.length > 0
                              ? 'bg-gradient-to-r from-green-500 to-teal-500 text-white hover:from-green-600 hover:to-teal-600 cursor-pointer'
                              : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                          }`}
                          title={!formData.target_table ? 'Önce hedef tablo seçin' : 'Yeni kural ekle'}
                        >
                          <Plus className="w-5 h-5" />
                          {formData.target_table && selectedTableColumns.length > 0
                            ? 'Yeni Kural Ekle'
                            : 'Önce Hedef Tablo Seçin'}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Submit Buttons */}
                  <div className="flex gap-3 pt-4">
                    <button
                      type="submit"
                      className="flex-1 p-3 bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-lg hover:from-purple-600 hover:to-pink-600 font-semibold"
                    >
                      {selectedIntegration ? 'Güncelle' : 'Oluştur'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="px-6 p-3 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 font-semibold"
                    >
                      İptal
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Integration Details View */}
            {!isEditing && selectedIntegration && (
              <div className="space-y-6">
                {/* Info Card */}
                <div className="bg-white rounded-xl shadow-lg p-6">
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <h2 className="text-2xl font-bold text-gray-800 mb-1">{selectedIntegration.name}</h2>
                      <p className="text-gray-600">{selectedIntegration.description}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleEdit(selectedIntegration)}
                        className="p-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
                      >
                        <Edit2 className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => {
                          if (confirm('Bu entegrasyonu silmek istediğinize emin misiniz?')) {
                            deleteMutation.mutate(selectedIntegration.id);
                          }
                        }}
                        className="p-2 bg-red-500 text-white rounded-lg hover:bg-red-600"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  {/* Custom Base URL */}
                  <div className="mb-4">
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      🌐 Base URL (ngrok veya domain)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={selectedIntegration.custom_base_url || ''}
                        onChange={(e) => {
                          const newValue = e.target.value;
                          updateMutation.mutate({
                            id: selectedIntegration.id,
                            data: { custom_base_url: newValue || null }
                          });
                        }}
                        placeholder="https://your-domain.ngrok-free.dev"
                        className="flex-1 p-3 border-2 border-blue-200 rounded-lg font-mono text-sm focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <p className="text-xs text-gray-500 mt-1">Boş bırakırsanız localhost:8000 kullanılır. ngrok veya gerçek domain URL'nizi buraya yazın.</p>
                  </div>

                  {/* Webhook Token */}
                  <div className="mb-4">
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      🔑 Webhook Token
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={selectedIntegration.webhook_token}
                        onChange={(e) => {
                          const newValue = e.target.value;
                          updateMutation.mutate({
                            id: selectedIntegration.id,
                            data: { webhook_token: newValue }
                          });
                        }}
                        className="flex-1 p-3 border-2 border-purple-200 rounded-lg font-mono text-sm focus:border-purple-500 focus:outline-none"
                      />
                      <button
                        onClick={() => {
                          const newToken = crypto.randomUUID();
                          updateMutation.mutate({
                            id: selectedIntegration.id,
                            data: { webhook_token: newToken }
                          });
                        }}
                        className="px-4 bg-gradient-to-r from-orange-500 to-red-500 text-white rounded-lg hover:from-orange-600 hover:to-red-600 flex items-center gap-2"
                        title="Yeni token oluştur"
                      >
                        🔄 Yenile
                      </button>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">Bu token webhook URL'nin bir parçasıdır. Değiştirirseniz eski URL çalışmaz.</p>
                  </div>

                  {/* Webhook URL (readonly - generated) */}
                  <div className="mb-6">
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      📋 Tam Webhook URL (Kopyalanacak)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={selectedIntegration.webhook_url}
                        readOnly
                        className="flex-1 p-3 bg-green-50 border-2 border-green-300 rounded-lg font-mono text-sm text-green-800"
                      />
                      <button
                        onClick={() => handleCopyWebhookUrl(selectedIntegration.webhook_url)}
                        className="px-4 bg-gradient-to-r from-green-500 to-teal-500 text-white rounded-lg hover:from-green-600 hover:to-teal-600 flex items-center gap-2"
                      >
                        {copiedToken ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                        {copiedToken ? 'Kopyalandı!' : 'Kopyala'}
                      </button>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">Bu URL'yi kamera veya kantar sisteminize verin. Sistem bu adrese JSON veri gönderecek.</p>
                  </div>

                  {/* Stats */}
                  <div className="grid grid-cols-4 gap-4 mb-6">
                    <div className="p-4 bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg">
                      <div className="text-sm text-gray-600 mb-1">Toplam Çağrı</div>
                      <div className="text-2xl font-bold text-blue-600">{selectedIntegration.total_calls}</div>
                    </div>
                    <div className="p-4 bg-gradient-to-br from-green-50 to-green-100 rounded-lg">
                      <div className="text-sm text-gray-600 mb-1">Başarılı</div>
                      <div className="text-2xl font-bold text-green-600">{selectedIntegration.successful_calls}</div>
                    </div>
                    <div className="p-4 bg-gradient-to-br from-red-50 to-red-100 rounded-lg">
                      <div className="text-sm text-gray-600 mb-1">Başarısız</div>
                      <div className="text-2xl font-bold text-red-600">{selectedIntegration.failed_calls}</div>
                    </div>
                    <div className="p-4 bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg">
                      <div className="text-sm text-gray-600 mb-1">Başarı Oranı</div>
                      <div className="text-2xl font-bold text-purple-600">
                        {selectedIntegration.total_calls > 0
                          ? Math.round((selectedIntegration.successful_calls / selectedIntegration.total_calls) * 100)
                          : 0}%
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-3">
                    <button
                      onClick={() => setShowTest(!showTest)}
                      className="flex-1 p-3 bg-gradient-to-r from-green-500 to-teal-500 text-white rounded-lg hover:from-green-600 hover:to-teal-600 flex items-center justify-center gap-2 font-semibold"
                    >
                      <Play className="w-5 h-5" />
                      Test Et
                    </button>
                    <button
                      onClick={() => setShowLogs(!showLogs)}
                      className="flex-1 p-3 bg-gradient-to-r from-blue-500 to-purple-500 text-white rounded-lg hover:from-blue-600 hover:to-purple-600 flex items-center justify-center gap-2 font-semibold"
                    >
                      <Activity className="w-5 h-5" />
                      Logları Görüntüle
                    </button>
                  </div>
                </div>

                {/* Test Interface */}
                {showTest && (
                  <div className="bg-white rounded-xl shadow-lg p-6">
                    <h3 className="text-xl font-bold text-gray-800 mb-4 flex items-center gap-2">
                      <FileJson className="w-6 h-6 text-green-600" />
                      Test Arayüzü
                    </h3>

                    <div className="mb-4">
                      <label className="block text-sm font-semibold text-gray-700 mb-2">
                        Test JSON Payload
                      </label>
                      <textarea
                        value={testPayload}
                        onChange={(e) => setTestPayload(e.target.value)}
                        className="w-full p-3 border-2 border-gray-200 rounded-lg font-mono text-sm focus:border-green-400 focus:outline-none"
                        rows={10}
                      />
                    </div>

                    <button
                      onClick={handleTest}
                      className="w-full p-3 bg-gradient-to-r from-green-500 to-teal-500 text-white rounded-lg hover:from-green-600 hover:to-teal-600 font-semibold flex items-center justify-center gap-2"
                    >
                      <Play className="w-5 h-5" />
                      Testi Çalıştır
                    </button>

                    {testResult && (
                      <div className="mt-4 p-4 bg-gray-50 rounded-lg">
                        <div className="flex items-center gap-2 mb-2">
                          {testResult.status === 'success' ? (
                            <CheckCircle className="w-5 h-5 text-green-600" />
                          ) : (
                            <AlertCircle className="w-5 h-5 text-red-600" />
                          )}
                          <span className="font-semibold">
                            Durum: {testResult.status}
                          </span>
                        </div>
                        <pre className="text-sm bg-white p-3 rounded border overflow-auto">
                          {JSON.stringify(testResult, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                )}

                {/* Logs */}
                {showLogs && (
                  <div className="bg-white rounded-xl shadow-lg p-6">
                    <h3 className="text-xl font-bold text-gray-800 mb-4 flex items-center gap-2">
                      <Activity className="w-6 h-6 text-blue-600" />
                      Webhook Logları
                    </h3>

                    <div className="space-y-2 max-h-96 overflow-y-auto">
                      {logs?.map((log) => (
                        <div
                          key={log.id}
                          className={`p-4 rounded-lg border-2 ${
                            log.status === 'success' ? 'bg-green-50 border-green-200' :
                            log.status === 'failed' ? 'bg-red-50 border-red-200' :
                            'bg-yellow-50 border-yellow-200'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                              {log.status === 'success' ? (
                                <CheckCircle className="w-5 h-5 text-green-600" />
                              ) : (
                                <AlertCircle className="w-5 h-5 text-red-600" />
                              )}
                              <span className="font-semibold text-gray-800">
                                {log.status.toUpperCase()}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-sm text-gray-600">
                              <Clock className="w-4 h-4" />
                              {new Date(log.created_at).toLocaleString('tr-TR')}
                            </div>
                          </div>

                          {log.match_score !== null && (
                            <div className="text-sm text-gray-700 mb-1">
                              Eşleşme Skoru: <span className="font-semibold">{log.match_score.toFixed(2)}%</span>
                            </div>
                          )}

                          {log.updated_records.length > 0 && (
                            <div className="text-sm text-gray-700 mb-1">
                              Güncellenen Kayıtlar: <span className="font-semibold">{log.updated_records.join(', ')}</span>
                            </div>
                          )}

                          {log.error_message && (
                            <div className="text-sm text-red-600 mt-2">
                              Hata: {log.error_message}
                            </div>
                          )}

                          {log.processing_time_ms && (
                            <div className="text-xs text-gray-500 mt-2">
                              İşlem Süresi: {log.processing_time_ms}ms
                            </div>
                          )}
                        </div>
                      ))}

                      {logs?.length === 0 && (
                        <div className="text-center text-gray-500 py-8">
                          Henüz log kaydı yok
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        )}
      </div>
    </div>
  );
};

export default IntegrationsPage;
