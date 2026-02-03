/**
 * API Client for Dynamic Application Engine
 * Handles all communication with the Django backend
 */
import axios, { AxiosInstance, AxiosError } from 'axios';
import type {
  TableMetadata,
  TableDataResponse,
  RowDataResponse,
  ActionDispatchRequest,
  ActionDispatchResponse,
  TriggerConfig,
  TriggerConfigList,
  TriggerLog,
  TriggerStats,
  TableRelationship,
} from '@/types';

class ApiClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: '/api',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Request interceptor for auth token
    this.client.interceptors.request.use(
      (config) => {
        const token = localStorage.getItem('access_token'); // Changed from 'auth_token' to 'access_token'
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => response,
      (error: AxiosError<any>) => {
        if (error.response?.status === 401) {
          // Unauthorized - redirect to login
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
          window.location.href = '/login';
        }

        // Extract error message
        const errorMessage =
          error.response?.data?.message ||
          error.response?.data?.detail ||
          error.message ||
          'An error occurred';

        return Promise.reject({
          message: errorMessage,
          status: error.response?.status,
          data: error.response?.data,
        });
      }
    );
  }

  // Generic HTTP methods for direct API access
  async get(url: string, config?: any) {
    const response = await this.client.get(url, config);
    return response;
  }

  async post(url: string, data?: any, config?: any) {
    const response = await this.client.post(url, data, config);
    return response;
  }

  async put(url: string, data?: any, config?: any) {
    const response = await this.client.put(url, data, config);
    return response;
  }

  async delete(url: string, config?: any) {
    const response = await this.client.delete(url, config);
    return response;
  }

  // Metadata API
  async getTableList(): Promise<TableMetadata[]> {
    // Only fetch tables meant for sidebar (display_location='page')
    const response = await this.client.get('/metadata/tables/?display_location=page');
    return response.data;
  }

  async getTableSchema(tableName: string): Promise<TableMetadata> {
    const response = await this.client.get(`/metadata/tables/${tableName}/schema/`);
    return response.data;
  }

  async getTableData(
    tableName: string,
    params?: {
      page?: number;
      page_size?: number;
      sort?: string;
      sort_order?: 'asc' | 'desc';
      filters?: Record<string, any>;
    }
  ): Promise<TableDataResponse> {
    // Convert filters object to JSON string for backend
    const processedParams = {
      ...params,
      filters: params?.filters ? JSON.stringify(params.filters) : undefined,
    };
    const response = await this.client.get(`/metadata/tables/${tableName}/data/`, { params: processedParams });
    return response.data;
  }

  async getRowData(tableName: string, rowId: number): Promise<RowDataResponse> {
    const response = await this.client.get(`/metadata/tables/${tableName}/row/`, {
      params: { id: rowId },
    });
    return response.data;
  }

  // Action Dispatcher API
  async dispatchAction(request: ActionDispatchRequest): Promise<ActionDispatchResponse> {
    const response = await this.client.post('/actions/dispatch/', request);
    return response.data;
  }

  async getAvailableFunctions(): Promise<Record<string, { name: string; doc: string }>> {
    const response = await this.client.get('/actions/functions/');
    return response.data.functions;
  }

  // Database Management API
  async getCompanyDatabases() {
    const response = await this.client.get('/database/companies/');
    return response.data;
  }

  async testDatabaseConnection(companyCode: string) {
    const response = await this.client.post(`/database/companies/${companyCode}/test_connection/`);
    return response.data;
  }

  async reloadDatabases() {
    const response = await this.client.post('/database/companies/reload_databases/');
    return response.data;
  }

  // Error Logging API
  async getErrorLogs(params?: {
    page?: number;
    severity?: string;
    error_type?: string;
    is_resolved?: boolean;
  }) {
    const response = await this.client.get('/errors/logs/', { params });
    return response.data;
  }

  async getErrorStats() {
    const response = await this.client.get('/errors/logs/stats/');
    return response.data;
  }

  async resolveError(errorId: number, notes?: string) {
    const response = await this.client.post(`/errors/logs/${errorId}/resolve/`, { notes });
    return response.data;
  }

  // PDF API
  getPdfUrl(filename: string): string {
    return `/pdfs/${filename}`;
  }

  // Export API
  async exportTableToPdf(
    tableName: string,
    filters?: Record<string, any>
  ): Promise<Blob> {
    try {
      const response = await this.client.post(
        `/metadata/tables/${tableName}/export_pdf/`,
        { filters },
        { responseType: 'blob' }
      );
      return response.data;
    } catch (error: any) {
      // If error response is a blob, convert it to JSON to get the error message
      if (error.response?.data instanceof Blob) {
        const text = await error.response.data.text();
        try {
          const errorData = JSON.parse(text);
          throw new Error(errorData.error || 'PDF dışa aktarma başarısız');
        } catch {
          throw new Error('PDF dışa aktarma başarısız');
        }
      }
      throw error;
    }
  }

  async exportTableToExcel(
    tableName: string,
    filters?: Record<string, any>
  ): Promise<Blob> {
    try {
      const response = await this.client.post(
        `/metadata/tables/${tableName}/export_excel/`,
        { filters },
        { responseType: 'blob' }
      );
      return response.data;
    } catch (error: any) {
      // If error response is a blob, convert it to JSON to get the error message
      if (error.response?.data instanceof Blob) {
        const text = await error.response.data.text();
        try {
          const errorData = JSON.parse(text);
          throw new Error(errorData.error || 'Excel dışa aktarma başarısız');
        } catch {
          throw new Error('Excel dışa aktarma başarısız');
        }
      }
      throw error;
    }
  }

  // Authentication API
  async login(username: string, password: string) {
    const response = await this.client.post('/auth/login/', { username, password });
    const { access, refresh } = response.data;
    localStorage.setItem('auth_token', access);
    localStorage.setItem('refresh_token', refresh);
    return response.data;
  }

  async logout() {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('refresh_token');
  }

  async refreshToken() {
    const refreshToken = localStorage.getItem('refresh_token');
    if (!refreshToken) {
      throw new Error('No refresh token available');
    }

    const response = await this.client.post('/auth/refresh/', { refresh: refreshToken });
    const { access } = response.data;
    localStorage.setItem('auth_token', access);
    return response.data;
  }

  // Schema Builder API
  async createTableWithMetadata(data: {
    table_name: string;
    display_name: string;
    database_alias: string;
    display_location?: 'page' | 'dialog_only';
    icon?: string;
    description?: string;
    default_page_size?: number;
    default_sort_column?: string;
    default_sort_order?: 'asc' | 'desc';
    allow_export_pdf?: boolean;
    allow_export_excel?: boolean;
    is_parent?: boolean;
    is_child?: boolean;
    parent_table?: string;
    parent_visibility?: 'sidebar' | 'hidden' | 'both';
    columns: Array<{
      column_name: string;
      display_name: string;
      data_type: string;
      input_type: string;
      is_visible_in_table?: boolean;
      is_visible_in_form?: boolean;
      is_required?: boolean;
      is_sortable?: boolean;
      is_filterable?: boolean;
      max_length?: number;
      default_value?: string;
      is_dropdown?: boolean;
      dropdown_options?: string;
      is_status_column?: boolean;
      status_options?: Array<{label: string; color: string; blink: boolean}>;
    }>;
  }) {
    const response = await this.client.post('/schema/create-table/', data);
    return response.data;
  }

  async updateTableMetadata(tableId: number, data: {
    display_name?: string;
    description?: string;
    icon?: string;
    default_page_size?: number;
    default_sort_column?: string;
    default_sort_order?: 'asc' | 'desc';
    allow_export_pdf?: boolean;
    allow_export_excel?: boolean;
    display_location?: 'page' | 'dialog_only';
    is_parent?: boolean;
    is_child?: boolean;
    parent_table?: number;
    parent_visibility?: 'sidebar' | 'hidden' | 'both';
  }) {
    const response = await this.client.patch(`/metadata/tables/${tableId}/`, data);
    return response.data;
  }

  async addColumnToTable(data: {
    table_name: string;
    column_name: string;
    display_name: string;
    data_type: string;
    input_type: string;
    is_required?: boolean;
    default_value?: string;
  }) {
    const response = await this.client.post('/schema/add-column/', data);
    return response.data;
  }

  // Button Management API
  async createButton(data: {
    table: number;
    button_name: string;
    display_text: string;
    button_type: 'row' | 'global';
    button_style: 'primary' | 'secondary' | 'success' | 'danger' | 'warning' | 'info';
    function_name: string;
    icon?: string;
    requires_confirmation?: boolean;
    confirmation_message?: string;
    show_condition?: string;
  }) {
    const response = await this.client.post('/metadata/buttons/', data);
    return response.data;
  }

  async deleteButton(buttonId: number) {
    const response = await this.client.delete(`/metadata/buttons/${buttonId}/`);
    return response.data;
  }

  async getTableButtons(tableId: number) {
    const response = await this.client.get('/metadata/buttons/', {
      params: { table: tableId },
    });
    return response.data;
  }

  // ==================== Shared Tables API ====================

  /**
   * Get list of shared table groups
   */
  async getSharedTableGroups() {
    const response = await this.client.get('/metadata/shared-tables/');
    return response.data;
  }

  /**
   * Get a specific shared table group
   */
  async getSharedTableGroup(groupId: number) {
    const response = await this.client.get(`/metadata/shared-tables/${groupId}/`);
    return response.data;
  }

  /**
   * Analyze compatibility between tables for merging
   */
  async analyzeTableCompatibility(tableIds: number[]) {
    const response = await this.client.post('/metadata/tables/analyze-compatibility/', {
      table_ids: tableIds
    });
    return response.data;
  }

  /**
   * Create a shared table by merging multiple tables
   */
  async createSharedTable(data: {
    group_name: string;
    shared_db_table_name: string;
    table_ids: number[];
    column_mappings?: Record<string, string>;
    column_overrides?: Record<string, Record<string, any>>;
    table_configs?: Record<string, any>;
    delete_existing_data?: boolean;
    description?: string;
  }) {
    const response = await this.client.post('/metadata/tables/create-shared-table/', data);
    return response.data;
  }

  /**
   * Update a shared table group
   */
  async updateSharedTableGroup(id: number, data: {
    group_name?: string;
    description?: string;
  }) {
    const response = await this.client.patch(`/metadata/shared-tables/${id}/`, data);
    return response.data;
  }

  /**
   * Delete a shared table group
   */
  async deleteSharedTableGroup(id: number, deleteDbTable: boolean = false) {
    const response = await this.client.delete(`/metadata/shared-tables/${id}/`, {
      params: { delete_db_table: deleteDbTable }
    });
    return response.data;
  }

  // ==================== Popup API ====================

  /**
   * Get all popups
   */
  async getPopups(params?: { is_active?: boolean }) {
    const response = await this.client.get('/metadata/popups/', { params });
    return response.data;
  }

  /**
   * Get a single popup by ID
   */
  async getPopup(id: number) {
    const response = await this.client.get(`/metadata/popups/${id}/`);
    return response.data;
  }

  /**
   * Create a new popup
   */
  async createPopup(data: {
    popup_name: string;
    display_title: string;
    content_template: string;
    trigger?: string | null;
    trigger_delay_seconds?: number;
    trigger_button?: number;
    visibility_type?: string;
    allowed_roles?: string[];
    required_page?: number;
    auto_close_seconds?: number;
    show_close_button?: boolean;
    is_active?: boolean;
    priority?: number;
  }) {
    const response = await this.client.post('/metadata/popups/', data);
    return response.data;
  }

  /**
   * Update a popup
   */
  async updatePopup(id: number, data: Partial<{
    popup_name: string;
    display_title: string;
    content_template: string;
    trigger: string | null;
    trigger_delay_seconds: number;
    trigger_button: number;
    visibility_type: string;
    allowed_roles: string[];
    required_page: number;
    auto_close_seconds: number;
    show_close_button: boolean;
    is_active: boolean;
    priority: number;
  }>) {
    const response = await this.client.patch(`/metadata/popups/${id}/`, data);
    return response.data;
  }

  /**
   * Delete a popup
   */
  async deletePopup(id: number) {
    const response = await this.client.delete(`/metadata/popups/${id}/`);
    return response.data;
  }

  /**
   * Get popups for current user (filtered by permissions)
   */
  async getPopupsForUser() {
    const response = await this.client.get('/metadata/popups/for_user/');
    return response.data;
  }

  /**
   * Trigger a popup and create history record
   */
  async triggerPopup(id: number, variables?: Record<string, any>) {
    const response = await this.client.post(`/metadata/popups/${id}/trigger/`, { variables });
    return response.data;
  }

  /**
   * Get user's notification history (for bell icon)
   */
  async getMyNotifications() {
    const response = await this.client.get('/metadata/popup-history/my_notifications/');
    return response.data;
  }

  /**
   * Mark a notification as read
   */
  async markNotificationRead(id: number) {
    const response = await this.client.post(`/metadata/popup-history/${id}/mark_read/`);
    return response.data;
  }

  /**
   * Mark all notifications as read
   */
  async markAllNotificationsRead() {
    const response = await this.client.post('/metadata/popup-history/mark_all_read/');
    return response.data;
  }

  /**
   * Close a popup (mark as closed in history)
   */
  async closePopup(historyId: number) {
    const response = await this.client.post(`/metadata/popup-history/${historyId}/close/`);
    return response.data;
  }

  // ==================== Trigger System API ====================

  /**
   * Get all trigger configurations
   */
  async getTriggers(params?: {
    is_active?: boolean;
    integration?: number;
    trigger_source?: string;
  }): Promise<TriggerConfigList[]> {
    const response = await this.client.get('/metadata/triggers/', { params });
    return response.data;
  }

  /**
   * Get a single trigger configuration with full details
   */
  async getTrigger(id: number): Promise<TriggerConfig> {
    const response = await this.client.get(`/metadata/triggers/${id}/`);
    return response.data;
  }

  /**
   * Create a new trigger with conditions and actions
   */
  async createTrigger(data: {
    trigger_name: string;
    display_name: string;
    description?: string;
    is_active?: boolean;
    trigger_source: string;
    integration?: number;
    trigger_logic: string;
    priority?: number;
    max_triggers_per_minute?: number;
    condition_groups: Array<{
      group_type: string;
      group_order: number;
      conditions: Array<{
        condition_order: number;
        condition_type: string;
        payload_field_path: string;
        operator?: string;
        comparison_value?: string;
        check_table?: number;
        check_table_column?: string;
        regex_pattern?: string;
        transform_before_check?: string;
      }>;
    }>;
    actions: Array<{
      action_type: string;
      action_order: number;
      popup_template?: string;
      popup_title?: string;
      popup_auto_close?: number;
      email_template?: number;
      email_recipients?: string[];
      email_subject?: string;
      email_body_template?: string;
      sms_template?: string;
      sms_recipients?: string[];
      log_level?: string;
      log_message_template?: string;
      webhook_url?: string;
      webhook_payload_template?: any;
    }>;
  }): Promise<TriggerConfig> {
    const response = await this.client.post('/metadata/triggers/', data);
    return response.data;
  }

  /**
   * Update a trigger configuration
   */
  async updateTrigger(id: number, data: Partial<{
    trigger_name: string;
    display_name: string;
    description: string;
    is_active: boolean;
    trigger_source: string;
    integration: number;
    trigger_logic: string;
    priority: number;
    max_triggers_per_minute: number;
    condition_groups: any[];
    actions: any[];
  }>): Promise<TriggerConfig> {
    const response = await this.client.patch(`/metadata/triggers/${id}/`, data);
    return response.data;
  }

  /**
   * Delete a trigger configuration
   */
  async deleteTrigger(id: number) {
    const response = await this.client.delete(`/metadata/triggers/${id}/`);
    return response.data;
  }

  /**
   * Test a trigger with sample payload
   */
  async testTrigger(id: number, payload: Record<string, any>): Promise<{
    condition_results: any;
    final_result: boolean;
    should_trigger: boolean;
    actions_preview: any[];
  }> {
    const response = await this.client.post(`/metadata/triggers/${id}/test/`, { payload });
    return response.data;
  }

  /**
   * Get trigger execution logs
   */
  async getTriggerLogs(params?: {
    config?: number;
    integration?: number;
    status?: string;
    page?: number;
    page_size?: number;
  }): Promise<{
    count: number;
    results: TriggerLog[];
  }> {
    const response = await this.client.get('/metadata/trigger-logs/', { params });
    return response.data;
  }

  /**
   * Get a single trigger log by ID
   */
  async getTriggerLog(id: number): Promise<TriggerLog> {
    const response = await this.client.get(`/metadata/trigger-logs/${id}/`);
    return response.data;
  }

  /**
   * Get trigger execution statistics
   */
  async getTriggerStats(params?: {
    config?: number;
    integration?: number;
    days?: number;
  }): Promise<TriggerStats> {
    const response = await this.client.get('/metadata/trigger-logs/stats/', { params });
    return response.data;
  }

  // TABLE RELATIONSHIPS API

  /**
   * Get all table relationships
   */
  async getTableRelationships(params?: {
    source_table?: string;
    target_table?: string;
    relationship_type?: string;
    is_applied_to_db?: boolean;
    is_active?: boolean;
  }): Promise<TableRelationship[]> {
    const response = await this.client.get('/metadata/table-relationships/', { params });
    return response.data;
  }

  /**
   * Get a specific table relationship
   */
  async getTableRelationship(id: number): Promise<TableRelationship> {
    const response = await this.client.get(`/metadata/table-relationships/${id}/`);
    return response.data;
  }

  /**
   * Create a new table relationship
   */
  async createTableRelationship(data: Partial<TableRelationship>): Promise<TableRelationship> {
    const response = await this.client.post('/metadata/table-relationships/', data);
    return response.data;
  }

  /**
   * Update a table relationship
   */
  async updateTableRelationship(id: number, data: Partial<TableRelationship>): Promise<TableRelationship> {
    const response = await this.client.put(`/metadata/table-relationships/${id}/`, data);
    return response.data;
  }

  /**
   * Delete a table relationship
   */
  async deleteTableRelationship(id: number): Promise<void> {
    await this.client.delete(`/metadata/table-relationships/${id}/`);
  }

  /**
   * Apply relationship to database (create FK constraint)
   */
  async applyTableRelationship(id: number): Promise<{ status: string; message: string }> {
    const response = await this.client.post(`/metadata/table-relationships/${id}/apply/`);
    return response.data;
  }

  /**
   * Remove relationship from database (remove FK constraint)
   */
  async removeTableRelationship(id: number): Promise<{ status: string; message: string }> {
    const response = await this.client.post(`/metadata/table-relationships/${id}/remove/`);
    return response.data;
  }

  /**
   * Get relationships for a specific table
   */
  async getTableRelationshipsByTable(tableName: string): Promise<TableRelationship[]> {
    const response = await this.client.get(`/metadata/table-relationships/by-table/${tableName}/`);
    return response.data;
  }

  /**
   * Validate a relationship before creating
   */
  async validateTableRelationship(data: Partial<TableRelationship>): Promise<{ status: string; message?: string; errors?: any }> {
    const response = await this.client.post('/metadata/table-relationships/validate_relationship/', data);
    return response.data;
  }
}

export const apiClient = new ApiClient();
export default apiClient;
