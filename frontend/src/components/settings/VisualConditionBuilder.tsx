/**
 * Visual Condition Builder Component
 * Allows users to build button visibility conditions without coding
 */
import { useState } from 'react';
import { Plus, Trash2, HelpCircle } from 'lucide-react';
import { VisibilityRule } from '@/types';

interface Column {
  id: number;
  column_name: string;
  display_name: string;
  data_type?: string;
  is_dropdown?: boolean;
  is_status_column?: boolean;
  dropdown_options?: string | Array<{ value: string; label: string }>; // Can be JSON string or parsed array
  status_options?: string | Array<{ value: string; label: string; color: string }>; // Can be JSON string or parsed array
}

export type { VisibilityRule };

interface VisualConditionBuilderProps {
  columns: Column[];
  value: VisibilityRule[] | null;
  onChange: (rules: VisibilityRule[] | null) => void;
}

// Special fields that are always available
const SPECIAL_FIELDS = [
  { value: '__lock_status__', label: '🔒 Droplist Kilit Durumu', type: 'special' },
  { value: '__user_role__', label: '👤 Kullanıcı Rolü', type: 'special' },
  { value: '__record_count__', label: '📊 Kayıt Sayısı', type: 'number' },
];

// Get operators based on field type
const getOperatorsForField = (field: string, columns: Column[]): Array<{ value: string; label: string }> => {
  // Special fields
  if (field === '__lock_status__') {
    return [
      { value: '==', label: 'Eşittir (=)' },
      { value: '!=', label: 'Eşit Değil (≠)' },
    ];
  }

  if (field === '__user_role__') {
    return [
      { value: '==', label: 'Eşittir (=)' },
      { value: '!=', label: 'Eşit Değil (≠)' },
    ];
  }

  // Find column
  const column = columns.find(col => col.column_name === field);

  // If not found, return basic operators
  if (!column) {
    return [
      { value: '==', label: 'Eşittir (=)' },
      { value: '!=', label: 'Eşit Değil (≠)' },
      { value: 'empty', label: 'Boş' },
      { value: 'filled', label: 'Dolu' },
    ];
  }

  // Dropdown or Status columns
  if (column.is_dropdown || column.is_status_column) {
    return [
      { value: '==', label: 'Eşittir (=)' },
      { value: '!=', label: 'Eşit Değil (≠)' },
      { value: 'empty', label: 'Boş' },
      { value: 'filled', label: 'Dolu' },
    ];
  }

  // Number fields
  if (column.data_type === 'integer' || column.data_type === 'decimal' || column.data_type === 'float') {
    return [
      { value: '==', label: 'Eşittir (=)' },
      { value: '!=', label: 'Eşit Değil (≠)' },
      { value: '>', label: 'Büyüktür (>)' },
      { value: '<', label: 'Küçüktür (<)' },
      { value: '>=', label: 'Büyük veya Eşit (≥)' },
      { value: '<=', label: 'Küçük veya Eşit (≤)' },
      { value: 'empty', label: 'Boş' },
      { value: 'filled', label: 'Dolu' },
    ];
  }

  // Text fields
  if (column.data_type === 'string' || column.data_type === 'text') {
    return [
      { value: '==', label: 'Eşittir (=)' },
      { value: '!=', label: 'Eşit Değil (≠)' },
      { value: 'contains', label: 'İçerir' },
      { value: 'empty', label: 'Boş' },
      { value: 'filled', label: 'Dolu' },
    ];
  }

  // Boolean fields
  if (column.data_type === 'boolean') {
    return [
      { value: '==', label: 'Eşittir (=)' },
      { value: '!=', label: 'Eşit Değil (≠)' },
    ];
  }

  // Date fields
  if (column.data_type === 'date' || column.data_type === 'datetime') {
    return [
      { value: '==', label: 'Eşittir (=)' },
      { value: '!=', label: 'Eşit Değil (≠)' },
      { value: '>', label: 'Sonra (>)' },
      { value: '<', label: 'Önce (<)' },
      { value: 'empty', label: 'Boş' },
      { value: 'filled', label: 'Dolu' },
    ];
  }

  // Default operators
  return [
    { value: '==', label: 'Eşittir (=)' },
    { value: '!=', label: 'Eşit Değil (≠)' },
    { value: 'empty', label: 'Boş' },
    { value: 'filled', label: 'Dolu' },
  ];
};

