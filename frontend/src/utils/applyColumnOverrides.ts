/**
 * Utility functions for applying column overrides to shared tables
 *
 * This module provides functions to merge master column metadata with
 * table-specific overrides, enabling the same column to behave differently
 * across different tables while maintaining a single data source.
 */

export interface ColumnMetadata {
  id: number;
  column_name: string;
  display_name: string;
  data_type: string;
  input_type: string;
  is_visible_in_table: boolean;
  is_visible_in_form: boolean;
  is_editable?: boolean;
  is_sortable: boolean;
  is_filterable: boolean;
  is_required: boolean;
  is_dropdown: boolean;
  dropdown_options?: string;
  is_status_column: boolean;
  status_options?: any;
  order: number;
  [key: string]: any;
}

export interface ColumnOverride {
  id: number;
  column: number; // column_id
  table: number; // table_id
  is_visible_in_table?: boolean | null;
  is_visible_in_form?: boolean | null;
  is_editable?: boolean | null;
  dropdown_locked?: boolean | null;
  status_filter_conditions?: any[] | null;
  display_name_override?: string | null;
}

/**
 * Apply column overrides to a list of columns for a specific table
 *
 * @param columns - Master column metadata list
 * @param overrides - Column overrides for the current table (can be object or array)
 * @returns Columns with overrides applied
 */
export function applyColumnOverrides(
  columns: ColumnMetadata[],
  overrides: ColumnOverride[] | Record<number, ColumnOverride> | null | undefined
): ColumnMetadata[] {
  // Handle null/undefined overrides
  if (!overrides) {
    return columns;
  }

  // Convert object to array if needed
  const overrideArray: ColumnOverride[] = Array.isArray(overrides)
    ? overrides
    : Object.values(overrides);

  // Create a map for O(1) lookup
  const overrideMap = new Map<number, ColumnOverride>();
  overrideArray.forEach(override => {
    overrideMap.set(override.column, override);
  });

  // Apply overrides to each column
  return columns.map(column => {
    const override = overrideMap.get(column.id);

    // No override for this column, return as-is
    if (!override) {
      return column;
    }

    // Apply overrides (null means "use default", so we check explicitly)
    return {
      ...column,
      // Only override if the value is not null/undefined
      is_visible_in_table: override.is_visible_in_table !== null && override.is_visible_in_table !== undefined
        ? override.is_visible_in_table
        : column.is_visible_in_table,

      is_visible_in_form: override.is_visible_in_form !== null && override.is_visible_in_form !== undefined
        ? override.is_visible_in_form
        : column.is_visible_in_form,

      is_editable: override.is_editable !== null && override.is_editable !== undefined
        ? override.is_editable
        : column.is_editable,

      dropdown_locked: override.dropdown_locked !== null && override.dropdown_locked !== undefined
        ? override.dropdown_locked
        : column.dropdown_locked || false,

      display_name: override.display_name_override || column.display_name,

      // Add override info for debugging/UI
      _has_override: true,
      _override_id: override.id,
      _status_filter: override.status_filter_conditions
    };
  });
}

/**
 * Get visible columns for table view (respecting visibility overrides)
 */
export function getVisibleTableColumns(
  columns: ColumnMetadata[],
  overrides?: ColumnOverride[] | Record<number, ColumnOverride> | null
): ColumnMetadata[] {
  const processedColumns = applyColumnOverrides(columns, overrides);
  return processedColumns.filter(col => col.is_visible_in_table);
}

/**
 * Get visible columns for form view (respecting visibility overrides)
 */
export function getVisibleFormColumns(
  columns: ColumnMetadata[],
  overrides?: ColumnOverride[] | Record<number, ColumnOverride> | null
): ColumnMetadata[] {
  const processedColumns = applyColumnOverrides(columns, overrides);
  return processedColumns.filter(col => col.is_visible_in_form);
}

/**
 * Check if a column is editable in the current table context
 */
export function isColumnEditable(
  column: ColumnMetadata,
  overrides?: ColumnOverride[] | Record<number, ColumnOverride> | null
): boolean {
  const processedColumns = applyColumnOverrides([column], overrides);
  return processedColumns[0]?.is_editable ?? true;
}

/**
 * Filter rows based on status filter conditions from column overrides
 *
 * @param rows - Table rows
 * @param columns - Columns with overrides applied
 * @returns Filtered rows
 */
export function applyStatusFilters(
  rows: any[],
  columns: ColumnMetadata[]
): any[] {
  // Find columns with status filters
  const columnsWithFilters = columns.filter(col => col._status_filter && col._status_filter.length > 0);

  if (columnsWithFilters.length === 0) {
    return rows;
  }

  // Apply filters (AND logic between different columns)
  return rows.filter(row => {
    return columnsWithFilters.every(col => {
      const filters = col._status_filter;

      // Apply filters (OR logic within same column)
      return filters.some((filter: any) => {
        const columnValue = row[filter.column];
        const filterValue = filter.value;

        switch (filter.operator) {
          case '==':
          case 'equals':
            return columnValue === filterValue;
          case '!=':
          case 'not_equals':
            return columnValue !== filterValue;
          case '>':
            return columnValue > filterValue;
          case '>=':
            return columnValue >= filterValue;
          case '<':
            return columnValue < filterValue;
          case '<=':
            return columnValue <= filterValue;
          case 'contains':
            return String(columnValue).includes(filterValue);
          case 'not_contains':
            return !String(columnValue).includes(filterValue);
          default:
            return true;
        }
      });
    });
  });
}
