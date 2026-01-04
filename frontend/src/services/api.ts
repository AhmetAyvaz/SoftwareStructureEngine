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
        const token = localStorage.getItem('auth_token');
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
          localStorage.removeItem('auth_token');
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
    const response = await this.client.post(
      `/metadata/tables/${tableName}/export_pdf/`,
      { filters },
      { responseType: 'blob' }
    );
    return response.data;
  }

  async exportTableToExcel(
    tableName: string,
    filters?: Record<string, any>
  ): Promise<Blob> {
    const response = await this.client.post(
      `/metadata/tables/${tableName}/export_excel/`,
      { filters },
      { responseType: 'blob' }
    );
    return response.data;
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
}

export const apiClient = new ApiClient();
export default apiClient;
