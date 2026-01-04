/**
 * SharedTableWizard - 4-Step Wizard for Merging Tables
 *
 * Step 1: Table Selection - Select tables to merge
 * Step 2: Compatibility Analysis - Resolve conflicts
 * Step 3: Behavior Configuration - Configure column behaviors per table
 * Step 4: Finalize - Review and create shared table
 */

import { useState } from 'react';
import { X, CheckCircle2 } from 'lucide-react';
import Step1_TableSelection from './wizard/Step1_TableSelection';
import Step2_CompatibilityResolver from './wizard/Step2_CompatibilityResolver';
import Step3_BehaviorConfigurator from './wizard/Step3_BehaviorConfigurator';
import Step4_Finalize from './wizard/Step4_Finalize';

interface SharedTableWizardProps {
  onClose: () => void;
  onSuccess?: () => void;
}

export interface WizardData {
  // Step 1
  selectedTables: number[];
  tableDetails: any[];

  // Step 2
  analysisResult: any | null;
  columnMappings: Record<string, string>;
  resolvedIssues: string[];

  // Step 3
  columnOverrides: Record<string, Record<string, any>>;
  tableConfigs: Record<string, any>;

  // Step 4
  groupName: string;
  sharedDbTableName: string;
  description: string;
  deleteExistingData: boolean;
}

export default function SharedTableWizard({ onClose, onSuccess }: SharedTableWizardProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [wizardData, setWizardData] = useState<WizardData>({
    selectedTables: [],
    tableDetails: [],
    analysisResult: null,
    columnMappings: {},
    resolvedIssues: [],
    columnOverrides: {},
    tableConfigs: {},
    groupName: '',
    sharedDbTableName: '',
    description: '',
    deleteExistingData: true
  });

  const steps = [
    { number: 1, title: 'Tablo Seçimi', description: 'Birleştirilecek tabloları seçin' },
    { number: 2, title: 'Uyumluluk Analizi', description: 'Çakışmaları çözün' },
    { number: 3, title: 'Davranış Ayarları', description: 'Tablo-özel ayarları yapın' },
    { number: 4, title: 'Tamamla', description: 'İnceleyip oluşturun' }
  ];

  const updateWizardData = (updates: Partial<WizardData>) => {
    setWizardData(prev => ({ ...prev, ...updates }));
  };

  const goToStep = (step: number) => {
    setCurrentStep(step);
  };

  const handleComplete = () => {
    if (onSuccess) {
      onSuccess();
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-6xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <div>
            <h2 className="text-2xl font-bold text-gray-800">Ortak Tablo Oluştur</h2>
            <p className="text-gray-600 mt-1">Birden fazla tabloyu tek bir veritabanı tablosunda birleştirin</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-6 h-6 text-gray-600" />
          </button>
        </div>

        {/* Progress Steps */}
        <div className="px-6 py-4 border-b bg-gray-50">
          <div className="flex items-center justify-between">
            {steps.map((step, index) => (
              <div key={step.number} className="flex items-center flex-1">
                {/* Step Circle */}
                <div className="flex flex-col items-center">
                  <div
                    className={`
                      w-10 h-10 rounded-full flex items-center justify-center font-semibold transition-colors
                      ${currentStep > step.number
                        ? 'bg-green-500 text-white'
                        : currentStep === step.number
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-300 text-gray-600'
                      }
                    `}
                  >
                    {currentStep > step.number ? (
                      <CheckCircle2 className="w-5 h-5" />
                    ) : (
                      step.number
                    )}
                  </div>
                  <div className="mt-2 text-center">
                    <p className={`text-sm font-medium ${currentStep === step.number ? 'text-blue-600' : 'text-gray-600'}`}>
                      {step.title}
                    </p>
                    <p className="text-xs text-gray-500">{step.description}</p>
                  </div>
                </div>

                {/* Connector Line */}
                {index < steps.length - 1 && (
                  <div className={`flex-1 h-1 mx-4 ${currentStep > step.number ? 'bg-green-500' : 'bg-gray-300'}`} />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Step Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {currentStep === 1 && (
            <Step1_TableSelection
              wizardData={wizardData}
              updateWizardData={updateWizardData}
              goToNextStep={() => goToStep(2)}
            />
          )}

          {currentStep === 2 && (
            <Step2_CompatibilityResolver
              wizardData={wizardData}
              updateWizardData={updateWizardData}
              goToNextStep={() => goToStep(3)}
              goToPrevStep={() => goToStep(1)}
            />
          )}

          {currentStep === 3 && (
            <Step3_BehaviorConfigurator
              wizardData={wizardData}
              updateWizardData={updateWizardData}
              goToNextStep={() => goToStep(4)}
              goToPrevStep={() => goToStep(2)}
            />
          )}

          {currentStep === 4 && (
            <Step4_Finalize
              wizardData={wizardData}
              updateWizardData={updateWizardData}
              goToPrevStep={() => goToStep(3)}
              onComplete={handleComplete}
            />
          )}
        </div>
      </div>
    </div>
  );
}
