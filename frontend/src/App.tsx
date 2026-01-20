/**
 * Main App Component
 * Entry point for the Dynamic Application Engine
 */
import React, { useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, LineElement, PointElement, ArcElement, Title, Tooltip, Legend } from 'chart.js';
import { Bar, Line, Pie, Doughnut } from 'react-chartjs-2';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { PopupProvider } from './contexts/PopupContext';
import Layout from './components/Layout';
import DynamicTable from './components/DynamicTable';
import GenelButtonDialog from './components/GenelButtonDialog';
import SettingsPage from './pages/SettingsPage';
import TablesListPage from './pages/TablesListPage';
import LoginPage from './pages/LoginPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import UserManagementPage from './pages/UserManagementPage';
import ReportManagement from './pages/ReportManagement';
import ConfigurationsPage from './pages/ConfigurationsPage';
import PDFManagementPage from './pages/PDFManagementPage';
import IntegrationsPage from './pages/IntegrationsPage';
import TableMatchingsPage from './pages/TableMatchingsPage';
import TriggersPage from './pages/TriggersPage';
import CreateButtonForm from './components/settings/CreateButtonForm';
import { getIconByName } from './utils/iconUtils';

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

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />;
}

// Permission-based route protection
function PermissionProtectedRoute({
  children,
  path
}: {
  children: React.ReactNode;
  path: string;
}) {
  const { user, canAccessPage, loading } = useAuth();

  if (loading) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>;
  }

  // Superuser can access everything
  if (user?.is_superuser) {
    return <>{children}</>;
  }

  // Check page permission
  if (!canAccessPage(path)) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-4">
        <div className="text-6xl">🔒</div>
        <h2 className="text-2xl font-bold text-gray-800">Erişim Reddedildi</h2>
        <p className="text-gray-600">Bu sayfayı görüntüleme yetkiniz bulunmuyor.</p>
        <a
          href="/"
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          Ana Sayfaya Dön
        </a>
      </div>
    );
  }

  return <>{children}</>;
}

function AppRoutes() {
  return (
    <>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <Layout>
                <Routes>
                  <Route
                    path="/"
                    element={
                      <PermissionProtectedRoute path="/">
                        <Dashboard />
                      </PermissionProtectedRoute>
                    }
                  />
                  <Route
                    path="/table/:tableName"
                    element={<TablePage />}
                  />
                  <Route
                    path="/tables"
                    element={
                      <PermissionProtectedRoute path="/tables">
                        <TablesListPage />
                      </PermissionProtectedRoute>
                    }
                  />
                  <Route
                    path="/pages"
                    element={
                      <PermissionProtectedRoute path="/pages">
                        <TablesListPage />
                      </PermissionProtectedRoute>
                    }
                  />
                  <Route
                    path="/settings"
                    element={
                      <PermissionProtectedRoute path="/settings">
                        <SettingsPage />
                      </PermissionProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin"
                    element={
                      <PermissionProtectedRoute path="/admin">
                        <SettingsPage />
                      </PermissionProtectedRoute>
                    }
                  />
                  <Route
                    path="/user-management"
                    element={
                      <PermissionProtectedRoute path="/user-management">
                        <UserManagementPage />
                      </PermissionProtectedRoute>
                    }
                  />
                  <Route
                    path="/configurations"
                    element={
                      <PermissionProtectedRoute path="/configurations">
                        <ConfigurationsPage />
                      </PermissionProtectedRoute>
                    }
                  />
                  <Route
                    path="/pdf-management"
                    element={
                      <PermissionProtectedRoute path="/pdf-management">
                        <PDFManagementPage />
                      </PermissionProtectedRoute>
                    }
                  />
                  <Route
                    path="/integrations"
                    element={
                      <PermissionProtectedRoute path="/integrations">
                        <IntegrationsPage />
                      </PermissionProtectedRoute>
                    }
                  />
                  <Route
                    path="/matchings"
                    element={
                      <PermissionProtectedRoute path="/matchings">
                        <TableMatchingsPage />
                      </PermissionProtectedRoute>
                    }
                  />
                  <Route
                    path="/triggers"
                    element={
                      <PermissionProtectedRoute path="/triggers">
                        <TriggersPage />
                      </PermissionProtectedRoute>
                    }
                  />
                  <Route
                    path="/reports"
                    element={
                      <PermissionProtectedRoute path="/reports">
                        <ReportManagement />
                      </PermissionProtectedRoute>
                    }
                  />
                </Routes>
              </Layout>
            </ProtectedRoute>
          }
        />
      </Routes>
    </>
  );
}

function App() {
  return (
    <AuthProvider>
      <PopupProvider>
        <AppRoutes />
      </PopupProvider>
    </AuthProvider>
  );
}

