/**
 * Dialog Field Builder
 * Visual editor for creating dialog fields with different input types
 */
import { useState } from 'react';
import { Plus, Trash2, GripVertical, ChevronDown, ChevronUp } from 'lucide-react';

export interface DialogField {
  name: string;
  label: string;
  type: 'text' | 'email' | 'tel' | 'url' | 'number' | 'select' | 'checkbox' | 'date' | 'datetime-local' | 'textarea';
  required: boolean;
  placeholder?: string;
  defaultValue?: string;
  options?: string[]; // For select type
}

interface DialogFieldBuilderProps {
  fields: DialogField[];
  onChange: (fields: DialogField[]) => void;
}

export default function DialogFieldBuilder({ fields, onChange }: DialogFieldBuilderProps) {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  const addField = () => {
    onChange([
      ...fields,
      {
        name: '',
        label: '',
        type: 'text',
        required: false,
      },
    ]);
    setExpandedIndex(fields.length);
  };

  const removeField = (index: number) => {
    onChange(fields.filter((_, i) => i !== index));
    if (expandedIndex === index) setExpandedIndex(null);
  };

  const updateField = (index: number, updates: Partial<DialogField>) => {
    const newFields = [...fields];
    newFields[index] = { ...newFields[index], ...updates };
    onChange(newFields);
  };

  const moveField = (index: number, direction: 'up' | 'down') => {
    if (
      (direction === 'up' && index === 0) ||
      (direction === 'down' && index === fields.length - 1)
    ) {
      return;
    }

    const newFields = [...fields];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    [newFields[index], newFields[targetIndex]] = [newFields[targetIndex], newFields[index]];
    onChange(newFields);
    setExpandedIndex(targetIndex);
  };

  const fieldTypes = [
    { value: 'text', label: 'Metin' },
    { value: 'email', label: 'Email' },
    { value: 'tel', label: 'Telefon' },
    { value: 'url', label: 'URL' },
    { value: 'number', label: 'Sayı' },
    { value: 'select', label: 'Seçim Listesi' },
    { value: 'checkbox', label: 'Checkbox' },
    { value: 'date', label: 'Tarih' },
    { value: 'datetime-local', label: 'Tarih & Saat' },
    { value: 'textarea', label: 'Çok Satırlı Metin' },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-gray-700">
          Dialog Alanları
        </label>
        <button
          type="button"
          onClick={addField}
          className="flex items-center gap-1 px-3 py-1 text-sm bg-blue-50 text-blue-600 rounded hover:bg-blue-100"
        >
          <Plus className="w-4 h-4" />
          Alan Ekle
        </button>
      </div>

      {fields.length === 0 ? (
        <div className="text-center py-8 border-2 border-dashed border-gray-300 rounded-lg">
          <p className="text-gray-500 text-sm">
            Henüz alan eklenmedi. "Alan Ekle" butonuna tıklayarak başlayın.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {fields.map((field, index) => (
            <div
              key={index}
              className="border rounded-lg overflow-hidden bg-white"
            >
              {/* Field Header */}
              <div className="flex items-center gap-2 p-3 bg-gray-50 border-b">
                <GripVertical className="w-4 h-4 text-gray-400 cursor-move" />
                <div className="flex-1">
                  <span className="font-medium text-sm">
                    {field.label || field.name || `Alan ${index + 1}`}
                  </span>
                  <span className="ml-2 text-xs text-gray-500">
                    ({fieldTypes.find((t) => t.value === field.type)?.label})
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveField(index, 'up')}
                    disabled={index === 0}
                    className="p-1 hover:bg-gray-200 rounded disabled:opacity-30"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveField(index, 'down')}
                    disabled={index === fields.length - 1}
                    className="p-1 hover:bg-gray-200 rounded disabled:opacity-30"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpandedIndex(expandedIndex === index ? null : index)}
                    className="p-1 hover:bg-gray-200 rounded"
                  >
                    {expandedIndex === index ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeField(index)}
                    className="p-1 hover:bg-red-100 rounded text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Field Details (Expanded) */}
              {expandedIndex === index && (
                <div className="p-3 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Alan Adı *
                      </label>
                      <input
                        type="text"
                        value={field.name}
                        onChange={(e) => updateField(index, { name: e.target.value })}
                        className="w-full px-2 py-1 text-sm border rounded"
                        placeholder="customer_name"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        Veritabanı alan adı (boşluksuz)
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Etiket *
                      </label>
                      <input
                        type="text"
                        value={field.label}
                        onChange={(e) => updateField(index, { label: e.target.value })}
                        className="w-full px-2 py-1 text-sm border rounded"
                        placeholder="Müşteri Adı"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        Kullanıcıya gösterilecek isim
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Tip *
                      </label>
                      <select
                        value={field.type}
                        onChange={(e) =>
                          updateField(index, {
                            type: e.target.value as DialogField['type'],
                          })
                        }
                        className="w-full px-2 py-1 text-sm border rounded"
                      >
                        {fieldTypes.map((type) => (
                          <option key={type.value} value={type.value}>
                            {type.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Placeholder
                      </label>
                      <input
                        type="text"
                        value={field.placeholder || ''}
                        onChange={(e) => updateField(index, { placeholder: e.target.value })}
                        className="w-full px-2 py-1 text-sm border rounded"
                        placeholder="Örnek: Ahmet Yılmaz"
                      />
                    </div>
                  </div>

                  {field.type === 'select' && (
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Seçenekler (her satıra bir)
                      </label>
                      <textarea
                        value={field.options?.join('\n') || ''}
                        onChange={(e) =>
                          updateField(index, {
                            options: e.target.value
                              .split('\n')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          })
                        }
                        rows={3}
                        className="w-full px-2 py-1 text-sm border rounded"
                        placeholder="Seçenek 1&#10;Seçenek 2&#10;Seçenek 3"
                      />
                    </div>
                  )}

                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={field.required}
                        onChange={(e) => updateField(index, { required: e.target.checked })}
                        className="rounded"
                      />
                      <span className="text-sm text-gray-700">Zorunlu Alan</span>
                    </label>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
