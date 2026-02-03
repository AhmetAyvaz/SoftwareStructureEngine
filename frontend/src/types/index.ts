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

export interface TableRelationship {
  id: number;
  name: string;
  description: string;
  relationship_type: 'one_to_many' | 'many_to_many';
  source_table: number;
  source_table_name: string;
  source_table_display: string;
  source_column: string;
  target_table: number;
  target_table_name: string;
  target_table_display: string;
  target_column: string;
  junction_table_name?: string;
  on_delete: 'CASCADE' | 'SET_NULL' | 'PROTECT' | 'RESTRICT';
  is_active: boolean;
  is_applied_to_db: boolean;
  created_at: string;
  updated_at: string;
  created_by?: number;
  created_by_username?: string;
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

// Popup Types
export type PopupVisibilityType = 'all' | 'roles' | 'page_access';
export type PopupHistoryStatus = 'shown' | 'closed' | 'auto_closed' | 'expired';

export interface PopupMetadata {
  id: number;
  popup_name: string;
  display_title: string;
  content_template: string;
  trigger?: string | null;
  trigger_delay_seconds: number;
  trigger_button?: number;
  trigger_button_name?: string;
  visibility_type: PopupVisibilityType;
  visibility_type_display: string;
  allowed_roles: string[];
  required_page?: number;
  required_page_name?: string;
  auto_close_seconds: number;
  show_close_button: boolean;
  is_active: boolean;
  priority: number;
  variables: string[];
  created_at: string;
  updated_at: string;
}

export interface PopupHistory {
  id: number;
  popup: number;
  popup_title: string;
  popup_name: string;
  user: number;
  username: string;
  rendered_content: string;
  variable_values: Record<string, any>;
  status: PopupHistoryStatus;
  status_display: string;
  is_read: boolean;
  shown_at: string;
  closed_at?: string;
}

export interface PopupNotificationResponse {
  notifications: PopupHistory[];
  unread_count: number;
}

export interface PopupTriggerResponse {
  id: number;
  popup_id: number;
  popup_title: string;
  rendered_content: string;
  auto_close_seconds: number;
  show_close_button: boolean;
}

// ==================== TRIGGER SYSTEM TYPES ====================

export type TriggerSource = 'integration_webhook' | 'table_change' | 'periodic' | 'manual';
export type TriggerLogic = 'if_conditions_met' | 'if_conditions_fail';
export type ConditionType = 'field_comparison' | 'field_exists_in_table' | 'field_not_exists_in_table' | 'field_regex' | 'custom_expression';
export type ConditionOperator = 'equals' | 'not_equals' | 'greater_than' | 'less_than' | 'contains' | 'not_contains' | 'starts_with' | 'ends_with' | 'in_list' | 'not_in_list' | 'is_null' | 'is_not_null';
export type ConditionGroupType = 'AND' | 'OR';
export type ActionType = 'show_popup' | 'send_email' | 'send_sms' | 'log_message' | 'call_webhook' | 'update_record';
export type LogLevel = 'DEBUG' | 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';
export type TriggerLogStatus = 'success' | 'partial_success' | 'failed' | 'skipped';

export interface TriggerCondition {
  id?: number;
  condition_order: number;
  condition_type: ConditionType;
  condition_type_display?: string;
  payload_field_path: string;
  operator?: ConditionOperator;
  operator_display?: string;
  comparison_value?: string;
  check_table?: number;
  check_table_name?: string;
  check_table_column?: string;
  regex_pattern?: string;
  transform_before_check?: string;
  transform_display?: string;
}

export interface TriggerConditionGroup {
  id?: number;
  group_type: ConditionGroupType;
  group_type_display?: string;
  group_order: number;
  conditions: TriggerCondition[];
}

export interface TriggerAction {
  id?: number;
  action_type: ActionType;
  action_type_display?: string;
  action_order: number;
  // Popup fields
  popup_template?: string;
  popup_title?: string;
  popup_auto_close?: number;
  // Email fields
  email_template?: number;
  email_template_name?: string;
  email_recipients?: string[];
  email_subject?: string;
  email_body_template?: string;
  // SMS fields
  sms_template?: string;
  sms_recipients?: string[];
  // Log fields
  log_level?: LogLevel;
  log_level_display?: string;
  log_message_template?: string;
  // Webhook fields
  webhook_url?: string;
  webhook_payload_template?: any;
}

export interface TriggerConfig {
  id: number;
  trigger_name: string;
  display_name: string;
  description?: string;
  is_active: boolean;
  trigger_source: TriggerSource;
  trigger_source_display: string;
  integration?: number;
  integration_name?: string;
  trigger_logic: TriggerLogic;
  trigger_logic_display: string;
  priority: number;
  max_triggers_per_minute: number;
  trigger_count: number;
  last_triggered_at?: string;
  condition_groups: TriggerConditionGroup[];
  actions: TriggerAction[];
  created_at: string;
  updated_at: string;
}

export interface TriggerConfigList {
  id: number;
  trigger_name: string;
  display_name: string;
  is_active: boolean;
  trigger_source: TriggerSource;
  trigger_source_display: string;
  integration?: number;
  integration_name?: string;
  trigger_logic: TriggerLogic;
  trigger_logic_display: string;
  trigger_count: number;
  last_triggered_at?: string;
  condition_count: number;
  action_count: number;
  created_at: string;
}

export interface TriggerLog {
  id: number;
  config?: number;
  config_name?: string;
  config_display_name?: string;
  integration?: number;
  integration_name?: string;
  triggered_at: string;
  payload: any;
  conditions_result: any;
  final_result: boolean;
  actions_taken: any[];
  status: TriggerLogStatus;
  status_display: string;
  error_message?: string;
  execution_time_ms: number;
}

export interface TriggerStats {
  total: number;
  success: number;
  failed: number;
  skipped: number;
  avg_execution_time: number;
}

// ============================================================================
// PERMISSION TYPES
// ============================================================================

export interface PagePermission {
  id?: number;
  role?: number;
  role_name?: string;
  page_path: string;
  page_name: string;
  can_access: boolean;
}

export interface TablePermission {
  id?: number;
  role?: number;
  role_name?: string;
  table_name: string;
  can_view: boolean;
  can_create: boolean;
  can_update: boolean;
  can_delete: boolean;
  can_export_pdf: boolean;
  can_export_excel: boolean;
  can_change_view_settings: boolean;
}

export interface ButtonPermission {
  id?: number;
  role?: number;
  role_name?: string;
  button_id: number;
  button_name: string;
  table_name: string;
  can_see: boolean;
}

export interface UserVisibilityPermission {
  id?: number;
  role?: number;
  role_name?: string;
  visible_user: number;
  visible_user_username?: string;
  visible_user_full_name?: string;
  can_view: boolean;
}

export interface SystemPermissions {
  can_manage_users: boolean;
  can_manage_roles: boolean;
  can_manage_tables: boolean;
  can_manage_buttons: boolean;
  can_manage_columns: boolean;
  can_manage_dialogs: boolean;
  can_manage_integrations: boolean;
  can_manage_triggers: boolean;
  can_manage_reports: boolean;
  can_manage_matchings: boolean;
  can_export_data: boolean;
}

export interface UserPermissions {
  system: SystemPermissions;
  pages: Record<string, boolean>;  // { '/integrations': true, '/triggers': false }
  tables: Record<string, {
    can_view: boolean;
    can_create: boolean;
    can_update: boolean;
    can_delete: boolean;
  }>;
  buttons: Record<number, boolean>;  // { 123: true, 456: false }
}

export interface RoleExtended {
  id?: number;
  description: string;
  can_manage_users: boolean;
  can_manage_roles: boolean;
  can_manage_tables: boolean;
  can_manage_buttons: boolean;
  can_manage_columns: boolean;
  can_manage_dialogs: boolean;
  can_manage_integrations: boolean;
  can_manage_triggers: boolean;
  can_manage_reports: boolean;
  can_manage_matchings: boolean;
  can_export_data: boolean;
  show_module_categories: boolean;  // Sidebar display mode
  created_at?: string;
  updated_at?: string;
}

export interface Role {
  id: number;
  name: string;
  permissions?: any[];
  permissions_count?: number;
  extended?: RoleExtended;
  page_permissions?: PagePermission[];
  table_permissions?: TablePermission[];
  button_permissions?: ButtonPermission[];
  user_visibility_permissions?: UserVisibilityPermission[];
}

export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  is_staff: boolean;
  is_superuser: boolean;
  is_active: boolean;
  date_joined: string;
  groups?: Role[];
  role?: Role;  // Primary role (first group) for sidebar settings
  permissions?: UserPermissions;
}
