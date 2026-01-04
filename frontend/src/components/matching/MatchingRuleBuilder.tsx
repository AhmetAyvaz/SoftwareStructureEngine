/**
 * Matching Rule Builder - Visual interface for creating matching rules
 */
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from '../../api/axios';
import {
  X, Plus, Trash2, Save, AlertCircle, Settings,
  Link2, Sliders, Target
} from 'lucide-react';

interface MatchingRule {
  source_field: string;
  target_field: string;
  operator: 'equals' | 'contains' | 'time_diff' | 'approximate' | 'range';
  weight: number;
  tolerance_minutes?: number;
  tolerance_percent?: number;
  min_value?: number;
  max_value?: number;
}

interface MatchingRuleBuilderProps {
  onClose: () => void;
  onSave: () => void;
  dialogId?: number;
}

export default function MatchingRuleBuilder({ onClose, onSave, dialogId }: MatchingRuleBuilderProps) {
  const queryClient = useQueryClient();
  const [selectedDialog, setSelectedDialog] = useState<number | null>(dialogId || null);
  const [sourceTable, setSourceTable] = useState('');
  const [targetTable, setTargetTable] = useState('');
  const [minScore, setMinScore] = useState(70);
  const [rules, setRules] = useState<MatchingRule[]>([]);

  // Fetch dialogs
  const { data: dialogs } = useQuery({
    queryKey: ['dialogs'],
    queryFn: async () => {
      const response = await axios.get(`/metadata/dialogs/`);
      return response.data;
    },
  });

  // Fetch tables
  const { data: tables } = useQuery({
    queryKey: ['tables'],
    queryFn: async () => {
      const response = await axios.get(`/metadata/tables/`);
      return response.data;
    },
  });

  // Fetch source table fields
  const { data: sourceFields } = useQuery({
    queryKey: ['table-schema', sourceTable],
    queryFn: async () => {
      if (!sourceTable) return [];
      const response = await axios.get(`/metadata/tables/${sourceTable}/schema/`);
      return response.data.fields || [];
    },
    enabled: !!sourceTable,
  });

  // Fetch target table fields
  const { data: targetFields } = useQuery({
    queryKey: ['table-schema', targetTable],
    queryFn: async () => {
      if (!targetTable) return [];
      const response = await axios.get(`/metadata/tables/${targetTable}/schema/`);
      return response.data.fields || [];
    },
    enabled: !!targetTable,
  });

  // Save mutation
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!selectedDialog) {
        throw new Error('Dialog seçmelisiniz');
      }

      const matchingRules = {
        source_table: sourceTable,
        target_table: targetTable,
        min_score: minScore,
        rules: rules,
        cache_ttl_minutes: 1440, // 24 hours
      };

      const response = await axios.patch(
        `/metadata/dialogs/${selectedDialog}/`,
        { matching_rules: matchingRules }
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dialogs'] });
      onSave();
    },
  });

  const addRule = () => {
    setRules([
      ...rules,
      {
        source_field: '',
        target_field: '',
        operator: 'equals',
        weight: 1,
      },
    ]);
  };

  const removeRule = (index: number) => {
    setRules(rules.filter((_, i) => i !== index));
  };

  const updateRule = (index: number, updates: Partial<MatchingRule>) => {
    const newRules = [...rules];
    newRules[index] = { ...newRules[index], ...updates };
    setRules(newRules);
  };

  const handleSave = () => {
    if (!selectedDialog) {
      alert('Lütfen bir dialog seçin');
      return;
    }
    if (!sourceTable || !targetTable) {
      alert('Lütfen kaynak ve hedef tabloları seçin');
      return;
    }
    if (rules.length === 0) {
      alert('En az bir kural eklemelisiniz');
      return;
    }

    // Validate rules
    for (const rule of rules) {
      if (!rule.source_field || !rule.target_field) {
        alert('Tüm kurallarda alan seçimi yapmalısınız');
        return;
      }
    }

    saveMutation.mutate();
  };

  const totalWeight = rules.reduce((sum, rule) => sum + rule.weight, 0);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-purple-600 to-blue-600 text-white p-6 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold flex items-center gap-2">
              <Settings className="w-6 h-6" />
              Eşleştirme Kuralı Oluştur
            </h2>
            <p className="text-purple-100 mt-1">Dialog kayıtları için akıllı eşleştirme kuralları tanımlayın</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white hover:bg-opacity-20 rounded-lg transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Dialog Selection */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Dialog Seç *
            </label>
            <select
              value={selectedDialog || ''}
              onChange={(e) => setSelectedDialog(Number(e.target.value))}
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            >
              <option value="">Dialog seçin...</option>
              {dialogs?.map((dialog: any) => (
                <option key={dialog.id} value={dialog.id}>
                  {dialog.title}
                </option>
              ))}
            </select>
          </div>

          {/* Table Selection */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Kaynak Tablo (Ana Kayıt) *
              </label>
              <select
                value={sourceTable}
                onChange={(e) => setSourceTable(e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              >
                <option value="">Tablo seçin...</option>
                {tables?.map((table: any) => (
                  <option key={table.table_name} value={table.table_name}>
                    {table.display_name || table.table_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Hedef Tablo (Detay Kayıt) *
              </label>
              <select
                value={targetTable}
                onChange={(e) => setTargetTable(e.target.value)}
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              >
                <option value="">Tablo seçin...</option>
                {tables?.map((table: any) => (
                  <option key={table.table_name} value={table.table_name}>
                    {table.display_name || table.table_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Min Score */}
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              <Sliders className="w-4 h-4 inline mr-1" />
              Minimum Eşleştirme Skoru: {minScore}%
            </label>
            <input
              type="range"
              min="0"
              max="100"
              value={minScore}
              onChange={(e) => setMinScore(Number(e.target.value))}
              className="w-full"
            />
            <p className="text-xs text-gray-500 mt-1">
              Bu skorun altındaki eşleştirmeler kaydedilmeyecek
            </p>
          </div>

          {/* Rules */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                <Link2 className="w-5 h-5 text-purple-600" />
                Eşleştirme Kuralları
              </h3>
              <button
                onClick={addRule}
                disabled={!sourceTable || !targetTable}
                className="px-3 py-1 bg-purple-600 text-white rounded hover:bg-purple-700 transition-colors flex items-center gap-1 text-sm disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                Kural Ekle
              </button>
            </div>

            {rules.length === 0 ? (
              <div className="bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
                <Target className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-600">Henüz kural eklenmedi</p>
                <p className="text-sm text-gray-500 mt-1">
                  Kaynak ve hedef tabloları seçtikten sonra kural ekleyebilirsiniz
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {rules.map((rule, index) => (
                  <div key={index} className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <div className="flex items-start gap-3">
                      <div className="flex-1 grid grid-cols-2 gap-3">
                        {/* Source Field */}
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">
                            Kaynak Alan
                          </label>
                          <select
                            value={rule.source_field}
                            onChange={(e) => updateRule(index, { source_field: e.target.value })}
                            className="w-full p-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-purple-500"
                          >
                            <option value="">Seç...</option>
                            {sourceFields?.map((field: any) => (
                              <option key={field.column_name} value={field.column_name}>
                                {field.column_name} ({field.data_type})
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Target Field */}
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">
                            Hedef Alan
                          </label>
                          <select
                            value={rule.target_field}
                            onChange={(e) => updateRule(index, { target_field: e.target.value })}
                            className="w-full p-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-purple-500"
                          >
                            <option value="">Seç...</option>
                            {targetFields?.map((field: any) => (
                              <option key={field.column_name} value={field.column_name}>
                                {field.column_name} ({field.data_type})
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Operator */}
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">
                            Operatör
                          </label>
                          <select
                            value={rule.operator}
                            onChange={(e) => updateRule(index, { operator: e.target.value as any })}
                            className="w-full p-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-purple-500"
                          >
                            <option value="equals">Eşittir (=)</option>
                            <option value="contains">İçerir (⊇)</option>
                            <option value="time_diff">Zaman Farkı (±)</option>
                            <option value="approximate">Yaklaşık (≈)</option>
                            <option value="range">Aralık ([min, max])</option>
                          </select>
                        </div>

                        {/* Weight */}
                        <div>
                          <label className="block text-xs font-medium text-gray-600 mb-1">
                            Ağırlık
                          </label>
                          <input
                            type="number"
                            min="1"
                            max="10"
                            value={rule.weight}
                            onChange={(e) => updateRule(index, { weight: Number(e.target.value) })}
                            className="w-full p-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-purple-500"
                          />
                        </div>

                        {/* Conditional Parameters */}
                        {rule.operator === 'time_diff' && (
                          <div className="col-span-2">
                            <label className="block text-xs font-medium text-gray-600 mb-1">
                              Tolerans (dakika)
                            </label>
                            <input
                              type="number"
                              value={rule.tolerance_minutes || 60}
                              onChange={(e) => updateRule(index, { tolerance_minutes: Number(e.target.value) })}
                              className="w-full p-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-purple-500"
                            />
                          </div>
                        )}

                        {rule.operator === 'approximate' && (
                          <div className="col-span-2">
                            <label className="block text-xs font-medium text-gray-600 mb-1">
                              Tolerans (%)
                            </label>
                            <input
                              type="number"
                              value={rule.tolerance_percent || 5}
                              onChange={(e) => updateRule(index, { tolerance_percent: Number(e.target.value) })}
                              className="w-full p-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-purple-500"
                            />
                          </div>
                        )}

                        {rule.operator === 'range' && (
                          <div className="col-span-2 grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-xs font-medium text-gray-600 mb-1">
                                Min Değer
                              </label>
                              <input
                                type="number"
                                value={rule.min_value || ''}
                                onChange={(e) => updateRule(index, { min_value: Number(e.target.value) })}
                                className="w-full p-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-purple-500"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-gray-600 mb-1">
                                Max Değer
                              </label>
                              <input
                                type="number"
                                value={rule.max_value || ''}
                                onChange={(e) => updateRule(index, { max_value: Number(e.target.value) })}
                                className="w-full p-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-purple-500"
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Remove Button */}
                      <button
                        onClick={() => removeRule(index)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Total Weight Info */}
            {rules.length > 0 && (
              <div className="mt-3 bg-blue-50 border border-blue-200 rounded-lg p-3">
                <p className="text-sm text-blue-800">
                  <strong>Toplam Ağırlık:</strong> {totalWeight} ·
                  Skorlama, eşleşen kuralların ağırlıklarının toplamına göre hesaplanır
                </p>
              </div>
            )}
          </div>

          {/* Info */}
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 flex gap-3">
            <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-yellow-800">
              <p className="font-semibold mb-1">Önemli Notlar:</p>
              <ul className="list-disc list-inside space-y-1">
                <li>Eşleştirme kuralları, her yeni kayıt eklendiğinde otomatik çalışır</li>
                <li>Minimum skora ulaşmayan eşleştirmeler kaydedilmez</li>
                <li>Birden fazla eşleşme bulunursa, en yüksek skorlu "primary" olarak işaretlenir</li>
                <li>Manuel eşleştirmeler her zaman 100% skor alır</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-gray-50 px-6 py-4 flex items-center justify-between border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-700 hover:bg-gray-200 rounded-lg transition-colors"
          >
            İptal
          </button>
          <button
            onClick={handleSave}
            disabled={saveMutation.isPending}
            className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saveMutation.isPending ? 'Kaydediliyor...' : 'Kaydet'}
          </button>
        </div>
      </div>
    </div>
  );
}
