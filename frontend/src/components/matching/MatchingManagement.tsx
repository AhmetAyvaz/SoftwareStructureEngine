/**
 * Matching Management - Dialog Record Matching UI
 * Intelligently match source records with detail records
 */
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios from '../../api/axios';
import {
  Link2, RefreshCw, Download, Filter, Search, Calendar,
  TrendingUp, TrendingDown, AlertCircle, CheckCircle2,
  Clock, Target, Layers, Eye, Edit3, Trash2, Plus,
  Activity, BarChart3, PieChart, Timer, Zap
} from 'lucide-react';
import MatchingDashboard from './MatchingDashboard';
import MatchingFilters from './MatchingFilters';
import MatchingCardView from './MatchingCardView';
import MatchingTimelineView from './MatchingTimelineView';
import MatchingRuleBuilder from './MatchingRuleBuilder';
import ManualMatchModal from './ManualMatchModal';

export interface DialogRecordMatch {
  id: number;
  dialog: number;
  dialog_name?: string;
  source_table_name: string;
  source_record_id: number;
  target_table_name: string;
  target_record_id: number;
  match_score: number;
  match_criteria: any;
  matched_fields: any;
  status: 'matched' | 'pending' | 'failed' | 'manual';
  is_primary: boolean;
  matched_at: string;
  matched_by: string;
  is_valid: boolean;
}

export interface MatchingFiltersState {
  dialog: number | null;
  status: string;
  dateRange: string;
  scoreRange: [number, number];
  searchQuery: string;
  showConflicts: boolean;
}