function Dashboard() {
  // Fetch reports marked for dashboard with auto-refresh every 30 seconds
  const { data: dashboardReports, isLoading: reportsLoading } = useQuery({
    queryKey: ['dashboard-reports'],
    queryFn: async () => {
      const response = await fetch('/api/metadata/reports/?show_on_dashboard=true');
      if (!response.ok) throw new Error('Failed to fetch reports');
      const allReports = await response.json();
      // Filter to only show reports with show_on_dashboard=true
      return allReports.filter((r: any) => r.show_on_dashboard === true);
    },
    refetchInterval: 30000, // Auto-refresh every 30 seconds
    refetchIntervalInBackground: true // Continue refreshing even when tab is inactive
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-800">Dashboard</h2>
        <p className="text-gray-600 mt-2">
          Rapor Görüntüleme Paneli
        </p>
      </div>

      {reportsLoading && (
        <div className="text-center py-12">
          <p className="text-gray-500">Yükleniyor...</p>
        </div>
      )}

      {!reportsLoading && dashboardReports && dashboardReports.length === 0 && (
        <div className="bg-gray-50 rounded-xl border-2 border-dashed border-gray-300 p-12 text-center">
          <p className="text-gray-500 text-lg">Dashboard'da gösterilecek rapor yok</p>
          <p className="text-gray-400 text-sm mt-2">Raporlar sayfasından raporları Dashboard'a ekleyebilirsiniz</p>
        </div>
      )}

      {/* Display all dashboard reports */}
      {dashboardReports && dashboardReports.length > 0 && (
        <div className="space-y-6">
          {dashboardReports.map((report: any) => (
            <DashboardReportCard key={report.id} report={report} />
          ))}
        </div>
      )}
    </div>
  );
}

// Dashboard Report Card - fetches and displays a single report
function DashboardReportCard({ report }: { report: any }) {
  const [reportResults, setReportResults] = useState<any>(null);
  const [isExecuting, setIsExecuting] = useState(false);

  // Auto-execute report on mount and every 30 seconds
  React.useEffect(() => {
    const executeReport = async () => {
      setIsExecuting(true);
      try {
        const response = await fetch(`/api/metadata/reports/${report.id}/execute/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({})
        });

        if (!response.ok) throw new Error('Failed to execute report');
        const data = await response.json();
        setReportResults(data);
      } catch (error: any) {
        console.error(`Error executing report ${report.id}:`, error);
      } finally {
        setIsExecuting(false);
      }
    };

    // Execute immediately
    executeReport();

    // Set up auto-refresh every 30 seconds
    const intervalId = setInterval(executeReport, 30000);

    // Cleanup on unmount
    return () => clearInterval(intervalId);
  }, [report.id]);

  if (isExecuting) {
    return (
      <div className="bg-white rounded-xl shadow-md border border-gray-200 p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">{report.name}</h3>
        <div className="text-center py-8 text-gray-500">Rapor çalıştırılıyor...</div>
      </div>
    );
  }

  if (!reportResults) {
    return null;
  }

  return <DashboardReportDisplay report={report} results={reportResults} />;
}

// Dashboard Report Display Component
function DashboardReportDisplay({ report, results }: { report: any; results: any }) {
  // Prepare chart data
  const prepareChartData = () => {
    if (!results.columns || !results.data) return null;

    const labels = results.data.map((row: any, idx: number) => row[results.columns[0]] || `Row ${idx + 1}`);
    const datasets = results.columns.slice(1).map((col: string, idx: number) => ({
      label: col,
      data: results.data.map((row: any) => row[col] || 0),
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

    return { labels, datasets };
  };

  const chartData = prepareChartData();

  const chartOptions = {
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

  return (
    <div className="space-y-6">
      {/* Chart */}
      {(report.display_mode === 'chart' || report.display_mode === 'both') && report.chart_type && chartData && (
        <div className="bg-white rounded-xl shadow-md border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Grafik - {report.name}</h3>
          <div className="h-[400px]">
            {report.chart_type === 'bar' && <Bar data={chartData} options={chartOptions} />}
            {report.chart_type === 'line' && <Line data={chartData} options={chartOptions} />}
            {report.chart_type === 'pie' && <Pie data={chartData} options={chartOptions} />}
            {report.chart_type === 'doughnut' && <Doughnut data={chartData} options={chartOptions} />}
          </div>
        </div>
      )}

      {/* Table */}
      {(report.display_mode === 'table' || report.display_mode === 'both') && (
        <div className="bg-white rounded-xl shadow-md border border-gray-200 p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Tablo - {report.name}</h3>
          <div className="text-sm text-gray-600 mb-4">
            Toplam {results.row_count || results.data.length} kayıt
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  {results.columns?.map((col: string) => (
                    <th key={col} className="px-4 py-3 text-left text-sm font-semibold text-gray-900">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {results.data?.map((row: any, idx: number) => (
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
  );
}

function TablePage() {
  // Extract table name from URL
  const tableName = window.location.pathname.split('/').pop() || '';
  const [selectedDialogButton, setSelectedDialogButton] = useState<any>(null);
  const [showButtonForm, setShowButtonForm] = useState(false);

  const handleEditPage = () => {
    // Open edit modal (we'll create this next)
    alert(`Düzenle: ${tableName}\n\nAdmin panele yönlendiriliyorsunuz...`);
    window.location.href = '/admin';
  };

  const handleDeletePage = () => {
    const confirmed = window.confirm(
      `"${tableName}" sayfasını silmek istediğinizden emin misiniz?\n\nBu işlem geri alınamaz!`
    );

    if (confirmed) {
      // TODO: API call to delete table
      alert('Sayfa silme özelliği yakında eklenecek!\nŞimdilik Admin panelden silebilirsiniz.');
      window.location.href = '/admin';
    }
  };

  const handleDuplicatePage = () => {
    const newName = prompt(`"${tableName}" sayfasının kopyası için yeni isim:`, `${tableName}_copy`);
    if (newName) {
      alert(`Kopyalama özelliği yakında eklenecek!\nYeni sayfa: ${newName}`);
    }
  };

  const handleAddButton = () => {
    setShowButtonForm(true);
  };

  // Get table metadata for genel buttons
  const { data: tableData } = useQuery({
    queryKey: ['table-meta', tableName],
    queryFn: async () => {
      const response = await fetch(`/api/metadata/tables/${tableName}/schema/`);
      if (!response.ok) throw new Error('Failed to fetch table metadata');
      return response.json();
    },
  });

  const genelButtons = tableData?.buttons?.filter((btn: any) => btn.button_type === 'genel') || [];

  const handleGenelButtonClick = (button: any) => {
    // Check if button opens a dialog
    if (button.function_name === 'open_dialog' && button.dialog_id) {
      setSelectedDialogButton(button);
    } else if (button.opens_dialog) {
      setSelectedDialogButton(button);
    } else {
      // Handle non-dialog buttons (like PDF/Excel export)
      alert(`Buton fonksiyonu: ${button.button_name}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header with Genel Buttons */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-800">
          {tableData?.display_name || tableName.replace('_', ' ')}
        </h2>
        <div className="flex items-center gap-2">
          {genelButtons.map((button: any) => (
            <button
              key={button.id}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                button.button_style === 'primary' ? 'bg-blue-600 hover:bg-blue-700 text-white' :
                button.button_style === 'success' ? 'bg-green-600 hover:bg-green-700 text-white' :
                button.button_style === 'danger' ? 'bg-red-600 hover:bg-red-700 text-white' :
                button.button_style === 'warning' ? 'bg-yellow-500 hover:bg-yellow-600 text-white' :
                button.button_style === 'info' ? 'bg-cyan-500 hover:bg-cyan-600 text-white' :
                'bg-gray-600 hover:bg-gray-700 text-white'
              }`}
              onClick={() => handleGenelButtonClick(button)}
            >
              {button.icon && getIconByName(button.icon, { className: 'w-4 h-4' })}
              {button.display_text}
            </button>
          ))}
        </div>
      </div>

      <DynamicTable
        tableName={tableName}
      />

      {/* Genel Button Dialog */}
      {selectedDialogButton && (
        <GenelButtonDialog
          isOpen={!!selectedDialogButton}
          onClose={() => setSelectedDialogButton(null)}
          button={selectedDialogButton}
          tableName={tableName}
        />
      )}

      {/* Create Button Modal */}
      {showButtonForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <CreateButtonForm
              onClose={() => setShowButtonForm(false)}
              tableId={tableData?.id}
            />
          </div>
        </div>
      )}
    </div>
  );
}



function DashboardCard({
  title,
  value,
  description,
  color,
}: {
  title: string;
  value: string;
  description: string;
  color: 'blue' | 'green' | 'purple';
}) {
  const colorClasses = {
    blue: 'bg-blue-50 border-blue-200 text-blue-700',
    green: 'bg-green-50 border-green-200 text-green-700',
    purple: 'bg-purple-50 border-purple-200 text-purple-700',
  };

  return (
    <div className={`rounded-lg border p-6 ${colorClasses[color]}`}>
      <div className="text-sm font-medium opacity-80">{title}</div>
      <div className="text-3xl font-bold mt-2">{value}</div>
      <div className="text-sm opacity-70 mt-1">{description}</div>
    </div>
  );
}

function TableCard({
  name,
  icon,
  count,
}: {
  name: string;
  icon: string;
  count: number;
}) {
  return (
    <a
      href={`/table/${name.toLowerCase()}`}
      className="bg-white rounded-lg border p-6 hover:shadow-lg transition-shadow"
    >
      <div className="text-4xl mb-4">{icon}</div>
      <div className="font-semibold text-lg">{name}</div>
      <div className="text-sm text-gray-600 mt-1">{count} records</div>
    </a>
  );
}

export default App;
