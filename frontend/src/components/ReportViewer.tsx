/**
 * Report Viewer Component
 * Executes reports and displays results with charts and tables
 */
import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { ChevronLeft, Play, Download, Calendar, Filter } from 'lucide-react';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, LineElement, PointElement, ArcElement, Title, Tooltip, Legend } from 'chart.js';
import { Bar, Line, Pie, Doughnut } from 'react-chartjs-2';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

interface ReportViewerProps {
  reportId: number;
  onBack: () => void;
}

export default function ReportViewer({ reportId, onBack }: ReportViewerProps) {
  const [results, setResults] = useState<any>(null);

  // Fetch report metadata
  const { data: report, isLoading: reportLoading } = useQuery({
    queryKey: ['report', reportId],
    queryFn: async () => {
      const response = await fetch(`/api/metadata/reports/${reportId}/`);
      if (!response.ok) throw new Error('Failed to fetch report');
      return response.json();
    }
  });

  // Execute report mutation
  const executeMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/metadata/reports/${reportId}/execute/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to execute report');
      }

      return response.json();
    },
    onSuccess: (data) => {
      setResults(data);
    },
    onError: (error: any) => {
      alert(`Hata: ${error.message}`);
    }
  });

  const handleExecute = () => {
    executeMutation.mutate();
  };

  const handleExport = (format: 'excel' | 'pdf') => {
    // TODO: Implement export functionality
    alert(`${format.toUpperCase()} export özelliği yakında eklenecek!`);
  };

  if (reportLoading) {
    return <div className="text-center py-16">Yükleniyor...</div>;
  }

  if (!report) {
    return <div className="text-center py-16">Rapor bulunamadı</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-xl shadow-md border border-gray-200 p-6">
        <button
          onClick={onBack}
          className="text-indigo-600 hover:text-indigo-700 font-semibold flex items-center gap-2 mb-4"
        >
          <ChevronLeft className="w-5 h-5" />
          Geri Dön
        </button>

        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{report.name}</h1>
            <p className="text-gray-600 mt-1">{report.description}</p>
            <div className="flex items-center gap-2 mt-3">
              <span className="text-xs px-2 py-1 bg-indigo-100 text-indigo-700 rounded">
                {report.base_table_display_name}
              </span>
              {report.joins && report.joins.length > 0 && (
                <span className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded">
                  +{report.joins.length} JOIN
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleExport('excel')}
              className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 flex items-center gap-2"
              disabled={!results}
            >
              <Download className="w-4 h-4" />
              Excel
            </button>
            <button
              onClick={() => handleExport('pdf')}
              className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 flex items-center gap-2"
              disabled={!results}
            >
              <Download className="w-4 h-4" />
              PDF
            </button>
          </div>
        </div>
      </div>

      {/* Execute Button */}
      {!results && (
        <div className="bg-white rounded-xl shadow-md border border-gray-200 p-6 text-center">
          <button
            onClick={handleExecute}
            disabled={executeMutation.isPending}
            className="px-8 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 flex items-center gap-2 font-semibold mx-auto disabled:opacity-50"
          >
            <Play className="w-5 h-5" />
            {executeMutation.isPending ? 'Çalıştırılıyor...' : 'Raporu Çalıştır'}
          </button>
        </div>
      )}

      {/* Results */}
      {results && (
        <div className="space-y-6">
          {/* Summary */}
          <div className="bg-white rounded-xl shadow-md border border-gray-200 p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-gray-600">Toplam Kayıt</div>
                <div className="text-3xl font-bold text-gray-900">{results.row_count}</div>
              </div>
              <div>
                <div className="text-sm text-gray-600">Çalıştırma Sayısı</div>
                <div className="text-2xl font-semibold text-gray-900">{report.execution_count + 1}</div>
              </div>
            </div>
          </div>

          {/* Chart */}
          {(report.display_mode === 'chart' || report.display_mode === 'both') && report.chart_type && (
            <div className="bg-white rounded-xl shadow-md border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Grafik</h3>
              <div className="h-[400px]">
                <ReportChart
                  data={results.data}
                  columns={results.columns}
                  chartType={report.chart_type}
                />
              </div>
            </div>
          )}

          {/* Table */}
          {(report.display_mode === 'table' || report.display_mode === 'both') && (
            <div className="bg-white rounded-xl shadow-md border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Tablo</h3>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200">
                      {results.columns.map((col: string) => (
                        <th key={col} className="px-4 py-3 text-left text-sm font-semibold text-gray-900">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {results.data.map((row: any, idx: number) => (
                      <tr key={idx} className="border-b border-gray-100 hover:bg-gray-50">
                        {results.columns.map((col: string) => (
                          <td key={col} className="px-4 py-3 text-sm text-gray-700">
                            {row[col]}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Chart Component
function ReportChart({ data, columns, chartType }: { data: any[]; columns: string[]; chartType: string }) {
  // Prepare chart data
  const labels = data.map((row, idx) => row[columns[0]] || `Row ${idx + 1}`);
  const datasets = columns.slice(1).map((col, idx) => ({
    label: col,
    data: data.map(row => row[col] || 0),
    backgroundColor: [
      'rgba(99, 102, 241, 0.7)',
      'rgba(16, 185, 129, 0.7)',
      'rgba(245, 158, 11, 0.7)',
      'rgba(239, 68, 68, 0.7)',
      'rgba(139, 92, 246, 0.7)',
      'rgba(236, 72, 153, 0.7)',
    ][idx % 6],
    borderColor: [
      'rgb(99, 102, 241)',
      'rgb(16, 185, 129)',
      'rgb(245, 158, 11)',
      'rgb(239, 68, 68)',
      'rgb(139, 92, 246)',
      'rgb(236, 72, 153)',
    ][idx % 6],
    borderWidth: 2,
  }));

  const chartData = {
    labels,
    datasets
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
      },
      title: {
        display: false,
      },
    },
  };

  if (chartType === 'bar') {
    return <Bar data={chartData} options={options} />;
  } else if (chartType === 'line') {
    return <Line data={chartData} options={options} />;
  } else if (chartType === 'pie') {
    return <Pie data={chartData} options={options} />;
  } else if (chartType === 'doughnut') {
    return <Doughnut data={chartData} options={options} />;
  }

  return <div>Unsupported chart type</div>;
}