export default function MatchingManagement() {
  const queryClient = useQueryClient();
  const [view, setView] = useState<'card' | 'timeline'>('card');
  const [showRuleBuilder, setShowRuleBuilder] = useState(false);
  const [showManualMatch, setShowManualMatch] = useState(false);
  const [selectedDialog, setSelectedDialog] = useState<number | null>(null);

  const [filters, setFilters] = useState<MatchingFiltersState>({
    dialog: null,
    status: 'all',
    dateRange: '7days',
    scoreRange: [0, 100],
    searchQuery: '',
    showConflicts: false,
  });

  // Fetch dialogs with matching rules
  const { data: dialogs } = useQuery({
    queryKey: ['dialogs-with-matching'],
    queryFn: async () => {
      const response = await axios.get('/metadata/dialogs/');
      return response.data.filter((d: any) => d.matching_rules);
    },
  });

  // Fetch matches with filters
  const { data: matchesData, isLoading, refetch } = useQuery({
    queryKey: ['dialog-matches', filters],
    queryFn: async () => {
      const params = new URLSearchParams();

      if (filters.dialog) params.append('dialog', filters.dialog.toString());
      if (filters.status !== 'all') params.append('status', filters.status);
      if (filters.scoreRange[0] > 0) params.append('min_score', filters.scoreRange[0].toString());
      if (filters.scoreRange[1] < 100) params.append('max_score', filters.scoreRange[1].toString());
      if (filters.searchQuery) params.append('search', filters.searchQuery);
      if (filters.showConflicts) params.append('conflicts_only', 'true');

      // Date range
      const now = new Date();
      let startDate = new Date();
      switch (filters.dateRange) {
        case '1day':
          startDate.setDate(now.getDate() - 1);
          break;
        case '7days':
          startDate.setDate(now.getDate() - 7);
          break;
        case '30days':
          startDate.setDate(now.getDate() - 30);
          break;
        case 'all':
          startDate = new Date(0);
          break;
      }
      params.append('start_date', startDate.toISOString());

      const response = await axios.get(
        `/metadata/dialog-record-matches/?${params.toString()}`
      );
      return response.data;
    },
  });

  // Refresh all matches mutation
  const refreshAllMutation = useMutation({
    mutationFn: async () => {
      const response = await axios.post(
        '/metadata/dialog-record-matches/refresh-all/'
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dialog-matches'] });
      queryClient.invalidateQueries({ queryKey: ['matching-stats'] });
    },
  });

  // Delete match mutation
  const deleteMutation = useMutation({
    mutationFn: async (matchId: number) => {
      await axios.delete(`/metadata/dialog-record-matches/${matchId}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dialog-matches'] });
      queryClient.invalidateQueries({ queryKey: ['matching-stats'] });
    },
  });

  const handleRefreshAll = () => {
    if (confirm('Tüm eşleştirmeleri yenilemek istediğinize emin misiniz? Bu işlem biraz zaman alabilir.')) {
      refreshAllMutation.mutate();
    }
  };

  const handleExport = () => {
    // Export matches to CSV/Excel
    const csv = matchesData?.results?.map((match: DialogRecordMatch) => ({
      'Ana Kayıt ID': match.source_record_id,
      'Detay ID': match.target_record_id,
      'Skor': match.match_score,
      'Durum': match.status,
      'Tarih': new Date(match.matched_at).toLocaleString('tr-TR'),
    }));

    // Simple CSV export
    const csvContent = [
      Object.keys(csv[0]).join(','),
      ...csv.map((row: any) => Object.values(row).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `eslestirmeler-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
            <Link2 className="w-7 h-7 text-purple-600" />
            Eşleştirme Yönetimi
          </h2>
          <p className="text-gray-600 mt-1">
            Dialog kayıtlarını ana kayıtlarla akıllıca eşleştirin
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2">
          <button
            onClick={() => setShowRuleBuilder(true)}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Yeni Kural
          </button>
          <button
            onClick={handleRefreshAll}
            disabled={refreshAllMutation.isPending}
            className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${refreshAllMutation.isPending ? 'animate-spin' : ''}`} />
            {refreshAllMutation.isPending ? 'Yenileniyor...' : 'Eşleştirmeyi Yenile'}
          </button>
          <button
            onClick={handleExport}
            disabled={!matchesData?.results?.length}
            className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
        </div>
      </div>

      {/* Dashboard - Stats */}
      <MatchingDashboard filters={filters} />

      {/* Filters */}
      <MatchingFilters
        filters={filters}
        setFilters={setFilters}
        dialogs={dialogs || []}
      />

      {/* View Toggle */}
      <div className="flex items-center justify-between border-b">
        <div className="flex gap-2">
          <button
            onClick={() => setView('card')}
            className={`px-4 py-2 font-medium border-b-2 transition-colors ${
              view === 'card'
                ? 'border-purple-600 text-purple-600'
                : 'border-transparent text-gray-600 hover:text-gray-900'
            }`}
          >
            📋 Card Görünüm
          </button>
          <button
            onClick={() => setView('timeline')}
            className={`px-4 py-2 font-medium border-b-2 transition-colors ${
              view === 'timeline'
                ? 'border-purple-600 text-purple-600'
                : 'border-transparent text-gray-600 hover:text-gray-900'
            }`}
          >
            📅 Timeline
          </button>
        </div>

        <button
          onClick={() => setShowManualMatch(true)}
          className="px-3 py-1 text-sm bg-purple-100 text-purple-700 rounded hover:bg-purple-200 transition-colors flex items-center gap-1"
        >
          <Plus className="w-3 h-3" />
          Manuel Eşleştir
        </button>
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
        </div>
      ) : view === 'card' ? (
        <MatchingCardView
          matches={matchesData?.results || []}
          onDelete={(id) => deleteMutation.mutate(id)}
          onRefresh={() => refetch()}
        />
      ) : (
        <MatchingTimelineView
          matches={matchesData?.results || []}
        />
      )}

      {/* Modals */}
      {showRuleBuilder && (
        <MatchingRuleBuilder
          onClose={() => setShowRuleBuilder(false)}
          onSave={() => {
            setShowRuleBuilder(false);
            queryClient.invalidateQueries({ queryKey: ['dialogs-with-matching'] });
          }}
        />
      )}

      {showManualMatch && (
        <ManualMatchModal
          onClose={() => setShowManualMatch(false)}
          onSave={() => {
            setShowManualMatch(false);
            queryClient.invalidateQueries({ queryKey: ['dialog-matches'] });
          }}
        />
      )}
    </div>
  );
}
