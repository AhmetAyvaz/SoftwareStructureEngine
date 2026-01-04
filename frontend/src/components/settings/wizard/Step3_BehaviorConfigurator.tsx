/**
 * Step 3: Behavior Configuration
 * Configure column behaviors per table
 */

import { useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronDown, ChevronUp } from 'lucide-react';
import { WizardData } from '../SharedTableWizard';

interface Step3Props {
  wizardData: WizardData;
  updateWizardData: (updates: Partial<WizardData>) => void;
  goToNextStep: () => void;
  goToPrevStep: () => void;
}

export default function Step3_BehaviorConfigurator({
  wizardData,
  updateWizardData,
  goToNextStep,
  goToPrevStep
}: Step3Props) {
  const [tableConfigs, setTableConfigs] = useState<Record<string, any>>(wizardData.tableConfigs || {});
  const [columnOverrides, setColumnOverrides] = useState<Record<string, Record<string, any>>>(
    wizardData.columnOverrides || {}
  );
  const [expandedTables, setExpandedTables] = useState<Set<number>>(new Set());

  const handleTableConfigChange = (tableId: number, field: string, value: any) => {
    setTableConfigs(prev => ({
      ...prev,
      [tableId]: { ...(prev[tableId] || {}), [field]: value }
    }));
  };

  const handleColumnOverrideChange = (tableId: number, columnName: string, field: string, value: any) => {
    setColumnOverrides(prev => ({
      ...prev,
      [tableId]: {
        ...(prev[tableId] || {}),
        [columnName]: {
          ...(prev[tableId]?.[columnName] || {}),
          [field]: value
        }
      }
    }));
  };

  const toggleTableExpanded = (tableId: number) => {
    setExpandedTables(prev => {
      const newSet = new Set(prev);
      if (newSet.has(tableId)) {
        newSet.delete(tableId);
      } else {
        newSet.add(tableId);
      }
      return newSet;
    });
  };

  const handleNext = () => {
    // Process tableConfigs to include status filters in column overrides
    const processedColumnOverrides = { ...columnOverrides };

    // For each table with a filter, add it to column overrides
    Object.keys(tableConfigs).forEach(tableId => {
      const config = tableConfigs[tableId];
      if (config.filter_column && config.filter_value) {
        // Create status filter condition
        const statusFilter = [{
          column: config.filter_column,
          operator: '==',
          value: config.filter_value
        }];

        // Add to all columns in this table
        if (!processedColumnOverrides[tableId]) {
          processedColumnOverrides[tableId] = {};
        }

        // Add status filter to the first column (or a dummy entry)
        // Backend will apply this filter at table level
        processedColumnOverrides[tableId]['_table_filter'] = {
          status_filter_conditions: statusFilter
        };
      }
    });

    updateWizardData({ tableConfigs, columnOverrides: processedColumnOverrides });
    goToNextStep();
  };

  return (
    <div className="space-y-6">
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h3 className="font-semibold text-blue-900 mb-2">📐 Adım 3: Davranış Ayarları</h3>
        <p className="text-blue-800 text-sm">
          Her tablo için özel ayarlar yapın. Aynı kolonlar farklı tablolarda farklı davranabilir.
        </p>
      </div>

      {/* Table Configurations */}
      <div className="space-y-4">
        {wizardData.tableDetails.map((table: any) => {
          const isExpanded = expandedTables.has(table.id);

          return (
            <div key={table.id} className="border rounded-lg bg-white">
              {/* Table Header */}
              <div
                className="flex items-center justify-between p-4 cursor-pointer hover:bg-gray-50"
                onClick={() => toggleTableExpanded(table.id)}
              >
                <h4 className="font-semibold text-gray-800">{table.display_name}</h4>
                {isExpanded ? (
                  <ChevronUp className="w-5 h-5 text-gray-600" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-gray-600" />
                )}
              </div>

              {/* Table Configuration (Expanded) */}
              {isExpanded && (
                <div className="p-4 border-t space-y-4">
                  {/* Sorting */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Sıralama</label>
                      <select
                        value={tableConfigs[table.id]?.sort_order || table.default_sort_order || 'desc'}
                        onChange={(e) => handleTableConfigChange(table.id, 'sort_order', e.target.value)}
                        className="w-full border rounded px-3 py-2"
                      >
                        <option value="desc">LIFO (Son giren üstte)</option>
                        <option value="asc">FIFO (İlk giren üstte)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Sıralama Kolonu</label>
                      <input
                        type="text"
                        value={tableConfigs[table.id]?.sort_column || table.default_sort_column || 'id'}
                        onChange={(e) => handleTableConfigChange(table.id, 'sort_column', e.target.value)}
                        className="w-full border rounded px-3 py-2"
                        placeholder="id"
                      />
                    </div>
                  </div>

                  {/* Description */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Açıklama (Opsiyonel)
                    </label>
                    <textarea
                      value={tableConfigs[table.id]?.description || ''}
                      onChange={(e) => handleTableConfigChange(table.id, 'description', e.target.value)}
                      className="w-full border rounded px-3 py-2"
                      rows={2}
                      placeholder="Bu tabloya özel açıklama..."
                    />
                  </div>

                  {/* Status Filters */}
                  <div className="bg-yellow-50 border border-yellow-200 rounded p-3">
                    <h5 className="font-medium text-gray-800 mb-2">📊 Veri Filtreleme (Statüye Göre)</h5>
                    <p className="text-xs text-gray-600 mb-3">
                      Bu tabloda sadece belirli statüdeki kayıtların gösterilmesini sağlayabilirsiniz.
                    </p>

                    {/* Status Column Selection */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Filtre Kolonu
                        </label>
                        <select
                          value={tableConfigs[table.id]?.filter_column || ''}
                          onChange={(e) => handleTableConfigChange(table.id, 'filter_column', e.target.value)}
                          className="w-full border rounded px-2 py-1 text-sm"
                        >
                          <option value="">Filtre yok (hepsini göster)</option>
                          {table.columns?.filter((col: any) =>
                            col.data_type === 'string' || col.is_status_column || col.is_dropdown
                          ).map((col: any) => (
                            <option key={col.id} value={col.column_name}>
                              {col.display_name} ({col.column_name})
                            </option>
                          ))}
                        </select>
                      </div>

                      {tableConfigs[table.id]?.filter_column && (
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            Filtre Değeri
                          </label>
                          <input
                            type="text"
                            value={tableConfigs[table.id]?.filter_value || ''}
                            onChange={(e) => handleTableConfigChange(table.id, 'filter_value', e.target.value)}
                            className="w-full border rounded px-2 py-1 text-sm"
                            placeholder="Örn: Aktif, Beklemede, Tamamlandı"
                          />
                          <p className="text-xs text-gray-500 mt-1">
                            Sadece bu değere sahip kayıtlar gösterilecek
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Column Overrides */}
                  <div>
                    <h5 className="font-medium text-gray-800 mb-2">🔧 Kolon Davranışları</h5>
                    <div className="space-y-2 max-h-64 overflow-y-auto">
                      {table.columns?.map((column: any) => (
                        <div key={column.id} className="border rounded p-2 bg-gray-50">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-sm font-medium text-gray-800">
                              {column.display_name}
                            </span>
                            <span className="text-xs text-gray-500">({column.column_name})</span>
                          </div>

                          <div className="grid grid-cols-3 gap-2">
                            {/* Visibility */}
                            <div>
                              <label className="block text-xs text-gray-600 mb-1">Görünürlük</label>
                              <select
                                value={columnOverrides[table.id]?.[column.column_name]?.is_visible_in_table ?? 'default'}
                                onChange={(e) => handleColumnOverrideChange(
                                  table.id,
                                  column.column_name,
                                  'is_visible_in_table',
                                  e.target.value === 'default' ? null : e.target.value === 'true'
                                )}
                                className="w-full border rounded px-2 py-1 text-xs"
                              >
                                <option value="default">Varsayılan</option>
                                <option value="true">Göster</option>
                                <option value="false">Gizle</option>
                              </select>
                            </div>

                            {/* Editability */}
                            <div>
                              <label className="block text-xs text-gray-600 mb-1">Düzenleme</label>
                              <select
                                value={columnOverrides[table.id]?.[column.column_name]?.is_editable ?? 'default'}
                                onChange={(e) => handleColumnOverrideChange(
                                  table.id,
                                  column.column_name,
                                  'is_editable',
                                  e.target.value === 'default' ? null : e.target.value === 'true'
                                )}
                                className="w-full border rounded px-2 py-1 text-xs"
                              >
                                <option value="default">Varsayılan</option>
                                <option value="true">Editable</option>
                                <option value="false">Readonly</option>
                              </select>
                            </div>

                            {/* Dropdown Lock */}
                            {column.is_dropdown && (
                              <div>
                                <label className="block text-xs text-gray-600 mb-1">Dropdown</label>
                                <select
                                  value={columnOverrides[table.id]?.[column.column_name]?.dropdown_locked ?? 'default'}
                                  onChange={(e) => handleColumnOverrideChange(
                                    table.id,
                                    column.column_name,
                                    'dropdown_locked',
                                    e.target.value === 'default' ? null : e.target.value === 'true'
                                  )}
                                  className="w-full border rounded px-2 py-1 text-xs"
                                >
                                  <option value="default">Varsayılan</option>
                                  <option value="false">Açık</option>
                                  <option value="true">Kilitli</option>
                                </select>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Actions */}
      <div className="flex justify-between gap-3 pt-4 border-t">
        <button
          onClick={goToPrevStep}
          className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors flex items-center gap-2"
        >
          <ChevronLeft className="w-5 h-5" />
          Geri
        </button>
        <button
          onClick={handleNext}
          className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
        >
          İleri: Tamamla
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
