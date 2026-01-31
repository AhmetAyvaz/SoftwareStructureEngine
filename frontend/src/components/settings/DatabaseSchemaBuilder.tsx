/**
 * Database Schema Builder
 * Create tables and columns in actual database + metadata in one go
 */
import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Plus, Trash2, Database, Table2, Loader2 } from 'lucide-react';
import { cn } from '@/utils/cn';
import apiClient from '@/services/api';
import IconPicker from '@/components/IconPicker';

interface StatusOption {
  label: string;
  color: string;
  blink: boolean;
}

interface CalculationFormulaItem {
  column: string;
  operator?: string;
}

interface ColumnDefinition {
  column_name: string;
  display_name: string;
  data_type: 'string' | 'number' | 'boolean' | 'date' | 'datetime' | 'email' | 'phone' | 'url';
  input_type: 'text' | 'number' | 'email' | 'password' | 'textarea' | 'select' | 'checkbox' | 'date' | 'datetime';
  is_visible_in_table: boolean;
  is_visible_in_form: boolean;
  is_required: boolean;
  is_sortable: boolean;
  is_filterable: boolean;
  max_length?: number;
  default_value?: string;
  options?: Array<{ value: string; label: string }>;
  // Dropdown/Status fields
  is_dropdown?: boolean;
  dropdown_options?: string;
  is_status_column?: boolean;
  status_options?: StatusOption[];
  // Calculation Column fields
  is_calculation_column?: boolean;
  calculation_formula?: CalculationFormulaItem[];
}

interface TableDefinition {
  table_name: string;
  display_name: string;
  database_alias: string;
  icon?: string;
  description?: string;
  default_page_size: number;
  default_sort_column: string;
  default_sort_order: 'asc' | 'desc';
  allow_export_pdf: boolean;
  allow_export_excel: boolean;
  display_location: 'page' | 'dialog_only';
  display_days_limit?: number;
  // Parent/Child Configuration
  is_parent?: boolean;
  is_child?: boolean;
  parent_table?: string;  // table_name of parent
  parent_visibility?: 'sidebar' | 'hidden' | 'both';
  columns: ColumnDefinition[];
}

const DATA_TYPE_SQL_MAP = {
  string: 'TEXT',
  number: 'INTEGER',
  boolean: 'BOOLEAN',
  date: 'DATE',
  datetime: 'TIMESTAMP',
  email: 'TEXT',
  phone: 'TEXT',
  url: 'TEXT',
};

interface DatabaseSchemaBuilderProps {
  onClose?: () => void;
  tableId?: number;
  forceDisplayLocation?: 'page' | 'dialog_only';
}

