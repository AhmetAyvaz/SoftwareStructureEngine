/**
 * Step 4: Finalize
 * Review and create shared table
 */

import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ChevronLeft, CheckCircle, AlertTriangle } from 'lucide-react';
import apiClient from '@/services/api';
import { WizardData } from '../SharedTableWizard';

interface Step4Props {
  wizardData: WizardData;
  updateWizardData: (updates: Partial<WizardData>) => void;
  goToPrevStep: () => void;
  onComplete: () => void;
}

export default function Step4_Finalize({
  wizardData,
  updateWizardData,
  goToPrevStep,
  onComplete
}: Step4Props) {
  const [groupName, setGroupName] = useState(
    wizardData.groupName || `${wizardData.tableDetails[0]?.display_name} Ortak Grup`
  );
  const [sharedDbTableName, setSharedDbTableName] = useState(
    wizardData.sharedDbTableName || `ortak_${wizardData.tableDetails[0]?.table_name}`
  );
  const [description, setDescription] = useState(wizardData.description || '');
  const [deleteExistingData, setDeleteExistingData] = useState(true);

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.createSharedTable({
        group_name: groupName,
        shared_db_table_name: sharedDbTableName,
        table_ids: wizardData.selectedTables,
        column_mappings: wizardData.columnMappings,
        column_overrides: wizardData.columnOverrides,
        table_configs: wizardData.tableConfigs,
        delete_existing_data: deleteExistingData,
        description
      }),
    onSuccess: () => {
      alert('Ortak tablo başarıyla oluşturuldu!');
      onComplete();
    },
    onError: (error: any) => {
      alert(`Hata: ${error.response?.data?.message || 'Bilinmeyen hata'}`);
    }
  });

  const handleCreate = () => {
    if (!groupName || !sharedDbTableName) {
      alert('Lütfen tüm alanları doldurun!');
      return;
    }

    if (!confirm('Ortak tabloyu oluşturmak istiyor musunuz? Bu işlem geri alınamaz.')) {
      return;
    }

    createMutation.mutate();
  };

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="bg-green-50 border border-green-200 rounded-lg p-4">
        <h3 className="font-semibold text-green-900 mb-2 flex items-center gap-2">
          <CheckCircle className="w-5 h-5" />
          🎉 Adım 4: Son Kontrol ve Oluşturma
        </h3>
        <p className="text-green-800 text-sm">
          Ayarları gözden geçirin ve ortak tabloyu oluşturun.
        </p>
      </div>

      {/* Configuration */}
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Grup Adı <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            className="w-full border rounded-lg px-4 py-2"
            placeholder="Örn: Kayıt İşlemleri Ortak"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Veritabanı Tablo İsmi <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={sharedDbTableName}
            onChange={(e) => setSharedDbTableName(e.target.value)}
            className="w-full border rounded-lg px-4 py-2"
            placeholder="Örn: ortak_kayitlar"
          />
          <p className="text-xs text-gray-500 mt-1">
            Küçük harf, alt çizgi kullanın. Boşluk yok.
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Açıklama</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full border rounded-lg px-4 py-2"
            rows={3}
            placeholder="Ortak tablo hakkında açıklama..."
          />
        </div>

        {/* Warning */}
        <div className="bg-yellow-50 border border-yellow-300 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-yellow-600 mt-0.5" />
            <div className="flex-1">
              <h4 className="font-semibold text-yellow-900">Dikkat!</h4>
              <div className="mt-2 space-y-2">
                <label className="flex items-center gap-2 text-sm text-yellow-800">
                  <input
                    type="checkbox"
                    checked={deleteExistingData}
                    onChange={(e) => setDeleteExistingData(e.target.checked)}
                    className="rounded"
                  />
                  <span>Mevcut verileri sil (Önerilen)</span>
                </label>
                <p className="text-xs text-yellow-700">
                  {wizardData.selectedTables.length} tablodaki tüm veriler silinecek ve
                  ortak tablo oluşturulacak. Bu işlem geri alınamaz!
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Summary */}
        <div className="border rounded-lg p-4 bg-gray-50">
          <h4 className="font-semibold text-gray-800 mb-3">Özet</h4>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">Birleştirilecek Tablolar:</span>
              <span className="font-medium">{wizardData.selectedTables.length}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Çözülen Uyuşmazlıklar:</span>
              <span className="font-medium">{wizardData.resolvedIssues?.length || 0}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Özel Ayarlı Tablolar:</span>
              <span className="font-medium">{Object.keys(wizardData.tableConfigs).length}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex justify-between gap-3 pt-4 border-t">
        <button
          onClick={goToPrevStep}
          disabled={createMutation.isPending}
          className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors flex items-center gap-2 disabled:opacity-50"
        >
          <ChevronLeft className="w-5 h-5" />
          Geri
        </button>
        <button
          onClick={handleCreate}
          disabled={createMutation.isPending}
          className="px-8 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-semibold disabled:bg-gray-400"
        >
          {createMutation.isPending ? 'Oluşturuluyor...' : '✓ Ortak Tabloyu Oluştur'}
        </button>
      </div>
    </div>
  );
}
