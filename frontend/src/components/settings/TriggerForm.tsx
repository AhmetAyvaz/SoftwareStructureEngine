import React, { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronLeft, ChevronRight, Check, X, Plus, Trash2,
  AlertCircle, Zap, Filter, Activity, Settings, Eye,
  Info, Bell, Mail, MessageSquare, FileText, RefreshCw
} from 'lucide-react';
import { apiClient } from '@/services/api';
import type { TriggerConfig } from '@/types';

interface TriggerFormProps {
  triggerId?: number;
  onClose: () => void;
  onSuccess?: () => void;
}

const STEPS = [
  { id: 1, name: 'Temel Bilgiler', icon: Settings },
  { id: 2, name: 'Entegrasyon Seçimi', icon: Zap },
  { id: 3, name: 'Koşullar', icon: Filter },
  { id: 4, name: 'Aksiyonlar', icon: Activity },
  { id: 5, name: 'Önizleme', icon: Eye },
];

const CONDITION_TYPES = [
  { value: 'field_comparison', label: 'Alan Karşılaştırma' },
  { value: 'field_exists_in_table', label: 'Tabloda Var mı?' },
  { value: 'field_not_exists_in_table', label: 'Tabloda Yok mu?' },
  { value: 'field_regex', label: 'Regex Kontrolü' },
];

const OPERATORS = [
  { value: 'equals', label: 'Eşittir (=)' },
  { value: 'not_equals', label: 'Eşit Değil (!=)' },
  { value: 'greater_than', label: 'Büyüktür (>)' },
  { value: 'less_than', label: 'Küçüktür (<)' },
  { value: 'greater_equal', label: 'Büyük veya Eşit (>=)' },
  { value: 'less_equal', label: 'Küçük veya Eşit (<=)' },
  { value: 'between', label: 'Arasında (Between)' },
  { value: 'contains', label: 'İçerir' },
  { value: 'not_contains', label: 'İçermez' },
  { value: 'starts_with', label: 'İle Başlar' },
  { value: 'ends_with', label: 'İle Biter' },
];

const ACTION_TYPES = [
  { value: 'show_popup', label: 'Popup Göster', icon: Bell },
  { value: 'send_email', label: 'Email Gönder', icon: Mail },
  { value: 'send_sms', label: 'SMS Gönder', icon: MessageSquare },
  { value: 'log_message', label: 'Log Kaydet', icon: FileText },
];

const LOG_LEVELS = [
  { value: 'DEBUG', label: 'Debug' },
  { value: 'INFO', label: 'Info' },
  { value: 'WARNING', label: 'Warning' },
  { value: 'ERROR', label: 'Error' },
  { value: 'CRITICAL', label: 'Critical' },
];

