import React, { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ChevronDown, ChevronUp, Check, X, Plus, Trash2,
  AlertCircle, Zap, Filter, Activity, Settings,
  Info, Bell, Mail, MessageSquare, FileText, RefreshCw, Clock
} from 'lucide-react';
import { apiClient } from '@/services/api';
import type { TriggerConfig } from '@/types';

interface TriggerFormProps {
  triggerId?: number;
  onClose: () => void;
  onSuccess?: () => void;
}

const TRIGGER_SOURCES = [
  { value: 'webhook', label: 'Webhook' },
  { value: 'interval', label: 'Interval (Periyodik)' },
  { value: 'both', label: 'Hem Webhook Hem Interval' },
];

const TRIGGER_LOGICS = [
  { value: 'if_conditions_met', label: 'Koşullar Sağlanırsa Tetikle' },
  { value: 'if_conditions_fail', label: 'Koşullar Sağlanmazsa Tetikle' },
];

const CONDITION_TYPES = [
  { value: 'table_exists', label: 'Tabloda Var mı?' },
  { value: 'table_count', label: 'Tabloda Say' },
];

const OPERATORS = [
  { value: 'equals', label: 'Eşittir (=)' },
  { value: 'not_equals', label: 'Eşit Değil (!=)' },
  { value: 'greater_than', label: 'Büyüktür (>)' },
  { value: 'less_than', label: 'Küçüktür (<)' },
  { value: 'greater_equal', label: 'Büyük veya Eşit (>=)' },
  { value: 'less_equal', label: 'Küçük veya Eşit (<=)' },
];

const ACTION_TYPES = [
  { value: 'show_popup', label: 'Popup Göster', icon: Bell },
  { value: 'send_email', label: 'Email Gönder', icon: Mail },
  { value: 'update_database', label: 'Veri Güncelle/Ekle', icon: RefreshCw },
  { value: 'insert_database', label: 'Veritabanına Kayıt Ekle', icon: Plus },
];

interface AccordionSection {
  id: string;
  title: string;
  icon: any;
  isOpen: boolean;
}

