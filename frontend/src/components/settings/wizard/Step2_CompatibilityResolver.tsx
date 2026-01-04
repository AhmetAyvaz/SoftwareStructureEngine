/**
 * Step 2: Compatibility Resolver
 * Analyze and resolve conflicts between selected tables
 */

import { useState, useEffect } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, AlertTriangle, CheckCircle, XCircle, Info, Plus } from 'lucide-react';
import apiClient from '@/services/api';
import { WizardData } from '../SharedTableWizard';

interface Step2Props {
  wizardData: WizardData;
  updateWizardData: (updates: Partial<WizardData>) => void;
  goToNextStep: () => void;
  goToPrevStep: () => void;
}

export default function Step2_CompatibilityResolver({
  wizardData,
  updateWizardData,
  goToNextStep,
  goToPrevStep
}: Step2Props) {
  const [analysis, setAnalysis] = useState<any>(wizardData.analysisResult);
  const [columnMappings, setColumnMappings] = useState<Record<string, string>>(wizardData.columnMappings);
  const [resolvedMismatches, setResolvedMismatches] = useState<Set<string>>(new Set());

  // Analyze compatibility
  const analyzeMutation = useMutation({
    mutationFn: () => apiClient.analyzeTableCompatibility(wizardData.selectedTables),
    onSuccess: (data) => {
      setAnalysis(data);
      updateWizardData({ analysisResult: data });
    }
  });

  // Add missing column to table
  const addColumnMutation = useMutation({
    mutationFn: async ({ tableId, columnData }: any) => {
      const response = await apiClient.post('/metadata/columns/', {
        table: tableId,
        column_name: columnData.column_name,
        display_name: columnData.column_name.charAt(0).toUpperCase() + columnData.column_name.slice(1),
        data_type: columnData.data_type,
        input_type: columnData.input_type,
        is_required: columnData.is_required,
        is_visible_in_table: true,
        is_visible_in_form: true,
        is_sortable: true,
        is_filterable: true,
        order: 999
      });
      return response.data;
    },
    onSuccess: (data, variables) => {
      // Mark as resolved
      setResolvedMismatches(prev => new Set([...prev, `${variables.tableId}-${variables.columnData.column_name}`]));
      // Re-analyze
      analyzeMutation.mutate();
    }
  });

  useEffect(() => {
    if (!analysis) {
      analyzeMutation.mutate();
    }
  }, []);

  const handleColumnMapping = (col1: string, col2: string) => {
    setColumnMappings(prev => ({ ...prev, [col1]: col2 }));
  };

  const handleNext = () => {
    if (analysis?.has_issues && Object.keys(columnMappings).length === 0) {
      if (!confirm('Bazı uyuşmazlıklar çözülmedi. Devam etmek istiyor musunuz?')) {
        return;
      }
    }

    updateWizardData({
      columnMappings,
      resolvedIssues: Object.keys(columnMappings)
    });
    goToNextStep();
  };

  if (analyzeMutation.isPending) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"></div>
        <p className="text-gray-600">Uyumluluk analizi yapılıyor...</p>
      </div>
    );
  }

  if (!analysis) {
    return <div className="text-center py-8 text-red-600">Analiz başarısız oldu.</div>;
  }

  const hasIssues = analysis.has_issues || false;
  const issueCount =
    (analysis.column_mismatches?.length || 0) +
    (analysis.similarity_suggestions?.length || 0) +
    (analysis.sorting_conflicts?.length || 0) +
    (analysis.integration_conflicts?.length || 0);

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className={`border rounded-lg p-4 ${hasIssues ? 'bg-yellow-50 border-yellow-300' : 'bg-green-50 border-green-300'}`}>
        <div className="flex items-center gap-3">
          {hasIssues ? (
            <AlertTriangle className="w-6 h-6 text-yellow-600" />
          ) : (
            <CheckCircle className="w-6 h-6 text-green-600" />
          )}
          <div>
            <h3 className="font-semibold text-gray-900">
              {hasIssues ? `${issueCount} Uyuşmazlık Tespit Edildi` : 'Tablolar Uyumlu!'}
            </h3>
            <p className="text-sm text-gray-700 mt-1">
              {analysis.tables_analyzed} tablo analiz edildi.
              {hasIssues ? ' Lütfen uyuşmazlıkları gözden geçirin.' : ' Bir sonraki adıma geçebilirsiniz.'}
            </p>
          </div>
        </div>
      </div>

      {/* Issues */}
      <div className="space-y-4">
        {/* Missing Columns */}
        {analysis.column_mismatches && analysis.column_mismatches.length > 0 && (
          <div className="border rounded-lg">
            <div className="bg-red-50 px-4 py-3 border-b">
              <h4 className="font-semibold text-red-900 flex items-center gap-2">
                <XCircle className="w-5 h-5" />
                Eksik Kolonlar ({analysis.column_mismatches.length})
              </h4>
            </div>
            <div className="p-4 space-y-3">
              {analysis.column_mismatches.map((mismatch: any, idx: number) => (
                <div key={idx} className="bg-white border rounded p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <p className="font-medium text-gray-800">
                        Kolon: <span className="text-blue-600">{mismatch.column_name}</span>
                      </p>
                      <p className="text-sm text-gray-600 mt-1">
                        Eksik olduğu tablolar: {mismatch.missing_in?.map((t: any) => t.display_name).join(', ')}
                      </p>
                      <div className="mt-2 text-xs bg-blue-50 p-2 rounded">
                        <strong>Tip:</strong> {mismatch.column_details?.data_type} |
                        <strong> Zorunlu:</strong> {mismatch.column_details?.is_required ? 'Evet' : 'Hayır'}
                      </div>
                    </div>
                    <div className="flex flex-col gap-2">
                      {mismatch.missing_in?.map((table: any) => {
                        const isResolved = resolvedMismatches.has(`${table.id}-${mismatch.column_name}`);
                        return (
                          <button
                            key={table.id}
                            onClick={() => addColumnMutation.mutate({
                              tableId: table.id,
                              columnData: {
                                column_name: mismatch.column_name,
                                data_type: mismatch.column_details?.data_type,
                                input_type: mismatch.column_details?.input_type,
                                is_required: mismatch.column_details?.is_required
                              }
                            })}
                            disabled={isResolved || addColumnMutation.isPending}
                            className={`px-3 py-1 text-sm rounded transition-colors flex items-center gap-1 ${
                              isResolved
                                ? 'bg-green-100 text-green-700 cursor-not-allowed'
                                : 'bg-blue-600 text-white hover:bg-blue-700'
                            }`}
                          >
                            {isResolved ? (
                              <>
                                <CheckCircle className="w-4 h-4" />
                                Eklendi
                              </>
                            ) : (
                              <>
                                <Plus className="w-4 h-4" />
                                {table.display_name.substring(0, 15)}...
                              </>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Similar Column Names */}
        {analysis.similarity_suggestions && analysis.similarity_suggestions.length > 0 && (
          <div className="border rounded-lg">
            <div className="bg-yellow-50 px-4 py-3 border-b">
              <h4 className="font-semibold text-yellow-900 flex items-center gap-2">
                <Info className="w-5 h-5" />
                Benzer Kolon İsimleri ({analysis.similarity_suggestions.length})
              </h4>
            </div>
            <div className="p-4 space-y-3">
              {analysis.similarity_suggestions.map((suggestion: any, idx: number) => (
                <div key={idx} className="bg-white border rounded p-3">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <p className="text-sm">
                        <span className="font-medium text-gray-800">{suggestion.column1}</span>
                        {' ↔ '}
                        <span className="font-medium text-gray-800">{suggestion.column2}</span>
                        <span className="ml-2 text-xs bg-yellow-100 px-2 py-1 rounded">
                          %{suggestion.similarity} benzerlik
                        </span>
                      </p>
                      <p className="text-xs text-gray-600 mt-1">{suggestion.message}</p>
                    </div>
                    <button
                      onClick={() => handleColumnMapping(suggestion.column1, suggestion.column2)}
                      className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
                    >
                      {columnMappings[suggestion.column1] ? 'Eşleştirildi ✓' : 'Eşleştir'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Sorting Conflicts */}
        {analysis.sorting_conflicts && analysis.sorting_conflicts.length > 0 && (
          <div className="border rounded-lg">
            <div className="bg-blue-50 px-4 py-3 border-b">
              <h4 className="font-semibold text-blue-900 flex items-center gap-2">
                <Info className="w-5 h-5" />
                Sıralama Farklılıkları
              </h4>
            </div>
            <div className="p-4">
              <p className="text-sm text-gray-700 mb-2">
                Tablolar farklı sıralama ayarlarına sahip. Bir sonraki adımda her tablo için ayrı ayrı ayarlayabilirsiniz.
              </p>
            </div>
          </div>
        )}

        {/* Integration Conflicts */}
        {analysis.integration_conflicts && analysis.integration_conflicts.length > 0 && (
          <div className="border rounded-lg">
            <div className="bg-orange-50 px-4 py-3 border-b">
              <h4 className="font-semibold text-orange-900 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                Entegrasyon Çakışmaları
              </h4>
            </div>
            <div className="p-4 space-y-2">
              {analysis.integration_conflicts.map((conflict: any, idx: number) => (
                <div key={idx} className="text-sm text-gray-700">
                  <strong>{conflict.column_field}:</strong> {conflict.message}
                </div>
              ))}
            </div>
          </div>
        )}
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
          İleri: Davranış Ayarları
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
