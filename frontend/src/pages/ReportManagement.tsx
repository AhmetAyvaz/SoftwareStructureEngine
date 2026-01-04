/**
 * Report Management Page
 * Self-service report builder for creating custom reports
 */
import { useState } from 'react';
import { Plus, BarChart3, Play, Edit, Trash2, Calendar, FileText, Home } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import ReportBuilder from '../components/ReportBuilder';
import ReportViewer from '../components/ReportViewer';

export default function ReportManagement() {
  const [view, setView] = useState<'list' | 'builder' | 'viewer'>('list');
  const [selectedReportId, setSelectedReportId] = useState<number | null>(null);

  const handleCreateReport = () => {
    setSelectedReportId(null);
    setView('builder');
  };

  const handleEditReport = (reportId: number) => {
    setSelectedReportId(reportId);
    setView('builder');
  };

  const handleViewReport = (reportId: number) => {
    setSelectedReportId(reportId);
    setView('viewer');
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {view === 'list' && (
        <>
          {/* Header */}
          <div className="mb-8">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
                  <div className="p-3 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-xl shadow-lg">
                    <BarChart3 className="w-8 h-8 text-white" />
                  </div>
                  Rapor Yönetimi
                </h1>
                <p className="text-gray-600 mt-2">
                  Kendi raporlarınızı oluşturun, özelleştirin ve zamanlayın
                </p>
              </div>

              <button
                onClick={handleCreateReport}
                className="px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl hover:from-indigo-700 hover:to-purple-700 transition-all shadow-lg hover:shadow-xl flex items-center gap-2 font-semibold"
              >
                <Plus className="w-5 h-5" />
                Yeni Rapor Oluştur
              </button>
            </div>
          </div>

          <ReportList onEdit={handleEditReport} onView={handleViewReport} />
        </>
      )}

      {view === 'builder' && (
        <ReportBuilder
          onBack={() => setView('list')}
          reportId={selectedReportId || undefined}
        />
      )}

      {view === 'viewer' && selectedReportId && (
        <ReportViewer
          reportId={selectedReportId}
          onBack={() => setView('list')}
        />
      )}
    </div>
  );
}