// Get value options for dropdown/status columns
const getValueOptionsForField = (field: string, columns: Column[]): Array<{ value: string; label: string }> | null => {
  if (field === '__lock_status__') {
    return [
      { value: 'locked', label: '🔒 Kilitli' },
      { value: 'unlocked', label: '🔓 Kilitsiz' },
    ];
  }

  if (field === '__user_role__') {
    return [
      { value: 'admin', label: '👑 Admin' },
      { value: 'user', label: '👤 Kullanıcı' },
      { value: 'manager', label: '👨‍💼 Yönetici' },
    ];
  }

  const column = columns.find(col => col.column_name === field);
  if (!column) return null;

  if (column.is_dropdown && column.dropdown_options) {
    // Parse dropdown_options if it's a string (JSON)
    try {
      if (typeof column.dropdown_options === 'string') {
        return JSON.parse(column.dropdown_options);
      }
      return column.dropdown_options as any;
    } catch (e) {
      console.error('Failed to parse dropdown_options:', e);
      return null;
    }
  }

  if (column.is_status_column && column.status_options) {
    // Parse status_options if it's a string (JSON)
    try {
      let options = column.status_options;
      if (typeof column.status_options === 'string') {
        options = JSON.parse(column.status_options);
      }
      return (options as any[]).map((opt: any) => ({
        value: opt.value,
        label: `${opt.label}`,
      }));
    } catch (e) {
      console.error('Failed to parse status_options:', e);
      return null;
    }
  }

  if (column.data_type === 'boolean') {
    return [
      { value: 'true', label: 'Evet' },
      { value: 'false', label: 'Hayır' },
    ];
  }

  return null;
};

