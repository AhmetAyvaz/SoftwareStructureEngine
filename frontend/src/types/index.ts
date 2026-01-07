/**
 * Type definitions for the Dynamic Application Engine
 */

export type DataType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'date'
  | 'datetime'
  | 'email'
  | 'url'
  | 'phone'
  | 'json'
  | 'file'
  | 'image';

export type InputType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'email'
  | 'password'
  | 'date'
  | 'datetime'
  | 'select'
  | 'multiselect'
  | 'checkbox'
  | 'radio'
  | 'file'
  | 'color'
  | 'richtext';

export type ButtonType = 'row' | 'global' | 'bulk' | 'genel';

export type ButtonStyle = 'primary' | 'secondary' | 'success' | 'danger' | 'warning' | 'info';

export type FormMode = 'dialog' | 'embedded' | 'separate';

export type PermissionType = 'view' | 'create' | 'edit' | 'delete' | 'export' | 'custom';

export type DataSource = 'manual' | 'auto_func' | 'external_readonly' | 'dynamic_select';

export interface StatusOption {
  label: string;
  color: string;
  blink: boolean;
}

export interface ColumnMetadata {
  id: number;
  column_name: string;
  display_name: string;
  data_type: DataType;
  input_type: InputType;
  is_visible_in_table: boolean;
  is_visible_in_form: boolean;
  is_sortable: boolean;
  is_filterable: boolean;
  is_required: boolean;
  is_unique: boolean;
  is_editable?: boolean;
  max_length?: number;
  min_value?: number;
  max_value?: number;
  validation_regex?: string;
  options?: Array<{ value: string; label: string }>;
  options_source?: string;
  order: number;
  default_value?: string;
  // Integration fields
  data_source?: DataSource;
  source_function?: string;
  field_mapping?: Record<string, string>;
  refresh_interval?: number;
  // Dropdown/Status fields
  is_dropdown?: boolean;
  dropdown_options?: string;
  is_status_column?: boolean;
  status_options?: StatusOption[];
}

export type ButtonActionType = 'default' | 'open_dialog' | 'change_status' | 'confirm_dropdown';

export interface VisibilityRule {
  id: string;
  field: string;
  operator: string;
  value: string;
  logicOperator?: 'AND' | 'OR';
}

export interface ButtonMetadata {
  id: number;
  button_name: string;
  display_text: string;
  button_type: ButtonType;
  button_style: ButtonStyle;
  icon?: string;
  function_name: string;
  show_condition?: string;
  visibility_rules?: VisibilityRule[] | null;
  requires_confirmation: boolean;
  confirmation_message?: string;
  order: number;
  dialog_id?: string;
  dialog_title?: string;
  dialog_columns?: string[];
  dialog_config?: { fields: any[] };
  // Button action type fields
  button_action_type?: ButtonActionType;
  button_action_types?: string[];
  status_direction?: 'forward' | 'backward';
  target_column?: string;
  droplist_lock_mode?: 'lock' | 'unlock';
  dropdown_target_column?: string;
  display_mode?: 'text_only' | 'icon_only' | 'icon_text';
  // Dialog filtering fields
  dialog_filter_enabled?: boolean;
  dialog_filter_column?: string;
  row_id_source_column?: string;
}

export interface PermissionMetadata {
  id: number;
  permission_type: PermissionType;
  button?: number;
  is_granted: boolean;
}

export interface TableMetadata {
  id: number;
  table_name: string;
  display_name: string;
  description?: string;
  database_alias: string;
  icon?: string;
  default_page_size: number;
  allow_export_pdf: boolean;
  allow_export_excel: boolean;
  form_mode: FormMode;
  default_sort_column?: string;
  default_sort_order?: 'asc' | 'desc';
  columns: ColumnMetadata[];
  buttons: ButtonMetadata[];
  permissions: PermissionMetadata[];
  created_at: string;
  updated_at: string;
}

export interface TableDataResponse {
  schema: TableMetadata;
  data: Record<string, any>[];
  pagination: {
    page: number;
    page_size: number;
    total_count: number;
    total_pages: number;
    has_next: boolean;
    has_previous: boolean;
  };
}

export interface RowDataResponse {
  schema: TableMetadata;
  data: Record<string, any>;
}

export interface ActionDispatchRequest {
  table_name: string;
  button_name: string;
  row_id: number | number[];
  params?: Record<string, any>;
}

export interface ActionDispatchResponse {
  status: 'success' | 'error';
  message: string;
  data?: any;
}

export interface ColumnFilter {
  column: string;
  value: any;
  operator?: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'like' | 'in';
}

export interface TableState {
  page: number;
  pageSize: number;
  sort?: string;
  sortOrder: 'asc' | 'desc';
  filters: ColumnFilter[];
  selectedRows: number[];
}

export interface ViewSettings {
  hiddenColumns: string[];
}
