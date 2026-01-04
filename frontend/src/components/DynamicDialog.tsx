/**
 * DynamicDialog Component
 * Self-configuring modal that renders different content based on metadata
 * - Table view
 * - Form view
 * - Plain text view
 */
import { useQuery } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Loader2, Plus, Trash2, Edit2 } from 'lucide-react';
import apiClient from '@/services/api';
import type { TableMetadata, ColumnMetadata } from '@/types';
import { cn } from '@/utils/cn';
import { useState } from 'react';

interface DynamicDialogProps {
  isOpen: boolean;
  onClose: () => void;
  tableName: string;
  rowId: number;
  mode?: 'view' | 'edit';
}

export function DynamicDialog({
  isOpen,
  onClose,
  tableName,
  rowId,
  mode = 'view',
}: DynamicDialogProps) {
  // Fetch row data
  const { data, isLoading, error } = useQuery({
    queryKey: ['row-data', tableName, rowId],
    queryFn: () => apiClient.getRowData(tableName, rowId),
    enabled: isOpen,
  });

  // Fetch row detail dialog configuration
  const { data: dialogConfig } = useQuery({
    queryKey: ['row-detail-dialog', tableName],
    queryFn: async () => {
      const response = await fetch(`/api/metadata/tables/${tableName}/row-detail-dialog/`);
      return response.json();
    },
    enabled: isOpen,
  });

  // Fetch linked table metadata if dialog has linked_table
  const { data: linkedTableMeta } = useQuery({
    queryKey: ['linked-table-meta', dialogConfig?.dialog?.linked_table_name],
    queryFn: async () => {
      if (!dialogConfig?.dialog?.linked_table_name) return null;
      const response = await fetch(`/api/metadata/tables/${dialogConfig.dialog.linked_table_name}/`);
      return response.json();
    },
    enabled: !!dialogConfig?.dialog?.linked_table_name,
  });

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 overflow-y-auto"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="bg-white rounded-xl max-w-3xl w-full max-h-[95vh] overflow-y-auto relative"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="sticky top-0 bg-white border-b px-6 py-4 flex items-center justify-between z-10">
              <h3 className="text-xl font-bold text-gray-900">
                {dialogConfig?.exists && dialogConfig.dialog?.title
                  ? dialogConfig.dialog.title
                  : (mode === 'edit' ? 'Kayıt Düzenle' : 'Kayıt Detayları')}
              </h3>
              <button
                onClick={onClose}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* Content */}
            <div className="p-6">
              {isLoading && (
                <div className="flex items-center justify-center h-64">
                  <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
                </div>
              )}

              {error && (
                <div className="flex items-center justify-center h-64 text-red-500">
                  Error loading data: {(error as any).message}
                </div>
              )}

              {data && mode === 'view' && (
                <>
                  <ViewMode
                    schema={data.schema}
                    data={data.data}
                    dialogConfig={dialogConfig}
                  />

                  {/* Dialog Table - Show if dialog has own_table_name or linked_table */}
                  {dialogConfig?.exists && (dialogConfig.dialog?.own_table_name || (dialogConfig.dialog?.linked_table && linkedTableMeta)) && (
                    <DialogTable
                      dialogTableName={
                        linkedTableMeta
                          ? linkedTableMeta.table_name
                          : dialogConfig.dialog.own_table_name
                      }
                      parentRowId={rowId}
                      dialogFields={
                        linkedTableMeta && linkedTableMeta.columns
                          ? linkedTableMeta.columns.map((col: ColumnMetadata) => ({
                              name: col.column_name,
                              label: col.display_name,
                              type: col.input_type,
                              required: col.is_required,
                              column_mapping: {
                                column_id: col.id,
                                column_name: col.column_name,
                                table_id: linkedTableMeta.id,
                              },
                            }))
                          : dialogConfig.dialog.fields
                      }
                    />
                  )}
                </>
              )}

              {data && mode === 'edit' && (
                <EditMode
                  schema={data.schema}
                  data={data.data}
                  dialogConfig={dialogConfig}
                  onSave={() => {
                    // TODO: Implement save
                    onClose();
                  }}
                />
              )}
            </div>

            {/* Footer */}
            {mode === 'edit' && (
              <div className="sticky bottom-0 bg-white border-t px-6 py-4 flex items-center justify-end gap-2">
                <button
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  İptal
                </button>
                <button className="px-4 py-2 text-sm font-medium text-white bg-blue-500 hover:bg-blue-600 rounded-lg transition-colors">
                  Kaydet
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function ViewMode({
  schema,
  data,
  dialogConfig,
}: {
  schema: TableMetadata;
  data: Record<string, any>;
  dialogConfig?: any;
}) {
  // If dialog config exists and has custom fields, use those
  let fieldsToShow: any[] = [];

  if (dialogConfig?.exists && dialogConfig.dialog?.fields?.length > 0) {
    // Use custom fields from dialog config
    fieldsToShow = dialogConfig.dialog.fields.map((field: any) => {
      // Find the corresponding column from schema
      const column = schema.columns.find((col) => col.column_name === field.name);
      return {
        ...field,
        column_name: field.name,
        display_name: field.label || field.name,
        column: column, // Keep reference to original column for formatting
      };
    });
  } else {
    // Fallback to default: show all visible columns
    fieldsToShow = schema.columns
      .filter((col) => col.is_visible_in_form)
      .sort((a, b) => a.order - b.order)
      .map((col) => ({
        column_name: col.column_name,
        display_name: col.display_name,
        column: col,
      }));
  }

  return (
    <div className="grid grid-cols-2 gap-4">
      {fieldsToShow.map((field, index) => (
        <div key={field.column_name || index} className="space-y-1">
          <label className="text-sm font-medium text-gray-700">
            {field.display_name}
          </label>
          <div className="text-sm text-gray-900 p-2 bg-gray-50 rounded border">
            {field.column
              ? formatValue(data[field.column_name], field.column)
              : data[field.column_name] || '-'}
          </div>
        </div>
      ))}
    </div>
  );
}

function EditMode({
  schema,
  data,
  dialogConfig,
  onSave,
}: {
  schema: TableMetadata;
  data: Record<string, any>;
  dialogConfig?: any;
  onSave: () => void;
}) {
  // If dialog config exists and has custom fields, use those
  let fieldsToShow: any[] = [];

  if (dialogConfig?.exists && dialogConfig.dialog?.fields?.length > 0) {
    // Use custom fields from dialog config
    fieldsToShow = dialogConfig.dialog.fields
      .map((field: any) => {
        const column = schema.columns.find((col) => col.column_name === field.name);
        return column;
      })
      .filter(Boolean); // Remove nulls
  } else {
    // Fallback to default: show all visible columns
    fieldsToShow = schema.columns
      .filter((col) => col.is_visible_in_form)
      .sort((a, b) => a.order - b.order);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}
      className="grid grid-cols-2 gap-4"
    >
      {fieldsToShow.map((column) => (
        <FormField
          key={column.id}
          column={column}
          value={data[column.column_name]}
        />
      ))}
    </form>
  );
}

function FormField({
  column,
  value,
}: {
  column: ColumnMetadata;
  value: any;
}) {
  const inputClasses = cn(
    'w-full px-3 py-2 border rounded-lg',
    'focus:outline-none focus:ring-2 focus:ring-blue-500',
    'transition-all'
  );

  // Handle auto-filled and external readonly fields
  const isAutoFilled = column.data_source === 'auto_func' || column.data_source === 'external_readonly';
  const isDynamicSelect = column.data_source === 'dynamic_select';

  const renderInput = () => {
    // Handle auto-filled or external readonly fields (show as disabled)
    if (isAutoFilled) {
      return (
        <div className="relative">
          <input
            type="text"
            value={value || ''}
            disabled
            className={cn(
              inputClasses,
              'bg-gray-100 text-gray-600 cursor-not-allowed'
            )}
          />
          <div className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-gray-500">
            {column.data_source === 'auto_func' ? '⚙️ Otomatik' : '🌐 Harici'}
          </div>
        </div>
      );
    }

    // Handle dynamic select fields (searchable dropdown)
    if (isDynamicSelect) {
      return (
        <select
          name={column.column_name}
          defaultValue={value || ''}
          required={column.is_required}
          className={inputClasses}
        >
          <option value="">Seçiniz...</option>
          {/* TODO: Load options from dynamic API */}
        </select>
      );
    }

    // Handle normal manual input fields
    switch (column.input_type) {
      case 'textarea':
        return (
          <textarea
            name={column.column_name}
            defaultValue={value || ''}
            required={column.is_required}
            maxLength={column.max_length}
            className={cn(inputClasses, 'min-h-[100px]')}
          />
        );

      case 'number':
        return (
          <input
            type="number"
            name={column.column_name}
            defaultValue={value || ''}
            required={column.is_required}
            min={column.min_value}
            max={column.max_value}
            className={inputClasses}
          />
        );

      case 'email':
        return (
          <input
            type="email"
            name={column.column_name}
            defaultValue={value || ''}
            required={column.is_required}
            className={inputClasses}
          />
        );

      case 'password':
        return (
          <input
            type="password"
            name={column.column_name}
            defaultValue={value || ''}
            required={column.is_required}
            className={inputClasses}
          />
        );

      case 'date':
        return (
          <input
            type="date"
            name={column.column_name}
            defaultValue={value || ''}
            required={column.is_required}
            className={inputClasses}
          />
        );

      case 'datetime':
        return (
          <input
            type="datetime-local"
            name={column.column_name}
            defaultValue={value || ''}
            required={column.is_required}
            className={inputClasses}
          />
        );

      case 'select':
        return (
          <select
            name={column.column_name}
            defaultValue={value || ''}
            required={column.is_required}
            className={inputClasses}
          >
            <option value="">Seçiniz...</option>
            {column.options?.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        );

      case 'checkbox':
        return (
          <input
            type="checkbox"
            name={column.column_name}
            defaultChecked={!!value}
            className="w-4 h-4 rounded border-gray-300"
          />
        );

      case 'file':
        return (
          <input
            type="file"
            name={column.column_name}
            className={inputClasses}
          />
        );

      default:
        return (
          <input
            type="text"
            name={column.column_name}
            defaultValue={value || ''}
            required={column.is_required}
            maxLength={column.max_length}
            pattern={column.validation_regex || undefined}
            className={inputClasses}
          />
        );
    }
  };

  return (
    <div className="space-y-1">
      <label className="text-sm font-medium text-gray-700">
        {column.display_name}
        {column.is_required && <span className="text-red-500 ml-1">*</span>}
      </label>
      {renderInput()}
    </div>
  );
}

function formatValue(value: any, column: ColumnMetadata): React.ReactNode {
  if (value === null || value === undefined) return '-';

  switch (column.data_type) {
    case 'date':
      return new Date(value).toLocaleDateString('tr-TR');
    case 'datetime':
      return new Date(value).toLocaleString('tr-TR');
    case 'boolean':
      return value ? 'Evet' : 'Hayır';
    case 'number':
      return Number(value).toLocaleString('tr-TR');
    default:
      return String(value);
  }
}

function DialogTable({
  dialogTableName,
  parentRowId,
  dialogFields,
}: {
  dialogTableName: string;
  parentRowId: number;
  dialogFields: any[];
}) {
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [newRowData, setNewRowData] = useState<Record<string, any>>({});
  const [isSaving, setIsSaving] = useState(false);

  // Fetch dialog table data
  const { data: tableData, isLoading, refetch } = useQuery({
    queryKey: ['dialog-table-data', dialogTableName, parentRowId],
    queryFn: async () => {
      const response = await fetch(
        `/api/metadata/dialog-table-data/?table_name=${dialogTableName}&parent_id=${parentRowId}`
      );
      if (!response.ok) throw new Error('Failed to load dialog table data');
      return response.json();
    },
  });

  // Save new row
  const handleSaveNewRow = async () => {
    setIsSaving(true);
    try {
      const response = await fetch('/api/metadata/dialogs/dialog-table-data/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          table_name: dialogTableName,
          parent_id: parentRowId,
          data: newRowData,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to save data');
      }

      // Success - refresh table and close form
      await refetch();
      setIsAddingNew(false);
      setNewRowData({});
      alert('✅ Kayıt başarıyla eklendi!');
    } catch (error) {
      console.error('Save error:', error);
      alert('❌ Kayıt eklenirken hata oluştu');
    } finally {
      setIsSaving(false);
    }
  };

  // Get columns for the dialog table (fields with field_source='new_column')
  const tableColumns = dialogFields.filter((f) => f.field_source === 'new_column');

  if (tableColumns.length === 0) {
    return null; // No dialog table columns
  }

  return (
    <div className="mt-8 border-t pt-6">
      <div className="flex items-center justify-between mb-4">
        <h4 className="text-lg font-semibold text-gray-900">
          📋 Dialog Verileri
        </h4>
        <button
          onClick={() => setIsAddingNew(true)}
          className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700"
        >
          <Plus size={16} />
          Yeni Ekle
        </button>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center h-32">
          <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse bg-white rounded-lg overflow-hidden">
            <thead className="bg-gray-50">
              <tr>
                {tableColumns.map((col) => (
                  <th
                    key={col.name}
                    className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider"
                  >
                    {col.label}
                  </th>
                ))}
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-700 uppercase tracking-wider">
                  İşlemler
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {tableData?.data?.length === 0 ? (
                <tr>
                  <td
                    colSpan={tableColumns.length + 1}
                    className="px-4 py-8 text-center text-gray-500"
                  >
                    Henüz veri eklenmedi
                  </td>
                </tr>
              ) : (
                tableData?.data?.map((row: any) => (
                  <tr key={row.id} className="hover:bg-gray-50">
                    {tableColumns.map((col) => (
                      <td key={col.name} className="px-4 py-3 text-sm text-gray-900">
                        {row[col.name] || '-'}
                      </td>
                    ))}
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button className="p-1 hover:bg-blue-50 rounded text-blue-600">
                          <Edit2 size={16} />
                        </button>
                        <button className="p-1 hover:bg-red-50 rounded text-red-600">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Add New Row Form */}
      {isAddingNew && (
        <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <h5 className="text-sm font-semibold text-gray-900 mb-3">Yeni Kayıt Ekle</h5>
          <div className="grid grid-cols-2 gap-3">
            {tableColumns.map((col) => (
              <div key={col.name}>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  {col.label}
                  {col.required && <span className="text-red-500 ml-1">*</span>}
                </label>
                <input
                  type={col.type || 'text'}
                  value={newRowData[col.name] || ''}
                  onChange={(e) => setNewRowData({
                    ...newRowData,
                    [col.name]: e.target.value
                  })}
                  className="w-full px-3 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder={col.placeholder}
                  required={col.required}
                />
              </div>
            ))}
          </div>
          <div className="flex items-center justify-end gap-2 mt-4">
            <button
              onClick={() => {
                setIsAddingNew(false);
                setNewRowData({});
              }}
              disabled={isSaving}
              className="px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100 rounded-lg disabled:opacity-50"
            >
              İptal
            </button>
            <button
              onClick={handleSaveNewRow}
              disabled={isSaving}
              className="px-3 py-1.5 text-sm text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-50 flex items-center gap-2"
            >
              {isSaving ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  Kaydediliyor...
                </>
              ) : (
                'Kaydet'
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default DynamicDialog;
