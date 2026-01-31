/**
 * DynamicTable Component
 * Renders a table based on metadata from the backend
 * Features:
 * - Column-based filtering
 * - Sorting
 * - Pagination
 * - Row actions with conditional visibility
 * - Global actions (PDF/Excel export, view settings)
 * - Session-based view settings
 */
import { useState, useMemo, useEffect, useCallback } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getPaginationRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronDown,
  ChevronUp,
  Filter,
  Download,
  FileText,
  Settings,
  Eye,
  EyeOff,
  Loader2,
  X,
} from 'lucide-react';
import apiClient from '@/services/api';
import { evaluateCondition, evaluateVisibilityRules } from '@/utils/evaluateCondition';
import { cn } from '@/utils/cn';
import { getIconByName } from '@/utils/iconUtils';
import IconPicker from './IconPicker';
import GenelButtonDialog from './GenelButtonDialog';
import { useAuth } from '@/contexts/AuthContext';
import type { TableMetadata, ColumnMetadata, ButtonMetadata, TableState } from '@/types';

interface DynamicTableProps {
  tableName: string;
  onRowClick?: (row: Record<string, any>) => void;
  initialFilters?: Record<string, string>; // External filters to apply on load
}

export function DynamicTable({ tableName, onRowClick, initialFilters }: DynamicTableProps) {
  const queryClient = useQueryClient();
  const { user, canSeeButton } = useAuth();

  // Table state
  const [tableState, setTableState] = useState<TableState>({
    page: 1,
    pageSize: 25,
    sort: undefined,
    sortOrder: 'asc',
    filters: [],
    selectedRows: [],
  });

  // View settings (session-based)
  const [hiddenColumns, setHiddenColumns] = useState<string[]>(() => {
    const saved = sessionStorage.getItem(`table-view-${tableName}`);
    return saved ? JSON.parse(saved) : [];
  });

  // Column filter states - initialize with external filters if provided
  const [columnFilters, setColumnFilters] = useState<Record<string, string>>(initialFilters || {});
  const [hoveredColumn, setHoveredColumn] = useState<string | null>(null);

  // View settings dropdown
  const [showViewSettings, setShowViewSettings] = useState(false);

  // Droplist selections (rowId -> columnName -> selectedValue)
  const [droplistSelections, setDroplistSelections] = useState<Record<number, Record<string, string>>>({});

  // Track confirmed droplists (rowId -> columnName -> selectedValue) - these should be readonly
  const [confirmedDroplists, setConfirmedDroplists] = useState<Record<number, Record<string, string>>>({});

  // Dialog state for row button actions
  const [dialogState, setDialogState] = useState<{
    isOpen: boolean;
    button: ButtonMetadata | null;
    dialogConfig: any;
  }>({
    isOpen: false,
    button: null,
    dialogConfig: null,
  });

  // Save hidden columns to session storage
  useEffect(() => {
    sessionStorage.setItem(`table-view-${tableName}`, JSON.stringify(hiddenColumns));
  }, [tableName, hiddenColumns]);

  // Debounced filter application - auto-search after 500ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setTableState((prev) => ({ ...prev, page: 1 })); // Reset to page 1 when filters change
      queryClient.invalidateQueries({ queryKey: ['table-data', tableName] });
    }, 500);

    return () => clearTimeout(timer);
  }, [columnFilters, tableName, queryClient]);

  // Fetch table data
  const { data: tableData, isLoading, error } = useQuery({
    queryKey: ['table-data', tableName, tableState, columnFilters],
    queryFn: () =>
      apiClient.getTableData(tableName, {
        page: tableState.page,
        page_size: tableState.pageSize,
        sort: tableState.sort,
        sort_order: tableState.sortOrder,
        filters: columnFilters,
      }),
  });

  const schema = tableData?.schema;
  const rows = tableData?.data || [];
  const pagination = tableData?.pagination;

  // Initialize sort from schema defaults when schema first loads
  useEffect(() => {
    if (schema && !tableState.sort) {
      setTableState((prev) => ({
        ...prev,
        sort: schema.default_sort_column || 'id',
        sortOrder: schema.default_sort_order || 'desc',
      }));
    }
  }, [schema]);

  // Fetch row metadata from database when table data loads
  useEffect(() => {
    if (rows && rows.length > 0) {
      const rowIds = rows.map((row) => row.id).join(',');
      const token = localStorage.getItem('access_token');

      console.log('🔄 Fetching row metadata for rows:', rowIds);

      fetch(`/api/metadata/row-metadata/?table_name=${tableName}&row_ids=${rowIds}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      })
        .then((res) => res.json())
        .then((data) => {
          console.log('📥 Received row metadata from database:', data);

          // Convert metadata to confirmedDroplists format
          const confirmed: Record<number, Record<string, string>> = {};

          Object.keys(data).forEach((rowIdStr) => {
            const rowId = parseInt(rowIdStr);
            const metadata = data[rowIdStr];

            if (metadata.confirmed_droplists) {
              confirmed[rowId] = metadata.confirmed_droplists;
            }
          });

          console.log('✅ Setting confirmedDroplists from database:', confirmed);
          setConfirmedDroplists(confirmed);
        })
        .catch((err) => {
          console.error('❌ Failed to fetch row metadata:', err);
        });
    }
  }, [rows, tableName]);

  // Define columns based on metadata
  const columns = useMemo<ColumnDef<Record<string, any>>[]>(() => {
    if (!schema) return [];

    const visibleColumns = schema.columns
      .filter((col) => col.is_visible_in_table && !hiddenColumns.includes(col.column_name))
      .sort((a, b) => a.order - b.order);

    const dataCols: ColumnDef<Record<string, any>>[] = visibleColumns.map((col) => ({
      accessorKey: col.column_name,
      header: ({ column }) => {
        const hasFilter = columnFilters[col.column_name]?.trim();
        const isFilterable = col.is_filterable !== false;

        if (!isFilterable) {
          return <div className="py-2 font-medium text-sm">{col.display_name}</div>;
        }

        return (
          <div className="flex flex-col w-full h-full group">
            {/* Column Header - moves up on hover using CSS */}
            <div className="flex items-center gap-2 select-none py-2 transition-all duration-200 group-hover:-translate-y-6"
            >
              <span
                className="font-medium text-sm cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  if (col.is_sortable) {
                    const newOrder = tableState.sortOrder === 'asc' ? 'desc' : 'asc';
                    setTableState((prev) => ({
                      ...prev,
                      sort: col.column_name,
                      sortOrder: newOrder,
                    }));
                  }
                }}
              >
                {col.display_name}
              </span>
              {col.is_sortable && tableState.sort === col.column_name && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (col.is_sortable) {
                      const newOrder = tableState.sortOrder === 'asc' ? 'desc' : 'asc';
                      setTableState((prev) => ({
                        ...prev,
                        sort: col.column_name,
                        sortOrder: newOrder,
                      }));
                    }
                  }}
                >
                  {tableState.sortOrder === 'asc' ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </motion.div>
              )}
              {hasFilter && (
                <div className="w-2 h-2 rounded-full bg-blue-500" />
              )}
            </div>

            {/* Filter Input - appears on hover using CSS, always visible if has value or focused */}
            <div className={cn(
              "px-1 pb-2 transition-all duration-200",
              hasFilter
                ? "opacity-100 max-h-20"
                : "opacity-0 max-h-0 group-hover:opacity-100 group-hover:max-h-20 focus-within:opacity-100 focus-within:max-h-20"
            )}>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Ara..."
                  value={columnFilters[col.column_name] || ''}
                  onChange={(e) => handleFilterChange(col.column_name, e.target.value)}
                  className="w-full px-2 py-1 text-xs border border-blue-300 rounded focus:ring-1 focus:ring-blue-500 focus:border-blue-500 bg-white shadow-sm"
                  onClick={(e) => e.stopPropagation()}
                />
                {hasFilter && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleFilterChange(col.column_name, '');
                    }}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 p-0.5 hover:bg-gray-100 rounded"
                  >
                    <X className="w-3 h-3 text-gray-400" />
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      },
      cell: ({ row, getValue }) => {
        const value = getValue();
        const rowId = row.original.id;

        // Droplist Column - Render as dropdown
        if (col.is_dropdown && col.dropdown_options) {
          const options = col.dropdown_options.split(',').map((opt: string) => opt.trim());
          const confirmedValue = confirmedDroplists[rowId]?.[col.column_name];
          const isConfirmed = !!confirmedValue;
          const currentSelection = confirmedValue || droplistSelections[rowId]?.[col.column_name] || value || '';
          const isReadonly = col.is_editable === false; // Check if column has override making it readonly

          console.log(`🔍 Rendering droplist - Row: ${rowId}, Col: ${col.column_name}, Confirmed: ${isConfirmed}, Readonly: ${isReadonly}, Value: ${currentSelection}`);

          // If readonly (from column override), show as readonly text
          if (isReadonly) {
            console.log(`🔒 Showing as READONLY (column override)`);
            return (
              <div className="px-2 py-1 text-sm text-gray-700 bg-gray-50 rounded border border-gray-200">
                {String(currentSelection) || '-'}
              </div>
            );
          }

          // If confirmed, show as readonly text with a green checkmark
          if (isConfirmed) {
            console.log(`✅ Showing as CONFIRMED readonly text`);
            return (
              <div className="flex items-center gap-2 px-2 py-1 text-sm bg-green-50 rounded border border-green-200">
                <span className="text-green-600">✓</span>
                <span className="font-medium text-gray-900">{confirmedValue}</span>
              </div>
            ) as React.ReactNode;
          }

          // Otherwise, show as editable dropdown
          return (
            <select
              value={currentSelection as string}
              onChange={(e) => {
                console.log(`📝 Dropdown changed - Row: ${rowId}, Column: ${col.column_name}, Value: ${e.target.value}`);
                setDroplistSelections((prev) => {
                  const updated = {
                    ...prev,
                    [rowId]: {
                      ...prev[rowId],
                      [col.column_name]: e.target.value,
                    },
                  };
                  console.log('📝 Updated droplistSelections:', updated);
                  return updated;
                });
              }}
              className="w-full px-2 py-1 text-sm border rounded focus:ring-2 focus:ring-blue-500 focus:border-blue-500 bg-white"
              onClick={(e) => e.stopPropagation()}
            >
              <option value="">Seçin...</option>
              {options.map((option: string) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          );
        }

        return formatCellValue(value, col);
      },
    }));

    // Add actions column
    const actionsCol: ColumnDef<Record<string, any>> = {
      id: 'actions',
      header: () => (
        <div className="flex items-center gap-2">
          <span>İşlemler</span>
          <div className="flex items-center gap-1">
            {/* Global actions */}
            <button
              onClick={() => handleExport('pdf')}
              className="p-1 hover:bg-gray-100 rounded"
              title="PDF İndir"
            >
              <FileText className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleExport('excel')}
              className="p-1 hover:bg-gray-100 rounded"
              title="Excel İndir"
            >
              <Download className="w-4 h-4" />
            </button>
            <div className="relative">
              <button
                onClick={() => setShowViewSettings(!showViewSettings)}
                className="p-1 hover:bg-gray-100 rounded"
                title="View Settings"
              >
                <Settings className="w-4 h-4" />
              </button>
              {showViewSettings && (
                <ViewSettingsDropdown
                  columns={schema.columns.filter((c) => c.is_visible_in_table)}
                  hiddenColumns={hiddenColumns}
                  onToggle={toggleColumnVisibility}
                  onClose={() => setShowViewSettings(false)}
                />
              )}
            </div>
          </div>
        </div>
      ),
      cell: ({ row }) => {
        const rowButtons = schema.buttons
          .filter((btn) => btn.button_type === 'row')
          .filter((btn) => {
            // First check button permissions
            if (!user?.is_superuser && !canSeeButton(btn.id)) {
              return false;
            }

            // Get confirmed droplists for this row
            const rowConfirmedDroplists = confirmedDroplists[row.original.id] || {};

            // Check visibility rules (new visual system)
            if (btn.visibility_rules && btn.visibility_rules.length > 0) {
              // Convert string values to boolean for visibility check
              const booleanDroplists: Record<string, boolean> = {};
              Object.keys(rowConfirmedDroplists).forEach(key => {
                booleanDroplists[key] = !!rowConfirmedDroplists[key];
              });
              return evaluateVisibilityRules(
                btn.visibility_rules,
                row.original,
                booleanDroplists
              );
            }

            // Fallback to legacy show_condition
            return evaluateCondition(btn.show_condition, row.original);
          })
          .sort((a, b) => a.order - b.order);

        return (
          <div className="flex items-center gap-2">
            <AnimatePresence mode="wait">
              {rowButtons.map((button) => (
                <RowActionButton
                  key={button.id}
                  button={button}
                  rowData={row.original}
                  tableName={tableName}
                  tableId={schema.id}
                  onOpenDialog={(btn, config) => setDialogState({ isOpen: true, button: btn, dialogConfig: config })}
                  droplistSelections={droplistSelections}
                  setConfirmedDroplists={setConfirmedDroplists}
                  setDroplistSelections={setDroplistSelections}
                />
              ))}
            </AnimatePresence>
          </div>
        );
      },
    };

    return [...dataCols, actionsCol];
  }, [schema, hiddenColumns, tableState, columnFilters, showViewSettings, droplistSelections, confirmedDroplists]);

  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
    pageCount: pagination?.total_pages || 0,
  });

  // Get genel buttons - must be before any conditional returns
  const genelButtons = useMemo(() => {
    if (!schema) return [];
    return schema.buttons
      .filter((btn) => btn.button_type === 'genel')
      .filter((btn) => {
        // Check button permissions
        if (!user?.is_superuser && !canSeeButton(btn.id)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.order - b.order);
  }, [schema, user, canSeeButton]);

  async function handleExport(format: 'pdf' | 'excel') {
    try {
      let blob: Blob;
      let filename: string;

      if (format === 'pdf') {
        blob = await apiClient.exportTableToPdf(tableName, columnFilters);
        filename = `${tableName}_${new Date().toISOString().split('T')[0]}.pdf`;
      } else {
        blob = await apiClient.exportTableToExcel(tableName, columnFilters);
        filename = `${tableName}_${new Date().toISOString().split('T')[0]}.xlsx`;
      }

      // Create download link
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export failed:', error);
      alert(`Dışa aktarma başarısız: ${(error as any).message}`);
    }
  }

  function toggleColumnVisibility(columnName: string) {
    setHiddenColumns((prev) =>
      prev.includes(columnName) ? prev.filter((c) => c !== columnName) : [...prev, columnName]
    );
  }

  // Filter handlers
  const handleFilterChange = useCallback((columnName: string, value: string) => {
    setColumnFilters((prev) => ({
      ...prev,
      [columnName]: value,
    }));
  }, []);

  const handleClearFilters = useCallback(() => {
    setColumnFilters({});
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64 text-red-500">
        Error loading table: {(error as any).message}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      className="px-4 py-3 text-left text-sm font-medium text-gray-700"
                    >
                      {flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y">
              {table.getRowModel().rows.map((row) => (
                <motion.tr
                  key={row.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="hover:bg-gray-50 cursor-pointer"
                  onClick={() => onRowClick?.(row.original)}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3 text-sm">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </motion.tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {pagination && (
        <Pagination
          pagination={pagination}
          onPageChange={(page) => setTableState((prev) => ({ ...prev, page }))}
        />
      )}

      {/* Row Button Dialog */}
      {dialogState.isOpen && dialogState.button && (
        <GenelButtonDialog
          isOpen={dialogState.isOpen}
          onClose={() => setDialogState({ isOpen: false, button: null, dialogConfig: null })}
          button={dialogState.button as any}
          tableName={tableName}
          initialData={dialogState.dialogConfig?.initial_data}
          rowId={dialogState.dialogConfig?.row_id}
          dialogFilterEnabled={dialogState.dialogConfig?.dialog_filter_enabled}
          dialogFilterColumn={dialogState.dialogConfig?.dialog_filter_column}
          filterValue={dialogState.dialogConfig?.filter_value}
          // Date-based filtering props
          dialogDateFilterEnabled={dialogState.dialogConfig?.dialog_date_filter_enabled}
          dialogDateFilterColumn={dialogState.dialogConfig?.dialog_date_filter_column}
          dateFilterValue={dialogState.dialogConfig?.date_filter_value}
        />
      )}
    </div>
  );
}

// Helper components (will continue in next section)
function formatCellValue(value: any, column: ColumnMetadata): React.ReactNode {
  if (value === null || value === undefined) return '-';

  // Status Column - Render as colored badge
  if (column.is_status_column && column.status_options) {
    const statusOption = column.status_options.find((opt: any) => opt.label === value);
    if (statusOption) {
      return (
        <span
          className={`inline-flex px-3 py-1 text-xs font-medium rounded-full ${
            statusOption.blink ? 'animate-pulse' : ''
          }`}
          style={{
            backgroundColor: statusOption.color,
            color: statusOption.color === '#1F2937' ? '#fff' : '#1F2937',
          }}
        >
          {statusOption.label}
        </span>
      );
    }
    return <span className="text-gray-500">{String(value)}</span>;
  }

  // Standard cell value formatting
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

function RowActionButton({
  button,
  rowData,
  tableName,
  tableId,
  onOpenDialog,
  droplistSelections,
  setConfirmedDroplists,
  setDroplistSelections,
}: {
  button: ButtonMetadata;
  rowData: Record<string, any>;
  tableName: string;
  tableId: number;
  onOpenDialog: (button: ButtonMetadata, dialogConfig: any) => void;
  droplistSelections: Record<number, Record<string, string>>;
  setConfirmedDroplists: React.Dispatch<React.SetStateAction<Record<number, Record<string, string>>>>;
  setDroplistSelections: React.Dispatch<React.SetStateAction<Record<number, Record<string, string>>>>;
}) {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => {
      // For confirm_dropdown action, include droplist selections in params
      const params: Record<string, any> = {};
      if (button.button_action_types?.includes('confirm_dropdown')) {
        const rowSelections = droplistSelections[rowData.id] || {};
        params.droplist_data = rowSelections;

        // DEBUG
        console.log('🔍 Confirm Dropdown Button Clicked:');
        console.log('   Row ID:', rowData.id);
        console.log('   All droplistSelections:', droplistSelections);
        console.log('   Row selections:', rowSelections);
        console.log('   Params being sent:', params);
      }

      return apiClient.dispatchAction({
        table_name: tableName,
        button_name: button.button_name,
        row_id: rowData.id,
        params: Object.keys(params).length > 0 ? params : undefined,
      });
    },
    onSuccess: (response) => {
      console.log('✅ Mutation success, response:', response);
      console.log('   Button action types:', button.button_action_types);
      console.log('   Target column:', button.target_column);

      // If this was a confirm_dropdown action, handle lock or unlock
      if (button.button_action_types?.includes('confirm_dropdown') && (button.dropdown_target_column || button.target_column)) {
        try {
          const targetCol = button.dropdown_target_column || button.target_column!;

          // Check if this was an unlock operation
          if (response.data?.unlocked) {
            console.log('🔓 Unlocking droplist for row:', rowData.id, 'column:', targetCol);

            // Remove from confirmed state
            setConfirmedDroplists((prev) => {
              const updated = { ...prev };
              if (updated[rowData.id]) {
                delete updated[rowData.id][targetCol];
                // If no more confirmed droplists for this row, delete the row entry
                if (Object.keys(updated[rowData.id]).length === 0) {
                  delete updated[rowData.id];
                }
              }
              console.log('🔓 Removed from confirmedDroplists:', updated);
              return updated;
            });

            // Refresh table to show editable dropdown
            setTimeout(() => {
              console.log('🔄 Refreshing table data...');
              queryClient.invalidateQueries({ queryKey: ['table-data', tableName] });
            }, 100);

            return;
          }

          // Handle LOCK operation (default)
          console.log('🔒 Locking droplist for row:', rowData.id, 'column:', targetCol);

          // Get the selected value BEFORE clearing it
          const selectedValue = droplistSelections[rowData.id]?.[targetCol] || '';
          console.log('🔒 Selected value to confirm:', selectedValue);

          // Update confirmed state with the actual value
          setConfirmedDroplists((prev) => {
            const updated = {
              ...prev,
              [rowData.id]: {
                ...prev[rowData.id],
                [targetCol]: selectedValue,
              },
            };
            console.log('🔒 Updated confirmedDroplists:', updated);
            return updated;
          });

          // Clear the temporary selection
          setDroplistSelections((prev) => {
            const updated = { ...prev };
            if (updated[rowData.id]) {
              delete updated[rowData.id][targetCol];
              // If no more selections for this row, delete the row entry
              if (Object.keys(updated[rowData.id]).length === 0) {
                delete updated[rowData.id];
              }
            }
            console.log('🔒 Cleared droplistSelections:', updated);
            return updated;
          });

          // Wait a bit for state updates to apply, then refresh
          // Note: The backend already saves confirmed state to RowMetadata in system_confirm_dropdown
          setTimeout(() => {
            console.log('🔄 Refreshing table data and metadata...');
            queryClient.invalidateQueries({ queryKey: ['table-data', tableName] });
          }, 100);

          return; // Don't invalidate immediately
        } catch (error) {
          console.error('❌ Error in confirm_dropdown handler:', error);
        }
      }

      queryClient.invalidateQueries({ queryKey: ['table-data', tableName] });

      // Check if response requests opening a dialog
      if (response.data?.open_dialog) {
        const dialogConfig = {
          dialog_id: response.data.dialog_id,
          dialog_title: response.data.dialog_title || button.dialog_title,
          initial_data: response.data.initial_data || {},
          row_id: response.data.row_id || rowData.id,
        };
        onOpenDialog(button, dialogConfig);
        return;
      }

      // Check if response contains PDF data to open in browser
      if (response.data?.pdf_base64 && response.data?.filename) {
        // Convert base64 to blob
        const base64 = response.data.pdf_base64;
        const byteCharacters = atob(base64);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: 'application/pdf' });

        // Open PDF in new browser tab
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank');

        // Clean up blob URL after a delay (new tab needs time to load)
        setTimeout(() => {
          window.URL.revokeObjectURL(url);
        }, 1000);
      }

      // Check if response contains Excel data for download
      if (response.data?.excel_base64 && response.data?.filename) {
        // Convert base64 to blob and download
        const base64 = response.data.excel_base64;
        const byteCharacters = atob(base64);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        });

        // Create download link
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = response.data.filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      }
    },
  });

  const styleClasses = {
    primary: 'bg-blue-500 hover:bg-blue-600 text-white',
    secondary: 'bg-gray-500 hover:bg-gray-600 text-white',
    success: 'bg-green-500 hover:bg-green-600 text-white',
    danger: 'bg-red-500 hover:bg-red-600 text-white',
    warning: 'bg-yellow-500 hover:bg-yellow-600 text-white',
    info: 'bg-cyan-500 hover:bg-cyan-600 text-white',
  };

  async function handleClick(e: React.MouseEvent) {
    // Prevent row click event from firing
    e.stopPropagation();

    // Check if this button opens a dialog (both old system and new system)
    if ((button.function_name === 'open_dialog' || button.button_action_types?.includes('open_dialog')) && button.dialog_id) {
      // Get the source column value for filtering
      const sourceColumn = button.row_id_source_column || 'id';
      const sourceValue = rowData[sourceColumn];

      // Get the date source column value for date filtering
      const dateSourceColumn = button.row_date_source_column || 'created_at';
      const dateSourceValue = rowData[dateSourceColumn];

      const dialogConfig = {
        dialog_id: button.dialog_id,
        dialog_title: button.dialog_title || 'Dialog',
        initial_data: rowData,
        row_id: rowData.id,
        // Dialog filtering configuration
        dialog_filter_enabled: button.dialog_filter_enabled || false,
        dialog_filter_column: button.dialog_filter_column || '',
        row_id_source_column: sourceColumn,
        filter_value: sourceValue, // The actual value to filter by
        // Date-based filtering configuration
        dialog_date_filter_enabled: button.dialog_date_filter_enabled || false,
        dialog_date_filter_column: button.dialog_date_filter_column || 'created_at',
        date_filter_value: dateSourceValue, // The date value to filter by
      };
      onOpenDialog(button, dialogConfig);
      return;
    }

    if (button.requires_confirmation) {
      const confirmed = window.confirm(button.confirmation_message || 'Emin misiniz?');
      if (!confirmed) return;
    }

    mutation.mutate();
  }

  return (
    <div className="relative inline-block group">
      <motion.button
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        onClick={handleClick}
        disabled={mutation.isPending}
        className={cn(
          'px-3 py-1 rounded text-xs font-medium transition-colors',
          styleClasses[button.button_style],
          mutation.isPending && 'opacity-50 cursor-not-allowed'
        )}
      >
        {mutation.isPending ? (
          <Loader2 className="w-3 h-3 animate-spin inline" />
        ) : (
          <>
            {button.display_mode !== 'text_only' && button.icon && (
              <span className="inline-block">{getIconByName(button.icon, { className: 'w-3 h-3 inline' })}</span>
            )}
            {button.display_mode !== 'icon_only' && (
              <span className={button.display_mode === 'icon_text' && button.icon ? 'ml-1' : ''}>
                {button.display_text}
              </span>
            )}
          </>
        )}
      </motion.button>
    </div>
  );
}

function ViewSettingsDropdown({
  columns,
  hiddenColumns,
  onToggle,
  onClose,
}: {
  columns: ColumnMetadata[];
  hiddenColumns: string[];
  onToggle: (columnName: string) => void;
  onClose: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="absolute right-0 mt-2 w-64 bg-white border rounded-lg shadow-lg p-3 z-20"
      onMouseLeave={onClose}
    >
      <div className="text-sm font-medium mb-2">Görünüm Ayarları</div>
      <div className="space-y-2 max-h-64 overflow-y-auto">
        {columns.map((col) => (
          <label key={col.column_name} className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={!hiddenColumns.includes(col.column_name)}
              onChange={() => onToggle(col.column_name)}
              className="rounded"
            />
            <span className="text-sm">{col.display_name}</span>
            {hiddenColumns.includes(col.column_name) ? (
              <EyeOff className="w-3 h-3 ml-auto text-gray-400" />
            ) : (
              <Eye className="w-3 h-3 ml-auto text-gray-400" />
            )}
          </label>
        ))}
      </div>
    </motion.div>
  );
}

function Pagination({
  pagination,
  onPageChange,
}: {
  pagination: any;
  onPageChange: (page: number) => void;
}) {
  return (
    <div className="flex items-center justify-between px-4 py-3 bg-white border rounded-lg">
      <div className="text-sm text-gray-700">
        Toplam {pagination.total_count} kayıt - Sayfa {pagination.page} / {pagination.total_pages}
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => onPageChange(pagination.page - 1)}
          disabled={!pagination.has_previous}
          className={cn(
            'px-3 py-1 rounded border',
            pagination.has_previous
              ? 'hover:bg-gray-50'
              : 'opacity-50 cursor-not-allowed'
          )}
        >
          Önceki
        </button>
        <button
          onClick={() => onPageChange(pagination.page + 1)}
          disabled={!pagination.has_next}
          className={cn(
            'px-3 py-1 rounded border',
            pagination.has_next
              ? 'hover:bg-gray-50'
              : 'opacity-50 cursor-not-allowed'
          )}
        >
          Sonraki
        </button>
      </div>
    </div>
  );
}

function GenelActionButton({
  button,
  tableName,
  tableId,
  onOpenDialog,
}: {
  button: ButtonMetadata;
  tableName: string;
  tableId: number;
  onOpenDialog?: (button: ButtonMetadata, dialogConfig: any) => void;
}) {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () =>
      apiClient.dispatchAction({
        table_name: tableName,
        button_name: button.button_name,
        row_id: 0, // Genel buttons don't need row_id, but API requires a number
      }),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['table-data', tableName] });

      // Check if response requests opening a dialog
      if (response.data?.open_dialog && onOpenDialog) {
        const dialogConfig = {
          dialog_id: response.data.dialog_id,
          dialog_title: response.data.dialog_title || button.dialog_title,
          initial_data: response.data.initial_data || {},
        };
        onOpenDialog(button, dialogConfig);
        return;
      }

      // Handle PDF download
      if (response.data?.pdf_base64 && response.data?.filename) {
        const base64 = response.data.pdf_base64;
        const byteCharacters = atob(base64);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: 'application/pdf' });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = response.data.filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      }

      // Handle Excel download
      if (response.data?.excel_base64 && response.data?.filename) {
        const base64 = response.data.excel_base64;
        const byteCharacters = atob(base64);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], {
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = response.data.filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      }
    },
  });

  const styleClasses = {
    primary: 'bg-blue-500 hover:bg-blue-600 text-white',
    secondary: 'bg-gray-500 hover:bg-gray-600 text-white',
    success: 'bg-green-500 hover:bg-green-600 text-white',
    danger: 'bg-red-500 hover:bg-red-600 text-white',
    warning: 'bg-yellow-500 hover:bg-yellow-600 text-white',
    info: 'bg-cyan-500 hover:bg-cyan-600 text-white',
  };

  async function handleClick() {
    // Check if this button opens a dialog (both old system and new system)
    if ((button.function_name === 'open_dialog' || button.button_action_types?.includes('open_dialog')) && button.dialog_id && onOpenDialog) {
      const dialogConfig = {
        dialog_id: button.dialog_id,
        dialog_title: button.dialog_title || 'Dialog',
        initial_data: {},
      };
      onOpenDialog(button, dialogConfig);
      return;
    }

    if (button.requires_confirmation) {
      const confirmed = window.confirm(button.confirmation_message || 'Emin misiniz?');
      if (!confirmed) return;
    }

    mutation.mutate();
  }

  return (
    <motion.button
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      onClick={handleClick}
      disabled={mutation.isPending}
      className={cn(
        'px-4 py-2 rounded-lg text-sm font-medium transition-colors',
        styleClasses[button.button_style],
        mutation.isPending && 'opacity-50 cursor-not-allowed'
      )}
    >
      {mutation.isPending ? (
        <Loader2 className="w-4 h-4 animate-spin inline" />
      ) : (
        <>
          {button.display_mode !== 'text_only' && button.icon && (
            <span className="inline-block">{getIconByName(button.icon, { className: 'w-4 h-4 inline' })}</span>
          )}
          {button.display_mode !== 'icon_only' && (
            <span className={button.display_mode === 'icon_text' && button.icon ? 'ml-1.5' : ''}>
              {button.display_text}
            </span>
          )}
        </>
      )}
    </motion.button>
  );
}


export default DynamicTable;

