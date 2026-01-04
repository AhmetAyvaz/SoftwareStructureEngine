/**
 * Report Builder Component
 * Multi-step wizard for creating custom reports
 */
import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ChevronLeft, ChevronRight, Save, Table, Link, Filter,
  Eye, FileText, Database, ArrowRight, Plus, Trash2, GripVertical
} from 'lucide-react';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface ReportBuilderProps {
  onBack: () => void;
  reportId?: number; // If editing existing report
}

export default function ReportBuilder({ onBack, reportId }: ReportBuilderProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const queryClient = useQueryClient();

  // Form data state
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    base_table: null as number | null,
    selected_columns: [] as Array<{ column: string; display_name: string; aggregation?: string }>,
    joins: [] as Array<{ join_table: number; join_type: string; base_column: string; join_column: string; order: number }>,
    x_axis_column: '' as string,  // Kategori/tarih kolonu (X ekseni)
    y_axis_columns: [] as Array<string>,  // Değer kolonları (Y ekseni - birden fazla olabilir)
    display_mode: 'table' as 'table' | 'chart' | 'both',
    chart_type: '' as 'bar' | 'line' | 'pie' | 'doughnut' | '',
    order_direction: 'asc' as 'asc' | 'desc'
  });

  // Fetch tables for selection
  const { data: tables } = useQuery({
    queryKey: ['tables'],
    queryFn: async () => {
      const response = await fetch('/api/metadata/tables/');
      if (!response.ok) throw new Error('Failed to fetch tables');
      return response.json();
    }
  });

  // Fetch existing report if editing
  const { data: existingReport } = useQuery({
    queryKey: ['report', reportId],
    queryFn: async () => {
      if (!reportId) return null;
      const response = await fetch(`/api/metadata/reports/${reportId}/`);
      if (!response.ok) throw new Error('Failed to fetch report');
      return response.json();
    },
    enabled: !!reportId
  });

  // Load existing report data
  useEffect(() => {
    if (existingReport) {
      setFormData({
        name: existingReport.name,
        description: existingReport.description || '',
        base_table: existingReport.base_table,
        selected_columns: existingReport.selected_columns || [],
        joins: existingReport.joins?.map((j: any, idx: number) => ({
          join_table: j.join_table,
          join_type: j.join_type,
          base_column: j.base_column,
          join_column: j.join_column,
          order: idx
        })) || [],
        x_axis_column: existingReport.x_axis_column || '',
        y_axis_columns: existingReport.y_axis_columns || [],
        display_mode: existingReport.display_mode || 'table',
        chart_type: existingReport.chart_type || '',
        order_direction: existingReport.order_direction || 'asc'
      });
    }
  }, [existingReport]);

  // Save report mutation
  const saveMutation = useMutation({
    mutationFn: async (data: any) => {
      const url = reportId ? `/api/metadata/reports/${reportId}/` : '/api/metadata/reports/';
      const method = reportId ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to save report');
      }

      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      alert('Rapor başarıyla kaydedildi!');
      onBack();
    },
    onError: (error: any) => {
      alert(`Hata: ${error.message}`);
    }
  });

  const handleSave = async () => {
    // Validate
    if (!formData.name || !formData.base_table) {
      alert('Lütfen rapor adı ve ana tablo seçiniz.');
      return;
    }

    // Save report
    await saveMutation.mutateAsync(formData);
  };

  const steps = [
    { number: 1, title: 'Genel Bilgiler', icon: FileText },
    { number: 2, title: 'Veri Kaynağı', icon: Database },
    { number: 3, title: 'Kolonlar', icon: Table },
    { number: 4, title: 'Filtreler', icon: Filter },
    { number: 5, title: 'Görünüm', icon: Eye }
  ];

  return (
    <div className="bg-white rounded-xl shadow-lg border border-gray-200">
      {/* Header */}
      <div className="p-6 border-b border-gray-200">
        <button
          onClick={onBack}
          className="text-indigo-600 hover:text-indigo-700 font-semibold flex items-center gap-2 mb-4"
        >
          <ChevronLeft className="w-5 h-5" />
          Geri Dön
        </button>

        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          {reportId ? 'Rapor Düzenle' : 'Yeni Rapor Oluştur'}
        </h2>

        {/* Step Indicator */}
        <div className="flex items-center gap-2 mt-6">
          {steps.map((step, idx) => (
            <div key={step.number} className="flex items-center flex-1">
              <div
                className={`flex items-center gap-2 px-4 py-2 rounded-lg flex-1 transition-colors ${
                  currentStep === step.number
                    ? 'bg-indigo-100 border-2 border-indigo-500'
                    : currentStep > step.number
                    ? 'bg-green-100 border-2 border-green-500'
                    : 'bg-gray-100 border-2 border-gray-300'
                }`}
              >
                <step.icon className="w-5 h-5" />
                <div className="flex-1">
                  <div className="text-xs font-medium">Adım {step.number}</div>
                  <div className="text-sm font-semibold">{step.title}</div>
                </div>
              </div>
              {idx < steps.length - 1 && <ArrowRight className="w-5 h-5 mx-2 text-gray-400" />}
            </div>
          ))}
        </div>
      </div>

      {/* Step Content */}
      <div className="p-8">
        {currentStep === 1 && <Step1GeneralInfo formData={formData} setFormData={setFormData} />}
        {currentStep === 2 && <Step2DataSource formData={formData} setFormData={setFormData} tables={tables} />}
        {currentStep === 3 && <Step3Columns formData={formData} setFormData={setFormData} tables={tables} />}
        {currentStep === 4 && <Step4Filters formData={formData} setFormData={setFormData} />}
        {currentStep === 5 && <Step5Display formData={formData} setFormData={setFormData} />}
      </div>

      {/* Navigation */}
      <div className="p-6 border-t border-gray-200 flex items-center justify-between">
        <button
          onClick={() => setCurrentStep(Math.max(1, currentStep - 1))}
          disabled={currentStep === 1}
          className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
        >
          <ChevronLeft className="w-4 h-4" />
          Geri
        </button>

        <div className="flex items-center gap-3">
          {currentStep < 5 ? (
            <button
              onClick={() => setCurrentStep(Math.min(5, currentStep + 1))}
              className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 flex items-center gap-2"
            >
              İleri
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={handleSave}
              disabled={saveMutation.isPending}
              className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 flex items-center gap-2 font-semibold"
            >
              <Save className="w-5 h-5" />
              {saveMutation.isPending ? 'Kaydediliyor...' : 'Raporu Kaydet'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// Step 1: General Information
function Step1GeneralInfo({ formData, setFormData }: any) {
  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Rapor Adı <span className="text-red-500">*</span>
        </label>
        <input
          type="text"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          placeholder="Örn: Aylık Satış Raporu"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Açıklama
        </label>
        <textarea
          value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
          rows={4}
          placeholder="Bu rapor ne gösteriyor? (opsiyonel)"
        />
      </div>
    </div>
  );
}

// Step 2: Data Source (Base Table + JOINs)
function Step2DataSource({ formData, setFormData, tables }: any) {
  const [newJoin, setNewJoin] = useState({
    join_table: null as number | null,
    join_type: 'left',
    base_column: '',
    join_column: ''
  });

  // Get columns for selected base table
  const { data: baseTableColumns } = useQuery({
    queryKey: ['table-schema', formData.base_table],
    queryFn: async () => {
      if (!formData.base_table) return [];
      const baseTable = tables?.find((t: any) => t.id === formData.base_table);
      if (!baseTable) return [];

      const response = await fetch(`/api/metadata/tables/${baseTable.table_name}/schema/`);
      if (!response.ok) throw new Error('Failed to fetch schema');
      const data = await response.json();
      return data.columns || [];
    },
    enabled: !!formData.base_table && !!tables
  });

  // Get columns for join table
  const { data: joinTableColumns } = useQuery({
    queryKey: ['table-schema', newJoin.join_table],
    queryFn: async () => {
      if (!newJoin.join_table) return [];
      const joinTable = tables?.find((t: any) => t.id === newJoin.join_table);
      if (!joinTable) return [];

      const response = await fetch(`/api/metadata/tables/${joinTable.table_name}/schema/`);
      if (!response.ok) throw new Error('Failed to fetch schema');
      const data = await response.json();
      return data.columns || [];
    },
    enabled: !!newJoin.join_table && !!tables
  });

  const addJoin = () => {
    if (!newJoin.join_table || !newJoin.base_column || !newJoin.join_column) {
      alert('Lütfen tüm alanları doldurun');
      return;
    }

    setFormData({
      ...formData,
      joins: [...formData.joins, { ...newJoin, order: formData.joins.length }]
    });

    setNewJoin({ join_table: null, join_type: 'left', base_column: '', join_column: '' });
  };

  const removeJoin = (index: number) => {
    setFormData({
      ...formData,
      joins: formData.joins.filter((_: any, idx: number) => idx !== index)
    });
  };

  return (
    <div className="space-y-6">
      {/* Base Table Selection */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Ana Tablo <span className="text-red-500">*</span>
        </label>
        <select
          value={formData.base_table || ''}
          onChange={(e) => setFormData({ ...formData, base_table: parseInt(e.target.value) })}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">Tablo seçiniz...</option>
          {tables?.map((table: any) => (
            <option key={table.id} value={table.id}>
              {table.display_name} ({table.table_name})
            </option>
          ))}
        </select>
      </div>

      {/* JOIN Configuration */}
      <div className="border-t border-gray-200 pt-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <Link className="w-5 h-5" />
          Tablo Birleştirme (JOIN)
        </h3>

        {/* Existing JOINs */}
        {formData.joins.length > 0 && (
          <div className="mb-4 space-y-2">
            {formData.joins.map((join: any, idx: number) => {
              const joinTable = tables?.find((t: any) => t.id === join.join_table);
              return (
                <div key={idx} className="flex items-center gap-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <div className="flex-1">
                    <div className="font-medium text-gray-900">
                      {join.join_type.toUpperCase()} JOIN {joinTable?.display_name}
                    </div>
                    <div className="text-sm text-gray-600">
                      ON {join.base_column} = {join.join_column}
                    </div>
                  </div>
                  <button
                    onClick={() => removeJoin(idx)}
                    className="p-2 text-red-600 hover:bg-red-100 rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Add New JOIN */}
        <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">JOIN Türü</label>
              <select
                value={newJoin.join_type}
                onChange={(e) => setNewJoin({ ...newJoin, join_type: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg"
              >
                <option value="left">LEFT JOIN</option>
                <option value="inner">INNER JOIN</option>
                <option value="right">RIGHT JOIN</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Birleştirilecek Tablo</label>
              <select
                value={newJoin.join_table || ''}
                onChange={(e) => setNewJoin({ ...newJoin, join_table: parseInt(e.target.value), base_column: '', join_column: '' })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg"
              >
                <option value="">Tablo seçiniz...</option>
                {tables?.filter((t: any) => t.id !== formData.base_table).map((table: any) => (
                  <option key={table.id} value={table.id}>
                    {table.display_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Ana Tablodan Birleştirilecek Kolon
              </label>
              <select
                value={newJoin.base_column}
                onChange={(e) => setNewJoin({ ...newJoin, base_column: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                disabled={!formData.base_table}
              >
                <option value="">Kolon seçiniz...</option>
                {baseTableColumns?.map((col: any) => (
                  <option key={col.column_name} value={col.column_name}>
                    {col.display_name} ({col.column_name})
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-500 mt-1">Ana tablonun bağlantı kolonu (örn: b_id)</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Birleştirilecek Tablonun Bağlantı Kolonu
              </label>
              <select
                value={newJoin.join_column}
                onChange={(e) => setNewJoin({ ...newJoin, join_column: e.target.value })}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                disabled={!newJoin.join_table}
              >
                <option value="">Kolon seçiniz...</option>
                {joinTableColumns?.map((col: any) => (
                  <option key={col.column_name} value={col.column_name}>
                    {col.display_name} ({col.column_name})
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-500 mt-1">Birleştirilecek tablonun ortak kolonu (örn: id)</p>
            </div>
          </div>

          <button
            onClick={addJoin}
            className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            JOIN Ekle
          </button>
        </div>
      </div>
    </div>
  );
}

// Step 3: Column Selection with Drag-Drop
function Step3Columns({ formData, setFormData, tables }: any) {
  // Get all available columns from base table and joined tables
  const { data: allColumns } = useQuery({
    queryKey: ['all-columns', formData.base_table, formData.joins],
    queryFn: async () => {
      const columns: any[] = [];

      // Get base table columns
      if (formData.base_table) {
        const baseTable = tables?.find((t: any) => t.id === formData.base_table);
        if (baseTable) {
          const response = await fetch(`/api/metadata/tables/${baseTable.table_name}/schema/`);
          const data = await response.json();
          data.columns?.forEach((col: any) => {
            columns.push({
              column: col.column_name,
              display_name: col.display_name,
              table: baseTable.display_name,
              aggregation: ''
            });
          });
        }
      }

      // Get joined table columns
      for (const join of formData.joins) {
        const joinTable = tables?.find((t: any) => t.id === join.join_table);
        if (joinTable) {
          const response = await fetch(`/api/metadata/tables/${joinTable.table_name}/schema/`);
          const data = await response.json();
          data.columns?.forEach((col: any) => {
            columns.push({
              column: `${joinTable.table_name}.${col.column_name}`,
              display_name: `${joinTable.display_name} - ${col.display_name}`,
              table: joinTable.display_name,
              aggregation: ''
            });
          });
        }
      }

      return columns;
    },
    enabled: !!formData.base_table && !!tables
  });

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: any) => {
    const { active, over } = event;

    if (active.id !== over.id) {
      setFormData((prev: any) => ({
        ...prev,
        selected_columns: arrayMove(
          prev.selected_columns,
          prev.selected_columns.findIndex((c: any) => c.column === active.id),
          prev.selected_columns.findIndex((c: any) => c.column === over.id)
        )
      }));
    }
  };

  const addColumn = (column: any) => {
    if (formData.selected_columns.some((c: any) => c.column === column.column)) {
      return;
    }
    setFormData({
      ...formData,
      selected_columns: [...formData.selected_columns, { ...column }]
    });
  };

  const removeColumn = (column: string) => {
    setFormData({
      ...formData,
      selected_columns: formData.selected_columns.filter((c: any) => c.column !== column)
    });
  };

  return (
    <div className="grid grid-cols-2 gap-6">
      {/* Available Columns */}
      <div>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Mevcut Kolonlar</h3>
        <div className="border border-gray-200 rounded-lg p-4 bg-gray-50 max-h-[500px] overflow-y-auto space-y-2">
          {allColumns?.map((col: any) => (
            <div
              key={col.column}
              className="p-3 bg-white border border-gray-200 rounded-lg hover:border-indigo-400 cursor-pointer flex items-center justify-between"
              onClick={() => addColumn(col)}
            >
              <div>
                <div className="font-medium text-gray-900">{col.display_name}</div>
                <div className="text-xs text-gray-500">{col.table}</div>
              </div>
              <Plus className="w-4 h-4 text-gray-400" />
            </div>
          ))}
        </div>
      </div>

      {/* Selected Columns */}
      <div>
        <h3 className="text-lg font-semibold text-gray-900 mb-4">
          Seçili Kolonlar ({formData.selected_columns.length})
        </h3>
        <div className="border border-gray-200 rounded-lg p-4 bg-blue-50 max-h-[500px] overflow-y-auto">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={formData.selected_columns.map((c: any) => c.column)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-2">
                {formData.selected_columns.map((col: any) => (
                  <SortableColumnItem
                    key={col.column}
                    column={col}
                    allSelectedColumns={formData.selected_columns}
                    onRemove={removeColumn}
                    onUpdate={(updatedCol: any) => {
                      setFormData({
                        ...formData,
                        selected_columns: formData.selected_columns.map((c: any) =>
                          c.column === col.column ? updatedCol : c
                        )
                      });
                    }}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>

          {formData.selected_columns.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              Sol taraftan kolon seçiniz
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Sortable Column Item
function SortableColumnItem({ column, onRemove, onUpdate, allSelectedColumns }: any) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
  } = useSortable({ id: column.column });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const hasAggregation = column.aggregation && column.aggregation !== '';

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="p-3 bg-white border border-gray-300 rounded-lg flex items-center gap-2"
    >
      <div {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing">
        <GripVertical className="w-5 h-5 text-gray-400" />
      </div>

      <div className="flex-1">
        <div className="font-medium text-gray-900">{column.display_name}</div>
        <div className="flex flex-col gap-2 mt-2">
          {/* Aggregation Selection */}
          <div className="flex items-center gap-2">
            <label className="text-xs text-gray-600 w-20">Toplama:</label>
            <select
              value={column.aggregation || ''}
              onChange={(e) => onUpdate({ ...column, aggregation: e.target.value, group_by_column: '' })}
              className="text-xs px-2 py-1 border border-gray-300 rounded flex-1"
            >
              <option value="">Yok</option>
              <option value="count">COUNT</option>
              <option value="sum">SUM</option>
              <option value="avg">AVG</option>
              <option value="min">MIN</option>
              <option value="max">MAX</option>
            </select>
          </div>

          {/* Group By Column Selection - only show when aggregation is selected */}
          {hasAggregation && (
            <div className="flex items-center gap-2">
              <label className="text-xs text-gray-600 w-20">Neye göre:</label>
              <select
                value={column.group_by_column || ''}
                onChange={(e) => onUpdate({ ...column, group_by_column: e.target.value })}
                className="text-xs px-2 py-1 border border-indigo-300 bg-indigo-50 rounded flex-1"
              >
                <option value="">Gruplama kolonu seçiniz...</option>
                {allSelectedColumns
                  .filter((c: any) => c.column !== column.column && !c.aggregation)
                  .map((c: any) => (
                    <option key={c.column} value={c.column}>
                      {c.display_name}
                    </option>
                  ))}
              </select>
            </div>
          )}
        </div>
      </div>

      <button
        onClick={() => onRemove(column.column)}
        className="p-2 text-red-600 hover:bg-red-100 rounded-lg"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );
}

// Step 4: Visualization Parameters (X/Y Axis Selection)
function Step4Filters({ formData, setFormData }: any) {
  const addYAxisColumn = (column: string) => {
    if (!formData.y_axis_columns.includes(column)) {
      setFormData({
        ...formData,
        y_axis_columns: [...formData.y_axis_columns, column]
      });
    }
  };

  const removeYAxisColumn = (column: string) => {
    setFormData({
      ...formData,
      y_axis_columns: formData.y_axis_columns.filter((c: string) => c !== column)
    });
  };

  // Get available columns from selected_columns
  const availableColumns = formData.selected_columns.map((col: any) => ({
    value: col.column,
    label: col.display_name
  }));

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Görselleştirme Parametreleri</h3>
        <p className="text-sm text-gray-600">
          Grafik için hangi kolonların X ve Y eksenlerinde gösterileceğini seçin
        </p>
      </div>

      {/* X Axis (Kategori/Tarih) */}
      <div className="p-6 bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-200 rounded-xl">
        <div className="flex items-center gap-2 mb-4">
          <div className="p-2 bg-blue-600 rounded-lg">
            <ArrowRight className="w-5 h-5 text-white transform rotate-90" />
          </div>
          <div>
            <h4 className="font-semibold text-gray-900">X Ekseni (Yatay)</h4>
            <p className="text-sm text-gray-600">Kategori veya zaman verisi (örn: tarihler, firmalar)</p>
          </div>
        </div>

        <select
          value={formData.x_axis_column}
          onChange={(e) => setFormData({ ...formData, x_axis_column: e.target.value })}
          className="w-full px-4 py-3 border border-blue-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 font-medium"
        >
          <option value="">X ekseni için kolon seçiniz...</option>
          {availableColumns.map((col: any) => (
            <option key={col.value} value={col.value}>
              {col.label}
            </option>
          ))}
        </select>

        {formData.x_axis_column && (
          <div className="mt-3 p-3 bg-white border border-blue-200 rounded-lg">
            <div className="text-sm font-medium text-blue-900">
              Seçili: {availableColumns.find((c: any) => c.value === formData.x_axis_column)?.label}
            </div>
          </div>
        )}
      </div>

      {/* Y Axis (Değer) */}
      <div className="p-6 bg-gradient-to-br from-green-50 to-emerald-50 border border-green-200 rounded-xl">
        <div className="flex items-center gap-2 mb-4">
          <div className="p-2 bg-green-600 rounded-lg">
            <ArrowRight className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1">
            <h4 className="font-semibold text-gray-900">Y Ekseni (Dikey)</h4>
            <p className="text-sm text-gray-600">Sayısal veriler (örn: fiyatlar, miktarlar) - Birden fazla seçilebilir</p>
          </div>
        </div>

        {/* Selected Y Axis Columns */}
        {formData.y_axis_columns.length > 0 && (
          <div className="mb-4 space-y-2">
            {formData.y_axis_columns.map((col: string, idx: number) => (
              <div key={col} className="flex items-center gap-3 p-3 bg-white border border-green-200 rounded-lg">
                <div className="flex-1">
                  <div className="font-medium text-gray-900">
                    Y{idx + 1}: {availableColumns.find((c: any) => c.value === col)?.label}
                  </div>
                  <div className="text-xs text-gray-500">{col}</div>
                </div>
                <button
                  onClick={() => removeYAxisColumn(col)}
                  className="p-2 text-red-600 hover:bg-red-100 rounded-lg transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Add Y Axis Column */}
        <select
          value=""
          onChange={(e) => {
            if (e.target.value) {
              addYAxisColumn(e.target.value);
              e.target.value = ''; // Reset
            }
          }}
          className="w-full px-4 py-3 border border-green-300 rounded-lg bg-white focus:ring-2 focus:ring-green-500 font-medium"
        >
          <option value="">Y ekseni için kolon ekle...</option>
          {availableColumns
            .filter((col: any) => !formData.y_axis_columns.includes(col.value))
            .map((col: any) => (
              <option key={col.value} value={col.value}>
                {col.label}
              </option>
            ))}
        </select>
      </div>

      {/* Preview Info */}
      {formData.x_axis_column && formData.y_axis_columns.length > 0 && (
        <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-lg">
          <div className="font-semibold text-indigo-900 mb-2">Grafik Önizleme:</div>
          <div className="text-sm text-indigo-800">
            <div><strong>X Ekseni:</strong> {availableColumns.find((c: any) => c.value === formData.x_axis_column)?.label}</div>
            <div><strong>Y Ekseni:</strong> {formData.y_axis_columns.map((col: string) =>
              availableColumns.find((c: any) => c.value === col)?.label
            ).join(', ')}</div>
          </div>
        </div>
      )}
    </div>
  );
}

// Step 5: Display Settings
function Step5Display({ formData, setFormData }: any) {
  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">Görünüm Modu</label>
        <div className="grid grid-cols-3 gap-4">
          {['table', 'chart', 'both'].map((mode) => (
            <label
              key={mode}
              className={`flex items-center justify-center gap-2 p-4 border-2 rounded-lg cursor-pointer transition-all ${
                formData.display_mode === mode
                  ? 'border-indigo-500 bg-indigo-50'
                  : 'border-gray-300 hover:border-indigo-300'
              }`}
            >
              <input
                type="radio"
                name="display_mode"
                value={mode}
                checked={formData.display_mode === mode}
                onChange={(e) => setFormData({ ...formData, display_mode: e.target.value })}
                className="hidden"
              />
              <div className="text-center">
                <div className="font-semibold">
                  {mode === 'table' && 'Tablo'}
                  {mode === 'chart' && 'Grafik'}
                  {mode === 'both' && 'Her İkisi'}
                </div>
              </div>
            </label>
          ))}
        </div>
      </div>

      {(formData.display_mode === 'chart' || formData.display_mode === 'both') && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Grafik Tipi</label>
          <select
            value={formData.chart_type}
            onChange={(e) => setFormData({ ...formData, chart_type: e.target.value })}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg"
          >
            <option value="">Seçiniz...</option>
            <option value="bar">Bar (Çubuk)</option>
            <option value="line">Line (Çizgi)</option>
            <option value="pie">Pie (Pasta)</option>
            <option value="doughnut">Doughnut (Halka)</option>
          </select>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">Sıralama Yönü</label>
        <div className="grid grid-cols-2 gap-4">
          <label className={`flex items-center justify-center gap-2 p-4 border-2 rounded-lg cursor-pointer transition-all ${
            formData.order_direction === 'asc' ? 'border-indigo-500 bg-indigo-50' : 'border-gray-300 hover:border-gray-400'
          }`}>
            <input
              type="radio"
              name="order_direction"
              value="asc"
              checked={formData.order_direction === 'asc'}
              onChange={(e) => setFormData({ ...formData, order_direction: e.target.value })}
              className="hidden"
            />
            <div className="font-semibold">Artan (A-Z, 1-9)</div>
          </label>

          <label className={`flex items-center justify-center gap-2 p-4 border-2 rounded-lg cursor-pointer transition-all ${
            formData.order_direction === 'desc' ? 'border-indigo-500 bg-indigo-50' : 'border-gray-300 hover:border-gray-400'
          }`}>
            <input
              type="radio"
              name="order_direction"
              value="desc"
              checked={formData.order_direction === 'desc'}
              onChange={(e) => setFormData({ ...formData, order_direction: e.target.value })}
              className="hidden"
            />
            <div className="font-semibold">Azalan (Z-A, 9-1)</div>
          </label>
        </div>
      </div>
    </div>
  );
}