function ReportList({ onEdit, onView }: { onEdit: (id: number) => void; onView: (id: number) => void }) {
  // Fetch reports from API
  const { data: reports, isLoading } = useQuery({
    queryKey: ['reports'],
    queryFn: async () => {
      const response = await fetch('/api/metadata/reports/');
      if (!response.ok) throw new Error('Failed to fetch reports');
      return response.json();
    }
  });

  const totalExecutions = reports?.reduce((sum: number, r: any) => sum + r.execution_count, 0) || 0;

  if (isLoading) {
    return <div className="text-center py-16">Yükleniyor...</div>;
  }

  return (
    <div>
      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <StatCard
          icon={FileText}
          label="Toplam Rapor"
          value={reports?.length?.toString() || '0'}
          color="from-blue-500 to-cyan-500"
        />
        <StatCard
          icon={Play}
          label="Toplam Çalıştırma"
          value={totalExecutions.toString()}
          color="from-green-500 to-teal-500"
        />
        <StatCard
          icon={Calendar}
          label="Aktif Rapor"
          value={reports?.filter((r: any) => r.is_active)?.length?.toString() || '0'}
          color="from-orange-500 to-red-500"
        />
      </div>

      {/* Report Cards */}
      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-gray-900">Raporlarım</h2>

        {!reports || reports.length === 0 ? (
          <div className="text-center py-16 bg-gray-50 rounded-xl border-2 border-dashed border-gray-300">
            <BarChart3 className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-700 mb-2">
              Henüz rapor oluşturmadınız
            </h3>
            <p className="text-gray-500 mb-4">
              İlk raporunuzu oluşturmak için "Yeni Rapor Oluştur" butonuna tıklayın
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {reports.map((report: any) => (
              <ReportCard key={report.id} report={report} onEdit={onEdit} onView={onView} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: any;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="bg-white rounded-xl shadow-md p-6 border border-gray-100">
      <div className="flex items-center gap-4">
        <div className={`p-3 bg-gradient-to-br ${color} rounded-lg`}>
          <Icon className="w-6 h-6 text-white" />
        </div>
        <div>
          <p className="text-sm text-gray-600">{label}</p>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
        </div>
      </div>
    </div>
  );
}

function ReportCard({ report, onEdit, onView }: { report: any; onEdit: (id: number) => void; onView: (id: number) => void }) {
  const handleToggleDashboard = async () => {
    try {
      const response = await fetch(`/api/metadata/reports/${report.id}/toggle_dashboard/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      if (!response.ok) throw new Error('Failed to toggle dashboard');

      const data = await response.json();
      alert(data.message); // Show success message
      window.location.reload(); // Reload to refresh the list
    } catch (error) {
      alert('Dashboard güncelleme hatası!');
    }
  };

  const handleDelete = async () => {
    if (!confirm(`"${report.name}" raporunu silmek istediğinizden emin misiniz?`)) {
      return;
    }

    try {
      const response = await fetch(`/api/metadata/reports/${report.id}/`, {
        method: 'DELETE'
      });

      if (!response.ok) throw new Error('Failed to delete report');

      window.location.reload(); // Reload to refresh the list
    } catch (error) {
      alert('Silme hatası!');
    }
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'Hiç çalıştırılmadı';
    const date = new Date(dateString);
    return date.toLocaleString('tr-TR');
  };

  return (
    <div className="bg-white rounded-xl shadow-md hover:shadow-xl transition-shadow border border-gray-100 p-6">
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-gray-900 mb-1">{report.name}</h3>
          <p className="text-sm text-gray-600">{report.description || 'Açıklama yok'}</p>
          <div className="flex items-center gap-2 mt-2">
            <span className="text-xs px-2 py-1 bg-indigo-100 text-indigo-700 rounded">
              {report.base_table_display_name}
            </span>
            {report.join_count > 0 && (
              <span className="text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded">
                +{report.join_count} JOIN
              </span>
            )}
            {report.parameter_count > 0 && (
              <span className="text-xs px-2 py-1 bg-green-100 text-green-700 rounded">
                {report.parameter_count} Parametre
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onView(report.id)}
            className="p-2 hover:bg-blue-50 rounded-lg transition-colors group"
            title="Raporu Çalıştır"
          >
            <Play className="w-5 h-5 text-gray-600 group-hover:text-blue-600" />
          </button>
          <button
            onClick={handleToggleDashboard}
            className={`p-2 rounded-lg transition-colors group ${
              report.show_on_dashboard
                ? 'bg-green-100 hover:bg-green-200'
                : 'hover:bg-green-50'
            }`}
            title={report.show_on_dashboard ? "Dashboard'dan Kaldır" : "Dashboard'a Ekle"}
          >
            <Home className={`w-5 h-5 ${
              report.show_on_dashboard
                ? 'text-green-600'
                : 'text-gray-600 group-hover:text-green-600'
            }`} />
          </button>
          <button
            onClick={() => onEdit(report.id)}
            className="p-2 hover:bg-yellow-50 rounded-lg transition-colors group"
            title="Düzenle"
          >
            <Edit className="w-5 h-5 text-gray-600 group-hover:text-yellow-600" />
          </button>
          <button
            onClick={handleDelete}
            className="p-2 hover:bg-red-50 rounded-lg transition-colors group"
            title="Sil"
          >
            <Trash2 className="w-5 h-5 text-gray-600 group-hover:text-red-600" />
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between text-sm text-gray-500">
        <span>Son: {formatDate(report.last_executed_at)}</span>
        <span>{report.execution_count} kez çalıştırıldı</span>
      </div>
    </div>
  );
}