const TriggerForm: React.FC<TriggerFormProps> = ({ triggerId, onClose, onSuccess }) => {
  const queryClient = useQueryClient();
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState({
    trigger_name: '',
    display_name: '',
    description: '',
    is_active: true,
    trigger_source: 'integration_webhook',
    integration: undefined as number | undefined,
    trigger_logic: 'if_conditions_fail',
    priority: 0,
    max_triggers_per_minute: 60,
    condition_groups: [
      {
        group_type: 'AND',
        group_order: 0,
        conditions: [] as any[],
      },
    ],
    actions: [] as any[],
  });

  // Fetch integrations for selection
  const { data: integrations = [] } = useQuery({
    queryKey: ['integration-configs'],
    queryFn: async () => {
      const response = await apiClient.get('/metadata/integration-configs/');
      return response.data;
    },
  });

  // Fetch tables for condition builder
  const { data: tables = [] } = useQuery({
    queryKey: ['tables'],
    queryFn: () => apiClient.getTableList(),
  });

  // Fetch selected integration rules
  const [selectedIntegrationData, setSelectedIntegrationData] = useState<any>(null);

  // Keep track of all table columns by table ID
  const [tableColumnsCache, setTableColumnsCache] = useState<Record<number, any[]>>({});

  // Fetch integration details including rules
  const { data: integrationDetails } = useQuery({
    queryKey: ['integration-details', formData.integration],
    queryFn: async () => {
      if (!formData.integration) return null;
      const response = await apiClient.get(`/metadata/integration-configs/${formData.integration}/`);
      return response.data;
    },
    enabled: !!formData.integration,
  });

  // Update integration data when it changes
  useEffect(() => {
    if (integrationDetails) {
      setSelectedIntegrationData(integrationDetails);
    }
  }, [integrationDetails]);

  // Fetch existing trigger if editing
  const { data: existingTrigger } = useQuery({
    queryKey: ['trigger', triggerId],
    queryFn: () => apiClient.getTrigger(triggerId!),
    enabled: !!triggerId,
  });

  // Load existing trigger data when editing
  useEffect(() => {
    if (existingTrigger && tables.length > 0) {
      setFormData({
        trigger_name: existingTrigger.trigger_name,
        display_name: existingTrigger.display_name,
        description: existingTrigger.description || '',
        is_active: existingTrigger.is_active,
        trigger_source: existingTrigger.trigger_source,
        integration: existingTrigger.integration,
        trigger_logic: existingTrigger.trigger_logic,
        priority: existingTrigger.priority,
        max_triggers_per_minute: existingTrigger.max_triggers_per_minute,
        condition_groups: existingTrigger.condition_groups.length > 0 ? existingTrigger.condition_groups : formData.condition_groups,
        actions: existingTrigger.actions || [],
      });

      // Pre-fetch columns for tables that are already selected in conditions
      existingTrigger.condition_groups.forEach((group) => {
        group.conditions.forEach((condition) => {
          if (condition.check_table) {
            const tableId = condition.check_table;
            const selectedTable = tables.find((t: any) => t.id === tableId);
            if (selectedTable && !tableColumnsCache[tableId]) {
              apiClient.getTableSchema(selectedTable.table_name).then((schema) => {
                setTableColumnsCache((prev) => ({
                  ...prev,
                  [tableId]: schema.columns || [],
                }));
              });
            }
          }
        });
      });
    }
  }, [existingTrigger, tables]); // eslint-disable-line react-hooks/exhaustive-deps

  // Create/Update mutation
  const saveMutation = useMutation({
    mutationFn: (data: any) =>
      triggerId ? apiClient.updateTrigger(triggerId, data) : apiClient.createTrigger(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['triggers'] });
      queryClient.invalidateQueries({ queryKey: ['trigger-stats'] });
      onSuccess?.();
      onClose();
    },
  });

  const handleNext = () => {
    if (currentStep < STEPS.length) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrev = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSubmit = () => {
    saveMutation.mutate(formData);
  };

  const addCondition = (groupIndex: number) => {
    const newGroups = [...formData.condition_groups];
    newGroups[groupIndex].conditions.push({
      condition_order: newGroups[groupIndex].conditions.length,
      condition_type: 'field_exists_in_table',
      payload_field_path: '',
      operator: 'equals',
      comparison_value: '',
      check_table: undefined,
      check_table_column: '',
      // Gelişmiş karşılaştırma alanları
      comparison_type: 'static_value',
      comparison_table: undefined,
      comparison_column: '',
      comparison_payload_field: '',
      // Between için max alanları
      comparison_type_max: 'static_value',
      comparison_value_max: '',
      comparison_table_max: undefined,
      comparison_column_max: '',
      comparison_payload_field_max: '',
    });
    setFormData({ ...formData, condition_groups: newGroups });
  };

  const removeCondition = (groupIndex: number, conditionIndex: number) => {
    const newGroups = [...formData.condition_groups];
    newGroups[groupIndex].conditions.splice(conditionIndex, 1);
    setFormData({ ...formData, condition_groups: newGroups });
  };

  const updateCondition = (groupIndex: number, conditionIndex: number, field: string, value: any) => {
    const newGroups = [...formData.condition_groups];
    newGroups[groupIndex].conditions[conditionIndex][field] = value;

    // If updating check_table, fetch columns for that table
    if (field === 'check_table' && value) {
      const tableId = parseInt(value);
      const selectedTable = tables.find((t: any) => t.id === tableId);

      // Reset column selection when table changes
      newGroups[groupIndex].conditions[conditionIndex]['check_table_column'] = '';

      // Fetch columns if not already cached
      if (selectedTable && !tableColumnsCache[tableId]) {
        apiClient.getTableSchema(selectedTable.table_name).then((schema) => {
          setTableColumnsCache((prev) => ({
            ...prev,
            [tableId]: schema.columns || [],
          }));
        });
      }
    }

    setFormData({ ...formData, condition_groups: newGroups });
  };

  const addAction = () => {
    setFormData({
      ...formData,
      actions: [
        ...formData.actions,
        {
          action_type: 'show_popup',
          action_order: formData.actions.length,
          popup_template: '',
          popup_title: '',
          popup_auto_close: 0,
          log_level: 'WARNING',
        },
      ],
    });
  };

  const removeAction = (index: number) => {
    const newActions = [...formData.actions];
    newActions.splice(index, 1);
    setFormData({ ...formData, actions: newActions });
  };

  const updateAction = (index: number, field: string, value: any) => {
    const newActions = [...formData.actions];
    newActions[index][field] = value;
    setFormData({ ...formData, actions: newActions });
  };

  const isStepValid = () => {
    switch (currentStep) {
      case 1:
        return formData.trigger_name && formData.display_name;
      case 2:
        return formData.integration !== undefined;
      case 3:
        return formData.condition_groups.some(g => g.conditions.length > 0);
      case 4:
        return formData.actions.length > 0;
      default:
        return true;
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-5xl w-full max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-xl font-bold text-gray-900">
            {triggerId ? 'Tetikleme Düzenle' : 'Yeni Tetikleme Oluştur'}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Progress Steps */}
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            {STEPS.map((step, index) => (
              <div key={step.id} className="flex items-center flex-1">
                <div className="flex flex-col items-center flex-1">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center ${
                      currentStep >= step.id
                        ? 'bg-purple-600 text-white'
                        : 'bg-gray-200 text-gray-600'
                    }`}
                  >
                    {currentStep > step.id ? (
                      <Check className="w-5 h-5" />
                    ) : (
                      <step.icon className="w-5 h-5" />
                    )}
                  </div>
                  <span
                    className={`text-xs mt-2 ${
                      currentStep >= step.id ? 'text-purple-600 font-medium' : 'text-gray-600'
                    }`}
                  >
                    {step.name}
                  </span>
                </div>
                {index < STEPS.length - 1 && (
                  <div
                    className={`h-1 flex-1 mx-2 ${
                      currentStep > step.id ? 'bg-purple-600' : 'bg-gray-200'
                    }`}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {/* Step 1: Basic Info */}
          {currentStep === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tetikleme Adı <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.trigger_name}
                  onChange={(e) => setFormData({ ...formData, trigger_name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  placeholder="Örn: webhook_kacak_kontrolu"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Görünen Ad <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.display_name}
                  onChange={(e) => setFormData({ ...formData, display_name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  placeholder="Örn: Kaçak Giriş Kontrolü"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Açıklama
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  rows={3}
                  placeholder="Bu tetikleme ne yapar?"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Öncelik
                  </label>
                  <input
                    type="number"
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Max Tetikleme/Dakika
                  </label>
                  <input
                    type="number"
                    value={formData.max_triggers_per_minute}
                    onChange={(e) =>
                      setFormData({ ...formData, max_triggers_per_minute: parseInt(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is_active"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="w-4 h-4 text-purple-600 border-gray-300 rounded focus:ring-purple-500"
                />
                <label htmlFor="is_active" className="text-sm font-medium text-gray-700">
                  Aktif
                </label>
              </div>
            </div>
          )}

          {/* Step 2: Integration Selection */}
          {currentStep === 2 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Entegrasyon Seçin <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.integration || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, integration: e.target.value ? parseInt(e.target.value) : undefined })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                >
                  <option value="">Entegrasyon seçin...</option>
                  {integrations.map((int: any) => (
                    <option key={int.id} value={int.id}>
                      {int.name} - {int.target_table}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-gray-600 mt-1">
                  Bu entegrasyondan gelen webhook'lar izlenecek
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tetikleme Mantığı
                </label>
                <select
                  value={formData.trigger_logic}
                  onChange={(e) => setFormData({ ...formData, trigger_logic: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                >
                  <option value="if_conditions_fail">Koşullar Sağlanmazsa Tetikle</option>
                  <option value="if_conditions_met">Koşullar Sağlanırsa Tetikle</option>
                </select>
                <p className="text-xs text-gray-600 mt-1">
                  {formData.trigger_logic === 'if_conditions_fail'
                    ? 'Koşullar başarısız olduğunda aksiyonlar çalıştırılır (Uyarı senaryosu)'
                    : 'Koşullar başarılı olduğunda aksiyonlar çalıştırılır'}
                </p>
              </div>
            </div>
          )}

          {/* Step 3: Conditions */}
          {currentStep === 3 && (
            <div className="space-y-4">
              {formData.condition_groups.map((group, groupIndex) => (
                <div key={groupIndex} className="border border-gray-300 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-medium text-gray-900">Koşul Grubu {groupIndex + 1}</h3>
                    <select
                      value={group.group_type}
                      onChange={(e) => {
                        const newGroups = [...formData.condition_groups];
                        newGroups[groupIndex].group_type = e.target.value;
                        setFormData({ ...formData, condition_groups: newGroups });
                      }}
                      className="px-3 py-1 border border-gray-300 rounded text-sm"
                    >
                      <option value="AND">AND (Hepsi)</option>
                      <option value="OR">OR (Herhangi Biri)</option>
                    </select>
                  </div>

                  <div className="space-y-3">
                    {group.conditions.map((condition, condIndex) => (
                      <div key={condIndex} className="bg-gray-50 p-3 rounded-lg space-y-2">
                        <div className="flex items-start gap-2">
                          <div className="flex-1 grid grid-cols-2 gap-2">
                            <select
                              value={condition.condition_type}
                              onChange={(e) =>
                                updateCondition(groupIndex, condIndex, 'condition_type', e.target.value)
                              }
                              className="px-3 py-2 border border-gray-300 rounded text-sm"
                            >
                              {CONDITION_TYPES.map((type) => (
                                <option key={type.value} value={type.value}>
                                  {type.label}
                                </option>
                              ))}
                            </select>
                            {(condition.condition_type === 'field_exists_in_table' ||
                              condition.condition_type === 'field_not_exists_in_table' ||
                              condition.condition_type === 'field_comparison') ? (
                              <select
                                value={condition.payload_field_path || ''}
                                onChange={(e) =>
                                  updateCondition(groupIndex, condIndex, 'payload_field_path', e.target.value)
                                }
                                className="px-3 py-2 border border-gray-300 rounded text-sm"
                                title="Webhook'tan gelecek JSON key'ini seçin"
                              >
                                <option value="">Entegrasyon key'i seçin...</option>
                                {selectedIntegrationData ? (
                                  (() => {
                                    const keys = new Set<string>();

                                    // Get keys from rules (source_field)
                                    if (selectedIntegrationData.rules && selectedIntegrationData.rules.length > 0) {
                                      selectedIntegrationData.rules.forEach((rule: any) => {
                                        if (rule.source_field) {
                                          keys.add(rule.source_field);
                                        }
                                      });
                                    }

                                    // Get keys from field_mapping (JSON keys)
                                    if (selectedIntegrationData.field_mapping &&
                                        typeof selectedIntegrationData.field_mapping === 'object') {
                                      Object.keys(selectedIntegrationData.field_mapping).forEach((key) => {
                                        keys.add(key);
                                      });
                                    }

                                    return Array.from(keys).map((key, idx) => (
                                      <option key={`key-${idx}`} value={key}>
                                        {key}
                                      </option>
                                    ));
                                  })()
                                ) : (
                                  <option value="" disabled>Önce entegrasyon seçin</option>
                                )}
                              </select>
                            ) : (
                              <input
                                type="text"
                                value={condition.payload_field_path}
                                onChange={(e) =>
                                  updateCondition(groupIndex, condIndex, 'payload_field_path', e.target.value)
                                }
                                placeholder="Payload alan yolu (örn: j veya data.user.id)"
                                className="px-3 py-2 border border-gray-300 rounded text-sm"
                              />
                            )}
                          </div>
                          <button
                            onClick={() => removeCondition(groupIndex, condIndex)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {(condition.condition_type === 'field_exists_in_table' ||
                          condition.condition_type === 'field_not_exists_in_table') && (
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={condition.check_table || ''}
                              onChange={(e) =>
                                updateCondition(
                                  groupIndex,
                                  condIndex,
                                  'check_table',
                                  e.target.value ? parseInt(e.target.value) : undefined
                                )
                              }
                              className="px-3 py-2 border border-gray-300 rounded text-sm"
                            >
                              <option value="">Tablo seçin...</option>
                              {tables.map((table: any) => (
                                <option key={table.id} value={table.id}>
                                  {table.display_name} ({table.table_name})
                                </option>
                              ))}
                            </select>
                            <select
                              value={condition.check_table_column || ''}
                              onChange={(e) =>
                                updateCondition(groupIndex, condIndex, 'check_table_column', e.target.value)
                              }
                              className="px-3 py-2 border border-gray-300 rounded text-sm"
                              disabled={!condition.check_table}
                              title="Hangi kolonda aranacağını seçin"
                            >
                              <option value="">Kolon adı seçin...</option>
                              {condition.check_table && tableColumnsCache[condition.check_table] &&
                                tableColumnsCache[condition.check_table].map((col: any) => (
                                  <option key={`col-${col.column_name}`} value={col.column_name}>
                                    {col.display_name} ({col.column_name})
                                  </option>
                                ))
                              }
                            </select>
                          </div>
                        )}

                        {condition.condition_type === 'field_comparison' && (
                          <div className="space-y-2">
                            {/* Operatör Seçimi */}
                            <div className="grid grid-cols-1 gap-2">
                              <select
                                value={condition.operator || ''}
                                onChange={(e) =>
                                  updateCondition(groupIndex, condIndex, 'operator', e.target.value)
                                }
                                className="px-3 py-2 border border-gray-300 rounded text-sm"
                              >
                                <option value="">Operatör seçin...</option>
                                {OPERATORS.map((op) => (
                                  <option key={op.value} value={op.value}>
                                    {op.label}
                                  </option>
                                ))}
                              </select>
                            </div>

                            {/* Between operatörü için 2 değer */}
                            {condition.operator === 'between' ? (
                              <div className="space-y-2 bg-blue-50 p-3 rounded">
                                <label className="text-xs font-medium text-gray-700">Minimum Değer:</label>
                                <select
                                  value={condition.comparison_type || 'static_value'}
                                  onChange={(e) => {
                                    updateCondition(groupIndex, condIndex, 'comparison_type', e.target.value);
                                    if (e.target.value !== 'table_column') {
                                      updateCondition(groupIndex, condIndex, 'comparison_table', undefined);
                                      updateCondition(groupIndex, condIndex, 'comparison_column', '');
                                    }
                                    if (e.target.value !== 'payload_field') {
                                      updateCondition(groupIndex, condIndex, 'comparison_payload_field', '');
                                    }
                                  }}
                                  className="px-3 py-2 border border-gray-300 rounded text-sm w-full"
                                >
                                  <option value="static_value">Manuel Değer</option>
                                  <option value="table_column">Tablo Kolonu</option>
                                  <option value="payload_field">Entegrasyon Key</option>
                                </select>

                                {condition.comparison_type === 'static_value' && (
                                  <input
                                    type="text"
                                    value={condition.comparison_value || ''}
                                    onChange={(e) =>
                                      updateCondition(groupIndex, condIndex, 'comparison_value', e.target.value)
                                    }
                                    placeholder="Min değer girin"
                                    className="px-3 py-2 border border-gray-300 rounded text-sm w-full"
                                  />
                                )}

                                {condition.comparison_type === 'table_column' && (
                                  <div className="grid grid-cols-2 gap-2">
                                    <select
                                      value={condition.comparison_table || condition.check_table || ''}
                                      onChange={(e) => {
                                        const tableId = parseInt(e.target.value);
                                        updateCondition(groupIndex, condIndex, 'comparison_table', tableId);
                                        const selectedTable = tables.find((t: any) => t.id === tableId);
                                        if (selectedTable && !tableColumnsCache[tableId]) {
                                          apiClient.getTableSchema(selectedTable.table_name).then((schema) => {
                                            setTableColumnsCache((prev) => ({
                                              ...prev,
                                              [tableId]: schema.columns || [],
                                            }));
                                          });
                                        }
                                      }}
                                      className="px-3 py-2 border border-gray-300 rounded text-sm"
                                    >
                                      <option value="">Tablo seçin...</option>
                                      {tables.map((table: any) => (
                                        <option key={table.id} value={table.id}>
                                          {table.display_name}
                                        </option>
                                      ))}
                                    </select>
                                    <select
                                      value={condition.comparison_column || ''}
                                      onChange={(e) =>
                                        updateCondition(groupIndex, condIndex, 'comparison_column', e.target.value)
                                      }
                                      className="px-3 py-2 border border-gray-300 rounded text-sm"
                                      disabled={!condition.comparison_table && !condition.check_table}
                                    >
                                      <option value="">Kolon seçin...</option>
                                      {(condition.comparison_table || condition.check_table) &&
                                        tableColumnsCache[condition.comparison_table || condition.check_table || 0] &&
                                        tableColumnsCache[condition.comparison_table || condition.check_table || 0].map((col: any) => (
                                          <option key={col.column_name} value={col.column_name}>
                                            {col.display_name}
                                          </option>
                                        ))}
                                    </select>
                                  </div>
                                )}

                                {condition.comparison_type === 'payload_field' && (
                                  <select
                                    value={condition.comparison_payload_field || ''}
                                    onChange={(e) =>
                                      updateCondition(groupIndex, condIndex, 'comparison_payload_field', e.target.value)
                                    }
                                    className="px-3 py-2 border border-gray-300 rounded text-sm w-full"
                                  >
                                    <option value="">Key seçin...</option>
                                    {selectedIntegrationData && (() => {
                                      const keys = new Set<string>();
                                      if (selectedIntegrationData.rules?.length > 0) {
                                        selectedIntegrationData.rules.forEach((rule: any) => {
                                          if (rule.source_field) keys.add(rule.source_field);
                                        });
                                      }
                                      if (selectedIntegrationData.field_mapping) {
                                        Object.keys(selectedIntegrationData.field_mapping).forEach((key) => keys.add(key));
                                      }
                                      return Array.from(keys).map((key) => (
                                        <option key={key} value={key}>{key}</option>
                                      ));
                                    })()}
                                  </select>
                                )}

                                <label className="text-xs font-medium text-gray-700 mt-3 block">Maximum Değer:</label>
                                <select
                                  value={condition.comparison_type_max || 'static_value'}
                                  onChange={(e) => {
                                    updateCondition(groupIndex, condIndex, 'comparison_type_max', e.target.value);
                                    if (e.target.value !== 'table_column') {
                                      updateCondition(groupIndex, condIndex, 'comparison_table_max', undefined);
                                      updateCondition(groupIndex, condIndex, 'comparison_column_max', '');
                                    }
                                    if (e.target.value !== 'payload_field') {
                                      updateCondition(groupIndex, condIndex, 'comparison_payload_field_max', '');
                                    }
                                  }}
                                  className="px-3 py-2 border border-gray-300 rounded text-sm w-full"
                                >
                                  <option value="static_value">Manuel Değer</option>
                                  <option value="table_column">Tablo Kolonu</option>
                                  <option value="payload_field">Entegrasyon Key</option>
                                </select>

                                {condition.comparison_type_max === 'static_value' && (
                                  <input
                                    type="text"
                                    value={condition.comparison_value_max || ''}
                                    onChange={(e) =>
                                      updateCondition(groupIndex, condIndex, 'comparison_value_max', e.target.value)
                                    }
                                    placeholder="Max değer girin"
                                    className="px-3 py-2 border border-gray-300 rounded text-sm w-full"
                                  />
                                )}

                                {condition.comparison_type_max === 'table_column' && (
                                  <div className="grid grid-cols-2 gap-2">
                                    <select
                                      value={condition.comparison_table_max || condition.check_table || ''}
                                      onChange={(e) => {
                                        const tableId = parseInt(e.target.value);
                                        updateCondition(groupIndex, condIndex, 'comparison_table_max', tableId);
                                        const selectedTable = tables.find((t: any) => t.id === tableId);
                                        if (selectedTable && !tableColumnsCache[tableId]) {
                                          apiClient.getTableSchema(selectedTable.table_name).then((schema) => {
                                            setTableColumnsCache((prev) => ({
                                              ...prev,
                                              [tableId]: schema.columns || [],
                                            }));
                                          });
                                        }
                                      }}
                                      className="px-3 py-2 border border-gray-300 rounded text-sm"
                                    >
                                      <option value="">Tablo seçin...</option>
                                      {tables.map((table: any) => (
                                        <option key={table.id} value={table.id}>
                                          {table.display_name}
                                        </option>
                                      ))}
                                    </select>
                                    <select
                                      value={condition.comparison_column_max || ''}
                                      onChange={(e) =>
                                        updateCondition(groupIndex, condIndex, 'comparison_column_max', e.target.value)
                                      }
                                      className="px-3 py-2 border border-gray-300 rounded text-sm"
                                      disabled={!condition.comparison_table_max && !condition.check_table}
                                    >
                                      <option value="">Kolon seçin...</option>
                                      {(condition.comparison_table_max || condition.check_table) &&
                                        tableColumnsCache[condition.comparison_table_max || condition.check_table || 0] &&
                                        tableColumnsCache[condition.comparison_table_max || condition.check_table || 0].map((col: any) => (
                                          <option key={col.column_name} value={col.column_name}>
                                            {col.display_name}
                                          </option>
                                        ))}
                                    </select>
                                  </div>
                                )}

                                {condition.comparison_type_max === 'payload_field' && (
                                  <select
                                    value={condition.comparison_payload_field_max || ''}
                                    onChange={(e) =>
                                      updateCondition(groupIndex, condIndex, 'comparison_payload_field_max', e.target.value)
                                    }
                                    className="px-3 py-2 border border-gray-300 rounded text-sm w-full"
                                  >
                                    <option value="">Key seçin...</option>
                                    {selectedIntegrationData && (() => {
                                      const keys = new Set<string>();
                                      if (selectedIntegrationData.rules?.length > 0) {
                                        selectedIntegrationData.rules.forEach((rule: any) => {
                                          if (rule.source_field) keys.add(rule.source_field);
                                        });
                                      }
                                      if (selectedIntegrationData.field_mapping) {
                                        Object.keys(selectedIntegrationData.field_mapping).forEach((key) => keys.add(key));
                                      }
                                      return Array.from(keys).map((key) => (
                                        <option key={key} value={key}>{key}</option>
                                      ));
                                    })()}
                                  </select>
                                )}
                              </div>
                            ) : (
                              /* Diğer operatörler için tek değer */
                              condition.operator && (
                                <div className="space-y-2">
                                  <select
                                    value={condition.comparison_type || 'static_value'}
                                    onChange={(e) => {
                                      updateCondition(groupIndex, condIndex, 'comparison_type', e.target.value);
                                      if (e.target.value !== 'table_column') {
                                        updateCondition(groupIndex, condIndex, 'comparison_table', undefined);
                                        updateCondition(groupIndex, condIndex, 'comparison_column', '');
                                      }
                                      if (e.target.value !== 'payload_field') {
                                        updateCondition(groupIndex, condIndex, 'comparison_payload_field', '');
                                      }
                                    }}
                                    className="px-3 py-2 border border-gray-300 rounded text-sm w-full"
                                  >
                                    <option value="static_value">Manuel Değer</option>
                                    <option value="table_column">Tablo Kolonu</option>
                                    <option value="payload_field">Entegrasyon Key</option>
                                  </select>

                                  {condition.comparison_type === 'static_value' && (
                                    <input
                                      type="text"
                                      value={condition.comparison_value || ''}
                                      onChange={(e) =>
                                        updateCondition(groupIndex, condIndex, 'comparison_value', e.target.value)
                                      }
                                      placeholder="Karşılaştırma değeri"
                                      className="px-3 py-2 border border-gray-300 rounded text-sm w-full"
                                    />
                                  )}

                                  {condition.comparison_type === 'table_column' && (
                                    <div className="grid grid-cols-2 gap-2">
                                      <select
                                        value={condition.comparison_table || condition.check_table || ''}
                                        onChange={(e) => {
                                          const tableId = parseInt(e.target.value);
                                          updateCondition(groupIndex, condIndex, 'comparison_table', tableId);
                                          const selectedTable = tables.find((t: any) => t.id === tableId);
                                          if (selectedTable && !tableColumnsCache[tableId]) {
                                            apiClient.getTableSchema(selectedTable.table_name).then((schema) => {
                                              setTableColumnsCache((prev) => ({
                                                ...prev,
                                                [tableId]: schema.columns || [],
                                              }));
                                            });
                                          }
                                        }}
                                        className="px-3 py-2 border border-gray-300 rounded text-sm"
                                      >
                                        <option value="">Tablo seçin...</option>
                                        {tables.map((table: any) => (
                                          <option key={table.id} value={table.id}>
                                            {table.display_name}
                                          </option>
                                        ))}
                                      </select>
                                      <select
                                        value={condition.comparison_column || ''}
                                        onChange={(e) =>
                                          updateCondition(groupIndex, condIndex, 'comparison_column', e.target.value)
                                        }
                                        className="px-3 py-2 border border-gray-300 rounded text-sm"
                                        disabled={!condition.comparison_table && !condition.check_table}
                                      >
                                        <option value="">Kolon seçin...</option>
                                        {(condition.comparison_table || condition.check_table) &&
                                          tableColumnsCache[condition.comparison_table || condition.check_table || 0] &&
                                          tableColumnsCache[condition.comparison_table || condition.check_table || 0].map((col: any) => (
                                            <option key={col.column_name} value={col.column_name}>
                                              {col.display_name}
                                            </option>
                                          ))}
                                      </select>
                                    </div>
                                  )}

                                  {condition.comparison_type === 'payload_field' && (
                                    <select
                                      value={condition.comparison_payload_field || ''}
                                      onChange={(e) =>
                                        updateCondition(groupIndex, condIndex, 'comparison_payload_field', e.target.value)
                                      }
                                      className="px-3 py-2 border border-gray-300 rounded text-sm w-full"
                                    >
                                      <option value="">Key seçin...</option>
                                      {selectedIntegrationData && (() => {
                                        const keys = new Set<string>();
                                        if (selectedIntegrationData.rules?.length > 0) {
                                          selectedIntegrationData.rules.forEach((rule: any) => {
                                            if (rule.source_field) keys.add(rule.source_field);
                                          });
                                        }
                                        if (selectedIntegrationData.field_mapping) {
                                          Object.keys(selectedIntegrationData.field_mapping).forEach((key) => keys.add(key));
                                        }
                                        return Array.from(keys).map((key) => (
                                          <option key={key} value={key}>{key}</option>
                                        ));
                                      })()}
                                    </select>
                                  )}
                                </div>
                              )
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={() => addCondition(groupIndex)}
                    className="mt-3 flex items-center gap-2 px-3 py-2 text-sm text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    Koşul Ekle
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Step 4: Actions */}
          {currentStep === 4 && (
            <div className="space-y-4">
              {formData.actions.map((action, index) => (
                <div key={index} className="border border-gray-300 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-medium text-gray-900">Aksiyon {index + 1}</h3>
                    <button
                      onClick={() => removeAction(index)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-3">
                    <select
                      value={action.action_type}
                      onChange={(e) => updateAction(index, 'action_type', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    >
                      {ACTION_TYPES.map((type) => (
                        <option key={type.value} value={type.value}>
                          {type.label}
                        </option>
                      ))}
                    </select>

                    {action.action_type === 'show_popup' && (
                      <>
                        <input
                          type="text"
                          value={action.popup_title}
                          onChange={(e) => updateAction(index, 'popup_title', e.target.value)}
                          placeholder="Popup başlığı"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                        />
                        <textarea
                          value={action.popup_template}
                          onChange={(e) => updateAction(index, 'popup_template', e.target.value)}
                          placeholder="Popup içeriği (Değişkenler: {j}, {plaka}, vb.)"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                          rows={3}
                        />
                        <input
                          type="number"
                          value={action.popup_auto_close}
                          onChange={(e) => updateAction(index, 'popup_auto_close', parseInt(e.target.value))}
                          placeholder="Otomatik kapanma (saniye, 0 = kapanmaz)"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                        />
                      </>
                    )}

                    {action.action_type === 'log_message' && (
                      <>
                        <select
                          value={action.log_level}
                          onChange={(e) => updateAction(index, 'log_level', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                        >
                          {LOG_LEVELS.map((level) => (
                            <option key={level.value} value={level.value}>
                              {level.label}
                            </option>
                          ))}
                        </select>
                        <textarea
                          value={action.log_message_template}
                          onChange={(e) => updateAction(index, 'log_message_template', e.target.value)}
                          placeholder="Log mesajı şablonu"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                          rows={2}
                        />
                      </>
                    )}

                    {action.action_type === 'send_email' && (
                      <>
                        <input
                          type="text"
                          value={action.email_subject}
                          onChange={(e) => updateAction(index, 'email_subject', e.target.value)}
                          placeholder="Email konusu"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                        />
                        <textarea
                          value={action.email_body_template}
                          onChange={(e) => updateAction(index, 'email_body_template', e.target.value)}
                          placeholder="Email içeriği"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                          rows={4}
                        />
                        <input
                          type="text"
                          value={(action.email_recipients || []).join(', ')}
                          onChange={(e) =>
                            updateAction(
                              index,
                              'email_recipients',
                              e.target.value.split(',').map((s) => s.trim())
                            )
                          }
                          placeholder="Email alıcıları (virgülle ayırın)"
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                        />
                      </>
                    )}
                  </div>
                </div>
              ))}

              <button
                onClick={addAction}
                className="flex items-center gap-2 px-4 py-2 text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" />
                Aksiyon Ekle
              </button>
            </div>
          )}

          {/* Step 5: Preview */}
          {currentStep === 5 && (
            <div className="space-y-6">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <Info className="w-5 h-5 text-blue-600 mt-0.5" />
                  <div>
                    <h3 className="font-medium text-blue-900 mb-1">Tetikleme Özeti</h3>
                    <p className="text-sm text-blue-800">
                      Aşağıdaki yapılandırmayı kontrol edin ve kaydetmek için "Oluştur" butonuna tıklayın.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Temel Bilgiler</h4>
                  <div className="bg-gray-50 rounded-lg p-3 space-y-1 text-sm">
                    <p><strong>Ad:</strong> {formData.display_name}</p>
                    <p><strong>Durum:</strong> {formData.is_active ? 'Aktif' : 'Pasif'}</p>
                    <p><strong>Öncelik:</strong> {formData.priority}</p>
                  </div>
                </div>

                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Koşullar</h4>
                  <div className="bg-gray-50 rounded-lg p-3 space-y-2 text-sm">
                    {formData.condition_groups.map((group, idx) => (
                      <div key={idx}>
                        <p className="font-medium">Grup {idx + 1} ({group.group_type}):</p>
                        <ul className="list-disc list-inside ml-2">
                          {group.conditions.map((cond, cidx) => (
                            <li key={cidx}>
                              {cond.condition_type}: {cond.payload_field_path}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="font-medium text-gray-900 mb-2">Aksiyonlar</h4>
                  <div className="bg-gray-50 rounded-lg p-3 space-y-1 text-sm">
                    {formData.actions.map((action, idx) => (
                      <p key={idx}>
                        {idx + 1}. {ACTION_TYPES.find((t) => t.value === action.action_type)?.label}
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
          <button
            onClick={handlePrev}
            disabled={currentStep === 1}
            className="flex items-center gap-2 px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-4 h-4" />
            Önceki
          </button>

          <div className="flex items-center gap-2">
            {currentStep < STEPS.length ? (
              <button
                onClick={handleNext}
                disabled={!isStepValid()}
                className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Sonraki
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={saveMutation.isPending}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
              >
                {saveMutation.isPending ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Kaydediliyor...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    {triggerId ? 'Güncelle' : 'Oluştur'}
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default TriggerForm;