const TriggerForm: React.FC<TriggerFormProps> = ({ triggerId, onClose, onSuccess }) => {
  const queryClient = useQueryClient();

  // Accordion state
  const [sections, setSections] = useState<AccordionSection[]>([
    { id: 'basic', title: 'Temel Bilgiler', icon: Settings, isOpen: true },
    { id: 'conditions', title: 'Koşullar', icon: Filter, isOpen: false },
    { id: 'actions', title: 'Aksiyonlar', icon: Activity, isOpen: false },
  ]);

  const [formData, setFormData] = useState({
    trigger_name: '',
    display_name: '',
    description: '',
    is_active: true,
    trigger_source: 'webhook',
    interval_minutes: 5,
    integration: undefined as number | undefined,
    trigger_logic: 'if_conditions_met',
    priority: 0,
    max_triggers_per_minute: 60,
    conditions: [] as any[],
    actions: [] as any[],
  });

  // Fetch integrations
  const { data: integrations = [] } = useQuery({
    queryKey: ['integration-configs'],
    queryFn: async () => {
      const response = await apiClient.get('/metadata/integration-configs/');
      return response.data;
    },
  });

  // Fetch tables
  const { data: tables = [] } = useQuery({
    queryKey: ['tables'],
    queryFn: () => apiClient.getTableList(),
  });

  // Integration details
  const [selectedIntegrationData, setSelectedIntegrationData] = useState<any>(null);
  const [tableColumnsCache, setTableColumnsCache] = useState<Record<number, any[]>>({});

  const { data: integrationDetails } = useQuery({
    queryKey: ['integration-details', formData.integration],
    queryFn: async () => {
      if (!formData.integration) return null;
      const response = await apiClient.get(`/metadata/integration-configs/${formData.integration}/`);
      return response.data;
    },
    enabled: !!formData.integration,
  });

  useEffect(() => {
    if (integrationDetails) {
      setSelectedIntegrationData(integrationDetails);
    }
  }, [integrationDetails]);

  // Fetch existing trigger if editing
  const { data: existingTrigger } = useQuery({
    queryKey: ['trigger', triggerId],
    queryFn: async () => {
      if (!triggerId) return null;
      const response = await apiClient.get(`/metadata/triggers/${triggerId}/`);
      return response.data;
    },
    enabled: !!triggerId,
  });

  // Load existing trigger data when editing
  useEffect(() => {
    if (existingTrigger && tables.length > 0) {
      // Transform condition_groups back to flat conditions array
      const conditions: any[] = [];
      if (existingTrigger.condition_groups && existingTrigger.condition_groups.length > 0) {
        existingTrigger.condition_groups[0].conditions.forEach((cond: any) => {
          conditions.push({
            condition_type: cond.condition_type === 'field_exists_in_table' ? 'table_exists' : 
                           (cond.condition_type === 'field_not_exists_in_table' ? 'table_not_exists' : 
                           (cond.aggregate_type ? 'table_count' : cond.condition_type)),
            payload_field_path: cond.payload_field_path || '',
            check_table: cond.check_table,
            check_table_column: cond.check_table_column || '',
            check_daily_only: cond.check_daily_only || false,
            daily_check_column: cond.daily_check_column || 'created_at',
            // Backend'den gelen additional_check_tables'ı validation_tables'a dönüştür
            validation_tables: (cond.additional_check_tables || []).map((vt: any) => ({
              table: vt.table,
              column: vt.column
            })),
            time_range_payload_key: cond.time_range_payload_key || '',
            time_range_table: cond.time_range_table,
            time_range_start_column: cond.time_range_start_column || '',
            time_range_end_column: cond.time_range_end_column || '',
            time_range_lookup_column: cond.time_range_lookup_column || '',
            operator: cond.operator || 'equals',
            count_target_value_source: cond.count_target_value_source || 'static_value',
            count_target_value: cond.count_target_value || 0,
            count_target_table: cond.count_target_table,
            count_target_column: cond.count_target_column || '',
            count_target_payload_field: cond.count_target_payload_field || '',
            count_target_offset: cond.count_target_offset || 0,
            count_target_lookup_column: cond.count_target_lookup_column || '',
            aggregate_filters: cond.aggregate_filters || [],
          });
        });
      }

      setFormData({
        trigger_name: existingTrigger.trigger_name,
        display_name: existingTrigger.display_name,
        description: existingTrigger.description || '',
        is_active: existingTrigger.is_active,
        trigger_source: existingTrigger.trigger_source,
        interval_minutes: existingTrigger.interval_minutes || 5,
        integration: existingTrigger.integration,
        trigger_logic: existingTrigger.trigger_logic,
        priority: existingTrigger.priority,
        max_triggers_per_minute: existingTrigger.max_triggers_per_minute,
        conditions: conditions,
        actions: existingTrigger.actions || [],
      });

      // Pre-fetch columns for tables
      conditions.forEach((condition) => {
        if (condition.check_table && !tableColumnsCache[condition.check_table]) {
          fetchTableColumns(condition.check_table);
        }
        if (condition.time_range_table && !tableColumnsCache[condition.time_range_table]) {
          fetchTableColumns(condition.time_range_table);
        }
        if (condition.count_target_table && !tableColumnsCache[condition.count_target_table]) {
          fetchTableColumns(condition.count_target_table);
        }
      });

      existingTrigger.actions?.forEach((action: any) => {
        if (action.update_target_table && !tableColumnsCache[action.update_target_table]) {
          fetchTableColumns(action.update_target_table);
        }
      });
    }
  }, [existingTrigger, tables]);

  // Fetch table columns
  const fetchTableColumns = async (tableId: number) => {
    if (tableColumnsCache[tableId]) return tableColumnsCache[tableId];
    try {
      const response = await apiClient.get(`/metadata/tables/${tableId}/`);
      const columns = response.data.columns || [];
      setTableColumnsCache(prev => ({ ...prev, [tableId]: columns }));
      return columns;
    } catch (error) {
      console.error('Error fetching columns:', error);
      return [];
    }
  };

  // Get dropdown/status options for a column
  const getColumnValueOptions = (tableId: number, columnName: string) => {
    const columns = tableColumnsCache[tableId];
    if (!columns) return null;

    const column = columns.find((col: any) => col.column_name === columnName);
    if (!column) return null;

    // Status kolonu
    if (column.is_status_column && column.status_options) {
      return column.status_options.map((opt: any) => ({
        label: opt.label,
        value: opt.label,
        color: opt.color
      }));
    }

    // Dropdown kolonu
    if (column.is_dropdown && column.dropdown_options) {
      return column.dropdown_options.split(',').map((opt: string) => ({
        label: opt.trim(),
        value: opt.trim()
      }));
    }

    return null;
  };

  useEffect(() => {
    formData.conditions.forEach(cond => {
      if (cond.check_table && !tableColumnsCache[cond.check_table]) {
        fetchTableColumns(cond.check_table);
      }
      if (cond.validation_tables) {
        cond.validation_tables.forEach((vt: any) => {
          if (vt.table && !tableColumnsCache[vt.table]) {
            fetchTableColumns(vt.table);
          }
        });
      }
    });
    formData.actions.forEach(action => {
      if (action.update_target_table && !tableColumnsCache[action.update_target_table]) {
        fetchTableColumns(action.update_target_table);
      }
    });
  }, [formData.conditions, formData.actions]);

  // Toggle accordion section
  const toggleSection = (sectionId: string) => {
    setSections(prev =>
      prev.map(s => ({
        ...s,
        isOpen: s.id === sectionId ? !s.isOpen : s.isOpen,
      }))
    );
  };

  // Add condition
  const addCondition = () => {
    setFormData(prev => ({
      ...prev,
      conditions: [
        ...prev.conditions,
        {
          condition_type: 'table_exists',
          payload_field_path: '',
          check_table: undefined,
          check_table_column: '',
          check_daily_only: false,
          daily_check_column: 'created_at',
          validation_tables: [],
          time_range_payload_key: '',
          time_range_table: undefined,
          time_range_start_column: '',
          time_range_end_column: '',
          operator: 'equals',
          count_target_value_source: 'static_value',
          count_target_value: 0,
          count_target_offset: 0,
          count_target_table: undefined,
          count_target_column: '',
          count_target_lookup_column: '',
        },
      ],
    }));
  };

  // Remove condition
  const removeCondition = (index: number) => {
    setFormData(prev => ({
      ...prev,
      conditions: prev.conditions.filter((_, i) => i !== index),
    }));
  };

  // Update condition
  const updateCondition = (index: number, field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      conditions: prev.conditions.map((cond, i) =>
        i === index ? { ...cond, [field]: value } : cond
      ),
    }));
  };

  // Add validation table to condition
  const addValidationTable = (conditionIndex: number) => {
    setFormData(prev => ({
      ...prev,
      conditions: prev.conditions.map((cond, i) =>
        i === conditionIndex
          ? {
              ...cond,
              validation_tables: [
                ...(cond.validation_tables || []),
                { table: undefined, column: '' },
              ],
            }
          : cond
      ),
    }));
  };

  // Remove validation table
  const removeValidationTable = (conditionIndex: number, tableIndex: number) => {
    setFormData(prev => ({
      ...prev,
      conditions: prev.conditions.map((cond, i) =>
        i === conditionIndex
          ? {
              ...cond,
              validation_tables: cond.validation_tables.filter((_: any, ti: number) => ti !== tableIndex),
            }
          : cond
      ),
    }));
  };

  // Update validation table
  const updateValidationTable = (conditionIndex: number, tableIndex: number, field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      conditions: prev.conditions.map((cond, i) =>
        i === conditionIndex
          ? {
              ...cond,
              validation_tables: cond.validation_tables.map((vt: any, ti: number) =>
                ti === tableIndex ? { ...vt, [field]: value } : vt
              ),
            }
          : cond
      ),
    }));
  };

  // Add action
  const addAction = () => {
    setFormData(prev => ({
      ...prev,
      actions: [
        ...prev.actions,
        {
          action_type: 'show_popup',
          action_order: prev.actions.length,
          popup_template: '',
          popup_title: '',
          popup_auto_close: 0,
          email_recipients: [],
          email_subject: '',
          email_body_template: '',
          sms_recipients: [],
          log_level: 'WARNING',
          update_target_table: undefined,
          update_fields: {},
          update_where_conditions: [],
          insert_fields: {},
        },
      ],
    }));
  };

  // Remove action
  const removeAction = (index: number) => {
    setFormData(prev => ({
      ...prev,
      actions: prev.actions.filter((_, i) => i !== index),
    }));
  };

  // Update action
  const updateAction = (index: number, field: string, value: any) => {
    setFormData(prev => ({
      ...prev,
      actions: prev.actions.map((action, i) =>
        i === index ? { ...action, [field]: value } : action
      ),
    }));
  };

  // Insert parameter into popup template
  const insertParameter = (actionIndex: number, paramKey: string) => {
    const action = formData.actions[actionIndex];
    const currentTemplate = action.popup_template || '';
    updateAction(actionIndex, 'popup_template', `${currentTemplate}{${paramKey}}`);
  };

  // Save mutation
  const saveMutation = useMutation({
    mutationFn: async (data: any) => {
      // Transform data to match backend format
      const { conditions, ...baseData } = data;

      const transformedData = {
        ...baseData,
        condition_groups: [
          {
            group_type: 'AND',
            group_order: 0,
            conditions: conditions.map((cond: any, idx: number) => ({
              condition_order: idx,
              // condition_type'ı doğru formata dönüştür
              condition_type: cond.condition_type === 'table_exists' 
                ? 'field_exists_in_table' 
                : (cond.condition_type === 'table_count' ? 'field_comparison' : cond.condition_type),
              payload_field_path: cond.payload_field_path || 'data',
              check_table: cond.check_table || null,
              check_table_column: cond.check_table_column || null,
              check_daily_only: cond.check_daily_only || false,
              daily_check_column: cond.daily_check_column || 'created_at',
              time_range_payload_key: cond.time_range_payload_key || null,
              time_range_table: cond.time_range_table || null,
              time_range_start_column: cond.time_range_start_column || null,
              time_range_end_column: cond.time_range_end_column || null,
              time_range_lookup_column: cond.time_range_lookup_column || null,
              operator: cond.operator || 'equals',
              comparison_type: cond.condition_type === 'table_count' ? 'aggregate_query' : 'static_value',
              comparison_value: null,
              aggregate_type: cond.condition_type === 'table_count' ? 'count' : null,
              aggregate_table: cond.condition_type === 'table_count' ? cond.check_table : null,
              aggregate_column: null,
              aggregate_filters: cond.aggregate_filters || [],
              count_target_value_source: cond.condition_type === 'table_count' ? (cond.count_target_value_source || 'static_value') : null,
              count_target_value: cond.condition_type === 'table_count' && cond.count_target_value_source === 'static_value' ? (cond.count_target_value || 0) : null,
              count_target_table: cond.condition_type === 'table_count' && cond.count_target_value_source === 'table_column' ? cond.count_target_table : null,
              count_target_column: cond.condition_type === 'table_count' && cond.count_target_value_source === 'table_column' ? cond.count_target_column : null,
              count_target_payload_field: cond.condition_type === 'table_count' && cond.count_target_value_source === 'payload_field' ? cond.count_target_payload_field : null,
              count_target_offset: cond.condition_type === 'table_count' && (cond.count_target_value_source === 'table_column' || cond.count_target_value_source === 'payload_field') ? (cond.count_target_offset || 0) : null,
              count_target_lookup_column: cond.condition_type === 'table_count' && cond.count_target_value_source === 'table_column' ? (cond.count_target_lookup_column || null) : null,
              // Çoklu tablo validasyonu
              additional_check_tables: cond.validation_tables?.filter((vt: any) => vt.table && vt.column).map((vt: any) => ({
                table: vt.table,
                column: vt.column
              })) || [],
            })),
          },
        ],
        actions: data.actions.map((action: any, idx: number) => ({
          action_type: action.action_type,
          action_order: idx,
          popup_template: action.popup_template || null,
          popup_title: action.popup_title || null,
          popup_auto_close: typeof action.popup_auto_close === 'boolean'
            ? (action.popup_auto_close ? 5 : 0)
            : (action.popup_auto_close || 0),
          email_template: action.email_template || null,
          email_recipients: action.email_recipients || [],
          email_subject: action.email_subject || '',
          email_body_template: action.email_body_template || '',
          sms_template: action.sms_template || null,
          sms_recipients: action.sms_recipients || [],
          log_level: action.log_level || 'WARNING',
          log_message_template: action.log_message_template || null,
          webhook_url: action.webhook_url || null,
          webhook_payload_template: action.webhook_payload_template || null,
          update_target_table: action.update_target_table || null,
          update_fields: action.update_fields || {},
          update_where_conditions: action.update_where_conditions || [],
          insert_fields: action.insert_fields || {},
        })),
      };

      console.log('Sending to backend:', JSON.stringify(transformedData, null, 2));

      if (triggerId) {
        return apiClient.put(`/metadata/triggers/${triggerId}/`, transformedData);
      }
      return apiClient.post('/metadata/triggers/', transformedData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['triggers'] });
      onSuccess?.();
      onClose();
    },
  });

  const handleSubmit = () => {
    saveMutation.mutate(formData);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <Zap className="w-6 h-6" />
            <div>
              <h2 className="text-xl font-bold">
                {triggerId ? 'Tetiklemeyi Düzenle' : 'Yeni Tetikleme Oluştur'}
              </h2>
              <p className="text-sm text-blue-100">
                Otomatik kontrol ve aksiyon sistemi
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white hover:bg-white hover:bg-opacity-20 rounded p-2 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Temel Bilgiler Accordion */}
          <div className="border rounded-lg overflow-hidden">
            <button
              onClick={() => toggleSection('basic')}
              className="w-full bg-gray-50 hover:bg-gray-100 px-4 py-3 flex items-center justify-between transition"
            >
              <div className="flex items-center gap-3">
                <Settings className="w-5 h-5 text-blue-600" />
                <span className="font-semibold text-gray-900">Temel Bilgiler</span>
              </div>
              {sections.find(s => s.id === 'basic')?.isOpen ? (
                <ChevronUp className="w-5 h-5 text-gray-600" />
              ) : (
                <ChevronDown className="w-5 h-5 text-gray-600" />
              )}
            </button>

            {sections.find(s => s.id === 'basic')?.isOpen && (
              <div className="p-4 space-y-4 bg-white">
                {/* Trigger Name */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tetikleme Adı <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.trigger_name}
                    onChange={e => setFormData(prev => ({ ...prev, trigger_name: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="trigger_yeni_kayit"
                  />
                </div>

                {/* Display Name */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Görünen Ad <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.display_name}
                    onChange={e => setFormData(prev => ({ ...prev, display_name: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Yeni Kayıt Kontrolü"
                  />
                </div>

                {/* Description */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Açıklama
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={e => setFormData(prev => ({ ...prev, description: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    rows={2}
                    placeholder="Bu tetikleme ne yapar?"
                  />
                </div>

                {/* Trigger Source */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tetikleme Kaynağı <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.trigger_source}
                    onChange={e => setFormData(prev => ({ ...prev, trigger_source: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    {TRIGGER_SOURCES.map(source => (
                      <option key={source.value} value={source.value}>
                        {source.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Interval Minutes (shown if interval or both selected) */}
                {(formData.trigger_source === 'interval' || formData.trigger_source === 'both') && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      <Clock className="w-4 h-4 inline mr-1" />
                      Interval (Dakika) <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="number"
                      value={formData.interval_minutes}
                      onChange={e => setFormData(prev => ({ ...prev, interval_minutes: parseInt(e.target.value) || 5 }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      min={1}
                      placeholder="5"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Tetikleme kaç dakikada bir çalışacak?
                    </p>
                  </div>
                )}

                {/* Integration Selection (shown if webhook or both selected) */}
                {(formData.trigger_source === 'webhook' || formData.trigger_source === 'both') && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Entegrasyon <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={formData.integration || ''}
                      onChange={e => setFormData(prev => ({ ...prev, integration: e.target.value ? parseInt(e.target.value) : undefined }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="">Entegrasyon seçin...</option>
                      {integrations.map((integration: any) => (
                        <option key={integration.id} value={integration.id}>
                          {integration.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Trigger Logic */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tetikleme Mantığı <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.trigger_logic}
                    onChange={e => setFormData(prev => ({ ...prev, trigger_logic: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    {TRIGGER_LOGICS.map(logic => (
                      <option key={logic.value} value={logic.value}>
                        {logic.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-gray-500 mt-1">
                    {formData.trigger_logic === 'if_conditions_met'
                      ? 'Koşullar TRUE olduğunda tetiklenir (COUNT >= hedef gibi)'
                      : 'Koşullar FALSE olduğunda tetiklenir (kayıt bulunamadığında gibi)'}
                  </p>
                </div>

                {/* Active Toggle */}
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="is_active"
                    checked={formData.is_active}
                    onChange={e => setFormData(prev => ({ ...prev, is_active: e.target.checked }))}
                    className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                  />
                  <label htmlFor="is_active" className="text-sm font-medium text-gray-700">
                    Aktif
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Koşullar Accordion */}
          <div className="border rounded-lg overflow-hidden">
            <button
              onClick={() => toggleSection('conditions')}
              className="w-full bg-gray-50 hover:bg-gray-100 px-4 py-3 flex items-center justify-between transition"
            >
              <div className="flex items-center gap-3">
                <Filter className="w-5 h-5 text-green-600" />
                <span className="font-semibold text-gray-900">
                  Koşullar ({formData.conditions.length})
                </span>
              </div>
              {sections.find(s => s.id === 'conditions')?.isOpen ? (
                <ChevronUp className="w-5 h-5 text-gray-600" />
              ) : (
                <ChevronDown className="w-5 h-5 text-gray-600" />
              )}
            </button>

            {sections.find(s => s.id === 'conditions')?.isOpen && (
              <div className="p-4 space-y-4 bg-white">
                {formData.conditions.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <Info className="w-12 h-12 mx-auto mb-2 text-gray-400" />
                    <p>Henüz koşul eklenmedi</p>
                    <p className="text-sm">Tetiklemeyi çalıştırmak için koşul ekleyin</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {formData.conditions.map((condition, index) => (
                      <div key={index} className="border border-gray-200 rounded-lg p-4 space-y-3 bg-gray-50">
                        <div className="flex items-center justify-between">
                          <h4 className="font-medium text-gray-900">Koşul {index + 1}</h4>
                          <button
                            onClick={() => removeCondition(index)}
                            className="text-red-600 hover:text-red-700 p-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Condition Type */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Koşul Tipi
                          </label>
                          <select
                            value={condition.condition_type}
                            onChange={e => updateCondition(index, 'condition_type', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-green-500 focus:border-transparent"
                          >
                            {CONDITION_TYPES.map(type => (
                              <option key={type.value} value={type.value}>
                                {type.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Payload Field Path */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Payload Alan Yolu
                          </label>
                          <select
                            value={condition.payload_field_path || ''}
                            onChange={e => updateCondition(index, 'payload_field_path', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-green-500 focus:border-transparent"
                          >
                            <option value="">Payload alanı seçin...</option>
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

                                // Get keys from field_mapping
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
                          <p className="text-xs text-gray-500 mt-1">
                            Webhook'tan gelen veride hangi alan kontrol edilecek?
                          </p>
                        </div>

                        {/* Check Table and Column */}
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Kontrol Tablosu
                            </label>
                            <select
                              value={condition.check_table || ''}
                              onChange={e => {
                                const tableId = e.target.value ? parseInt(e.target.value) : undefined;
                                updateCondition(index, 'check_table', tableId);
                                if (tableId) fetchTableColumns(tableId);
                              }}
                              className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-green-500 focus:border-transparent"
                            >
                              <option value="">Tablo seçin...</option>
                              {tables.map((table: any) => (
                                <option key={table.id} value={table.id}>
                                  {table.display_name}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Kontrol Kolonu
                            </label>
                            <select
                              value={condition.check_table_column || ''}
                              onChange={e => updateCondition(index, 'check_table_column', e.target.value)}
                              className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-green-500 focus:border-transparent"
                              disabled={!condition.check_table}
                            >
                              <option value="">Kolon seçin...</option>
                              {condition.check_table &&
                                tableColumnsCache[condition.check_table]?.map((col: any) => (
                                  <option key={col.column_name} value={col.column_name}>
                                    {col.display_name || col.column_name}
                                  </option>
                                ))}
                            </select>
                          </div>
                        </div>

                        {/* Daily Check */}
                        <div className="bg-blue-50 p-3 rounded border border-blue-200">
                          <div className="flex items-center gap-2 mb-2">
                            <input
                              type="checkbox"
                              id={`daily_check_${index}`}
                              checked={condition.check_daily_only}
                              onChange={e => updateCondition(index, 'check_daily_only', e.target.checked)}
                              className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                            />
                            <label htmlFor={`daily_check_${index}`} className="text-sm font-medium text-blue-900">
                              Sadece Günlük Kayıtlara Bak
                            </label>
                          </div>

                          {condition.check_daily_only && (
                            <div>
                              <label className="block text-xs font-medium text-blue-800 mb-1">
                                Günlük Kontrol Kolonu
                              </label>
                              <select
                                value={condition.daily_check_column || 'created_at'}
                                onChange={e => updateCondition(index, 'daily_check_column', e.target.value)}
                                className="w-full px-2 py-1 text-sm border border-blue-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                              >
                                <option value="created_at">created_at (varsayılan)</option>
                                {condition.check_table &&
                                  tableColumnsCache[condition.check_table]
                                    ?.filter((col: any) => col.data_type?.includes('date') || col.data_type?.includes('time'))
                                    .map((col: any) => (
                                      <option key={col.column_name} value={col.column_name}>
                                        {col.display_name || col.column_name}
                                      </option>
                                    ))}
                              </select>
                              <p className="text-xs text-blue-700 mt-1">
                                Bu kolona göre bugünün kayıtları kontrol edilecek
                              </p>
                            </div>
                          )}
                        </div>

                        {/* Multi-table validation for table_exists and field_exists_in_table */}
                        {(condition.condition_type === 'table_exists' || condition.condition_type === 'field_exists_in_table') && (
                          <div className="bg-purple-50 p-3 rounded border border-purple-200">
                            <div className="flex items-center justify-between mb-2">
                              <label className="text-sm font-medium text-purple-900">
                                Çoklu Tablo Validasyonu (OR Logic)
                              </label>
                              <button
                                type="button"
                                onClick={() => addValidationTable(index)}
                                className="text-purple-600 hover:text-purple-700 text-xs flex items-center gap-1"
                              >
                                <Plus className="w-3 h-3" />
                                Tablo Ekle
                              </button>
                            </div>
                            <p className="text-xs text-purple-700 mb-2">
                              Herhangi birinde varsa tetikleme ÇALIŞMAZ (OR mantığı)
                              {' '}({condition.validation_tables?.length || 0} tablo eklendi)
                            </p>

                            {condition.validation_tables?.length > 0 && (
                              <div className="space-y-2">
                                {condition.validation_tables.map((vt: any, vtIndex: number) => (
                                  <div key={vtIndex} className="bg-white p-2 rounded border border-purple-200 grid grid-cols-2 gap-2">
                                    <select
                                      value={vt.table || ''}
                                      onChange={e => {
                                        const tableId = e.target.value ? parseInt(e.target.value) : undefined;
                                        updateValidationTable(index, vtIndex, 'table', tableId);
                                        if (tableId) fetchTableColumns(tableId);
                                      }}
                                      className="px-2 py-1 text-sm border border-gray-300 rounded"
                                    >
                                      <option value="">Tablo...</option>
                                      {tables.map((table: any) => (
                                        <option key={table.id} value={table.id}>
                                          {table.display_name}
                                        </option>
                                      ))}
                                    </select>

                                    <div className="flex gap-1">
                                      <select
                                        value={vt.column || ''}
                                        onChange={e => updateValidationTable(index, vtIndex, 'column', e.target.value)}
                                        className="flex-1 px-2 py-1 text-sm border border-gray-300 rounded"
                                        disabled={!vt.table}
                                      >
                                        <option value="">Kolon...</option>
                                        {vt.table &&
                                          tableColumnsCache[vt.table]?.map((col: any) => (
                                            <option key={col.column_name} value={col.column_name}>
                                              {col.display_name || col.column_name}
                                            </option>
                                          ))}
                                      </select>
                                      <button
                                        type="button"
                                        onClick={() => removeValidationTable(index, vtIndex)}
                                        className="text-red-600 hover:text-red-700 px-2"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Count comparison for table_count */}
                        {condition.condition_type === 'table_count' && (
                          <div className="bg-orange-50 p-3 rounded border border-orange-200">
                            <label className="block text-sm font-medium text-orange-900 mb-2">
                              COUNT Karşılaştırması
                            </label>

                            <div className="space-y-2">
                              <div className="grid grid-cols-2 gap-2">
                                <select
                                  value={condition.operator || 'equals'}
                                  onChange={e => updateCondition(index, 'operator', e.target.value)}
                                  className="px-2 py-1 text-sm border border-orange-300 rounded"
                                >
                                  {OPERATORS.map(op => (
                                    <option key={op.value} value={op.value}>
                                      {op.label}
                                    </option>
                                  ))}
                                </select>

                                <select
                                  value={condition.count_target_value_source || 'static_value'}
                                  onChange={e => updateCondition(index, 'count_target_value_source', e.target.value)}
                                  className="px-2 py-1 text-sm border border-orange-300 rounded"
                                >
                                  <option value="static_value">Sabit Değer</option>
                                  <option value="table_column">Tablo Kolonu</option>
                                  <option value="payload_field">Payload Alanı</option>
                                </select>
                              </div>

                              {condition.count_target_value_source === 'static_value' && (
                                <input
                                  type="number"
                                  value={condition.count_target_value || 0}
                                  onChange={e => updateCondition(index, 'count_target_value', parseInt(e.target.value) || 0)}
                                  className="w-full px-2 py-1 text-sm border border-orange-300 rounded"
                                  placeholder="Sayı değeri girin"
                                />
                              )}

                              {condition.count_target_value_source === 'table_column' && (
                                <div className="space-y-2">
                                  <div className="grid grid-cols-2 gap-2">
                                    <div>
                                      <label className="block text-xs font-medium text-orange-700 mb-1">Hedef Tablo</label>
                                      <select
                                        value={condition.count_target_table || ''}
                                        onChange={e => {
                                          const tableId = e.target.value ? parseInt(e.target.value) : undefined;
                                          updateCondition(index, 'count_target_table', tableId);
                                          if (tableId) fetchTableColumns(tableId);
                                        }}
                                        className="w-full px-2 py-1 text-sm border border-orange-300 rounded"
                                      >
                                        <option value="">Tablo seçin...</option>
                                        {tables.map((table: any) => (
                                          <option key={table.id} value={table.id}>
                                            {table.display_name}
                                          </option>
                                        ))}
                                      </select>
                                    </div>

                                    <div>
                                      <label className="block text-xs font-medium text-orange-700 mb-1">Karşılaştırma Kolonu</label>
                                      <select
                                        value={condition.count_target_column || ''}
                                        onChange={e => updateCondition(index, 'count_target_column', e.target.value)}
                                        className="w-full px-2 py-1 text-sm border border-orange-300 rounded"
                                        disabled={!condition.count_target_table}
                                      >
                                        <option value="">Kolon seçin...</option>
                                        {condition.count_target_table &&
                                          tableColumnsCache[condition.count_target_table]?.map((col: any) => (
                                            <option key={col.column_name} value={col.column_name}>
                                              {col.display_name || col.column_name}
                                            </option>
                                          ))}
                                      </select>
                                    </div>
                                  </div>

                                  {/* Hedef Tablo Eşleştirme Kolonu */}
                                  {condition.count_target_table && (
                                    <div className="bg-orange-100 p-2 rounded">
                                      <label className="block text-xs font-medium text-orange-800 mb-1">
                                        Eşleştirme Kolonu
                                      </label>
                                      <select
                                        value={condition.count_target_lookup_column || ''}
                                        onChange={e => updateCondition(index, 'count_target_lookup_column', e.target.value)}
                                        className="w-full px-2 py-1 text-sm border border-orange-300 rounded"
                                      >
                                        <option value="">Varsayılan (Sayım tablosu kolonu kullan)</option>
                                        {tableColumnsCache[condition.count_target_table]?.map((col: any) => (
                                          <option key={col.column_name} value={col.column_name}>
                                            {col.display_name || col.column_name}
                                          </option>
                                        ))}
                                      </select>
                                      <p className="text-xs text-orange-600 mt-1">
                                        Hedef tabloda payload değerinin aranacağı kolon. Sayım tablosundaki kolondan farklıysa seçin.
                                      </p>
                                    </div>
                                  )}
                                </div>
                              )}

                              {condition.count_target_value_source === 'payload_field' && (
                                <select
                                  value={condition.count_target_payload_field || ''}
                                  onChange={e => updateCondition(index, 'count_target_payload_field', e.target.value)}
                                  className="w-full px-2 py-1 text-sm border border-orange-300 rounded"
                                >
                                  <option value="">Payload alanı seçin...</option>
                                  {selectedIntegrationData ? (
                                    (() => {
                                      const keys = new Set<string>();
                                      if (selectedIntegrationData.rules && selectedIntegrationData.rules.length > 0) {
                                        selectedIntegrationData.rules.forEach((rule: any) => {
                                          if (rule.source_field) keys.add(rule.source_field);
                                        });
                                      }
                                      if (selectedIntegrationData.field_mapping &&
                                          typeof selectedIntegrationData.field_mapping === 'object') {
                                        Object.keys(selectedIntegrationData.field_mapping).forEach((key) => {
                                          keys.add(key);
                                        });
                                      }
                                      return Array.from(keys).map((key, idx) => (
                                        <option key={`key-${idx}`} value={key}>{key}</option>
                                      ));
                                    })()
                                  ) : (
                                    <option value="" disabled>Önce entegrasyon seçin</option>
                                  )}
                                </select>
                              )}

                              {/* Offset for table_column and payload_field */}
                              {(condition.count_target_value_source === 'table_column' ||
                                condition.count_target_value_source === 'payload_field') && (
                                <div className="flex items-center gap-2 mt-2 bg-orange-100 p-2 rounded">
                                  <span className="text-sm text-orange-800">Değer</span>
                                  <select
                                    value={(condition.count_target_offset || 0) >= 0 ? '+' : '-'}
                                    onChange={e => {
                                      const currentOffset = Math.abs(condition.count_target_offset || 0);
                                      updateCondition(index, 'count_target_offset', e.target.value === '+' ? currentOffset : -currentOffset);
                                    }}
                                    className="px-2 py-1 text-sm border border-orange-300 rounded bg-white"
                                  >
                                    <option value="+">+</option>
                                    <option value="-">-</option>
                                  </select>
                                  <input
                                    type="number"
                                    value={Math.abs(condition.count_target_offset || 0)}
                                    onChange={e => {
                                      const absVal = parseInt(e.target.value) || 0;
                                      const sign = (condition.count_target_offset || 0) >= 0 ? 1 : -1;
                                      updateCondition(index, 'count_target_offset', sign * absVal);
                                    }}
                                    min={0}
                                    className="w-20 px-2 py-1 text-sm border border-orange-300 rounded"
                                    placeholder="0"
                                  />
                                  <span className="text-xs text-orange-600">(örn: t+1 için 1 girin)</span>
                                </div>
                              )}
                            </div>

                            <p className="text-xs text-orange-700 mt-1">
                              COUNT sonucu bu değerle karşılaştırılacak
                            </p>
                          </div>
                        )}

                        {/* Time Range Check */}
                        <div className="bg-teal-50 p-3 rounded border border-teal-200">
                          <label className="block text-sm font-medium text-teal-900 mb-2">
                            Zaman Aralığı Kontrolü (Opsiyonel)
                          </label>

                          <div className="space-y-2">
                            <select
                              value={condition.time_range_payload_key || ''}
                              onChange={e => updateCondition(index, 'time_range_payload_key', e.target.value)}
                              className="w-full px-2 py-1 text-sm border border-teal-300 rounded"
                            >
                              <option value="">Payload zaman key seçin...</option>
                              {selectedIntegrationData ? (
                                (() => {
                                  const keys = new Set<string>();
                                  if (selectedIntegrationData.rules && selectedIntegrationData.rules.length > 0) {
                                    selectedIntegrationData.rules.forEach((rule: any) => {
                                      if (rule.source_field) keys.add(rule.source_field);
                                    });
                                  }
                                  if (selectedIntegrationData.field_mapping &&
                                      typeof selectedIntegrationData.field_mapping === 'object') {
                                    Object.keys(selectedIntegrationData.field_mapping).forEach((key) => {
                                      keys.add(key);
                                    });
                                  }
                                  return Array.from(keys).map((key, idx) => (
                                    <option key={`key-${idx}`} value={key}>{key}</option>
                                  ));
                                })()
                              ) : (
                                <option value="" disabled>Önce entegrasyon seçin</option>
                              )}
                            </select>

                            <div className="grid grid-cols-3 gap-2">
                              <select
                                value={condition.time_range_table || ''}
                                onChange={e => {
                                  const tableId = e.target.value ? parseInt(e.target.value) : undefined;
                                  updateCondition(index, 'time_range_table', tableId);
                                  if (tableId) fetchTableColumns(tableId);
                                }}
                                className="px-2 py-1 text-sm border border-teal-300 rounded"
                              >
                                <option value="">Zaman tablosu...</option>
                                {tables.map((table: any) => (
                                  <option key={table.id} value={table.id}>
                                    {table.display_name}
                                  </option>
                                ))}
                              </select>

                              <select
                                value={condition.time_range_start_column || ''}
                                onChange={e => updateCondition(index, 'time_range_start_column', e.target.value)}
                                className="px-2 py-1 text-sm border border-teal-300 rounded"
                                disabled={!condition.time_range_table}
                              >
                                <option value="">Başlangıç...</option>
                                {condition.time_range_table &&
                                  tableColumnsCache[condition.time_range_table]?.map((col: any) => (
                                    <option key={col.column_name} value={col.column_name}>
                                      {col.display_name || col.column_name}
                                    </option>
                                  ))}
                              </select>

                              <select
                                value={condition.time_range_end_column || ''}
                                onChange={e => updateCondition(index, 'time_range_end_column', e.target.value)}
                                className="px-2 py-1 text-sm border border-teal-300 rounded"
                                disabled={!condition.time_range_table}
                              >
                                <option value="">Bitiş...</option>
                                {condition.time_range_table &&
                                  tableColumnsCache[condition.time_range_table]?.map((col: any) => (
                                    <option key={col.column_name} value={col.column_name}>
                                      {col.display_name || col.column_name}
                                    </option>
                                  ))}
                              </select>
                            </div>

                            {/* Lookup Column for Time Range Table */}
                            <div className="mt-2">
                              <label className="block text-xs font-medium text-teal-800 mb-1">
                                Eşleştirme Kolonu
                              </label>
                              <select
                                value={condition.time_range_lookup_column || ''}
                                onChange={e => updateCondition(index, 'time_range_lookup_column', e.target.value)}
                                className="w-full px-2 py-1 text-sm border border-teal-300 rounded"
                                disabled={!condition.time_range_table}
                              >
                                <option value="">Kolon seçin (örn: plaka)...</option>
                                {condition.time_range_table &&
                                  tableColumnsCache[condition.time_range_table]?.map((col: any) => (
                                    <option key={col.column_name} value={col.column_name}>
                                      {col.display_name || col.column_name}
                                    </option>
                                  ))}
                              </select>
                              <p className="text-xs text-teal-600 mt-1">
                                Payload'daki değerin (örn: plaka) bu tabloda hangi kolonda aranacağı
                              </p>
                            </div>

                            <p className="text-xs text-teal-700 mt-2">
                              Payload'daki zaman, tablodaki başlangıç ve bitiş arasında mı kontrol edilecek
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  onClick={addCondition}
                  className="w-full py-2 border-2 border-dashed border-green-300 text-green-700 rounded hover:border-green-400 hover:bg-green-50 transition flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Koşul Ekle
                </button>
              </div>
            )}
          </div>

          {/* Aksiyonlar Accordion */}
          <div className="border rounded-lg overflow-hidden">
            <button
              onClick={() => toggleSection('actions')}
              className="w-full bg-gray-50 hover:bg-gray-100 px-4 py-3 flex items-center justify-between transition"
            >
              <div className="flex items-center gap-3">
                <Activity className="w-5 h-5 text-orange-600" />
                <span className="font-semibold text-gray-900">
                  Aksiyonlar ({formData.actions.length})
                </span>
              </div>
              {sections.find(s => s.id === 'actions')?.isOpen ? (
                <ChevronUp className="w-5 h-5 text-gray-600" />
              ) : (
                <ChevronDown className="w-5 h-5 text-gray-600" />
              )}
            </button>

            {sections.find(s => s.id === 'actions')?.isOpen && (
              <div className="p-4 space-y-4 bg-white">
                {formData.actions.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <Info className="w-12 h-12 mx-auto mb-2 text-gray-400" />
                    <p>Henüz aksiyon eklenmedi</p>
                    <p className="text-sm">Tetikleme çalıştığında ne olacak?</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {formData.actions.map((action, index) => (
                      <div key={index} className="border border-gray-200 rounded-lg p-4 space-y-3 bg-gray-50">
                        <div className="flex items-center justify-between">
                          <h4 className="font-medium text-gray-900">Aksiyon {index + 1}</h4>
                          <button
                            onClick={() => removeAction(index)}
                            className="text-red-600 hover:text-red-700 p-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Action Type */}
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Aksiyon Tipi
                          </label>
                          <select
                            value={action.action_type}
                            onChange={e => updateAction(index, 'action_type', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                          >
                            {ACTION_TYPES.map(type => (
                              <option key={type.value} value={type.value}>
                                {type.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Popup Fields */}
                        {action.action_type === 'show_popup' && (
                          <div className="space-y-3 bg-blue-50 p-3 rounded border border-blue-200">
                            <div>
                              <label className="block text-sm font-medium text-blue-900 mb-1">
                                Popup Başlık
                              </label>
                              <input
                                type="text"
                                value={action.popup_title || ''}
                                onChange={e => updateAction(index, 'popup_title', e.target.value)}
                                className="w-full px-2 py-1 text-sm border border-blue-300 rounded"
                                placeholder="Uyarı!"
                              />
                            </div>

                            <div>
                              <label className="block text-sm font-medium text-blue-900 mb-1">
                                Popup Mesajı (Parametrik)
                              </label>
                              <textarea
                                value={action.popup_template || ''}
                                onChange={e => updateAction(index, 'popup_template', e.target.value)}
                                className="w-full px-2 py-1 text-sm border border-blue-300 rounded"
                                rows={3}
                                placeholder="Kullanıcı {user_id} için yeni kayıt oluşturuldu"
                              />
                              <p className="text-xs text-blue-700 mt-1">
                                {'{key}'} formatında parametre kullanabilirsiniz
                              </p>
                            </div>

                            {/* Parameter Insertion */}
                            {selectedIntegrationData && (
                              <div>
                                <label className="block text-xs font-medium text-blue-800 mb-1">
                                  Hızlı Parametre Ekle:
                                </label>
                                <div className="flex flex-wrap gap-1">
                                  {(() => {
                                    const keys = new Set<string>();
                                    if (selectedIntegrationData.rules && selectedIntegrationData.rules.length > 0) {
                                      selectedIntegrationData.rules.forEach((rule: any) => {
                                        if (rule.source_field) keys.add(rule.source_field);
                                      });
                                    }
                                    if (selectedIntegrationData.field_mapping &&
                                        typeof selectedIntegrationData.field_mapping === 'object') {
                                      Object.keys(selectedIntegrationData.field_mapping).forEach((key) => {
                                        keys.add(key);
                                      });
                                    }
                                    return Array.from(keys).map((key, idx) => (
                                      <button
                                        key={`param-${idx}`}
                                        onClick={() => insertParameter(index, key)}
                                        className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs hover:bg-blue-200 transition"
                                      >
                                        {'{' + key + '}'}
                                      </button>
                                    ));
                                  })()}
                                </div>
                              </div>
                            )}

                            <div>
                              <label className="block text-sm font-medium text-blue-900 mb-1">
                                Otomatik Kapanma (saniye)
                              </label>
                              <input
                                type="number"
                                value={action.popup_auto_close || 0}
                                onChange={e => updateAction(index, 'popup_auto_close', parseInt(e.target.value) || 0)}
                                className="w-full px-2 py-1 text-sm border border-blue-300 rounded"
                                placeholder="0 = Otomatik kapanmaz"
                                min="0"
                              />
                              <p className="text-xs text-blue-700 mt-1">
                                0 = Otomatik kapanmaz, 5 = 5 saniye sonra kapanır
                              </p>
                            </div>
                          </div>
                        )}

                        {/* Email Fields */}
                        {action.action_type === 'send_email' && (
                          <div className="space-y-2 bg-purple-50 p-3 rounded border border-purple-200">
                            <input
                              type="text"
                              value={action.email_recipients || ''}
                              onChange={e => updateAction(index, 'email_recipients', e.target.value)}
                              className="w-full px-2 py-1 text-sm border border-purple-300 rounded"
                              placeholder="Email alıcıları (virgülle ayırın)"
                            />
                            <input
                              type="text"
                              value={action.email_subject || ''}
                              onChange={e => updateAction(index, 'email_subject', e.target.value)}
                              className="w-full px-2 py-1 text-sm border border-purple-300 rounded"
                              placeholder="Email konusu"
                            />
                            <textarea
                              value={action.email_body_template || ''}
                              onChange={e => updateAction(index, 'email_body_template', e.target.value)}
                              className="w-full px-2 py-1 text-sm border border-purple-300 rounded"
                              rows={3}
                              placeholder="Email içeriği..."
                            />
                          </div>
                        )}

                        {/* Database Update Fields */}
                        {action.action_type === 'update_database' && (
                          <div className="space-y-3 bg-amber-50 p-3 rounded border border-amber-200">
                            {/* Target Table Selection */}
                            <div>
                              <label className="block text-sm font-medium text-amber-900 mb-1">
                                Güncellenecek Tablo
                              </label>
                              <select
                                value={action.update_target_table || ''}
                                onChange={e => {
                                  const tableId = e.target.value ? parseInt(e.target.value) : null;
                                  updateAction(index, 'update_target_table', tableId);
                                  if (tableId && !tableColumnsCache[tableId]) {
                                    fetchTableColumns(tableId);
                                  }
                                }}
                                className="w-full px-2 py-1 text-sm border border-amber-300 rounded"
                              >
                                <option value="">Tablo seçin...</option>
                                {tables?.map((table: any) => (
                                  <option key={table.id} value={table.id}>
                                    {table.display_name || table.table_name}
                                  </option>
                                ))}
                              </select>
                            </div>

                            {/* WHERE Conditions */}
                            <div>
                              <label className="block text-sm font-medium text-amber-900 mb-1">
                                WHERE Koşulları (Hangi kayıtlar güncellenecek?)
                              </label>
                              <div className="space-y-2">
                                {(action.update_where_conditions || []).map((cond: any, condIndex: number) => (
                                  <div key={condIndex} className="flex gap-2 items-center bg-white p-2 rounded border">
                                    <select
                                      value={cond.column || ''}
                                      onChange={e => {
                                        const newConditions = [...(action.update_where_conditions || [])];
                                        newConditions[condIndex] = { ...newConditions[condIndex], column: e.target.value };
                                        updateAction(index, 'update_where_conditions', newConditions);
                                      }}
                                      className="flex-1 px-2 py-1 text-sm border rounded"
                                    >
                                      <option value="">Kolon seçin...</option>
                                      {action.update_target_table &&
                                        tableColumnsCache[action.update_target_table]?.map((col: any) => (
                                          <option key={col.column_name} value={col.column_name}>
                                            {col.display_name || col.column_name}
                                          </option>
                                        ))}
                                    </select>
                                    <span className="text-amber-700">=</span>
                                    <select
                                      value={cond.value_source || 'payload'}
                                      onChange={e => {
                                        const newConditions = [...(action.update_where_conditions || [])];
                                        newConditions[condIndex] = { ...newConditions[condIndex], value_source: e.target.value };
                                        updateAction(index, 'update_where_conditions', newConditions);
                                      }}
                                      className="w-24 px-2 py-1 text-sm border rounded"
                                    >
                                      <option value="payload">Payload</option>
                                      <option value="static">Sabit</option>
                                    </select>
                                    <input
                                      type="text"
                                      value={cond.value || ''}
                                      onChange={e => {
                                        const newConditions = [...(action.update_where_conditions || [])];
                                        newConditions[condIndex] = { ...newConditions[condIndex], value: e.target.value };
                                        updateAction(index, 'update_where_conditions', newConditions);
                                      }}
                                      className="flex-1 px-2 py-1 text-sm border rounded"
                                      placeholder={cond.value_source === 'payload' ? 'payload alanı (örn: plate)' : 'sabit değer'}
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const newConditions = (action.update_where_conditions || []).filter((_: any, i: number) => i !== condIndex);
                                        updateAction(index, 'update_where_conditions', newConditions);
                                      }}
                                      className="text-red-600 hover:text-red-700 p-1"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                ))}
                                <button
                                  type="button"
                                  onClick={() => {
                                    const newConditions = [...(action.update_where_conditions || []), { column: '', operator: 'equals', value_source: 'payload', value: '' }];
                                    updateAction(index, 'update_where_conditions', newConditions);
                                  }}
                                  className="text-sm text-amber-700 hover:text-amber-800 flex items-center gap-1"
                                >
                                  <Plus className="w-3 h-3" /> WHERE Koşulu Ekle
                                </button>
                              </div>
                              <p className="text-xs text-amber-600 mt-1">
                                Örn: plaka = payload'daki "plate" değeri
                              </p>
                            </div>

                            {/* Update Fields */}
                            <div>
                              <label className="block text-sm font-medium text-amber-900 mb-1">
                                Güncellenecek Alanlar
                              </label>
                              <div className="space-y-2">
                                {Object.entries(action.update_fields || {}).map(([fieldName, fieldConfig]: [string, any], fieldIndex: number) => (
                                  <div key={fieldIndex} className="flex gap-2 items-center bg-white p-2 rounded border">
                                    <select
                                      value={fieldName}
                                      onChange={e => {
                                        const newFields = { ...action.update_fields };
                                        const oldConfig = newFields[fieldName];
                                        delete newFields[fieldName];
                                        newFields[e.target.value] = oldConfig;
                                        updateAction(index, 'update_fields', newFields);
                                      }}
                                      className="flex-1 px-2 py-1 text-sm border rounded"
                                    >
                                      <option value="">Kolon seçin...</option>
                                      {action.update_target_table &&
                                        tableColumnsCache[action.update_target_table]?.map((col: any) => (
                                          <option key={col.column_name} value={col.column_name}>
                                            {col.display_name || col.column_name}
                                          </option>
                                        ))}
                                    </select>
                                    <span className="text-amber-700">=</span>
                                    <select
                                      value={fieldConfig?.value_source || 'static'}
                                      onChange={e => {
                                        const newFields = { ...action.update_fields };
                                        newFields[fieldName] = { ...newFields[fieldName], value_source: e.target.value };
                                        updateAction(index, 'update_fields', newFields);
                                      }}
                                      className="w-24 px-2 py-1 text-sm border rounded"
                                    >
                                      <option value="static">Sabit</option>
                                      <option value="payload">Payload</option>
                                      <option value="computed">Hesaplanan</option>
                                    </select>
                                    {/* Show dropdown for status/dropdown columns when value_source is static */}
                                    {fieldConfig?.value_source === 'static' &&
                                     action.update_target_table &&
                                     fieldName &&
                                     getColumnValueOptions(action.update_target_table, fieldName) ? (
                                      <select
                                        value={fieldConfig?.value || ''}
                                        onChange={e => {
                                          const newFields = { ...action.update_fields };
                                          newFields[fieldName] = { ...newFields[fieldName], value: e.target.value };
                                          updateAction(index, 'update_fields', newFields);
                                        }}
                                        className="flex-1 px-2 py-1 text-sm border rounded"
                                      >
                                        <option value="">Değer seçin...</option>
                                        {getColumnValueOptions(action.update_target_table, fieldName)?.map((opt: any, optIdx: number) => (
                                          <option key={optIdx} value={opt.value}>
                                            {opt.label}
                                          </option>
                                        ))}
                                      </select>
                                    ) : (
                                      <input
                                        type="text"
                                        value={fieldConfig?.value || ''}
                                        onChange={e => {
                                          const newFields = { ...action.update_fields };
                                          newFields[fieldName] = { ...newFields[fieldName], value: e.target.value };
                                          updateAction(index, 'update_fields', newFields);
                                        }}
                                        className="flex-1 px-2 py-1 text-sm border rounded"
                                        placeholder={
                                          fieldConfig?.value_source === 'payload' ? 'payload alanı' :
                                          fieldConfig?.value_source === 'computed' ? 'NOW(), UUID() vb.' : 'sabit değer'
                                        }
                                      />
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const newFields = { ...action.update_fields };
                                        delete newFields[fieldName];
                                        updateAction(index, 'update_fields', newFields);
                                      }}
                                      className="text-red-600 hover:text-red-700 p-1"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                ))}
                                <button
                                  type="button"
                                  onClick={() => {
                                    const newFields = { ...action.update_fields, '': { value_source: 'static', value: '' } };
                                    updateAction(index, 'update_fields', newFields);
                                  }}
                                  className="text-sm text-amber-700 hover:text-amber-800 flex items-center gap-1"
                                >
                                  <Plus className="w-3 h-3" /> Güncellenecek Alan Ekle
                                </button>
                              </div>
                              <p className="text-xs text-amber-600 mt-1">
                                Örn: statu = "Kontrol Edildi" veya guncelleme_zamani = NOW()
                              </p>
                            </div>
                          </div>
                        )}

                        {/* Database Insert Fields */}
                        {action.action_type === 'insert_database' && (
                          <div className="space-y-3 bg-green-50 p-3 rounded border border-green-200">
                            {/* Target Table Selection */}
                            <div>
                              <label className="block text-sm font-medium text-green-900 mb-1">
                                Kayıt Eklenecek Tablo
                              </label>
                              <select
                                value={action.update_target_table || ''}
                                onChange={e => {
                                  const tableId = e.target.value ? parseInt(e.target.value) : null;
                                  updateAction(index, 'update_target_table', tableId);
                                  if (tableId && !tableColumnsCache[tableId]) {
                                    fetchTableColumns(tableId);
                                  }
                                }}
                                className="w-full px-2 py-1 text-sm border border-green-300 rounded"
                              >
                                <option value="">Tablo seçin...</option>
                                {tables?.map((table: any) => (
                                  <option key={table.id} value={table.id}>
                                    {table.display_name || table.table_name}
                                  </option>
                                ))}
                              </select>
                            </div>

                            {/* Insert Fields */}
                            <div>
                              <label className="block text-sm font-medium text-green-900 mb-1">
                                Eklenecek Alanlar
                              </label>
                              <div className="space-y-2">
                                {Object.entries(action.insert_fields || {}).map(([fieldName, fieldConfig]: [string, any], fieldIndex: number) => (
                                  <div key={fieldIndex} className="flex gap-2 items-center bg-white p-2 rounded border">
                                    <select
                                      value={fieldName}
                                      onChange={e => {
                                        const newFields = { ...action.insert_fields };
                                        const oldConfig = newFields[fieldName];
                                        delete newFields[fieldName];
                                        newFields[e.target.value] = oldConfig;
                                        updateAction(index, 'insert_fields', newFields);
                                      }}
                                      className="flex-1 px-2 py-1 text-sm border rounded"
                                    >
                                      <option value="">Kolon seçin...</option>
                                      {action.update_target_table &&
                                        tableColumnsCache[action.update_target_table]?.map((col: any) => (
                                          <option key={col.column_name} value={col.column_name}>
                                            {col.display_name || col.column_name}
                                          </option>
                                        ))}
                                    </select>
                                    <span className="text-green-700">=</span>
                                    <select
                                      value={fieldConfig?.value_source || 'payload'}
                                      onChange={e => {
                                        const newFields = { ...action.insert_fields };
                                        newFields[fieldName] = { ...newFields[fieldName], value_source: e.target.value };
                                        updateAction(index, 'insert_fields', newFields);
                                      }}
                                      className="w-24 px-2 py-1 text-sm border rounded"
                                    >
                                      <option value="payload">Payload</option>
                                      <option value="static">Sabit</option>
                                      <option value="computed">Hesaplanan</option>
                                    </select>
                                    {/* Show dropdown for status/dropdown columns when value_source is static */}
                                    {fieldConfig?.value_source === 'static' &&
                                     action.update_target_table &&
                                     fieldName &&
                                     getColumnValueOptions(action.update_target_table, fieldName) ? (
                                      <select
                                        value={fieldConfig?.value || ''}
                                        onChange={e => {
                                          const newFields = { ...action.insert_fields };
                                          newFields[fieldName] = { ...newFields[fieldName], value: e.target.value };
                                          updateAction(index, 'insert_fields', newFields);
                                        }}
                                        className="flex-1 px-2 py-1 text-sm border rounded"
                                      >
                                        <option value="">Değer seçin...</option>
                                        {getColumnValueOptions(action.update_target_table, fieldName)?.map((opt: any, optIdx: number) => (
                                          <option key={optIdx} value={opt.value}>
                                            {opt.label}
                                          </option>
                                        ))}
                                      </select>
                                    ) : (
                                      <input
                                        type="text"
                                        value={fieldConfig?.value || ''}
                                        onChange={e => {
                                          const newFields = { ...action.insert_fields };
                                          newFields[fieldName] = { ...newFields[fieldName], value: e.target.value };
                                          updateAction(index, 'insert_fields', newFields);
                                        }}
                                        className="flex-1 px-2 py-1 text-sm border rounded"
                                        placeholder={
                                          fieldConfig?.value_source === 'payload' ? 'payload alanı (örn: plate)' :
                                          fieldConfig?.value_source === 'computed' ? 'NOW(), UUID() vb.' : 'sabit değer'
                                        }
                                      />
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const newFields = { ...action.insert_fields };
                                        delete newFields[fieldName];
                                        updateAction(index, 'insert_fields', newFields);
                                      }}
                                      className="text-red-600 hover:text-red-700 p-1"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                ))}
                                <button
                                  type="button"
                                  onClick={() => {
                                    const newFields = { ...action.insert_fields, '': { value_source: 'payload', value: '' } };
                                    updateAction(index, 'insert_fields', newFields);
                                  }}
                                  className="text-sm text-green-700 hover:text-green-800 flex items-center gap-1"
                                >
                                  <Plus className="w-3 h-3" /> Alan Ekle
                                </button>
                              </div>
                              <p className="text-xs text-green-600 mt-1">
                                Payload'dan gelen değerleri veya sabit değerleri yeni kayıt olarak ekleyin
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <button
                  onClick={addAction}
                  className="w-full py-2 border-2 border-dashed border-orange-300 text-orange-700 rounded hover:border-orange-400 hover:bg-orange-50 transition flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Aksiyon Ekle
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="bg-gray-50 px-6 py-4 flex justify-between items-center border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-700 hover:bg-gray-200 rounded transition"
          >
            İptal
          </button>

          <div className="flex gap-2">
            {saveMutation.isError && (
              <div className="text-red-600 text-sm flex items-center gap-1">
                <AlertCircle className="w-4 h-4" />
                Kaydetme hatası!
              </div>
            )}

            <button
              onClick={handleSubmit}
              disabled={saveMutation.isPending}
              className="px-6 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded hover:from-blue-700 hover:to-purple-700 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {saveMutation.isPending ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Kaydediliyor...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  Kaydet
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TriggerForm;
