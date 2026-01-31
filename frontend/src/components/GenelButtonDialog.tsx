/**
 * Genel Button Dialog
 * Dynamic dialog for genel buttons with flexible field configuration
 */
import { useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { X, Loader2 } from 'lucide-react';
import { DynamicTable } from './DynamicTable';

interface DialogField {
  name: string;
  label: string;
  type: 'text' | 'email' | 'tel' | 'url' | 'number' | 'select' | 'select_str' | 'select_int' | 'checkbox' | 'date' | 'datetime' | 'datetime-local' | 'textarea' | 'file';
  required: boolean;
  placeholder?: string;
  defaultValue?: string;
  options?: string[];
  field_id?: number; // For PDF configuration lookup
}

interface GenelButtonDialogProps {
  isOpen: boolean;
  onClose: () => void;
  button: {
    id: number;
    button_name: string;
    display_text: string;
    dialog_id: string;
    dialog_title: string;
    dialog_columns?: string[]; // Legacy support
    dialog_config?: { fields: DialogField[] }; // New flexible format
  };
  tableName: string;
  initialData?: Record<string, any>; // Data from backend to pre-fill form
  rowId?: number; // Row ID for row button actions
  // Dialog filtering props
  dialogFilterEnabled?: boolean;
  dialogFilterColumn?: string;
  filterValue?: any;
  // Date-based filtering props
  dialogDateFilterEnabled?: boolean;
  dialogDateFilterColumn?: string;
  dateFilterValue?: any;
}

export default function GenelButtonDialog({
  isOpen,
  onClose,
  button,
  tableName,
  initialData,
  rowId,
  dialogFilterEnabled,
  dialogFilterColumn,
  filterValue,
  dialogDateFilterEnabled,
  dialogDateFilterColumn,
  dateFilterValue,
}: GenelButtonDialogProps) {
  const queryClient = useQueryClient();
  const [isLoading, setIsLoading] = useState(false);
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [fileData, setFileData] = useState<Record<string, File>>({});
  const [dialogMetadata, setDialogMetadata] = useState<any>(null);
  const [loadingDialog, setLoadingDialog] = useState(false);
  const [tableMetadata, setTableMetadata] = useState<any>(null);
  const [schema, setSchema] = useState<any>(null);
  const [dialogButtons, setDialogButtons] = useState<any[]>([]);

  // Fetch table schema for auto-timestamp columns
  useEffect(() => {
    if (isOpen && tableName) {
      const token = localStorage.getItem('access_token');
      fetch(`/api/metadata/tables/${tableName}/schema/`, {
        headers: { 'Authorization': `Bearer ${token}` },
      })
        .then(res => {
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}: ${res.statusText}`);
          }
          return res.json();
        })
        .then(data => setSchema(data))
        .catch(err => console.error('Schema fetch error:', err));
    }
  }, [isOpen, tableName]);

  // Fetch DialogMetadata by dialog_name
  useEffect(() => {
    if (isOpen && button.dialog_id && !button.dialog_config) {
      setLoadingDialog(true);
      const token = localStorage.getItem('access_token');

      // Fetch all dialogs and find by dialog_name
      fetch('/api/metadata/dialogs/', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      })
        .then(res => {
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}: ${res.statusText}`);
          }
          return res.json();
        })
        .then(data => {
          // Ensure data is an array before using find
          if (!Array.isArray(data)) {
            console.error('Expected array from dialogs API, got:', typeof data);
            setDialogMetadata(null);
            return;
          }

          // Find dialog by dialog_name (button.dialog_id contains dialog_name)
          const dialog = data.find((d: any) => d.dialog_name === button.dialog_id);
          if (dialog) {
            setDialogMetadata(dialog);
          } else {
            console.warn(`Dialog not found: ${button.dialog_id}`);
            setDialogMetadata(null);
          }
        })
        .catch(err => console.error('Failed to fetch dialog metadata:', err))
        .finally(() => setLoadingDialog(false));
    } else if (!isOpen) {
      // Reset when dialog closes
      setDialogMetadata(null);
      setTableMetadata(null);
    }
  }, [isOpen, button.dialog_id, button.dialog_config]);

  // Determine which config to use
  const fields = button.dialog_config?.fields ||
    // New FieldMetadata structure
    (dialogMetadata?.dialog_fields || []).map((field: any) => ({
      id: field.id, // IMPORTANT: Include ID for PDF upload functionality
      name: field.field_name,
      label: field.display_name,
      type: field.field_type,
      required: field.is_required,
      placeholder: field.placeholder,
      defaultValue: field.default_value,
      options: field.options?.map((opt: any) => opt.value || opt),
      field_source: 'custom_field',
      target_column: field.target_column,
      table: field.table,
    })) ||
    // Legacy fallback: old JSON fields structure
    dialogMetadata?.fields ||
    // Fallback to legacy dialog_columns
    (button.dialog_columns || []).map(col => ({
      name: col,
      label: col.replace(/_/g, ' ').toUpperCase(),
      type: 'text' as const,
      required: false,
    }));

  const dialogTitle = button.dialog_title || dialogMetadata?.title || 'Dialog';

  // Categorize fields by field_source
  let tableFields = fields?.filter((f: any) =>
    f.field_source === 'existing_column' || f.field_source === 'new_column'
  ) || [];
  const customFields = fields?.filter((f: any) =>
    f.field_source === 'custom_field' || !f.field_source
  ) || [];

  // If linked_table is used and tableMetadata is loaded, use its columns as tableFields
  if (dialogMetadata?.linked_table && tableMetadata?.columns && tableFields.length === 0) {
    tableFields = tableMetadata.columns.map((col: any) => ({
      name: col.column_name,
      label: col.display_name,
      type: col.input_type,
      required: col.is_required,
      field_source: 'existing_column',
    }));
  }

  const hasTableView = tableFields.length > 0 && (dialogMetadata?.table || dialogMetadata?.linked_table);
  const hasFormView = customFields.length > 0;

  // Debug logging
  console.log('🔍 Dialog Debug:', {
    dialogTitle,
    totalFields: fields?.length,
    tableFields: tableFields.length,
    customFields: customFields.length,
    hasTableView,
    hasFormView,
    tableId: dialogMetadata?.table,
    linkedTableId: dialogMetadata?.linked_table,
    linkedTableName: dialogMetadata?.linked_table_name,
    tableName: tableMetadata?.table_name,
    fields: fields,
  });

  // Fetch table metadata when dialog has table ID or linked_table
  useEffect(() => {
    if (isOpen && (dialogMetadata?.table || dialogMetadata?.linked_table_name)) {
      const token = localStorage.getItem('access_token');

      if (dialogMetadata?.linked_table_name) {
        // Fetch by linked table name directly
        fetch(`/api/metadata/tables/${dialogMetadata.linked_table_name}/`, {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        })
          .then(res => {
            if (!res.ok) {
              throw new Error(`HTTP ${res.status}: ${res.statusText}`);
            }
            return res.json();
          })
          .then(table => {
            setTableMetadata(table);
          })
          .catch(err => console.error('Failed to fetch linked table metadata:', err));
      } else if (dialogMetadata?.table) {
        // Fetch by table ID (legacy)
        fetch(`/api/metadata/tables/?display_location=all`, {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        })
          .then(res => {
            if (!res.ok) {
              throw new Error(`HTTP ${res.status}: ${res.statusText}`);
            }
            return res.json();
          })
          .then(tables => {
            if (!Array.isArray(tables)) {
              console.error('Expected array from tables API, got:', typeof tables);
              return;
            }
            const table = tables.find((t: any) => t.id === dialogMetadata.table);
            if (table) {
              setTableMetadata(table);
            }
          })
          .catch(err => console.error('Failed to fetch table metadata:', err));
      }
    }
  }, [isOpen, dialogMetadata?.table, dialogMetadata?.linked_table_name]);

  // Fetch dialog buttons from ButtonMetadata
  useEffect(() => {
    if (isOpen && dialogMetadata) {
      const token = localStorage.getItem('access_token');

      // Fetch both buttons and tables to get table names
      Promise.all([
        fetch('/api/metadata/buttons/', {
          headers: { 'Authorization': `Bearer ${token}` },
        }).then(res => {
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}: ${res.statusText}`);
          }
          return res.json();
        }),
        fetch('/api/metadata/tables/', {
          headers: { 'Authorization': `Bearer ${token}` },
        }).then(res => {
          if (!res.ok) {
            throw new Error(`HTTP ${res.status}: ${res.statusText}`);
          }
          return res.json();
        }),
      ])
        .then(([buttons, tables]) => {
          // Ensure both are arrays
          if (!Array.isArray(buttons) || !Array.isArray(tables)) {
            console.error('Expected arrays from API, got:', {
              buttons: typeof buttons,
              tables: typeof tables
            });
            setDialogButtons([]);
            return;
          }

          // Create a map of table ID to table name
          const tableMap = new Map(tables.map((t: any) => [t.id, t.table_name]));

          // Filter for dialog_button type by matching button_name pattern with dialog_name
          // Dialog buttons have table=NULL, so we use button_name pattern matching
          // Example: button "save_add_records_system_login_dialog" belongs to dialog "add_records_system_login_dialog"
          const dialogName = dialogMetadata.dialog_name;
          const filteredButtons = buttons
            .filter((btn: any) =>
              btn.button_type === 'dialog_button' &&
              btn.button_name.includes(dialogName)
            )
            .map((btn: any) => ({
              ...btn,
              table_name: tableMap.get(btn.table),
              data_table_name: btn.data_table ? tableMap.get(btn.data_table) : null,
            }))
            .sort((a: any, b: any) => (a.order || 0) - (b.order || 0));

          console.log('🔘 Dialog Buttons loaded:', {
            dialogName,
            totalButtons: buttons.length,
            filteredButtons: filteredButtons.length,
            buttons: filteredButtons
          });
          setDialogButtons(filteredButtons);
        })
        .catch(err => console.error('Failed to fetch dialog buttons:', err));
    } else if (!isOpen) {
      setDialogButtons([]);
    }
  }, [isOpen, dialogMetadata]);

  // Note: Table data is now fetched by DynamicTable component itself

  useEffect(() => {
    if (isOpen && fields && fields.length > 0) {
      // Initialize form data with default values
      const defaultData: Record<string, any> = {};
      fields.forEach((field: any) => {
        if (field.type === 'checkbox') {
          defaultData[field.name] = field.defaultValue === 'true' || false;
        } else {
          defaultData[field.name] = field.defaultValue || '';
        }
      });

      // Merge with initialData from backend (if provided)
      setFormData(prev => {
        const newData = { ...defaultData, ...initialData };
        // Only update if data actually changed
        if (JSON.stringify(prev) !== JSON.stringify(newData)) {
          return newData;
        }
        return prev;
      });
    } else if (!isOpen) {
      // Reset form data when dialog closes
      setFormData({});
      setDialogMetadata(null);
      setTableMetadata(null);
    }
  }, [isOpen, dialogMetadata, button.dialog_id]);

  const handleSubmit = async (e: React.FormEvent, clickedButton?: any) => {
    console.log('🚀 handleSubmit CALLED!', { clickedButton, formData, fields });
    e.preventDefault();
    setIsLoading(true);

    try {
      const token = localStorage.getItem('access_token');
      console.log('🔑 Token:', token ? 'Found' : 'Missing');

      // Extract column mappings from fields
      const columnMappings: Record<string, any> = {};
      console.log('📋 Extracting column mappings from fields:', fields?.length);
      if (fields) {
        fields.forEach((field: any) => {
          // Skip file input fields - they will be updated after PDF upload
          if (field.type === 'file' || field.field_type === 'file') {
            console.log(`⏭️ Skipping file field: ${field.name} (will be updated after PDF upload)`);
            return;
          }

          // Support both new FieldMetadata structure (target_column) and legacy structure (column_mapping)
          if (field.target_column && formData[field.name] !== undefined) {
            columnMappings[field.target_column] = formData[field.name];
          } else if (field.column_mapping && formData[field.name] !== undefined) {
            columnMappings[field.column_mapping.column_name] = formData[field.name];
          }
        });
      }

      // 📅 AUTO-TIMESTAMP: Add current timestamp for auto_timestamp columns
      if (schema?.columns) {
        const autoTimestampColumns = schema.columns.filter((col: any) => col.data_source === 'auto_timestamp');
        autoTimestampColumns.forEach((col: any) => {
          const format = col.timestamp_format || '%d/%m/%Y %H:%M:%S';
          const now = new Date();

          // Convert Python strftime format to JavaScript
          let formattedTime = format
            .replace('%d', String(now.getDate()).padStart(2, '0'))
            .replace('%m', String(now.getMonth() + 1).padStart(2, '0'))
            .replace('%Y', String(now.getFullYear()))
            .replace('%H', String(now.getHours()).padStart(2, '0'))
            .replace('%M', String(now.getMinutes()).padStart(2, '0'))
            .replace('%S', String(now.getSeconds()).padStart(2, '0'));

          columnMappings[col.column_name] = formattedTime;
          console.log(`✅ AUTO-TIMESTAMP: ${col.column_name} = ${formattedTime}`);
        });
      }

      const requestPayload = {
        action: rowId ? 'row' : 'genel',
        row_id: rowId || null,
        data: formData,
        column_mappings: columnMappings,
      };

      // Debug: Log what we're sending
      console.log('🔍 Dialog Submit Debug:', {
        tableName,
        buttonName: button.button_name,
        rowId,
        formData,
        columnMappings,
        payload: requestPayload,
      });

      // Call the button function with form data to save/create record
      // Use clickedButton if provided (dialog save button), otherwise use the button that opened the dialog
      const targetButton = clickedButton || button;
      const targetButtonName = clickedButton ? clickedButton.button_name : button.button_name;
      const targetTableName = clickedButton?.data_table_name || tableName;

      console.log('📤 Sending POST request:', {
        tableName: targetTableName,
        buttonName: targetButtonName,
        url: `/api/metadata/tables/${targetTableName}/button/${targetButtonName}/`
      });

      const response = await fetch(`/api/metadata/tables/${targetTableName}/button/${targetButtonName}/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(requestPayload),
      });

      const result = await response.json();

      console.log('✅ Backend Response:', result);

      if (!response.ok) {
        console.error('❌ Backend Error:', result);
        throw new Error(result.error || 'İşlem başarısız');
      }

      if (result.success) {
        // Get the newly created/updated row ID
        const newRowId = result.row_id || rowId;

        // Handle PDF file uploads if any
        if (Object.keys(fileData).length > 0 && fields) {
          console.log('📄 Uploading PDF files...', fileData);

          for (const [fieldName, file] of Object.entries(fileData)) {
            const field = fields.find((f: any) => f.name === fieldName || f.field_name === fieldName);

            if (field && field.id) {
              try {
                const uploadFormData = new FormData();
                uploadFormData.append('pdf_file', file);
                uploadFormData.append('field_id', field.id.toString());
                uploadFormData.append('table_name', tableName);
                uploadFormData.append('row_id', newRowId.toString());
                uploadFormData.append('form_values', JSON.stringify(formData));
                uploadFormData.append('button_id', button.id.toString()); // Send button ID to get data_table

                const uploadResponse = await fetch('/api/metadata/upload-pdf/', {
                  method: 'POST',
                  headers: {
                    Authorization: `Bearer ${token}`,
                  },
                  body: uploadFormData,
                });

                const uploadResult = await uploadResponse.json();
                console.log('✅ PDF upload result:', uploadResult);

                if (uploadResult.status !== 'success') {
                  console.warn('⚠️ PDF upload warning:', uploadResult.message);
                }
              } catch (uploadError) {
                console.error('❌ PDF upload error:', uploadError);
              }
            }
          }

          // Clear file data after upload
          setFileData({});
        }

        // Secondary actions (change_status, auto_trigger_timestamp) are already handled
        // by execute_button during INSERT/UPDATE, so we don't need to call action dispatcher
        // for dialog buttons. This prevents unnecessary API calls and errors.
        console.log('✅ Dialog button actions already applied during save (change_status, auto_trigger_timestamp)');

        // Invalidate table data to refresh the table
        await queryClient.invalidateQueries({ queryKey: ['table-data', tableName] });

        console.log('🔄 Table data invalidated, refetching...');

        // Show success message
        alert(result.message || '✅ İşlem başarıyla tamamlandı!');

        // Reset form data
        setFormData({});

        // Close dialog
        onClose();
      } else {
        alert('❌ ' + (result.error || 'İşlem başarısız'));
      }
    } catch (error) {
      console.error('❌ Dialog submit error:', error);
      console.error('❌ Error stack:', error instanceof Error ? error.stack : 'No stack');
      alert('Bir hata oluştu: ' + (error instanceof Error ? error.message : String(error)));
    } finally {
      console.log('🏁 handleSubmit FINISHED');
      setIsLoading(false);
    }
  };

  const renderField = (field: DialogField) => {
    const commonClasses = "w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500";

    switch (field.type) {
      case 'textarea':
        return (
          <textarea
            value={formData[field.name] || ''}
            onChange={(e) => setFormData({ ...formData, [field.name]: e.target.value })}
            className={commonClasses}
            placeholder={field.placeholder}
            required={field.required}
            rows={3}
          />
        );

      case 'select':
      case 'select_str':
        return (
          <select
            value={formData[field.name] || ''}
            onChange={(e) => setFormData({ ...formData, [field.name]: e.target.value })}
            className={commonClasses}
            required={field.required}
          >
            <option value="">Seçiniz...</option>
            {field.options?.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        );

      case 'select_int':
        return (
          <select
            value={formData[field.name] || ''}
            onChange={(e) => setFormData({ ...formData, [field.name]: parseInt(e.target.value, 10) })}
            className={commonClasses}
            required={field.required}
          >
            <option value="">Seçiniz...</option>
            {field.options?.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        );

      case 'checkbox':
        return (
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={!!formData[field.name]}
              onChange={(e) => setFormData({ ...formData, [field.name]: e.target.checked })}
              className="w-4 h-4 rounded"
            />
            <span className="text-sm text-gray-700">
              {field.placeholder || 'Aktif'}
            </span>
          </label>
        );

      case 'file':
        return (
          <input
            type="file"
            accept=".pdf"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                setFileData({ ...fileData, [field.name]: file });
                // Store filename in formData for display
                setFormData({ ...formData, [field.name]: file.name });
              }
            }}
            className={commonClasses}
            required={field.required}
          />
        );

      case 'date':
      case 'datetime':
      case 'datetime-local':
        // Map 'datetime' to 'datetime-local' for HTML input compatibility
        const inputType = field.type === 'datetime' ? 'datetime-local' : field.type;
        return (
          <input
            type={inputType}
            value={formData[field.name] || ''}
            onChange={(e) => setFormData({ ...formData, [field.name]: e.target.value })}
            className={commonClasses}
            placeholder={field.placeholder}
            required={field.required}
          />
        );

      default:
        return (
          <input
            type={field.type}
            value={formData[field.name] || ''}
            onChange={(e) => setFormData({ ...formData, [field.name]: e.target.value })}
            className={commonClasses}
            placeholder={field.placeholder}
            required={field.required}
          />
        );
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-lg shadow-xl max-w-6xl w-full mx-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Dialog Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <h3 className="text-xl font-bold text-gray-800">
            {dialogTitle}
          </h3>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Dialog Body */}
        <div className="p-6 space-y-4">
          {loadingDialog ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
              <span className="ml-3 text-gray-600">Dialog yükleniyor...</span>
            </div>
          ) : (
            <>
              {/* Table View - Using DynamicTable for full features */}
              {hasTableView && tableMetadata?.table_name && (
                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-gray-700 border-b pb-2">
                    📊 Tablo Verileri
                    {dialogFilterEnabled && dialogFilterColumn && filterValue && (
                      <span className="ml-2 text-xs text-blue-600 font-normal">
                        (Filtrelendi: {dialogFilterColumn} = {filterValue})
                      </span>
                    )}
                    {dialogDateFilterEnabled && dialogDateFilterColumn && dateFilterValue && (
                      <span className="ml-2 text-xs text-green-600 font-normal">
                        (Tarih: {dialogDateFilterColumn} = {String(dateFilterValue).split('T')[0].split(' ')[0]})
                      </span>
                    )}
                  </h4>
                  <div className="border rounded-lg overflow-hidden">
                    <DynamicTable
                      tableName={tableMetadata.table_name}
                      initialFilters={(() => {
                        const filters: Record<string, string> = {};
                        // Column filter
                        if (dialogFilterEnabled && dialogFilterColumn && filterValue) {
                          filters[dialogFilterColumn] = String(filterValue);
                        }
                        // Date filter - use special __date suffix for DATE() comparison
                        if (dialogDateFilterEnabled && dialogDateFilterColumn && dateFilterValue) {
                          // Extract date part from datetime string (handle various formats)
                          let dateStr = String(dateFilterValue);
                          // Handle ISO format (2024-01-15T10:30:00) or Turkish format (15/01/2024 10:30)
                          if (dateStr.includes('T')) {
                            dateStr = dateStr.split('T')[0]; // Get YYYY-MM-DD
                          } else if (dateStr.includes('/')) {
                            // Turkish format: DD/MM/YYYY HH:MM -> YYYY-MM-DD
                            const parts = dateStr.split(' ')[0].split('/');
                            if (parts.length === 3) {
                              dateStr = `${parts[2]}-${parts[1]}-${parts[0]}`;
                            }
                          } else if (dateStr.includes(' ')) {
                            dateStr = dateStr.split(' ')[0]; // Get date part before space
                          }
                          filters[`${dialogDateFilterColumn}__date`] = dateStr;
                        }
                        return Object.keys(filters).length > 0 ? filters : undefined;
                      })()}
                    />
                  </div>
                </div>
              )}

              {/* Form View */}
              {hasFormView && (
                <form onSubmit={(e) => {
                  // Find the save button to pass it to handleSubmit
                  // Look for button with "kaydet" or "save" in display_text, or the first dialog button
                  const saveButton = dialogButtons.find((btn: any) =>
                    btn.display_text?.toLowerCase().includes('kaydet') ||
                    btn.display_text?.toLowerCase().includes('save') ||
                    btn.function_name?.toLowerCase().includes('save')
                  ) || dialogButtons[0]; // Fallback to first button
                  console.log('💾 Save button found:', saveButton);
                  handleSubmit(e, saveButton);
                }} className="space-y-4">
                  <h4 className="text-sm font-semibold text-gray-700 border-b pb-2">
                    ✏️ Form Alanları
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {customFields.map((field: any) => (
                      <div
                        key={field.name}
                        className={field.type === 'textarea' ? 'md:col-span-2' : ''}
                      >
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          {field.label}
                          {field.required && <span className="text-red-500 ml-1">*</span>}
                        </label>
                        {renderField(field)}
                      </div>
                    ))}
                  </div>

                  {/* Form Actions - Dynamic Buttons from ButtonMetadata */}
                  <div className="flex items-center gap-3 pt-4 border-t">
                    {dialogButtons.length > 0 ? (
                      // Render dialog buttons from metadata
                      dialogButtons.map((btn: any) => {
                        // Map button_style to CSS classes
                        const styleClasses: Record<string, string> = {
                          primary: 'bg-blue-600 hover:bg-blue-700 text-white',
                          secondary: 'bg-gray-600 hover:bg-gray-700 text-white',
                          success: 'bg-green-600 hover:bg-green-700 text-white',
                          danger: 'bg-red-600 hover:bg-red-700 text-white',
                          warning: 'bg-yellow-600 hover:bg-yellow-700 text-white',
                          info: 'bg-cyan-600 hover:bg-cyan-700 text-white',
                        };
                        const buttonStyle = styleClasses[btn.button_style] || 'bg-gray-600 hover:bg-gray-700 text-white';

                        // Determine if this is a save/submit button
                        // Check: function_name contains "save", display_text contains "Kaydet", or first button
                        const isSystemSave =
                          btn.function_name?.toLowerCase().includes('save') ||
                          btn.display_text?.toLowerCase().includes('kaydet') ||
                          btn.display_text?.toLowerCase().includes('save') ||
                          (btn.button_type === 'dialog_button' && dialogButtons.indexOf(btn) === 0);

                        return (
                          <button
                            key={btn.id}
                            type={isSystemSave ? 'submit' : 'button'}
                            onClick={isSystemSave ? undefined : (e) => { e.preventDefault(); onClose(); }}
                            disabled={isLoading}
                            className={`flex-1 py-2 px-4 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 ${buttonStyle}`}
                          >
                            {isLoading && isSystemSave ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                İşleniyor...
                              </>
                            ) : (
                              btn.display_text
                            )}
                          </button>
                        );
                      })
                    ) : (
                      // Fallback to default buttons if no metadata found
                      <>
                        <button
                          type="submit"
                          disabled={isLoading}
                          className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                        >
                          {isLoading ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              İşleniyor...
                            </>
                          ) : (
                            'Kaydet'
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={onClose}
                          className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                        >
                          İptal
                        </button>
                      </>
                    )}
                  </div>
                </form>
              )}

              {/* No Fields */}
              {!hasTableView && !hasFormView && (
                <div className="text-center py-8 text-gray-500">
                  Bu dialog için alan tanımlanmamış
                </div>
              )}

              {/* Only close button if no form */}
              {hasTableView && !hasFormView && (
                <div className="flex justify-end pt-4 border-t">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-6 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                  >
                    Kapat
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
