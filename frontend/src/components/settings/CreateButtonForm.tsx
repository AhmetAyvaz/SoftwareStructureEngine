/**
 * Create Button Form Component
 * Advanced form for adding action buttons to tables with dialog field builder
 */
import { useState, useEffect } from 'react';
import { X, Check, Loader2, HelpCircle, Info } from 'lucide-react';
import DialogFieldBuilder, { DialogField } from './DialogFieldBuilder';
import VisualConditionBuilder from './VisualConditionBuilder';
import { VisibilityRule } from '@/types';
import apiClient from '@/services/api';
import FolderBrowser from '../FolderBrowser';

interface CreateButtonFormProps {
  onClose: () => void;
  tableId?: number; // Pre-select table if provided
  buttonId?: number; // If provided, edit mode
  defaultButtonType?: string; // Default button type for the form
}

interface Table {
  id: number;
  table_name: string;
  display_name: string;
  actual_db_table: string;
  is_shared: boolean;
  is_parent?: boolean;
  is_child?: boolean;
  parent_table?: number;
}

interface Column {
  id: number;
  column_name: string;
  display_name: string;
  is_dropdown?: boolean;
  is_status_column?: boolean;
}

export default function CreateButtonForm({ onClose, tableId, buttonId, defaultButtonType = 'row' }: CreateButtonFormProps) {
  const [loading, setLoading] = useState(false);
  const [tables, setTables] = useState<Table[]>([]);
  const [columns, setColumns] = useState<Column[]>([]);
  const [dataTableColumns, setDataTableColumns] = useState<Column[]>([]); // Columns from data_table for status/droplist
  const [statusOptions, setStatusOptions] = useState<any[]>([]); // Status options for selected status column
  const [dialogs, setDialogs] = useState<any[]>([]);
  const [showConditionHelp, setShowConditionHelp] = useState(false);
  const [fetchingButton, setFetchingButton] = useState(false);
  const [dialogMode, setDialogMode] = useState<'select' | 'create'>('select');
  const [dateTimeColumns, setDateTimeColumns] = useState<Column[]>([]);
  const [fileFields, setFileFields] = useState<any[]>([]); // File-type fields for PDF configuration
  const [showFolderBrowser, setShowFolderBrowser] = useState(false);
  const [filterColumns, setFilterColumns] = useState<any[]>([]); // Columns for dialog filtering
  const [loadingFilterColumns, setLoadingFilterColumns] = useState(false);

  const [formData, setFormData] = useState({
    table: tableId?.toString() || '', // Konumlanma Tablosu (positioning table)
    data_table: '', // Veri İşleme Tablosu (data processing table - physical DB table)
    button_name: '',
    display_text: '',
    button_type: defaultButtonType,
    button_style: 'primary',
    icon: '',
    display_mode: 'icon_text' as 'icon_text' | 'icon_only' | 'text_only',
    function_name: '',
    show_condition: '',
    visibility_rules: null as VisibilityRule[] | null,
    requires_confirmation: false,
    confirmation_message: '',
    order: 0,
    opens_dialog: false,
    dialog_id: '',
    dialog_title: '',
    dialog_config: null as { fields: DialogField[] } | null,
    // Action type fields (DEPRECATED - kept for backward compatibility)
    button_action_type: 'default' as 'default' | 'open_dialog' | 'change_status' | 'confirm_dropdown' | 'open_pdf' | 'delete_record',
    // NEW: Multiple action types support
    button_action_types: ['default'] as ('default' | 'open_dialog' | 'change_status' | 'confirm_dropdown' | 'open_pdf' | 'delete_record')[],
    status_direction: '' as '' | 'forward' | 'backward', // DEPRECATED
    target_status: '', // NEW: Target status value
    target_column: '', // DEPRECATED - Use status_target_column or dropdown_target_column
    status_target_column: '', // For change_status action
    dropdown_target_column: '', // For confirm_dropdown action
    droplist_lock_mode: 'lock' as 'lock' | 'unlock',
    // PDF configuration (for open_pdf action)
    pdf_field_name: '', // Field that contains PDF filename
    pdf_column_name: '', // Column that contains PDF filename
    pdf_folder_path: '', // Folder to search for PDFs
    // Auto trigger timestamp fields
    auto_trigger_timestamp: false,
    auto_trigger_column: '',
    // Delete operation fields
    delete_mode: 'hard' as 'hard' | 'soft' | 'snapshot',
    snapshot_target_table: '',
    snapshot_columns: [] as string[],
    // Dialog filtering fields
    dialog_filter_enabled: false,
    dialog_filter_column: '',
    row_id_source_column: 'id',
    // Date-based dialog filtering fields
    dialog_date_filter_enabled: false,
    dialog_date_filter_column: 'created_at',
    row_date_source_column: 'created_at',
  });

  useEffect(() => {
    // Fetch all tables (not just sidebar tables)
    const fetchTables = async () => {
      try {
        // @ts-ignore - accessing private client for direct API call
        const response = await apiClient.get('/metadata/tables/');
        setTables(response.data);
      } catch (err) {
        console.error('Failed to fetch tables:', err);
      }
    };

    // Fetch all dialogs
    const fetchDialogs = async () => {
      try {
        // @ts-ignore - accessing private client for direct API call
        const response = await apiClient.get('/metadata/dialogs/');
        setDialogs(response.data);
      } catch (err) {
        console.error('Failed to fetch dialogs:', err);
      }
    };

    fetchTables();
    fetchDialogs();

    // Fetch button data if editing
    if (buttonId) {
      fetchButtonData(buttonId);
    }
  }, [buttonId]);

  // Fetch columns when table is selected
  useEffect(() => {
    const fetchColumns = async () => {
      if (formData.table) {
        try {
          // Find the selected table to get its table_name (backend uses table_name as lookup_field)
          const selectedTable = tables.find(t => t.id.toString() === formData.table);
          if (!selectedTable) {
            console.error('Selected table not found in tables list');
            return;
          }

          // @ts-ignore - accessing private client for direct API call
          const response = await apiClient.get(`/metadata/tables/${selectedTable.table_name}/`);
          const data = response.data;

          console.log('📊 Fetched table data:', data);
          console.log('📊 Columns:', data.columns);
          console.log('📊 Droplist columns:', data.columns?.filter((col: any) => col.is_dropdown));
          console.log('📊 Status columns:', data.columns?.filter((col: any) => col.is_status_column));

          setColumns(data.columns || []);
        } catch (err) {
          console.error('Failed to fetch columns:', err);
        }
      } else {
        setColumns([]);
      }
    };

    fetchColumns();
  }, [formData.table, tables]);

  // Auto-set data_table based on selected positioning table
  useEffect(() => {
    if (formData.table && tables.length > 0) {
      const selectedTable = tables.find(t => t.id.toString() === formData.table);
      if (selectedTable) {
        // If parent or independent table, auto-set data_table to same table
        if (selectedTable.is_parent || (!selectedTable.is_parent && !selectedTable.is_child)) {
          setFormData(prev => ({ ...prev, data_table: formData.table }));
        }
        // If child table, data_table should be selected manually (or set to parent)
        else if (selectedTable.is_child && selectedTable.parent_table) {
          // Auto-set to parent table
          setFormData(prev => ({ ...prev, data_table: selectedTable.parent_table?.toString() || '' }));
        }
      }
    }
  }, [formData.table, tables]);

  // Clear table field when switching to/from dialog_button type
  useEffect(() => {
    if (formData.button_type === 'dialog_button') {
      // Clear table field for dialog buttons (they don't need positioning table)
      setFormData(prev => ({ ...prev, table: '' }));
    }
  }, [formData.button_type]);

  // Fetch columns from data_table for status/droplist columns
  useEffect(() => {
    const fetchDataTableColumns = async () => {
      if (!formData.data_table) {
        setDataTableColumns([]);
        return;
      }

      try {
        const dataTable = tables.find(t => t.id.toString() === formData.data_table);
        if (!dataTable) return;

        // @ts-ignore
        const response = await apiClient.get(`/metadata/tables/${dataTable.table_name}/`);
        const data = response.data;

        console.log('📊 Fetched data_table columns:', data.columns);
        console.log('📊 Status columns:', data.columns?.filter((col: any) => col.is_status_column));
        console.log('📊 Droplist columns:', data.columns?.filter((col: any) => col.is_dropdown));

        setDataTableColumns(data.columns || []);
      } catch (error) {
        console.error('Failed to fetch data_table columns:', error);
        setDataTableColumns([]);
      }
    };

    fetchDataTableColumns();
  }, [formData.data_table, tables]);

  // Fetch status options when status_target_column changes (for change_status action)
  useEffect(() => {
    const fetchStatusOptions = async () => {
      if (!formData.status_target_column || !formData.button_action_types.includes('change_status')) {
        setStatusOptions([]);
        return;
      }

      try {
        // Find the selected column in dataTableColumns
        const selectedColumn = dataTableColumns.find(col => col.column_name === formData.status_target_column);
        if (selectedColumn && (selectedColumn as any).status_options) {
          console.log('📊 Status options:', (selectedColumn as any).status_options);
          setStatusOptions((selectedColumn as any).status_options || []);
        } else {
          setStatusOptions([]);
        }
      } catch (error) {
        console.error('Failed to fetch status options:', error);
        setStatusOptions([]);
      }
    };

    fetchStatusOptions();
  }, [formData.status_target_column, formData.button_action_types, dataTableColumns]);

  // Fetch date/time/datetime columns from data_table for auto trigger
  useEffect(() => {
    const fetchDateTimeColumns = async () => {
      if (!formData.data_table) {
        setDateTimeColumns([]);
        return;
      }

      try {
        const dataTable = tables.find(t => t.id.toString() === formData.data_table);
        if (!dataTable) return;

        // @ts-ignore
        const response = await apiClient.get(`/metadata/tables/${dataTable.table_name}/schema/`);
        const schema = response.data;

        // Filter columns that are date, time, or datetime
        const timeColumns = (schema.columns || []).filter((col: any) =>
          col.data_type === 'date' ||
          col.data_type === 'time' ||
          col.data_type === 'datetime'
        );

        setDateTimeColumns(timeColumns);
      } catch (error) {
        console.error('Failed to fetch date/time columns:', error);
        setDateTimeColumns([]);
      }
    };

    fetchDateTimeColumns();
  }, [formData.data_table, tables]);

  // Fetch file-type fields from data_table for PDF configuration
  useEffect(() => {
    const fetchFileFields = async () => {
      if (!formData.data_table) {
        setFileFields([]);
        return;
      }

      try {
        const dataTable = tables.find(t => t.id.toString() === formData.data_table);
        if (!dataTable) return;

        // @ts-ignore
        const response = await apiClient.get(`/metadata/fields/?table=${formData.data_table}`);
        const allFields = response.data;

        // Filter only file-type fields with PDF configuration
        const pdfFields = allFields.filter((field: any) =>
          field.field_type === 'file' && field.pdf_storage_path
        );

        setFileFields(pdfFields);
      } catch (error) {
        console.error('Failed to fetch file fields:', error);
        setFileFields([]);
      }
    };

    fetchFileFields();
  }, [formData.data_table, tables]);

  const fetchButtonData = async (id: number) => {
    try {
      setFetchingButton(true);
      // @ts-ignore - accessing private client for direct API call
      const response = await apiClient.get(`/metadata/buttons/${id}/`);
      const data = response.data;

      // Populate form with existing data
      setFormData({
        table: data.table?.toString() || '',
        data_table: data.data_table?.toString() || '',
        button_name: data.button_name || '',
        display_text: data.display_text || '',
        button_type: data.button_type || 'row',
        button_style: data.button_style || 'primary',
        icon: data.icon || '',
        display_mode: data.display_mode || 'icon_text',
        function_name: data.function_name || '',
        show_condition: data.show_condition || '',
        visibility_rules: data.visibility_rules || null,
        requires_confirmation: data.requires_confirmation || false,
        confirmation_message: data.confirmation_message || '',
        order: data.order || 0,
        opens_dialog: data.opens_dialog || false,
        dialog_id: data.dialog_id || '',
        dialog_title: data.dialog_title || '',
        dialog_config: data.dialog_config || null,
        button_action_type: data.button_action_type || 'default',
        button_action_types: data.button_action_types || (data.button_action_type ? [data.button_action_type] : (data.function_name ? ['default'] : [])),
        status_direction: data.status_direction || '',
        target_status: data.target_status || '',
        target_column: data.target_column || '', // Backward compatibility
        status_target_column: data.status_target_column || data.target_column || '',
        dropdown_target_column: data.dropdown_target_column || '',
        droplist_lock_mode: data.droplist_lock_mode || 'lock',
        pdf_field_name: data.pdf_field_name || '',
        pdf_column_name: data.pdf_column_name || '',
        pdf_folder_path: data.pdf_folder_path || '',
        auto_trigger_timestamp: data.auto_trigger_timestamp || false,
        auto_trigger_column: data.auto_trigger_column || '',
        delete_mode: data.delete_mode || 'hard',
        snapshot_target_table: data.snapshot_target_table || '',
        snapshot_columns: data.snapshot_columns || [],
        dialog_filter_enabled: data.dialog_filter_enabled || false,
        dialog_filter_column: data.dialog_filter_column || '',
        row_id_source_column: data.row_id_source_column || 'id',
        // Date-based dialog filtering fields
        dialog_date_filter_enabled: data.dialog_date_filter_enabled || false,
        dialog_date_filter_column: data.dialog_date_filter_column || 'created_at',
        row_date_source_column: data.row_date_source_column || 'created_at',
      });

      // Fetch filter columns if dialog is selected
      if (data.dialog_id) {
        fetchFilterColumns(data.dialog_id);
      }
    } catch (error) {
      console.error('Failed to fetch button:', error);
      alert('Buton yüklenirken hata oluştu');
    } finally {
      setFetchingButton(false);
    }
  };

  // Fetch filter columns when a dialog is selected
  const fetchFilterColumns = async (dialogName: string) => {
    if (!dialogName) {
      setFilterColumns([]);
      return;
    }

    try {
      setLoadingFilterColumns(true);

      // If dialogs not loaded yet, fetch them first
      let dialogsList = dialogs;
      if (dialogsList.length === 0) {
        // @ts-ignore
        const dialogsResponse = await apiClient.get('/metadata/dialogs/');
        dialogsList = dialogsResponse.data;
        setDialogs(dialogsList);
      }

      // Find dialog ID from dialog name
      const dialog = dialogsList.find(d => d.dialog_name === dialogName);
      if (!dialog) {
        console.error('Dialog not found:', dialogName, 'Available dialogs:', dialogsList);
        setFilterColumns([]);
        return;
      }

      // Fetch filter columns from API
      // @ts-ignore
      const response = await apiClient.get(`/metadata/dialogs/${dialog.id}/filter-columns/`);
      setFilterColumns(response.data.columns || []);
      console.log('✅ Filter columns loaded:', response.data);
    } catch (error) {
      console.error('Failed to fetch filter columns:', error);
      setFilterColumns([]);
    } finally {
      setLoadingFilterColumns(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const cleanData: any = { ...formData };

      // Dialog buttons don't need positioning table (table=NULL)
      if (cleanData.button_type === 'dialog_button') {
        cleanData.table = null;
        console.log('🔧 Dialog button - setting table to NULL');
      }

      // DEBUG: Log the droplist_lock_mode value
      console.log('🔍 Form submission - droplist_lock_mode:', formData.droplist_lock_mode);
      console.log('🔍 Full formData:', formData);

      // Set backward compatible button_action_type to first selected action
      if (cleanData.button_action_types && cleanData.button_action_types.length > 0) {
        cleanData.button_action_type = cleanData.button_action_types[0];
      }

      // Set automatic function names for system actions ONLY if there's no custom function (default action)
      // If user has both 'default' and system actions, keep the custom function_name
      const hasDefault = cleanData.button_action_types.includes('default');
      const systemActions = ['change_status', 'confirm_dropdown', 'open_dialog', 'open_pdf', 'delete_record'];
      const hasSystemAction = cleanData.button_action_types.some(action => systemActions.includes(action));

      // ONLY override function_name if there's NO custom function (no 'default' action)
      if (!hasDefault && hasSystemAction) {
        // Pure system actions - set appropriate system function name
        if (cleanData.button_action_types.includes('change_status')) {
          cleanData.function_name = 'system_change_status';
        } else if (cleanData.button_action_types.includes('confirm_dropdown')) {
          cleanData.function_name = 'system_confirm_dropdown';
        } else if (cleanData.button_action_types.includes('open_dialog')) {
          cleanData.function_name = 'system_open_dialog';
        } else if (cleanData.button_action_types.includes('open_pdf')) {
          cleanData.function_name = 'system_open_pdf';
        } else if (cleanData.button_action_types.includes('delete_record')) {
          cleanData.function_name = 'system_delete_record';
        }
      }
      // If hasDefault is true, keep the custom function_name unchanged (multi-action support)

      // Set target_column for backward compatibility (use first non-empty value)
      if (cleanData.status_target_column) {
        cleanData.target_column = cleanData.status_target_column;
      } else if (cleanData.dropdown_target_column) {
        cleanData.target_column = cleanData.dropdown_target_column;
      }

      // Clean up status_direction (DEPRECATED) and target_status if not change_status action
      if (!cleanData.button_action_types.includes('change_status')) {
        cleanData.status_direction = null;
        cleanData.target_status = null;
        cleanData.status_target_column = null;
      }

      // Clean up dropdown_target_column if not confirm_dropdown action
      if (!cleanData.button_action_types.includes('confirm_dropdown')) {
        cleanData.dropdown_target_column = null;
      }

      // Clean up droplist_lock_mode if not confirm_dropdown action
      if (!cleanData.button_action_types.includes('confirm_dropdown')) {
        console.log('🧹 Cleaning droplist_lock_mode (not confirm_dropdown)');
        cleanData.droplist_lock_mode = null;
      } else {
        console.log('✅ Keeping droplist_lock_mode:', cleanData.droplist_lock_mode);
      }

      // Clean up PDF fields if not open_pdf action
      if (!cleanData.button_action_types.includes('open_pdf')) {
        cleanData.pdf_field_name = null;
        cleanData.pdf_column_name = null;
        cleanData.pdf_folder_path = null;
      }

      if (!cleanData.show_condition) delete cleanData.show_condition;
      if (!cleanData.confirmation_message) delete cleanData.confirmation_message;
      if (!cleanData.icon) delete cleanData.icon;

      // @ts-ignore - accessing private client for direct API call
      if (buttonId) {
        await apiClient.put(`/metadata/buttons/${buttonId}/`, cleanData);
      } else {
        await apiClient.post('/metadata/buttons/', cleanData);
      }

      alert(buttonId ? '✅ Buton başarıyla güncellendi!' : '✅ Buton başarıyla oluşturuldu!');
      onClose();
    } catch (error) {
      alert('❌ Bağlantı hatası: ' + error);
    } finally {
      setLoading(false);
    }
  };

  const conditionExamples = [
    { label: 'Durumu aktif olanlar', value: 'status==active' },
    { label: 'Onaylanmamış kayıtlar', value: 'is_approved==false' },
    { label: 'Tutar 1000\'den büyük', value: 'amount>1000' },
    { label: 'Kategori A veya B', value: 'category==A||category==B' },
    { label: 'Durum beklemede ve öncelik yüksek', value: 'status==pending&&priority==high' },
  ];

  // Popular Lucide icons for buttons
  const iconSuggestions = [
    'Check', 'X', 'Plus', 'Minus', 'Edit', 'Trash2', 'Eye', 'EyeOff',
    'Download', 'Upload', 'Save', 'Send', 'Mail', 'Phone', 'Calendar',
    'User', 'Users', 'Settings', 'Search', 'Filter', 'ArrowRight',
    'ArrowLeft', 'ChevronRight', 'ChevronLeft', 'FileText', 'File',
    'Folder', 'Copy', 'Clipboard', 'ExternalLink', 'Link', 'Lock',
    'Unlock', 'AlertCircle', 'CheckCircle', 'XCircle', 'Info',
    'Printer', 'RefreshCw', 'RotateCw', 'Star', 'Heart', 'ThumbsUp',
  ];

  if (fetchingButton) {
    return (
      <div className="bg-gray-50 rounded-lg p-6 max-h-[80vh] overflow-y-auto">
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          <span className="ml-3 text-gray-600">Buton yükleniyor...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gray-50 rounded-lg p-6 max-h-[80vh] overflow-y-auto">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold">
          {buttonId ? 'Buton Güncelle' : 'Yeni Buton Ekle'}
        </h3>
        <button
          onClick={onClose}
          className="p-2 hover:bg-gray-200 rounded-lg transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* SECTION: Basic Info */}
        <div className="bg-white rounded-lg p-4 space-y-4">
          <h4 className="font-medium text-gray-900 flex items-center gap-2">
            <Info className="w-4 h-4" />
            Temel Bilgiler
          </h4>

          {/* Konumlanma Tablosu (Positioning Table) - Hidden for dialog buttons */}
          {formData.button_type !== 'dialog_button' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Konumlanma Tablosu (Buton Nerede Görünsün?) <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={formData.table}
                onChange={(e) => setFormData({ ...formData, table: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                disabled={!!tableId}
              >
                <option value="">Tablo seçin...</option>
                {tables.map((table) => (
                  <option key={table.id} value={table.id}>
                    {table.display_name} ({table.actual_db_table})
                    {table.is_parent ? ' 👨‍👧‍👦 Parent' : ''}
                    {table.is_child ? ' 👶 Child' : ''}
                    {table.is_shared ? ' 🔗 Shared' : ''}
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-500 mt-1">
                Buton hangi tablonun satırlarında görünecek?
              </p>
            </div>
          )}

          {/* Veri İşleme Tablosu (Data Table) - For dialog buttons and child tables */}
          {(formData.button_type === 'dialog_button' || (formData.table && tables.find(t => t.id.toString() === formData.table)?.is_child)) && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <label className="block text-sm font-medium text-blue-900 mb-1">
                Veri İşleme Tablosu (Fiziksel Veritabanı Tablosu)
                {/* Required only for child tables, optional for dialog buttons */}
                {formData.table && tables.find(t => t.id.toString() === formData.table)?.is_child && (
                  <span className="text-red-500"> *</span>
                )}
              </label>
              <select
                required={formData.table && tables.find(t => t.id.toString() === formData.table)?.is_child ? true : false}
                value={formData.data_table}
                onChange={(e) => setFormData({ ...formData, data_table: e.target.value })}
                className="w-full px-3 py-2 border border-blue-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
              >
                <option value="">Veri tablosu seçin...</option>
                {tables
                  .filter(table => table.is_parent || (!table.is_parent && !table.is_child))
                  .map((table) => (
                    <option key={table.id} value={table.id}>
                      {table.display_name} ({table.actual_db_table})
                      {table.is_parent ? ' 👨‍👧‍👦 Parent' : ' 📊 Independent'}
                    </option>
                  ))}
              </select>
              <p className="text-xs text-blue-700 mt-1">
                {formData.button_type === 'dialog_button' ? (
                  <>ℹ️ Statü değiştirme, droplist onaylama gibi işlemler için veri tablosu seçin. Seçilen tablonun kolonları kullanılır.</>
                ) : (
                  <>ℹ️ Child tablolar fiziksel veritabanı tablosu olmadığı için, veriler parent tabloya yazılır.</>
                )}
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            {/* Button Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Buton Adı <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="approve_customer"
                value={formData.button_name}
                onChange={(e) =>
                  setFormData({ ...formData, button_name: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
              <p className="text-xs text-gray-500 mt-1">
                Benzersiz ID (boşluksuz, küçük harf)
              </p>
            </div>

            {/* Display Text */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Buton Yazısı <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="Müşteriyi Onayla"
                value={formData.display_text}
                onChange={(e) =>
                  setFormData({ ...formData, display_text: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>
        </div>

        {/* SECTION: Button Style */}
        <div className="bg-white rounded-lg p-4 space-y-4">
          <h4 className="font-medium text-gray-900">Görünüm</h4>

          <div className="grid grid-cols-3 gap-4">
            {/* Button Type */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Buton Tipi
              </label>
              <select
                value={formData.button_type}
                onChange={(e) =>
                  setFormData({ ...formData, button_type: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="row">Satır (Her kayıt için)</option>
                <option value="genel">Genel (Sayfa başında)</option>
                <option value="bulk">Toplu (Seçililer için)</option>
                <option value="dialog_button">Dialog Butonu</option>
              </select>
            </div>

            {/* Button Style */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Renk
              </label>
              <select
                value={formData.button_style}
                onChange={(e) =>
                  setFormData({ ...formData, button_style: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="primary">Primary (Mavi)</option>
                <option value="secondary">Secondary (Gri)</option>
                <option value="success">Success (Yeşil)</option>
                <option value="danger">Danger (Kırmızı)</option>
                <option value="warning">Warning (Sarı)</option>
                <option value="info">Info (Açık Mavi)</option>
              </select>
            </div>

            {/* Order */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Sıra
              </label>
              <input
                type="number"
                min="0"
                value={formData.order}
                onChange={(e) =>
                  setFormData({ ...formData, order: parseInt(e.target.value) })
                }
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          {/* Icon */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              İkon (Lucide React)
            </label>
            <input
              type="text"
              placeholder="Check"
              value={formData.icon}
              onChange={(e) =>
                setFormData({ ...formData, icon: e.target.value })
              }
              className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
            <div className="mt-2 flex flex-wrap gap-1">
              <p className="w-full text-xs text-gray-500 mb-1">Popüler ikonlar:</p>
              {iconSuggestions.slice(0, 12).map((icon) => (
                <button
                  key={icon}
                  type="button"
                  onClick={() => setFormData({ ...formData, icon })}
                  className="px-2 py-1 text-xs border rounded hover:bg-blue-50 hover:border-blue-300"
                >
                  {icon}
                </button>
              ))}
            </div>
          </div>

          {/* Display Mode */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Görüntüleme Modu
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setFormData({ ...formData, display_mode: 'icon_text' })}
                className={`px-3 py-2 border-2 rounded-lg text-sm font-medium transition-colors ${
                  formData.display_mode === 'icon_text'
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-gray-200 hover:border-blue-300 text-gray-700'
                }`}
              >
                🎨 İkon + Yazı
              </button>
              <button
                type="button"
                onClick={() => setFormData({ ...formData, display_mode: 'icon_only' })}
                className={`px-3 py-2 border-2 rounded-lg text-sm font-medium transition-colors ${
                  formData.display_mode === 'icon_only'
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-gray-200 hover:border-blue-300 text-gray-700'
                }`}
              >
                🔷 Sadece İkon
              </button>
              <button
                type="button"
                onClick={() => setFormData({ ...formData, display_mode: 'text_only' })}
                className={`px-3 py-2 border-2 rounded-lg text-sm font-medium transition-colors ${
                  formData.display_mode === 'text_only'
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-gray-200 hover:border-blue-300 text-gray-700'
                }`}
              >
                📝 Sadece Yazı
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              {formData.display_mode === 'icon_text' && 'Buton hem ikonu hem de yazıyı gösterecek'}
              {formData.display_mode === 'icon_only' && 'Buton sadece ikonu gösterecek (yazı gizli)'}
              {formData.display_mode === 'text_only' && 'Buton sadece yazıyı gösterecek (ikon gizli)'}
            </p>
          </div>
        </div>

        {/* SECTION: Function (Only for Default Action Type) */}
        {formData.button_action_types.includes('default') && (
          <div className="bg-white rounded-lg p-4 space-y-4">
            <h4 className="font-medium text-gray-900">Fonksiyon</h4>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Fonksiyon Adı <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required={formData.button_action_types.includes('default')}
                placeholder="approve_customer"
                value={formData.function_name}
                onChange={(e) =>
                  setFormData({ ...formData, function_name: e.target.value })
                }
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
              <p className="text-xs text-gray-500 mt-1">
                ozelbutonolustur.py dosyasındaki fonksiyon adı
              </p>
            </div>
          </div>
        )}

        {/* SECTION: Visibility Rules */}
        <div className="bg-white rounded-lg p-4 space-y-4">
          <VisualConditionBuilder
            columns={columns}
            value={formData.visibility_rules}
            onChange={(rules) => setFormData({ ...formData, visibility_rules: rules })}
          />
        </div>

        {/* SECTION: Confirmation */}
        <div className="bg-white rounded-lg p-4 space-y-4">
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="requires_confirmation"
              checked={formData.requires_confirmation}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  requires_confirmation: e.target.checked,
                })
              }
              className="rounded"
            />
            <label htmlFor="requires_confirmation" className="text-sm font-medium text-gray-700">
              Onay İste
            </label>
          </div>

          {formData.requires_confirmation && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Onay Mesajı
              </label>
              <textarea
                placeholder="Bu işlemi yapmak istediğinize emin misiniz?"
                value={formData.confirmation_message}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    confirmation_message: e.target.value,
                  })
                }
                rows={2}
                className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          )}
        </div>

        {/* SECTION: Button Action Types (Multiple Selection) */}
        <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 space-y-4">
          <h4 className="font-semibold text-orange-900 flex items-center gap-2">
            <span className="text-lg">🎯</span> Buton Aksiyonları (Birden Fazla Seçebilirsiniz)
          </h4>

          <div className="space-y-3">
            {/* Default Function */}
            <label className={`flex items-start gap-3 p-3 border-2 rounded-lg cursor-pointer transition-colors hover:bg-orange-50 ${formData.button_action_types.includes('default') ? 'border-orange-500 bg-orange-50' : 'border-gray-200 bg-white'}`}>
              <input
                type="checkbox"
                checked={formData.button_action_types.includes('default')}
                onChange={(e) => {
                  const newTypes = e.target.checked
                    ? [...formData.button_action_types, 'default' as const]
                    : formData.button_action_types.filter(t => t !== 'default');
                  console.log('🎯 Action Types Changed:', {
                    checked: e.target.checked,
                    action: 'default',
                    before: formData.button_action_types,
                    after: newTypes
                  });
                  setFormData({
                    ...formData,
                    button_action_types: newTypes,
                  });
                }}
                className="mt-1 w-4 h-4 text-orange-600 rounded focus:ring-orange-500"
              />
              <div className="flex-1">
                <div className="font-medium text-gray-900">Varsayılan Fonksiyon</div>
                <div className="text-sm text-gray-600">
                  ozelbutonolustur.py'deki özel fonksiyonunuzu çalıştırır
                </div>
              </div>
            </label>

            {/* Open Dialog */}
            <label className={`flex items-start gap-3 p-3 border-2 rounded-lg cursor-pointer transition-colors hover:bg-orange-50 ${formData.button_action_types.includes('open_dialog') ? 'border-orange-500 bg-orange-50' : 'border-gray-200 bg-white'}`}>
              <input
                type="checkbox"
                checked={formData.button_action_types.includes('open_dialog')}
                onChange={(e) => {
                  const newTypes = e.target.checked
                    ? [...formData.button_action_types, 'open_dialog' as const]
                    : formData.button_action_types.filter(t => t !== 'open_dialog');
                  setFormData({
                    ...formData,
                    button_action_types: newTypes,
                    opens_dialog: e.target.checked,
                    dialog_id: e.target.checked && !formData.dialog_id
                      ? `dialog_${formData.button_name || Date.now()}`
                      : formData.dialog_id,
                  });
                }}
                className="mt-1 w-4 h-4 text-orange-600 rounded focus:ring-orange-500"
              />
              <div className="flex-1">
                <div className="font-medium text-gray-900">Dialog Ekranı Aç</div>
                <div className="text-sm text-gray-600">
                  Kullanıcıya bir dialog penceresi gösterir
                </div>
              </div>
            </label>

            {/* Change Status */}
            <label className={`flex items-start gap-3 p-3 border-2 rounded-lg cursor-pointer transition-colors hover:bg-orange-50 ${formData.button_action_types.includes('change_status') ? 'border-orange-500 bg-orange-50' : 'border-gray-200 bg-white'}`}>
              <input
                type="checkbox"
                checked={formData.button_action_types.includes('change_status')}
                onChange={(e) => {
                  const newTypes = e.target.checked
                    ? [...formData.button_action_types, 'change_status' as const]
                    : formData.button_action_types.filter(t => t !== 'change_status');
                  setFormData({
                    ...formData,
                    button_action_types: newTypes,
                  });
                }}
                className="mt-1 w-4 h-4 text-orange-600 rounded focus:ring-orange-500"
              />
              <div className="flex-1">
                <div className="font-medium text-gray-900">Statü Değiştir</div>
                <div className="text-sm text-gray-600">
                  Seçilen hedef statüye direkt geçer
                </div>
                {formData.button_action_types.includes('change_status') && (
                  <div className="mt-3 pl-3 border-l-2 border-orange-300 space-y-4">
                    {/* Status Target Column */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Statü Kolonu <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={formData.status_target_column}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            status_target_column: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 bg-white"
                        required={formData.button_action_types.includes('change_status')}
                      >
                        <option value="">Seçin...</option>
                        {dataTableColumns
                          .filter((col) => col.is_status_column)
                          .map((col) => (
                            <option key={col.id} value={col.column_name}>
                              {col.display_name} ({col.column_name})
                            </option>
                          ))}
                      </select>
                      {dataTableColumns.filter((col) => col.is_status_column).length === 0 && (
                        <p className="text-xs text-red-600 mt-1">
                          ⚠️ Veri işleme tablosunda statü kolonu yok! Önce statü kolonu oluşturun.
                        </p>
                      )}
                    </div>

                    {/* Target Status */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Hedef Statü <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={formData.target_status}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            target_status: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 bg-white"
                        required={formData.button_action_types.includes('change_status')}
                      >
                        <option value="">Seçin...</option>
                        {statusOptions.map((option: any) => (
                          <option key={option.value} value={option.label}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      {statusOptions.length === 0 && formData.status_target_column && (
                        <p className="text-xs text-orange-600 mt-1">
                          ⚠️ Seçilen statü kolonunda statü seçenekleri tanımlı değil!
                        </p>
                      )}
                      {!formData.status_target_column && (
                        <p className="text-xs text-gray-500 mt-1">
                          💡 Önce statü kolonunu seçin
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </label>

            {/* Confirm Dropdown */}
            <label className={`flex items-start gap-3 p-3 border-2 rounded-lg cursor-pointer transition-colors hover:bg-orange-50 ${formData.button_action_types.includes('confirm_dropdown') ? 'border-orange-500 bg-orange-50' : 'border-gray-200 bg-white'}`}>
              <input
                type="checkbox"
                checked={formData.button_action_types.includes('confirm_dropdown')}
                onChange={(e) => {
                  const newTypes = e.target.checked
                    ? [...formData.button_action_types, 'confirm_dropdown' as const]
                    : formData.button_action_types.filter(t => t !== 'confirm_dropdown');
                  setFormData({
                    ...formData,
                    button_action_types: newTypes,
                  });
                }}
                className="mt-1 w-4 h-4 text-orange-600 rounded focus:ring-orange-500"
              />
              <div className="flex-1">
                <div className="font-medium text-gray-900">Droplist Onaylama</div>
                <div className="text-sm text-gray-600">
                  Droplist kolonunda yapılan seçimi onaylar ve veri tabanına yazar
                </div>
                {formData.button_action_types.includes('confirm_dropdown') && (
                  <div className="mt-3 pl-3 border-l-2 border-orange-300 space-y-4">
                    {/* Droplist Lock Mode - Radio Buttons */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-3">
                        İşlem Tipi <span className="text-red-500">*</span>
                      </label>
                      <div className="space-y-2">
                        <label className={`flex items-center gap-3 p-3 border-2 rounded-lg cursor-pointer transition-colors hover:bg-blue-50 ${formData.droplist_lock_mode === 'lock' ? 'border-blue-500 bg-blue-50' : 'border-gray-200 bg-white'}`}>
                          <input
                            type="radio"
                            name="droplist_lock_mode"
                            value="lock"
                            checked={formData.droplist_lock_mode === 'lock'}
                            onChange={(e) => {
                              console.log('🔒 Kilitle seçildi');
                              setFormData({
                                ...formData,
                                droplist_lock_mode: 'lock',
                              });
                            }}
                            className="text-blue-600 focus:ring-blue-500"
                          />
                          <div className="flex-1">
                            <div className="font-medium text-gray-900">🔒 Kilitle</div>
                            <div className="text-xs text-gray-600">
                              Droplist seçimini onayla ve kilitle (readonly yap)
                            </div>
                          </div>
                        </label>

                        <label className={`flex items-center gap-3 p-3 border-2 rounded-lg cursor-pointer transition-colors hover:bg-green-50 ${formData.droplist_lock_mode === 'unlock' ? 'border-green-500 bg-green-50' : 'border-gray-200 bg-white'}`}>
                          <input
                            type="radio"
                            name="droplist_lock_mode"
                            value="unlock"
                            checked={formData.droplist_lock_mode === 'unlock'}
                            onChange={(e) => {
                              console.log('🔓 Kilidi Aç seçildi');
                              setFormData({
                                ...formData,
                                droplist_lock_mode: 'unlock',
                              });
                            }}
                            className="text-green-600 focus:ring-green-500"
                          />
                          <div className="flex-1">
                            <div className="font-medium text-gray-900">🔓 Kilidi Aç</div>
                            <div className="text-xs text-gray-600">
                              Kilitli droplist'i tekrar düzenlenebilir hale getir
                            </div>
                          </div>
                        </label>
                      </div>
                    </div>

                    {/* Droplist Column Selection */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Droplist Kolonu <span className="text-red-500">*</span>
                      </label>
                    <select
                      value={formData.dropdown_target_column}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          dropdown_target_column: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 bg-white"
                      required={formData.button_action_types.includes('confirm_dropdown')}
                    >
                      <option value="">Seçin...</option>
                      {dataTableColumns
                        .filter((col) => col.is_dropdown)
                        .map((col) => (
                          <option key={col.id} value={col.column_name}>
                            {col.display_name} ({col.column_name})
                          </option>
                        ))}
                    </select>
                    {dataTableColumns.filter((col) => col.is_dropdown).length === 0 && (
                      <p className="text-xs text-red-600 mt-1">
                        ⚠️ Veri işleme tablosunda droplist kolonu yok! Önce droplist kolonu oluşturun.
                      </p>
                    )}
                    </div>
                  </div>
                )}
              </div>
            </label>

            {/* Open PDF */}
            <label className={`flex items-start gap-3 p-3 border-2 rounded-lg cursor-pointer transition-colors hover:bg-orange-50 ${formData.button_action_types.includes('open_pdf') ? 'border-orange-500 bg-orange-50' : 'border-gray-200 bg-white'}`}>
              <input
                type="checkbox"
                checked={formData.button_action_types.includes('open_pdf')}
                onChange={(e) => {
                  const newTypes = e.target.checked
                    ? [...formData.button_action_types, 'open_pdf' as const]
                    : formData.button_action_types.filter(t => t !== 'open_pdf');
                  setFormData({
                    ...formData,
                    button_action_types: newTypes,
                  });
                }}
                className="mt-1 w-4 h-4 text-orange-600 rounded focus:ring-orange-500"
              />
              <div className="flex-1">
                <div className="font-medium text-gray-900">PDF Aç</div>
                <div className="text-sm text-gray-600">
                  Kayda ait PDF dosyasını sistem görüntüleyicide açar
                </div>
                {formData.button_action_types.includes('open_pdf') && (
                  <div className="mt-3 pl-3 border-l-2 border-orange-300 space-y-4">
                    {/* PDF Column Selection */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        PDF Dosya Adı Kolonu <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={formData.pdf_column_name}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            pdf_column_name: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 bg-white"
                        required={formData.button_action_types.includes('open_pdf')}
                      >
                        <option value="">Seçin...</option>
                        {dataTableColumns.map((col) => (
                          <option key={col.id} value={col.column_name}>
                            {col.display_name} ({col.column_name})
                          </option>
                        ))}
                      </select>
                      <p className="text-xs text-gray-500 mt-1">
                        PDF dosya adının saklandığı kolon
                      </p>
                    </div>

                    {/* PDF Folder Path */}
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        PDF Klasör Yolu <span className="text-red-500">*</span>
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="/home/user/pdfs/"
                          value={formData.pdf_folder_path}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              pdf_folder_path: e.target.value,
                            })
                          }
                          className="flex-1 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 bg-white"
                          required={formData.button_action_types.includes('open_pdf')}
                        />
                        <button
                          type="button"
                          onClick={() => setShowFolderBrowser(true)}
                          className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700"
                        >
                          📁 Gözat
                        </button>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        PDF dosyalarının aranacağı klasör
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </label>

            {/* Delete Record */}
            <label className={`flex items-start gap-3 p-3 border-2 rounded-lg cursor-pointer transition-colors hover:bg-red-50 ${formData.button_action_types.includes('delete_record') ? 'border-red-500 bg-red-50' : 'border-gray-200 bg-white'}`}>
              <input
                type="checkbox"
                checked={formData.button_action_types.includes('delete_record')}
                onChange={(e) => {
                  const newTypes = e.target.checked
                    ? [...formData.button_action_types, 'delete_record' as const]
                    : formData.button_action_types.filter(t => t !== 'delete_record');
                  setFormData({
                    ...formData,
                    button_action_types: newTypes,
                  });
                }}
                className="mt-1 w-4 h-4 text-red-600 rounded focus:ring-red-500"
              />
              <div className="flex-1">
                <div className="font-medium text-gray-900">Kayıt Sil</div>
                <div className="text-sm text-gray-600">
                  Seçili kaydı ID bazlı olarak siler
                </div>
                {formData.button_action_types.includes('delete_record') && (
                  <div className="mt-3 pl-3 border-l-2 border-red-300 space-y-3">
                    <div className="text-sm font-medium text-gray-700 mb-2">Silme Türü:</div>

                    {/* Hard Delete */}
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="delete_mode"
                        value="hard"
                        checked={formData.delete_mode === 'hard'}
                        onChange={(e) => setFormData({ ...formData, delete_mode: 'hard' })}
                        className="mt-0.5 w-4 h-4 text-red-600"
                      />
                      <div className="flex-1">
                        <div className="font-medium text-gray-800">Hard Delete</div>
                        <div className="text-xs text-gray-600">Kaydı kalıcı olarak siler (geri alınamaz)</div>
                      </div>
                    </label>

                    {/* Soft Delete */}
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="delete_mode"
                        value="soft"
                        checked={formData.delete_mode === 'soft'}
                        onChange={(e) => setFormData({ ...formData, delete_mode: 'soft' })}
                        className="mt-0.5 w-4 h-4 text-orange-600"
                      />
                      <div className="flex-1">
                        <div className="font-medium text-gray-800">Soft Delete</div>
                        <div className="text-xs text-gray-600">Kaydı silinmiş olarak işaretler (geri getirilebilir)</div>
                      </div>
                    </label>

                    {/* Snapshot & Delete */}
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="delete_mode"
                        value="snapshot"
                        checked={formData.delete_mode === 'snapshot'}
                        onChange={(e) => setFormData({ ...formData, delete_mode: 'snapshot' })}
                        className="mt-0.5 w-4 h-4 text-blue-600"
                      />
                      <div className="flex-1">
                        <div className="font-medium text-gray-800">Snapshot & Delete</div>
                        <div className="text-xs text-gray-600">Kaydın kopyasını alır, sonra siler</div>
                      </div>
                    </label>

                    {/* Snapshot Configuration */}
                    {formData.delete_mode === 'snapshot' && (
                      <div className="ml-6 mt-3 space-y-3 p-3 bg-blue-50 border border-blue-200 rounded">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Snapshot Tablosu <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            placeholder="deleted_records"
                            value={formData.snapshot_target_table}
                            onChange={(e) => setFormData({ ...formData, snapshot_target_table: e.target.value })}
                            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                            required={formData.delete_mode === 'snapshot'}
                          />
                          <p className="text-xs text-gray-500 mt-1">Silinen kayıtların kopyalanacağı tablo adı</p>
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Snapshot Kolonları
                          </label>
                          <input
                            type="text"
                            placeholder="id, ad, soyad, tarih (virgülle ayırın)"
                            value={formData.snapshot_columns.join(', ')}
                            onChange={(e) => {
                              const cols = e.target.value.split(',').map(c => c.trim()).filter(c => c);
                              setFormData({ ...formData, snapshot_columns: cols });
                            }}
                            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                          />
                          <p className="text-xs text-gray-500 mt-1">
                            Kopyalanacak kolon isimleri (boş bırakılırsa tüm kolonlar)
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </label>
          </div>
        </div>

        {/* SECTION: Dialog Configuration (Only shown if action type is open_dialog) */}
        {formData.button_action_types.includes('open_dialog') && (
          <div className="bg-white rounded-lg p-4 space-y-4">
            <h4 className="font-semibold text-gray-900 flex items-center gap-2">
              <span className="text-lg">💬</span> Dialog Yapılandırması
            </h4>

            {/* Dialog Mode Toggle */}
            <div className="flex gap-2 p-1 bg-gray-100 rounded-lg">
              <button
                type="button"
                onClick={() => setDialogMode('select')}
                className={`flex-1 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  dialogMode === 'select'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Mevcut Dialog Seç
              </button>
              <button
                type="button"
                onClick={() => setDialogMode('create')}
                className={`flex-1 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  dialogMode === 'create'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Yeni Dialog Oluştur
              </button>
            </div>

            {/* Select Existing Dialog */}
            {dialogMode === 'select' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Dialog Seçin <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.dialog_id}
                  onChange={(e) => {
                    const selectedDialog = dialogs.find(d => d.dialog_name === e.target.value);
                    setFormData({
                      ...formData,
                      dialog_id: e.target.value,
                      dialog_title: selectedDialog?.title || '',
                    });
                    // Fetch filter columns for the selected dialog
                    fetchFilterColumns(e.target.value);
                  }}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
                  required={formData.button_action_types.includes('open_dialog')}
                >
                  <option value="">Seçin...</option>
                  {dialogs.map((dialog) => (
                    <option key={dialog.id} value={dialog.dialog_name}>
                      {dialog.title} ({dialog.dialog_name})
                    </option>
                  ))}
                </select>
                {dialogs.length === 0 && (
                  <p className="text-xs text-orange-600 mt-1">
                    ⚠️ Henüz dialog tanımlanmamış. "Yeni Dialog Oluştur" seçeneğini kullanabilirsiniz.
                  </p>
                )}
              </div>
            )}

            {/* Dialog Filtering Configuration */}
            {dialogMode === 'select' && formData.dialog_id && (
              <div className="space-y-3 p-4 bg-indigo-50 border border-indigo-200 rounded-lg mt-4">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="dialog_filter_enabled"
                    checked={formData.dialog_filter_enabled}
                    onChange={(e) =>
                      setFormData({ ...formData, dialog_filter_enabled: e.target.checked })
                    }
                    className="w-4 h-4 text-indigo-600 rounded focus:ring-2 focus:ring-indigo-500"
                  />
                  <label htmlFor="dialog_filter_enabled" className="text-sm font-medium text-indigo-900 cursor-pointer">
                    🔍 Satır Bazlı Filtreleme
                  </label>
                </div>

                {formData.dialog_filter_enabled && (
                  <div className="ml-6 space-y-3">
                    <p className="text-xs text-indigo-700">
                      Butona tıklandığında, dialog sadece ilgili satırla eşleşen kayıtları gösterecek.
                    </p>

                    {loadingFilterColumns ? (
                      <div className="flex items-center gap-2 text-sm text-indigo-600">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Kolonlar yükleniyor...
                      </div>
                    ) : filterColumns.length === 0 ? (
                      <div className="text-sm text-orange-600 bg-orange-50 border border-orange-200 rounded p-2">
                        ⚠️ Bu dialog için filtreleme kolonları bulunamadı.
                      </div>
                    ) : (
                      <>
                        {/* Filter Column Selection */}
                        <div>
                          <label className="block text-sm font-medium text-indigo-900 mb-1">
                            Eşleştirme Kolonu <span className="text-red-500">*</span>
                          </label>
                          <select
                            required={formData.dialog_filter_enabled}
                            value={formData.dialog_filter_column}
                            onChange={(e) =>
                              setFormData({ ...formData, dialog_filter_column: e.target.value })
                            }
                            className="w-full px-3 py-2 border border-indigo-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                          >
                            <option value="">Kolon seçin...</option>
                            {filterColumns.map((col: any) => (
                              <option key={col.column_name} value={col.column_name}>
                                {col.display_name} ({col.column_name}) - {col.data_type}
                              </option>
                            ))}
                          </select>
                          <p className="text-xs text-indigo-600 mt-1">
                            ℹ️ Dialog tablosundaki bu kolon, satırın ID'si ile eşleştirilecek
                          </p>
                        </div>

                        {/* Row ID Source Column (Advanced) */}
                        <div>
                          <label className="block text-sm font-medium text-indigo-900 mb-1">
                            Satır Kaynak Kolonu
                          </label>
                          <select
                            value={formData.row_id_source_column}
                            onChange={(e) =>
                              setFormData({ ...formData, row_id_source_column: e.target.value })
                            }
                            className="w-full px-3 py-2 border border-indigo-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                          >
                            <option value="id">id (varsayılan)</option>
                            {columns.map((col: Column) => (
                              <option key={col.column_name} value={col.column_name}>
                                {col.display_name} ({col.column_name})
                              </option>
                            ))}
                          </select>
                          <p className="text-xs text-indigo-600 mt-1">
                            ℹ️ Tıklanan satırdan alınacak değerin kolonu (genelde "id")
                          </p>
                        </div>

                        {/* Date-based Filtering */}
                        <div className="mt-4 pt-4 border-t border-indigo-200">
                          <div className="flex items-center gap-2 mb-3">
                            <input
                              type="checkbox"
                              id="dialog_date_filter_enabled"
                              checked={formData.dialog_date_filter_enabled}
                              onChange={(e) =>
                                setFormData({ ...formData, dialog_date_filter_enabled: e.target.checked })
                              }
                              className="w-4 h-4 text-green-600 rounded focus:ring-2 focus:ring-green-500"
                            />
                            <label htmlFor="dialog_date_filter_enabled" className="text-sm font-medium text-green-900 cursor-pointer">
                              📅 Aynı Gün Filtreleme
                            </label>
                          </div>

                          {formData.dialog_date_filter_enabled && (
                            <div className="ml-6 space-y-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                              <p className="text-xs text-green-700 mb-2">
                                Sadece kayıt ile aynı günde oluşturulan veriler gösterilecek.
                              </p>

                              {/* Dialog Date Column */}
                              <div>
                                <label className="block text-sm font-medium text-green-900 mb-1">
                                  Dialog Tarih Kolonu
                                </label>
                                <select
                                  value={formData.dialog_date_filter_column}
                                  onChange={(e) =>
                                    setFormData({ ...formData, dialog_date_filter_column: e.target.value })
                                  }
                                  className="w-full px-3 py-2 border border-green-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                                >
                                  <option value="created_at">created_at (varsayılan)</option>
                                  {filterColumns.map((col: any) => (
                                    <option key={col.column_name} value={col.column_name}>
                                      {col.display_name} ({col.column_name})
                                    </option>
                                  ))}
                                </select>
                                <p className="text-xs text-green-600 mt-1">
                                  Dialog tablosunda tarih karşılaştırması yapılacak kolon
                                </p>
                              </div>

                              {/* Row Date Source Column */}
                              <div>
                                <label className="block text-sm font-medium text-green-900 mb-1">
                                  Kaynak Tarih Kolonu
                                </label>
                                <select
                                  value={formData.row_date_source_column}
                                  onChange={(e) =>
                                    setFormData({ ...formData, row_date_source_column: e.target.value })
                                  }
                                  className="w-full px-3 py-2 border border-green-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
                                >
                                  <option value="created_at">created_at (varsayılan)</option>
                                  {columns.map((col: Column) => (
                                    <option key={col.column_name} value={col.column_name}>
                                      {col.display_name} ({col.column_name})
                                    </option>
                                  ))}
                                </select>
                                <p className="text-xs text-green-600 mt-1">
                                  Tıklanan satırdan alınacak tarih kolonu
                                </p>
                              </div>
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Create New Dialog */}
            {dialogMode === 'create' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Dialog ID <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.dialog_id}
                    onChange={(e) =>
                      setFormData({ ...formData, dialog_id: e.target.value })
                    }
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Otomatik oluşturuldu"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    ozelbutonolustur.py'de bu ID ile eşleştirilecek
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Dialog Başlığı
                  </label>
                  <input
                    type="text"
                    value={formData.dialog_title}
                    onChange={(e) =>
                      setFormData({ ...formData, dialog_title: e.target.value })
                    }
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Yeni Kayıt Ekle"
                  />
                </div>

                <DialogFieldBuilder
                  fields={formData.dialog_config?.fields || []}
                  onChange={(fields) =>
                    setFormData({
                      ...formData,
                      dialog_config: { fields },
                    })
                  }
                />
              </div>
            )}
          </div>
        )}

        {/* Auto Trigger Timestamp */}
        {formData.data_table && (
          <div className="space-y-3 p-4 bg-purple-50 border border-purple-200 rounded-lg">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="auto_trigger_timestamp"
                checked={formData.auto_trigger_timestamp}
                onChange={(e) =>
                  setFormData({ ...formData, auto_trigger_timestamp: e.target.checked })
                }
                className="w-4 h-4 text-purple-600 rounded focus:ring-2 focus:ring-purple-500"
              />
              <label htmlFor="auto_trigger_timestamp" className="text-sm font-medium text-purple-900 cursor-pointer">
                ⏰ Otomatik Tarih/Saat Tetikleme
              </label>
            </div>

            {formData.auto_trigger_timestamp && (
              <div className="ml-6 space-y-3">
                <p className="text-xs text-purple-700">
                  Buton tıklandığında seçilen kolona otomatik olarak o anki tarih/saat yazılacak.
                </p>

                {dateTimeColumns.length === 0 ? (
                  <div className="text-sm text-orange-600 bg-orange-50 border border-orange-200 rounded p-2">
                    ⚠️ Veri işleme tablosunda date/datetime/time tipinde kolon bulunamadı.
                  </div>
                ) : (
                  <>
                    {/* Column Selection */}
                    <div>
                      <label className="block text-sm font-medium text-purple-900 mb-1">
                        Hedef Kolon <span className="text-red-500">*</span>
                      </label>
                      <select
                        required={formData.auto_trigger_timestamp}
                        value={formData.auto_trigger_column}
                        onChange={(e) =>
                          setFormData({ ...formData, auto_trigger_column: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-purple-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
                      >
                        <option value="">Kolon seçin...</option>
                        {dateTimeColumns.map((col: any) => (
                          <option key={col.id} value={col.column_name}>
                            {col.display_name} ({col.column_name}) - {col.data_type}
                          </option>
                        ))}
                      </select>
                      <p className="text-xs text-purple-600 mt-1">
                        ℹ️ Tarih/saat formatı kolon tipine göre otomatik belirlenecek (SQLite uyumlu)
                      </p>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* Submit Buttons */}
        <div className="flex gap-3 pt-4 border-t">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            İptal
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                {buttonId ? 'Güncelleniyor...' : 'Ekleniyor...'}
              </>
            ) : (
              <>
                <Check className="w-5 h-5" />
                {buttonId ? 'Güncelle' : 'Ekle'}
              </>
            )}
          </button>
        </div>
      </form>

      {/* Folder Browser Modal */}
      <FolderBrowser
        isOpen={showFolderBrowser}
        onClose={() => setShowFolderBrowser(false)}
        onSelect={(path) => {
          setFormData({ ...formData, pdf_folder_path: path });
          setShowFolderBrowser(false);
        }}
        initialPath={formData.pdf_folder_path}
      />
    </div>
  );
}