export default function DatabaseSchemaBuilder({ onClose, tableId, forceDisplayLocation }: DatabaseSchemaBuilderProps = {}) {
  const queryClient = useQueryClient();
  const [step, setStep] = useState<'table' | 'columns'>('table');

  const [tableInfo, setTableInfo] = useState<Partial<TableDefinition>>({
    table_name: '',
    display_name: '',
    database_alias: 'default',
    icon: '📋',
    description: '',
    default_page_size: 25,
    default_sort_column: 'id',
    default_sort_order: 'desc',
    allow_export_pdf: true,
    allow_export_excel: true,
    display_location: forceDisplayLocation || 'page',
    display_days_limit: undefined,
    // Parent/Child defaults
    is_parent: false,
    is_child: false,
    parent_table: undefined,
    parent_visibility: 'sidebar',
    columns: [],
  });

  const [warnings, setWarnings] = useState<string[]>([]);
  const [autoFillEnabled, setAutoFillEnabled] = useState(true);

  // Parent/Child table management
  const [tableType, setTableType] = useState<'independent' | 'parent' | 'child'>('independent');
  const [parentTables, setParentTables] = useState<any[]>([]);


  const [currentColumn, setCurrentColumn] = useState<ColumnDefinition>({
    column_name: '',
    display_name: '',
    data_type: 'string',
    input_type: 'text',
    is_visible_in_table: true,
    is_visible_in_form: true,
    is_required: false,
    is_sortable: true,
    is_filterable: true,
  });

  const createTableMutation = useMutation({
    mutationFn: async (data: TableDefinition) => {
      // Call backend endpoint to create table + metadata
      return apiClient.createTableWithMetadata(data);
    },
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['tables'] });

      // Reset form
      setTableInfo({
        table_name: '',
        display_name: '',
        database_alias: 'default',
        icon: '📋',
        description: '',
        default_page_size: 25,
        default_sort_column: 'id',
        default_sort_order: 'desc',
        allow_export_pdf: true,
        allow_export_excel: true,
        display_location: 'page',
        columns: [],
      });
      setStep('table');
      setWarnings([]);

      // If onClose is provided, close the form (used in Tablolar tab)
      // Otherwise redirect to the new table (used in Tablo Oluştur tab)
      if (onClose) {
        alert('✅ Tablo başarıyla oluşturuldu!');
        onClose();
      } else {
        const tableName = response.table_name || tableInfo.table_name;
        setTimeout(() => {
          window.location.href = `/table/${tableName}`;
        }, 1500);
      }
    },
  });

  const updateTableMutation = useMutation({
    mutationFn: async (data: any) => {
      if (!tableId) throw new Error('Table ID required for update');
      // Extract parent_table ID if it's a string (table_name)
      const updateData = { ...data };
      if (updateData.parent_table && typeof updateData.parent_table === 'string') {
        // Find parent table ID from parentTables
        const parent = parentTables.find(t => t.table_name === updateData.parent_table);
        updateData.parent_table = parent?.id;
      }
      return apiClient.updateTableMetadata(tableId, updateData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tables'] });
      alert('✅ Tablo başarıyla güncellendi!');
      if (onClose) {
        onClose();
      }
    },
    onError: (error: any) => {
      console.error('Update error:', error);
      alert(`❌ Güncelleme hatası: ${error.response?.data?.detail || error.message}`);
    },
  });

  // Fetch parent tables on mount
  useEffect(() => {
    const fetchTables = async () => {
      try {
        const response = await fetch('/api/metadata/tables/?display_location=all');
        const data = await response.json();

        // Filter ONLY parent tables (is_parent=true)
        const parents = data.filter((table: any) => table.is_parent === true);
        setParentTables(parents);
      } catch (error) {
        console.error('Failed to fetch tables:', error);
      }
    };
    fetchTables();
  }, []);

  // Update tableInfo when tableType changes
  useEffect(() => {
    setTableInfo(prev => ({
      ...prev,
      is_parent: tableType === 'parent',
      is_child: tableType === 'child',
      parent_table: tableType === 'child' ? prev.parent_table : undefined,
      parent_visibility: tableType === 'parent' ? (prev.parent_visibility || 'sidebar') : undefined,
    }));
  }, [tableType]);

  // Ensure display_location is always set to forceDisplayLocation when provided
  useEffect(() => {
    if (forceDisplayLocation && tableInfo.display_location !== forceDisplayLocation) {
      setTableInfo(prev => ({
        ...prev,
        display_location: forceDisplayLocation
      }));
    }
  }, [forceDisplayLocation]);

  // Fetch existing table data when editing
  useEffect(() => {
    if (tableId) {
      const fetchTableData = async () => {
        try {
          const token = localStorage.getItem('access_token');

          // Fetch table data and all tables in parallel to resolve parent_table ID
          const [tableResponse, allTablesResponse] = await Promise.all([
            fetch(`/api/metadata/tables/${tableId}/`, {
              headers: { 'Authorization': `Bearer ${token}` },
            }),
            fetch('/api/metadata/tables/?display_location=all', {
              headers: { 'Authorization': `Bearer ${token}` },
            }),
          ]);

          const data = await tableResponse.json();
          const allTables = await allTablesResponse.json();

          // Update parentTables list
          const parents = Array.isArray(allTables) ? allTables.filter((t: any) => t.is_parent === true) : [];
          setParentTables(parents);

          // Resolve parent_table ID to table_name
          let parentTableName = undefined;
          if (data.parent_table) {
            if (typeof data.parent_table === 'number') {
              // parent_table is an ID, find the table_name
              const parentObj = parents.find((t: any) => t.id === data.parent_table);
              parentTableName = parentObj?.table_name;
            } else if (typeof data.parent_table === 'object' && data.parent_table?.table_name) {
              parentTableName = data.parent_table.table_name;
            } else {
              parentTableName = data.parent_table;
            }
          }

          // Populate tableInfo with existing data
          setTableInfo({
            table_name: data.table_name || '',
            display_name: data.display_name || '',
            database_alias: data.database_alias || 'default',
            icon: data.icon || '📋',
            description: data.description || '',
            default_page_size: data.default_page_size || 25,
            default_sort_column: data.default_sort_column || 'id',
            default_sort_order: data.default_sort_order || 'desc',
            allow_export_pdf: data.allow_export_pdf !== false,
            allow_export_excel: data.allow_export_excel !== false,
            display_location: forceDisplayLocation || data.display_location || 'page',
            display_days_limit: data.display_days_limit ?? undefined,
            is_parent: data.is_parent || false,
            is_child: data.is_child || false,
            parent_table: parentTableName,
            parent_visibility: data.parent_visibility || 'sidebar',
            columns: data.columns || [],
          });

          // Set tableType based on loaded data
          if (data.is_child) {
            setTableType('child');
          } else if (data.is_parent) {
            setTableType('parent');
          } else {
            setTableType('independent');
          }

          // Move to columns step if table has columns
          if (data.columns && data.columns.length > 0) {
            setStep('columns');
          }
        } catch (error) {
          console.error('Failed to fetch table:', error);
          alert('Tablo yüklenirken hata oluştu');
        }
      };
      fetchTableData();
    }
  }, [tableId, forceDisplayLocation]);

  // Helper: Auto-generate table_name from display_name
  const autoGenerateTableName = (displayName: string) => {
    if (!autoFillEnabled) return;
    const tableName = displayName
      .toLowerCase()
      .replace(/ş/g, 's')
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c')
      .replace(/ı/g, 'i')
      .replace(/[^a-z0-9]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');
    setTableInfo((prev) => ({ ...prev, table_name: tableName }));
  };

  // Helper: Auto-generate column_name from display_name
  const autoGenerateColumnName = (displayName: string) => {
    if (!autoFillEnabled) return;
    const columnName = displayName
      .toLowerCase()
      .replace(/ş/g, 's')
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c')
      .replace(/ı/g, 'i')
      .replace(/[^a-z0-9]/g, '_')
      .replace(/_+/g, '_')
      .replace(/^_|_$/g, '');
    setCurrentColumn((prev) => ({ ...prev, column_name: columnName }));
  };

  // Validation
  const validateForm = (): string[] => {
    const warnings: string[] = [];

    // Table name validations
    if (tableInfo.table_name && /[A-Z]/.test(tableInfo.table_name)) {
      warnings.push('⚠️ Tablo adı büyük harf içeriyor (otomatik küçük harfe çevrilecek)');
    }
    if (tableInfo.table_name && /[ğüşıöçĞÜŞİÖÇ]/.test(tableInfo.table_name)) {
      warnings.push('⚠️ Tablo adı Türkçe karakter içeriyor (otomatik değiştirilecek)');
    }
    if (tableInfo.table_name && tableInfo.table_name.length > 50) {
      warnings.push('❌ Tablo adı çok uzun (max 50 karakter)');
    }

    // Parent/Child validations
    if (tableInfo.is_child && !tableInfo.parent_table) {
      warnings.push('❌ Child tablo için parent tablo seçmelisiniz');
    }

    // Column checks
    // Child tables don't need columns (they inherit from parent)
    if (tableInfo.is_child) {
      // Child tables inherit columns, no validation needed
      return warnings;
    }

    // Check if at least one column exists
    const hasColumns = tableInfo.columns && tableInfo.columns.length > 0;
    if (!hasColumns) {
      warnings.push('❌ En az 1 kolon eklemelisiniz');
    }

    // Check visible columns
    const visibleColumns = tableInfo.columns?.filter(c => c.is_visible_in_table) || [];
    if (visibleColumns.length === 0 && hasColumns) {
      warnings.push('⚠️ Hiçbir kolon tabloda görünür değil - tablo boş görünecek');
    }

    return warnings;
  };

  const addColumn = () => {
    if (!currentColumn.column_name || !currentColumn.display_name) {
      alert('Kolon adı ve görünen isim gerekli!');
      return;
    }

    // Check duplicate
    const isDuplicate = tableInfo.columns?.some(
      (col) => col.column_name === currentColumn.column_name
    );
    if (isDuplicate) {
      alert(`"${currentColumn.column_name}" isimli kolon zaten var!`);
      return;
    }

    setTableInfo((prev) => ({
      ...prev,
      columns: [...(prev.columns || []), currentColumn],
    }));

    // Reset current column
    setCurrentColumn({
      column_name: '',
      display_name: '',
      data_type: 'string',
      input_type: 'text',
      is_visible_in_table: true,
      is_visible_in_form: true,
      is_required: false,
      is_sortable: true,
      is_filterable: true,
    });
  };

  const removeColumn = (index: number) => {
    setTableInfo((prev) => ({
      ...prev,
      columns: prev.columns?.filter((_, i) => i !== index) || [],
    }));
  };

  const handleSubmit = () => {
    // Validate
    const validationWarnings = validateForm();
    const errors = validationWarnings.filter((w) => w.startsWith('❌'));

    if (errors.length > 0) {
      alert(errors.join('\n'));
      return;
    }

    // Confirm if there are warnings
    if (validationWarnings.length > 0) {
      const confirmed = window.confirm(
        'Uyarılar var:\n\n' + validationWarnings.join('\n') + '\n\nDevam edilsin mi?'
      );
      if (!confirmed) return;
    }

    // Prepare payload
    const payload: any = { ...tableInfo };

    // Ensure display_days_limit is sent as null (not undefined) to clear it
    payload.display_days_limit = tableInfo.display_days_limit ?? null;

    // Include parent/child fields
    payload.is_parent = tableInfo.is_parent || false;
    payload.is_child = tableInfo.is_child || false;
    if (tableInfo.is_child && tableInfo.parent_table) {
      payload.parent_table = tableInfo.parent_table;
    }
    if (tableInfo.is_parent && tableInfo.parent_visibility) {
      payload.parent_visibility = tableInfo.parent_visibility;
    }

    // Use update mutation if editing, create mutation if creating new
    if (tableId) {
      updateTableMutation.mutate(payload);
    } else {
      createTableMutation.mutate(payload as TableDefinition);
    }
  };

  const getSQLPreview = () => {
    // Child tables don't have physical tables
    if (tableInfo.is_child) {
      return `-- Child tablo: Fiziksel tablo oluşturulmayacak
-- Parent tablo (${tableInfo.parent_table}) kullanılacak`;
    }

    if (!tableInfo.table_name || !tableInfo.columns || tableInfo.columns.length === 0) {
      return '';
    }

    const columnDefs = tableInfo.columns.map((col) => {
      const sqlType = DATA_TYPE_SQL_MAP[col.data_type];
      const notNull = col.is_required ? ' NOT NULL' : '';
      const defaultVal = col.default_value ? ` DEFAULT '${col.default_value}'` : '';
      return `  ${col.column_name} ${sqlType}${notNull}${defaultVal}`;
    });

    return `CREATE TABLE ${tableInfo.table_name} (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
${columnDefs.join(',\n')},
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);`;
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Database className="w-8 h-8 text-blue-600" />
        <div>
          <h2 className="text-2xl font-bold">Yeni Sayfa Oluştur</h2>
          <p className="text-sm text-gray-600">
            Tek adımda hem veritabanı hem de sayfa oluşturun
          </p>
        </div>
      </div>

      {/* Step Indicator */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => setStep('table')}
          className={cn(
            'flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors',
            step === 'table'
              ? 'bg-blue-500 text-white'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          )}
        >
          <Table2 className="w-4 h-4" />
          1. Sayfa Bilgileri
        </button>
        <div className="flex-1 h-0.5 bg-gray-200" />
        <button
          onClick={() => setStep('columns')}
          className={cn(
            'flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors',
            step === 'columns'
              ? 'bg-blue-500 text-white'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
          )}
        >
          <Plus className="w-4 h-4" />
          2. Kolonlar
        </button>
      </div>

      {/* Table Info Step */}
      {step === 'table' && (
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="bg-white p-6 rounded-lg border space-y-4"
        >
          <h3 className="text-lg font-semibold">Tablo Bilgileri</h3>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">
                Tablo Adı (Database) *
              </label>
              <input
                type="text"
                value={tableInfo.table_name}
                onChange={(e) =>
                  setTableInfo({ ...tableInfo, table_name: e.target.value.toLowerCase() })
                }
                placeholder="ornek: customers, invoices"
                className="w-full px-3 py-2 border rounded-lg"
              />
              <p className="text-xs text-gray-500 mt-1">
                Küçük harf, alt çizgi kullanın
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Görünen İsim *
              </label>
              <input
                type="text"
                value={tableInfo.display_name}
                onChange={(e) => {
                  setTableInfo({ ...tableInfo, display_name: e.target.value });
                  autoGenerateTableName(e.target.value);
                }}
                placeholder="örnek: Müşteriler, Faturalar"
                className="w-full px-3 py-2 border rounded-lg"
              />
              <p className="text-xs text-gray-500 mt-1">
                {autoFillEnabled && '✨ Tablo adı otomatik oluşturulacak'}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">İkon</label>
              <IconPicker
                value={tableInfo.icon || '📋'}
                onChange={(icon) => setTableInfo({ ...tableInfo, icon })}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Veritabanı</label>
              <select
                value={tableInfo.database_alias}
                onChange={(e) =>
                  setTableInfo({ ...tableInfo, database_alias: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg"
              >
                <option value="default">Varsayılan</option>
              </select>
            </div>

            <div className="col-span-2">
              <label className="block text-sm font-medium mb-1">Açıklama</label>
              <textarea
                value={tableInfo.description}
                onChange={(e) =>
                  setTableInfo({ ...tableInfo, description: e.target.value })
                }
                placeholder="Tablo hakkında kısa açıklama..."
                rows={2}
                className="w-full px-3 py-2 border rounded-lg"
              />
            </div>

            {/* Table Type Selection */}
            <div className="col-span-2 pt-4 border-t">
              <h4 className="font-medium mb-3">Tablo Tipi</h4>
              <div className="space-y-3">
                <label className="flex items-center gap-3 p-3 border rounded-lg cursor-pointer hover:bg-gray-50">
                  <input
                    type="radio"
                    name="tableType"
                    value="independent"
                    checked={tableType === 'independent'}
                    onChange={(e) => setTableType(e.target.value as any)}
                    className="w-4 h-4"
                  />
                  <div>
                    <div className="font-medium">Bağımsız Tablo</div>
                    <div className="text-sm text-gray-600">Kendi fiziksel tablosu ve kolonları olan normal tablo</div>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3 border rounded-lg cursor-pointer hover:bg-gray-50">
                  <input
                    type="radio"
                    name="tableType"
                    value="parent"
                    checked={tableType === 'parent'}
                    onChange={(e) => setTableType(e.target.value as any)}
                    className="w-4 h-4"
                  />
                  <div>
                    <div className="font-medium">Parent Tablo</div>
                    <div className="text-sm text-gray-600">Child tablolar için kolonları ve fiziksel tabloyu sağlar</div>
                  </div>
                </label>

                <label className="flex items-center gap-3 p-3 border rounded-lg cursor-pointer hover:bg-gray-50">
                  <input
                    type="radio"
                    name="tableType"
                    value="child"
                    checked={tableType === 'child'}
                    onChange={(e) => setTableType(e.target.value as any)}
                    className="w-4 h-4"
                  />
                  <div>
                    <div className="font-medium">Child Tablo</div>
                    <div className="text-sm text-gray-600">Parent tablonun kolonlarını ve fiziksel tablosunu kullanır</div>
                  </div>
                </label>
              </div>

              {/* Parent Visibility Options */}
              {tableType === 'parent' && (
                <div className="mt-4 p-4 bg-blue-50 rounded-lg">
                  <label className="block text-sm font-medium mb-2">Parent Görünürlük</label>
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="parentVisibility"
                        value="sidebar"
                        checked={tableInfo.parent_visibility === 'sidebar'}
                        onChange={(e) => setTableInfo({ ...tableInfo, parent_visibility: e.target.value as any })}
                        className="w-4 h-4"
                      />
                      <span className="text-sm">Sidebar'da Göster (Normal Sayfa)</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="parentVisibility"
                        value="hidden"
                        checked={tableInfo.parent_visibility === 'hidden'}
                        onChange={(e) => setTableInfo({ ...tableInfo, parent_visibility: e.target.value as any })}
                        className="w-4 h-4"
                      />
                      <span className="text-sm">Arkaplanda (Sadece Child'lar için)</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="parentVisibility"
                        value="both"
                        checked={tableInfo.parent_visibility === 'both'}
                        onChange={(e) => setTableInfo({ ...tableInfo, parent_visibility: e.target.value as any })}
                        className="w-4 h-4"
                      />
                      <span className="text-sm">Her İkisi de</span>
                    </label>
                  </div>
                </div>
              )}

              {/* Parent Table Selection */}
              {tableType === 'child' && (
                <div className="mt-4 p-4 bg-green-50 rounded-lg">
                  <label className="block text-sm font-medium mb-2">Parent Tablo Seç *</label>
                  <select
                    value={tableInfo.parent_table || ''}
                    onChange={(e) => setTableInfo({ ...tableInfo, parent_table: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg"
                    required
                  >
                    <option value="">Parent tablo seçin...</option>
                    {parentTables.map((table) => (
                      <option key={table.table_name} value={table.table_name}>
                        {table.display_name} ({table.table_name})
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-gray-600 mt-2">
                    Child tablo parent'ın kolonlarını kullanacak. Fiziksel tablo oluşturulmayacak.
                  </p>
                </div>
              )}
            </div>

            {/* Advanced Settings */}
            <div className="col-span-2 pt-4 border-t">
              <h4 className="font-medium mb-3">Gelişmiş Ayarlar</h4>
              <div className="grid grid-cols-2 gap-4">
                {/* Page Size */}
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Sayfa Boyutu
                  </label>
                  <input
                    type="number"
                    value={tableInfo.default_page_size}
                    onChange={(e) =>
                      setTableInfo({ ...tableInfo, default_page_size: parseInt(e.target.value) })
                    }
                    min="5"
                    max="100"
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                  <p className="text-xs text-gray-500 mt-1">Bir sayfada gösterilecek kayıt sayısı</p>
                </div>

                {/* Sort Column */}
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Varsayılan Sıralama Kolonu
                  </label>
                  <input
                    type="text"
                    value={tableInfo.default_sort_column}
                    onChange={(e) =>
                      setTableInfo({ ...tableInfo, default_sort_column: e.target.value })
                    }
                    placeholder="id"
                    className="w-full px-3 py-2 border rounded-lg"
                  />
                </div>

                {/* Sort Order */}
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Sıralama Düzeni
                  </label>
                  <select
                    value={tableInfo.default_sort_order}
                    onChange={(e) =>
                      setTableInfo({ ...tableInfo, default_sort_order: e.target.value as 'asc' | 'desc' })
                    }
                    className="w-full px-3 py-2 border rounded-lg"
                  >
                    <option value="desc">LIFO - Son Giren Üstte (Descending)</option>
                    <option value="asc">FIFO - İlk Giren Üstte (Ascending)</option>
                  </select>
                </div>

                {/* Display Days Limit - Checkbox */}
                <div>
                  <label className="block text-sm font-medium mb-2">
                    Kayıt Filtreleme
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer mb-2">
                    <input
                      type="checkbox"
                      checked={tableInfo.display_days_limit === 0}
                      onChange={(e) =>
                        setTableInfo({ ...tableInfo, display_days_limit: e.target.checked ? 0 : undefined })
                      }
                      className="w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                    />
                    <span className="text-sm">Sadece Bugünkü Kayıtları Göster</span>
                  </label>
                  <p className="text-xs text-gray-500">
                    Aktif: Sadece bugün girilen kayıtlar listelenir. Pasif: Tüm kayıtlar gösterilir.
                  </p>
                </div>

                {/* Export Options */}
                <div className="col-span-2">
                  <label className="block text-sm font-medium mb-2">Dışa Aktarma</label>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={tableInfo.allow_export_pdf}
                        onChange={(e) =>
                          setTableInfo({ ...tableInfo, allow_export_pdf: e.target.checked })
                        }
                        className="rounded"
                      />
                      <span className="text-sm">PDF İzin Ver</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={tableInfo.allow_export_excel}
                        onChange={(e) =>
                          setTableInfo({ ...tableInfo, allow_export_excel: e.target.checked })
                        }
                        className="rounded"
                      />
                      <span className="text-sm">Excel İzin Ver</span>
                    </label>
                  </div>
                </div>

                {/* Display Location Info - Read Only */}
                {forceDisplayLocation && (
                  <div className="col-span-2">
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-700">
                      📊 Bu tablo dialog'larda kullanılmak üzere oluşturuluyor (sidebar'da gösterilmeyecek)
                    </div>
                  </div>
                )}
                {!forceDisplayLocation && tableInfo.is_parent && tableInfo.parent_visibility === 'hidden' && (
                  <div className="col-span-2">
                    <div className="bg-purple-50 border border-purple-200 rounded-lg p-3 text-sm text-purple-700">
                      🔒 Parent tablo - Arkaplanda çalışacak (sidebar'da gösterilmeyecek, sadece child tablolar için)
                    </div>
                  </div>
                )}
                {!forceDisplayLocation && tableInfo.is_parent && tableInfo.parent_visibility === 'both' && (
                  <div className="col-span-2">
                    <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-3 text-sm text-indigo-700">
                      🔷 Parent tablo - Hem sidebar'da görünecek hem de child tablolar için kullanılacak
                    </div>
                  </div>
                )}
                {!forceDisplayLocation && (!tableInfo.is_parent || tableInfo.parent_visibility === 'sidebar') && (
                  <div className="col-span-2">
                    <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-sm text-green-700">
                      📄 Bu tablo sayfa tablosu olarak oluşturuluyor (sidebar'da gösterilecek)
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-between">
            {onClose && (
              <button
                onClick={onClose}
                className="px-4 py-2 border rounded-lg hover:bg-gray-50"
              >
                İptal
              </button>
            )}
            {tableId ? (
              // Edit mode - Update button
              <button
                onClick={handleSubmit}
                disabled={updateTableMutation.isPending}
                className={cn(
                  "px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 flex items-center gap-2",
                  !onClose && "ml-auto"
                )}
              >
                {updateTableMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Güncelleniyor...
                  </>
                ) : (
                  <>
                    <Database className="w-4 h-4" />
                    Tabloyu Güncelle
                  </>
                )}
              </button>
            ) : tableInfo.is_child ? (
              // Create child table
              <button
                onClick={handleSubmit}
                disabled={createTableMutation.isPending}
                className={cn(
                  "px-6 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:opacity-50 flex items-center gap-2",
                  !onClose && "ml-auto"
                )}
              >
                {createTableMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Oluşturuluyor...
                  </>
                ) : (
                  <>
                    <Database className="w-4 h-4" />
                    Child Tablo Oluştur
                  </>
                )}
              </button>
            ) : (
              // Create regular/parent table - go to columns step
              <button
                onClick={() => setStep('columns')}
                className={cn(
                  "px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600",
                  !onClose && "ml-auto"
                )}
              >
                Kolonları Tanımla →
              </button>
            )}
          </div>

          {/* Error/Success Messages for Child Tables (created from table step) */}
          {tableInfo.is_child && createTableMutation.isError && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
              <h4 className="font-medium text-red-800 mb-2">❌ Hata Oluştu</h4>
              <p className="text-red-700 text-sm">
                {(createTableMutation.error as any)?.message || 'Bir hata oluştu'}
              </p>
              <p className="text-red-600 text-xs mt-2">
                💡 İpucu: Aynı isimde tablo zaten var olabilir veya parent tablo seçilmemiş olabilir.
              </p>
            </div>
          )}
          {tableInfo.is_child && createTableMutation.isSuccess && (
            <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
              <h4 className="font-medium text-green-800 mb-2">✅ Başarılı!</h4>
              <p className="text-green-700 text-sm">
                Child tablo başarıyla oluşturuldu. Parent tablonun kolonları kullanılacak.
              </p>
              <p className="text-green-600 text-xs mt-2">
                🔄 Yönlendiriliyor...
              </p>
            </div>
          )}
        </motion.div>
      )}

      {/* Columns Step */}
      {step === 'columns' && (
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="space-y-6"
        >
          {/* Child Table Info Notice */}
          {tableInfo.is_child && (
            <div className="bg-green-50 border-2 border-green-300 rounded-lg p-6">
              <h3 className="text-lg font-semibold text-green-900 mb-2">
                ℹ️ Child Tablo - Kolon Tanımlaması Gerekmiyor
              </h3>
              <p className="text-green-700 text-sm mb-3">
                Bu tablo bir child tablo olduğu için parent tablonun (<strong>{tableInfo.parent_table}</strong>) kolonlarını otomatik olarak kullanacak.
                Fiziksel tablo oluşturulmayacak.
              </p>
              <p className="text-green-600 text-xs">
                💡 Child tablolara özel düzenlemeler (sıralama, görünürlük, vb.) oluşturduktan sonra ColumnOverride sistemi ile yapılabilir.
              </p>
            </div>
          )}

          {/* Add Column Form */}
          <div className="bg-white p-6 rounded-lg border space-y-4">
            <h3 className="text-lg font-semibold">Yeni Kolon Ekle</h3>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">
                  Kolon Adı (Database) *
                </label>
                <input
                  type="text"
                  value={currentColumn.column_name}
                  onChange={(e) =>
                    setCurrentColumn({
                      ...currentColumn,
                      column_name: e.target.value.toLowerCase(),
                    })
                  }
                  placeholder="customer_name"
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">
                  Görünen İsim *
                </label>
                <input
                  type="text"
                  value={currentColumn.display_name}
                  onChange={(e) => {
                    setCurrentColumn({ ...currentColumn, display_name: e.target.value });
                    autoGenerateColumnName(e.target.value);
                  }}
                  placeholder="Müşteri Adı"
                  className="w-full px-3 py-2 border rounded-lg"
                />
                <p className="text-xs text-gray-500 mt-1">
                  {autoFillEnabled && '✨ Kolon adı otomatik oluşturulacak'}
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Veri Tipi</label>
                <select
                  value={currentColumn.data_type}
                  onChange={(e) =>
                    setCurrentColumn({
                      ...currentColumn,
                      data_type: e.target.value as any,
                    })
                  }
                  className="w-full px-3 py-2 border rounded-lg"
                >
                  <option value="string">Metin (TEXT)</option>
                  <option value="number">Sayı (INTEGER)</option>
                  <option value="boolean">Boolean</option>
                  <option value="date">Tarih</option>
                  <option value="datetime">Tarih/Saat</option>
                  <option value="email">Email</option>
                  <option value="phone">Telefon</option>
                  <option value="url">URL</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Input Tipi</label>
                <select
                  value={currentColumn.input_type}
                  onChange={(e) =>
                    setCurrentColumn({
                      ...currentColumn,
                      input_type: e.target.value as any,
                    })
                  }
                  className="w-full px-3 py-2 border rounded-lg"
                >
                  <option value="text">Text</option>
                  <option value="textarea">Textarea</option>
                  <option value="number">Number</option>
                  <option value="email">Email</option>
                  <option value="select">Select</option>
                  <option value="checkbox">Checkbox</option>
                  <option value="date">Date</option>
                  <option value="datetime">DateTime</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">
                  Varsayılan Değer
                </label>
                <input
                  type="text"
                  value={currentColumn.default_value || ''}
                  onChange={(e) =>
                    setCurrentColumn({
                      ...currentColumn,
                      default_value: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Max Uzunluk</label>
                <input
                  type="number"
                  value={currentColumn.max_length || ''}
                  onChange={(e) =>
                    setCurrentColumn({
                      ...currentColumn,
                      max_length: e.target.value ? parseInt(e.target.value) : undefined,
                    })
                  }
                  className="w-full px-3 py-2 border rounded-lg"
                />
              </div>
            </div>

            {/* Checkboxes */}
            <div className="grid grid-cols-5 gap-4">
              {[
                { key: 'is_required', label: 'Zorunlu' },
                { key: 'is_visible_in_table', label: 'Tabloda Görünür' },
                { key: 'is_visible_in_form', label: 'Formda Görünür' },
                { key: 'is_sortable', label: 'Sıralanabilir' },
                { key: 'is_filterable', label: 'Filtrelenebilir' },
              ].map((field) => (
                <label key={field.key} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={currentColumn[field.key as keyof ColumnDefinition] as boolean}
                    onChange={(e) =>
                      setCurrentColumn({
                        ...currentColumn,
                        [field.key]: e.target.checked,
                      })
                    }
                    className="rounded"
                  />
                  <span className="text-sm">{field.label}</span>
                </label>
              ))}
            </div>

            {/* Dropdown/Status Column Types */}
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-4 space-y-3">
              <h4 className="font-semibold text-purple-900 text-sm">Özel Kolon Tipleri</h4>

              {/* Dropdown Column */}
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={currentColumn.is_dropdown || false}
                  onChange={(e) =>
                    setCurrentColumn({
                      ...currentColumn,
                      is_dropdown: e.target.checked,
                      is_status_column: e.target.checked ? false : currentColumn.is_status_column,
                      is_calculation_column: e.target.checked ? false : currentColumn.is_calculation_column,
                    })
                  }
                  className="rounded"
                />
                <span className="text-sm font-medium">Droplist Özellikli Kolon</span>
              </label>

              {currentColumn.is_dropdown && (
                <div className="ml-6">
                  <input
                    type="text"
                    placeholder="Beklemede, Onaylandı, Reddedildi"
                    value={currentColumn.dropdown_options || ''}
                    onChange={(e) =>
                      setCurrentColumn({
                        ...currentColumn,
                        dropdown_options: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                  <p className="text-xs text-gray-600 mt-1">Virgülle ayırarak seçenekleri yazın</p>
                </div>
              )}

              {/* Status Column - Inline Configuration */}
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={currentColumn.is_status_column || false}
                  onChange={(e) =>
                    setCurrentColumn({
                      ...currentColumn,
                      is_status_column: e.target.checked,
                      is_dropdown: e.target.checked ? false : currentColumn.is_dropdown,
                      is_calculation_column: e.target.checked ? false : currentColumn.is_calculation_column,
                      status_options: e.target.checked ? (currentColumn.status_options || [
                        { label: 'Beklemede', color: '#FFA500', blink: false },
                        { label: 'Onaylandı', color: '#4CAF50', blink: false },
                        { label: 'Reddedildi', color: '#F44336', blink: false }
                      ]) : undefined
                    })
                  }
                  className="rounded"
                />
                <span className="text-sm font-medium">Statü Sütunu</span>
              </label>

              {currentColumn.is_status_column && (
                <div className="ml-6 space-y-2">
                  <p className="text-xs text-gray-600 mb-2">Statü seçeneklerini tanımlayın:</p>
                  {currentColumn.status_options?.map((option, index) => (
                    <div key={index} className="flex items-center gap-2 bg-gray-50 p-2 rounded">
                      <input
                        type="text"
                        value={option.label}
                        onChange={(e) => {
                          const newOptions = [...(currentColumn.status_options || [])];
                          newOptions[index].label = e.target.value;
                          setCurrentColumn({ ...currentColumn, status_options: newOptions });
                        }}
                        placeholder="Durum adı"
                        className="flex-1 px-2 py-1 text-sm border rounded"
                      />
                      <input
                        type="color"
                        value={option.color}
                        onChange={(e) => {
                          const newOptions = [...(currentColumn.status_options || [])];
                          newOptions[index].color = e.target.value;
                          setCurrentColumn({ ...currentColumn, status_options: newOptions });
                        }}
                        className="w-10 h-8 border rounded cursor-pointer"
                      />
                      <label className="flex items-center gap-1 text-xs">
                        <input
                          type="checkbox"
                          checked={option.blink}
                          onChange={(e) => {
                            const newOptions = [...(currentColumn.status_options || [])];
                            newOptions[index].blink = e.target.checked;
                            setCurrentColumn({ ...currentColumn, status_options: newOptions });
                          }}
                          className="rounded"
                        />
                        Yanıp Sön
                      </label>
                      <button
                        onClick={() => {
                          const newOptions = currentColumn.status_options?.filter((_, i) => i !== index);
                          setCurrentColumn({ ...currentColumn, status_options: newOptions });
                        }}
                        className="p-1 text-red-600 hover:bg-red-50 rounded"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => {
                      const newOptions = [...(currentColumn.status_options || []), { label: '', color: '#808080', blink: false }];
                      setCurrentColumn({ ...currentColumn, status_options: newOptions });
                    }}
                    className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    Yeni Durum Ekle
                  </button>
                </div>
              )}

              {/* Calculation Column - İşlem Kolonu */}
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={currentColumn.is_calculation_column || false}
                  onChange={(e) =>
                    setCurrentColumn({
                      ...currentColumn,
                      is_calculation_column: e.target.checked,
                      is_dropdown: e.target.checked ? false : currentColumn.is_dropdown,
                      is_status_column: e.target.checked ? false : currentColumn.is_status_column,
                      data_type: e.target.checked ? 'number' : currentColumn.data_type,
                      calculation_formula: e.target.checked ? [] : undefined,
                    })
                  }
                  className="rounded"
                />
                <span className="text-sm font-medium">İşlem Kolonu</span>
              </label>
              <p className="text-xs text-gray-500 ml-6">
                Bu kolon diğer sayısal kolonlardan otomatik hesaplanır
              </p>

              {currentColumn.is_calculation_column && (
                <div className="ml-6 space-y-3 p-3 bg-blue-50 rounded-lg border border-blue-200">
                  <p className="text-xs text-blue-800 font-medium">Hesaplama Formülü:</p>

                  {/* Formula Builder */}
                  <div className="space-y-2">
                    {(currentColumn.calculation_formula || []).map((item, index) => (
                      <div key={index} className="flex items-center gap-2">
                        {index > 0 && (
                          <select
                            value={(currentColumn.calculation_formula || [])[index - 1]?.operator || '+'}
                            onChange={(e) => {
                              const newFormula = [...(currentColumn.calculation_formula || [])];
                              newFormula[index - 1].operator = e.target.value;
                              setCurrentColumn({ ...currentColumn, calculation_formula: newFormula });
                            }}
                            className="w-16 px-2 py-1 text-sm border rounded bg-white"
                          >
                            <option value="+">+</option>
                            <option value="-">-</option>
                            <option value="*">×</option>
                            <option value="/">÷</option>
                          </select>
                        )}
                        <select
                          value={item.column}
                          onChange={(e) => {
                            const newFormula = [...(currentColumn.calculation_formula || [])];
                            newFormula[index].column = e.target.value;
                            setCurrentColumn({ ...currentColumn, calculation_formula: newFormula });
                          }}
                          className="flex-1 px-2 py-1 text-sm border rounded bg-white"
                        >
                          <option value="">Kolon Seç...</option>
                          {tableInfo.columns
                            ?.filter((c) => c.data_type === 'number' && c.column_name !== currentColumn.column_name)
                            .map((c) => (
                              <option key={c.column_name} value={c.column_name}>
                                {c.display_name} ({c.column_name})
                              </option>
                            ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            const newFormula = (currentColumn.calculation_formula || []).filter((_, i) => i !== index);
                            setCurrentColumn({ ...currentColumn, calculation_formula: newFormula });
                          }}
                          className="p-1 text-red-600 hover:bg-red-50 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Add Column Button */}
                  <button
                    type="button"
                    onClick={() => {
                      const newFormula = [...(currentColumn.calculation_formula || []), { column: '', operator: '+' }];
                      setCurrentColumn({ ...currentColumn, calculation_formula: newFormula });
                    }}
                    className="text-xs text-blue-600 hover:text-blue-700 flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    Kolon Ekle
                  </button>

                  {/* Formula Preview */}
                  {currentColumn.calculation_formula && currentColumn.calculation_formula.length > 0 && (
                    <div className="text-xs text-gray-600 bg-white p-2 rounded border">
                      <span className="font-medium">Önizleme: </span>
                      {currentColumn.calculation_formula
                        .map((item, i) => {
                          const col = tableInfo.columns?.find((c) => c.column_name === item.column);
                          const displayName = col?.display_name || item.column || '?';
                          const prevOp = i > 0 ? (currentColumn.calculation_formula?.[i - 1]?.operator || '+') : '';
                          return i === 0 ? displayName : ` ${prevOp} ${displayName}`;
                        })
                        .join('')}
                    </div>
                  )}

                  {(!tableInfo.columns || tableInfo.columns.filter(c => c.data_type === 'number').length === 0) && (
                    <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded p-2">
                      ⚠️ Önce sayısal (number) tipinde kolonlar ekleyin
                    </div>
                  )}
                </div>
              )}

              {/* Mutual exclusion warning */}
              {[currentColumn.is_dropdown, currentColumn.is_status_column, currentColumn.is_calculation_column].filter(Boolean).length > 1 && (
                <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded p-2">
                  ⚠️ Bir sütun yalnızca bir özel tip olabilir (droplist, statü veya işlem)!
                </div>
              )}
            </div>

            <button
              onClick={addColumn}
              className="w-full px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Kolon Ekle
            </button>
          </div>

          {/* Columns List */}
          <div className="bg-white p-6 rounded-lg border space-y-4">
            <h3 className="text-lg font-semibold">
              Tanımlanan Kolonlar ({tableInfo.columns?.length || 0})
            </h3>

            {tableInfo.columns && tableInfo.columns.length > 0 ? (
              <div className="space-y-2">
                {tableInfo.columns.map((col, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                  >
                    <div className="flex-1">
                      <div className="font-medium">
                        {col.display_name}
                        {col.is_required && (
                          <span className="text-red-500 ml-1">*</span>
                        )}
                      </div>
                      <div className="text-sm text-gray-600">
                        {col.column_name} • {DATA_TYPE_SQL_MAP[col.data_type]} •{' '}
                        {col.input_type}
                      </div>
                    </div>
                    <button
                      onClick={() => removeColumn(index)}
                      className="p-2 text-red-500 hover:bg-red-50 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 text-center py-8">
                Henüz kolon eklenmedi. Yukarıdaki formu kullanarak kolon ekleyin.
              </p>
            )}
          </div>

          {/* Validation Warnings */}
          {tableInfo.columns && tableInfo.columns.length > 0 && (() => {
            const currentWarnings = validateForm();
            return currentWarnings.length > 0 ? (
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <h4 className="font-medium text-yellow-800 mb-2">⚠️ Uyarılar:</h4>
                <ul className="space-y-1">
                  {currentWarnings.map((warning, index) => (
                    <li key={index} className="text-sm text-yellow-700">
                      {warning}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null;
          })()}

          {/* SQL Preview */}
          {(tableInfo.is_child || (tableInfo.columns && tableInfo.columns.length > 0)) && (
            <div className="bg-gray-900 text-gray-100 p-6 rounded-lg">
              <h3 className="text-sm font-medium text-gray-400 mb-2">
                SQL Önizleme:
              </h3>
              <pre className="text-sm overflow-x-auto">{getSQLPreview()}</pre>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex justify-between">
            <div className="flex gap-2">
              <button
                onClick={() => setStep('table')}
                className="px-4 py-2 border rounded-lg hover:bg-gray-50"
              >
                ← Geri
              </button>
              {onClose && (
                <button
                  onClick={onClose}
                  className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                >
                  İptal
                </button>
              )}
            </div>
            <button
              onClick={handleSubmit}
              disabled={createTableMutation.isPending}
              className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 flex items-center gap-2"
            >
              {createTableMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Oluşturuluyor...
                </>
              ) : (
                <>
                  <Database className="w-4 h-4" />
                  Tablo Oluştur
                </>
              )}
            </button>
          </div>

          {/* Error/Success Messages */}
          {createTableMutation.isError && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
              <h4 className="font-medium text-red-800 mb-2">❌ Hata Oluştu</h4>
              <p className="text-red-700 text-sm">
                {(createTableMutation.error as any)?.message || 'Bir hata oluştu'}
              </p>
              <p className="text-red-600 text-xs mt-2">
                💡 İpucu: Aynı isimde tablo zaten var olabilir veya veritabanı bağlantısı kesilmiş olabilir.
              </p>
            </div>
          )}
          {createTableMutation.isSuccess && (
            <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
              <h4 className="font-medium text-green-800 mb-2">✅ Başarılı!</h4>
              <p className="text-green-700 text-sm">
                Tablo ve metadata başarıyla oluşturuldu.
              </p>
              <p className="text-green-600 text-xs mt-2">
                🔄 Yönlendiriliyor...
              </p>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}