export default function VisualConditionBuilder({ columns, value, onChange }: VisualConditionBuilderProps) {
  const [showHelp, setShowHelp] = useState(false);
  const rules = value || [];

  const addRule = () => {
    const newRule: VisibilityRule = {
      id: `rule_${Date.now()}`,
      field: '',
      operator: '==',
      value: '',
      logicOperator: 'AND',
    };
    onChange([...rules, newRule]);
  };

  const removeRule = (id: string) => {
    const newRules = rules.filter(rule => rule.id !== id);
    onChange(newRules.length > 0 ? newRules : null);
  };

  const updateRule = (id: string, updates: Partial<VisibilityRule>) => {
    const newRules = rules.map(rule => {
      if (rule.id === id) {
        const updatedRule = { ...rule, ...updates };

        // If field changed, reset operator and value
        if (updates.field !== undefined && updates.field !== rule.field) {
          const operators = getOperatorsForField(updates.field, columns);
          updatedRule.operator = operators[0]?.value || '==';
          updatedRule.value = '';
        }

        // If operator changed to empty/filled, clear value
        if (updates.operator === 'empty' || updates.operator === 'filled') {
          updatedRule.value = '';
        }

        return updatedRule;
      }
      return rule;
    });
    onChange(newRules);
  };

  // All available fields (special + columns)
  const allFields = [
    ...SPECIAL_FIELDS,
    ...columns.map(col => ({
      value: col.column_name,
      label: `${col.display_name} (${col.column_name})`,
      type: col.data_type || 'string',
    })),
  ];

  return (
    <div className="space-y-4">
      {/* Header with Help */}
      <div className="flex items-center justify-between">
        <label className="block text-sm font-medium text-gray-700">
          Görünürlük Koşulları
        </label>
        <button
          type="button"
          onClick={() => setShowHelp(!showHelp)}
          className="p-1 hover:bg-gray-100 rounded"
        >
          <HelpCircle className="w-4 h-4 text-gray-400" />
        </button>
      </div>

      {/* Help Section */}
      {showHelp && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm space-y-2">
          <p className="font-medium text-blue-900">Görsel Koşul Oluşturucu</p>
          <ul className="space-y-1 text-blue-800">
            <li>• <strong>Alan seçin:</strong> Kontrol edilecek kolonu veya özel durumu seçin</li>
            <li>• <strong>Operatör:</strong> Karşılaştırma tipi (eşittir, büyüktür, içerir, vb.)</li>
            <li>• <strong>Değer:</strong> Kontrol edilecek değer</li>
            <li>• <strong>VE/VEYA:</strong> Bir sonraki koşulla nasıl birleştirileceği</li>
          </ul>
          <p className="text-blue-700 text-xs italic mt-2">
            💡 İpucu: Boş bırakırsanız buton her zaman görünür olur
          </p>
        </div>
      )}

      {/* Rules List */}
      {rules.length === 0 ? (
        <div className="text-center py-8 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
          <p className="text-gray-500 text-sm mb-3">
            Henüz koşul eklenmedi
          </p>
          <button
            type="button"
            onClick={addRule}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            İlk Koşulu Ekle
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {rules.map((rule, index) => {
            const operators = getOperatorsForField(rule.field, columns);
            const valueOptions = getValueOptionsForField(rule.field, columns);
            const needsValue = rule.operator !== 'empty' && rule.operator !== 'filled';

            return (
              <div key={rule.id} className="space-y-2">
                {/* Rule Card */}
                <div className="bg-white border-2 border-gray-200 rounded-lg p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    {/* Rule Number Badge */}
                    <div className="flex-shrink-0 w-8 h-8 bg-blue-100 text-blue-700 rounded-full flex items-center justify-center font-bold text-sm">
                      {index + 1}
                    </div>

                    {/* Rule Fields */}
                    <div className="flex-1 grid grid-cols-3 gap-3">
                      {/* Field Selection */}
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">
                          Alan
                        </label>
                        <select
                          value={rule.field}
                          onChange={(e) => updateRule(rule.id, { field: e.target.value })}
                          className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        >
                          <option value="">Seçin...</option>
                          <optgroup label="🔧 Özel Alanlar">
                            {SPECIAL_FIELDS.map(field => (
                              <option key={field.value} value={field.value}>
                                {field.label}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="📋 Tablo Kolonları">
                            {columns.map(col => (
                              <option key={col.id} value={col.column_name}>
                                {col.display_name}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </div>

                      {/* Operator Selection */}
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">
                          Operatör
                        </label>
                        <select
                          value={rule.operator}
                          onChange={(e) => updateRule(rule.id, { operator: e.target.value })}
                          className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          disabled={!rule.field}
                        >
                          {operators.map(op => (
                            <option key={op.value} value={op.value}>
                              {op.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Value Input */}
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">
                          Değer
                        </label>
                        {!needsValue ? (
                          <input
                            type="text"
                            disabled
                            placeholder="Gerekli değil"
                            className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50 text-gray-400"
                          />
                        ) : valueOptions ? (
                          <select
                            value={rule.value}
                            onChange={(e) => updateRule(rule.id, { value: e.target.value })}
                            className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          >
                            <option value="">Seçin...</option>
                            {valueOptions.map(opt => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type="text"
                            value={rule.value}
                            onChange={(e) => updateRule(rule.id, { value: e.target.value })}
                            placeholder="Değer girin"
                            className="w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          />
                        )}
                      </div>
                    </div>

                    {/* Delete Button */}
                    <button
                      type="button"
                      onClick={() => removeRule(rule.id)}
                      className="flex-shrink-0 p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      title="Koşulu sil"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Logic Operator (AND/OR) - Only show if not last rule */}
                  {index < rules.length - 1 && (
                    <div className="flex items-center gap-2 pl-11">
                      <label className="text-xs font-medium text-gray-600">
                        Sonraki koşulla:
                      </label>
                      <div className="flex gap-2">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="radio"
                            name={`logic_${rule.id}`}
                            value="AND"
                            checked={rule.logicOperator === 'AND'}
                            onChange={(e) => updateRule(rule.id, { logicOperator: 'AND' })}
                            className="text-blue-600 focus:ring-blue-500"
                          />
                          <span className="text-sm font-medium text-gray-700">VE (AND)</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="radio"
                            name={`logic_${rule.id}`}
                            value="OR"
                            checked={rule.logicOperator === 'OR'}
                            onChange={(e) => updateRule(rule.id, { logicOperator: 'OR' })}
                            className="text-blue-600 focus:ring-blue-500"
                          />
                          <span className="text-sm font-medium text-gray-700">VEYA (OR)</span>
                        </label>
                      </div>
                    </div>
                  )}
                </div>

                {/* Logic Operator Visual Connector */}
                {index < rules.length - 1 && (
                  <div className="flex items-center justify-center">
                    <div className={`px-3 py-1 rounded-full text-xs font-bold ${
                      rule.logicOperator === 'AND'
                        ? 'bg-blue-100 text-blue-700'
                        : 'bg-green-100 text-green-700'
                    }`}>
                      {rule.logicOperator === 'AND' ? '🔗 VE' : '🔀 VEYA'}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* Add Rule Button */}
          <button
            type="button"
            onClick={addRule}
            className="w-full py-3 border-2 border-dashed border-gray-300 rounded-lg text-gray-600 hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50 transition-colors flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Yeni Koşul Ekle
          </button>
        </div>
      )}

      {/* Preview / Summary */}
      {rules.length > 0 && (
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
          <p className="text-xs font-medium text-gray-600 mb-2">📝 Koşul Özeti:</p>
          <p className="text-sm text-gray-700 font-mono bg-white p-3 rounded border border-gray-200">
            {rules.length === 0
              ? 'Her zaman görünür'
              : rules.map((rule, i) => {
                  const field = allFields.find(f => f.value === rule.field);
                  const fieldLabel = field?.label || rule.field;
                  const nextLogic = i < rules.length - 1 ? ` ${rule.logicOperator} ` : '';

                  return `(${fieldLabel} ${rule.operator} ${rule.value || '...'})${nextLogic}`;
                }).join('')
            }
          </p>
        </div>
      )}
    </div>
  );
}
