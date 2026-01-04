/**
 * Manual Match Modal - Create manual matches between records
 */
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from '../../api/axios';
import {
  X, Save, Search, Link2, AlertCircle, Target, CheckCircle2
} from 'lucide-react';

interface ManualMatchModalProps {
  onClose: () => void;
  onSave: () => void;
}

export default function ManualMatchModal({ onClose, onSave }: ManualMatchModalProps) {
  const queryClient = useQueryClient();
  const [selectedDialog, setSelectedDialog] = useState<number | null>(null);
  const [sourceRecordId, setSourceRecordId] = useState('');
  const [targetRecordId, setTargetRecordId] = useState('');
  const [sourcePreview, setSourcePreview] = useState<any>(null);
  const [targetPreview, setTargetPreview] = useState<any>(null);

  // Fetch dialogs with matching rules
  const { data: dialogs } = useQuery({
    queryKey: ['dialogs-with-matching'],
    queryFn: async () => {
      const response = await axios.get(`/metadata/dialogs/`);
      return response.data.filter((d: any) => d.matching_rules);
    },
  });

  // Get selected dialog details
  const selectedDialogData = dialogs?.find((d: any) => d.id === selectedDialog);
  const sourceTable = selectedDialogData?.matching_rules?.source_table;
  const targetTable = selectedDialogData?.matching_rules?.target_table;

  // Fetch source record preview
  const fetchSourcePreview = async () => {
    if (!sourceTable || !sourceRecordId) return;
    try {
      const response = await axios.get(
        `/data/${sourceTable}/${sourceRecordId}/`
      );
      setSourcePreview(response.data);
    } catch (error) {
      setSourcePreview(null);
      alert('Ana kayıt bulunamadı');
    }
  };

  // Fetch target record preview
  const fetchTargetPreview = async () => {
    if (!targetTable || !targetRecordId) return;
    try {
      const response = await axios.get(
        `/data/${targetTable}/${targetRecordId}/`
      );
      setTargetPreview(response.data);
    } catch (error) {
      setTargetPreview(null);
      alert('Detay kayıt bulunamadı');
    }
  };

  // Create manual match mutation
  const createMutation = useMutation({
    mutationFn: async () => {
      if (!selectedDialog || !sourceRecordId || !targetRecordId) {
        throw new Error('Tüm alanları doldurun');
      }

      const response = await axios.post(
        `/metadata/dialog-record-matches/create-manual/`,
        {
          dialog: selectedDialog,
          source_record_id: Number(sourceRecordId),
          target_record_id: Number(targetRecordId),
        }
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dialog-matches'] });
      queryClient.invalidateQueries({ queryKey: ['matching-stats'] });
      onSave();
    },
    onError: (error: any) => {
      alert(error.response?.data?.error || 'Manuel eşleştirme oluşturulamadı');
    },
  });

  const handleSave = () => {
    if (!selectedDialog) {
      alert('Lütfen bir dialog seçin');
      return;
    }
    if (!sourceRecordId || !targetRecordId) {
      alert('Lütfen kayıt ID\'lerini girin');
      return;
    }

    createMutation.mutate();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-purple-600 to-blue-600 text-white p-6 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold flex items-center gap-2">
              <Link2 className="w-6 h-6" />
              Manuel Eşleştirme Oluştur
            </h2>
            <p className="text-purple-100 mt-1">İki kaydı manuel olarak eşleştirin</p>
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
              onChange={(e) => {
                setSelectedDialog(Number(e.target.value));
                setSourcePreview(null);
                setTargetPreview(null);
                setSourceRecordId('');
                setTargetRecordId('');
              }}
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            >
              <option value="">Dialog seçin...</option>
              {dialogs?.map((dialog: any) => (
                <option key={dialog.id} value={dialog.id}>
                  {dialog.title} ({dialog.matching_rules?.source_table} → {dialog.matching_rules?.target_table})
                </option>
              ))}
            </select>
          </div>

          {selectedDialog && (
            <>
              {/* Table Info */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-center gap-2 text-blue-800 mb-2">
                  <Target className="w-4 h-4" />
                  <span className="font-semibold">Tablo Bilgileri</span>
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-blue-600 mb-1">Ana Kayıt Tablosu</p>
                    <p className="font-mono font-semibold text-blue-900">{sourceTable}</p>
                  </div>
                  <div>
                    <p className="text-blue-600 mb-1">Detay Kayıt Tablosu</p>
                    <p className="font-mono font-semibold text-blue-900">{targetTable}</p>
                  </div>
                </div>
              </div>

              {/* Source Record ID */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Ana Kayıt ID *
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={sourceRecordId}
                    onChange={(e) => {
                      setSourceRecordId(e.target.value);
                      setSourcePreview(null);
                    }}
                    placeholder="Kayıt ID'sini girin"
                    className="flex-1 p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  />
                  <button
                    onClick={fetchSourcePreview}
                    disabled={!sourceRecordId}
                    className="px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:opacity-50"
                  >
                    <Search className="w-4 h-4" />
                    Önizle
                  </button>
                </div>
              </div>

              {/* Source Preview */}
              {sourcePreview && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <div className="flex items-center gap-2 text-green-800 mb-3">
                    <CheckCircle2 className="w-4 h-4" />
                    <span className="font-semibold">Ana Kayıt Bulundu</span>
                  </div>
                  <div className="bg-white rounded border border-green-200 p-3 max-h-40 overflow-y-auto">
                    <pre className="text-xs text-gray-700 whitespace-pre-wrap font-mono">
                      {JSON.stringify(sourcePreview, null, 2)}
                    </pre>
                  </div>
                </div>
              )}

              {/* Target Record ID */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Detay Kayıt ID *
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={targetRecordId}
                    onChange={(e) => {
                      setTargetRecordId(e.target.value);
                      setTargetPreview(null);
                    }}
                    placeholder="Kayıt ID'sini girin"
                    className="flex-1 p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  />
                  <button
                    onClick={fetchTargetPreview}
                    disabled={!targetRecordId}
                    className="px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:opacity-50"
                  >
                    <Search className="w-4 h-4" />
                    Önizle
                  </button>
                </div>
              </div>

              {/* Target Preview */}
              {targetPreview && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <div className="flex items-center gap-2 text-green-800 mb-3">
                    <CheckCircle2 className="w-4 h-4" />
                    <span className="font-semibold">Detay Kayıt Bulundu</span>
                  </div>
                  <div className="bg-white rounded border border-green-200 p-3 max-h-40 overflow-y-auto">
                    <pre className="text-xs text-gray-700 whitespace-pre-wrap font-mono">
                      {JSON.stringify(targetPreview, null, 2)}
                    </pre>
                  </div>
                </div>
              )}

              {/* Warning */}
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 flex gap-3">
                <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-yellow-800">
                  <p className="font-semibold mb-1">Dikkat:</p>
                  <ul className="list-disc list-inside space-y-1">
                    <li>Manuel eşleştirme, mevcut otomatik eşleştirmelerin yerini alır</li>
                    <li>Manuel eşleştirmeler her zaman 100% skor alır ve "primary" olarak işaretlenir</li>
                    <li>Kayıtların doğru olduğundan emin olun</li>
                  </ul>
                </div>
              </div>
            </>
          )}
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
            disabled={createMutation.isPending || !selectedDialog || !sourceRecordId || !targetRecordId}
            className="px-6 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {createMutation.isPending ? 'Oluşturuluyor...' : 'Manuel Eşleştir'}
          </button>
        </div>
      </div>
    </div>
  );
}
