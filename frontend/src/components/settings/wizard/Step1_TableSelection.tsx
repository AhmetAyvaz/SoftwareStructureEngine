/**
 * Step 1: Table Selection
 * Select which tables to merge into a shared table
 */

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, ChevronDown, Table, Columns } from 'lucide-react';
import apiClient from '@/services/api';
import { WizardData } from '../SharedTableWizard';

interface Step1Props {
  wizardData: WizardData;
  updateWizardData: (updates: Partial<WizardData>) => void;
  goToNextStep: () => void;
}

export default function Step1_TableSelection({ wizardData, updateWizardData, goToNextStep }: Step1Props) {
  const [selectedIds, setSelectedIds] = useState<number[]>(wizardData.selectedTables);
  const [expandedTables, setExpandedTables] = useState<Set<number>>(new Set());

  // Fetch all tables
  const { data: tables, isLoading } = useQuery({
    queryKey: ['tables'],
    queryFn: () => apiClient.getTableList()
  });

  const toggleTable = (tableId: number) => {
    setSelectedIds(prev => {
      if (prev.includes(tableId)) {
        return prev.filter(id => id !== tableId);
      } else {
        return [...prev, tableId];
      }
    });
  };

  const toggleExpanded = (tableId: number) => {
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
    if (selectedIds.length < 2) {
      alert('En az 2 tablo seçmelisiniz!');
      return;
    }

    const selectedTableDetails = tables?.filter((t: any) => selectedIds.includes(t.id)) || [];

    updateWizardData({
      selectedTables: selectedIds,
      tableDetails: selectedTableDetails
    });

    goToNextStep();
  };

  if (isLoading) {
    return <div className="text-center py-8">Tablolar yükleniyor...</div>;
  }

  const availableTables = tables?.filter((t: any) => t.display_location === 'page') || [];

  return (
    <div className="space-y-6">
      {/* Instructions */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h3 className="font-semibold text-blue-900 mb-2">📋 Adım 1: Tablo Seçimi</h3>
        <p className="text-blue-800 text-sm">
          Birleştirmek istediğiniz tabloları seçin. Seçilen tablolar aynı veritabanı tablosunu paylaşacak,
          ancak her sayfada farklı davranışlar sergileyebilecek.
        </p>
        <ul className="mt-2 text-sm text-blue-700 list-disc list-inside space-y-1">
          <li>En az 2 tablo seçmelisiniz</li>
          <li>Tabloları genişleterek kolonlarını görebilirsiniz</li>
          <li>Sonraki adımda kolon uyuşmazlıkları çözülecek</li>
        </ul>
      </div>

      {/* Table List */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-800">
            Mevcut Tablolar ({availableTables.length})
          </h3>
          <div className="text-sm text-gray-600">
            Seçili: <span className="font-semibold text-blue-600">{selectedIds.length}</span>
          </div>
        </div>

        <div className="border rounded-lg divide-y max-h-96 overflow-y-auto">
          {availableTables.map((table: any) => {
            const isSelected = selectedIds.includes(table.id);
            const isExpanded = expandedTables.has(table.id);

            return (
              <div key={table.id} className={`${isSelected ? 'bg-blue-50' : 'bg-white'}`}>
                {/* Table Row */}
                <div className="flex items-center p-4 hover:bg-gray-50">
                  {/* Checkbox */}
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleTable(table.id)}
                    className="w-5 h-5 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                  />

                  {/* Table Info */}
                  <div className="flex-1 ml-4">
                    <div className="flex items-center gap-2">
                      <Table className="w-5 h-5 text-gray-400" />
                      <span className="font-medium text-gray-800">{table.display_name}</span>
                      <span className="text-sm text-gray-500">({table.table_name})</span>
                    </div>
                    {table.description && (
                      <p className="text-sm text-gray-600 mt-1">{table.description}</p>
                    )}
                  </div>

                  {/* Expand Button */}
                  <button
                    onClick={() => toggleExpanded(table.id)}
                    className="p-2 hover:bg-gray-200 rounded-lg transition-colors"
                  >
                    {isExpanded ? (
                      <ChevronDown className="w-5 h-5 text-gray-600" />
                    ) : (
                      <ChevronRight className="w-5 h-5 text-gray-600" />
                    )}
                  </button>
                </div>

                {/* Columns (Expanded) */}
                {isExpanded && (
                  <div className="px-4 pb-4 bg-gray-50">
                    <div className="border-t pt-3">
                      <div className="flex items-center gap-2 mb-2">
                        <Columns className="w-4 h-4 text-gray-500" />
                        <span className="text-sm font-medium text-gray-700">
                          Kolonlar ({table.columns?.length || 0})
                        </span>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                        {table.columns?.map((col: any) => (
                          <div
                            key={col.id}
                            className="text-xs bg-white border rounded px-2 py-1 text-gray-700"
                          >
                            {col.display_name}
                            <span className="text-gray-400"> ({col.column_name})</span>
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
      </div>

      {/* Actions */}
      <div className="flex justify-end gap-3 pt-4 border-t">
        <button
          onClick={handleNext}
          disabled={selectedIds.length < 2}
          className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
        >
          İleri: Uyumluluk Analizi
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
