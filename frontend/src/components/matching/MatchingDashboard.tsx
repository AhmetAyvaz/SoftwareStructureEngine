/**
 * Matching Dashboard - Statistics and Metrics
 */
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import axios from '../../api/axios';
import {
  TrendingUp, TrendingDown, AlertCircle, CheckCircle2,
  Clock, Target, Activity, BarChart3
} from 'lucide-react';
import { MatchingFiltersState } from './MatchingManagement';

interface MatchingDashboardProps {
  filters: MatchingFiltersState;
}

export default function MatchingDashboard({ filters }: MatchingDashboardProps) {
  // Fetch statistics
  const { data: stats } = useQuery({
    queryKey: ['matching-stats', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.dialog) params.append('dialog', filters.dialog.toString());

      const response = await axios.get(
        `/metadata/dialog-record-matches/stats/?${params.toString()}`
      );
      return response.data;
    },
  });

  const totalMatches = stats?.total || 0;
  const matchedCount = stats?.matched || 0;
  const pendingCount = stats?.pending || 0;
  const failedCount = stats?.failed || 0;
  const averageScore = stats?.average_score || 0;
  const lowScoreCount = stats?.low_score_count || 0; // Score < 70
  const conflictCount = stats?.conflict_count || 0; // Multiple matches

  const matchRate = totalMatches > 0 ? (matchedCount / totalMatches) * 100 : 0;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Total Matches */}
      <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-4 border border-blue-200">
        <div className="flex items-center justify-between mb-2">
          <div className="p-2 bg-blue-200 rounded-lg">
            <Target className="w-5 h-5 text-blue-700" />
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-blue-900">{totalMatches.toLocaleString()}</p>
            <p className="text-xs text-blue-700">Toplam Kayıt</p>
          </div>
        </div>
        <div className="text-xs text-blue-600 font-medium">
          Tüm eşleştirme kayıtları
        </div>
      </div>

      {/* Matched */}
      <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-lg p-4 border border-green-200">
        <div className="flex items-center justify-between mb-2">
          <div className="p-2 bg-green-200 rounded-lg">
            <CheckCircle2 className="w-5 h-5 text-green-700" />
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-green-900">{matchedCount.toLocaleString()}</p>
            <p className="text-xs text-green-700">Eşleşmiş</p>
          </div>
        </div>
        <div className="flex items-center gap-1 text-xs">
          <div className="flex-1 bg-green-200 rounded-full h-2">
            <div
              className="bg-green-600 h-2 rounded-full transition-all"
              style={{ width: `${matchRate}%` }}
            />
          </div>
          <span className="text-green-700 font-medium">{matchRate.toFixed(1)}%</span>
        </div>
      </div>

      {/* Pending */}
      <div className="bg-gradient-to-br from-yellow-50 to-yellow-100 rounded-lg p-4 border border-yellow-200">
        <div className="flex items-center justify-between mb-2">
          <div className="p-2 bg-yellow-200 rounded-lg">
            <Clock className="w-5 h-5 text-yellow-700" />
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-yellow-900">{pendingCount.toLocaleString()}</p>
            <p className="text-xs text-yellow-700">Beklemede</p>
          </div>
        </div>
        <div className="text-xs text-yellow-600 font-medium">
          Eşleştirme yapılmamış
        </div>
      </div>

      {/* Average Score */}
      <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg p-4 border border-purple-200">
        <div className="flex items-center justify-between mb-2">
          <div className="p-2 bg-purple-200 rounded-lg">
            <BarChart3 className="w-5 h-5 text-purple-700" />
          </div>
          <div className="text-right">
            <p className="text-2xl font-bold text-purple-900">{averageScore.toFixed(1)}%</p>
            <p className="text-xs text-purple-700">Ortalama Skor</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {averageScore >= 80 ? (
            <TrendingUp className="w-3 h-3 text-green-600" />
          ) : (
            <TrendingDown className="w-3 h-3 text-orange-600" />
          )}
          <span className={`text-xs font-medium ${averageScore >= 80 ? 'text-green-600' : 'text-orange-600'}`}>
            {averageScore >= 80 ? 'Yüksek kalite' : 'Orta kalite'}
          </span>
        </div>
      </div>

      {/* Alerts - Low Score Matches */}
      {lowScoreCount > 0 && (
        <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg p-4 border border-orange-200 col-span-full lg:col-span-2">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-orange-200 rounded-lg">
              <AlertCircle className="w-5 h-5 text-orange-700" />
            </div>
            <div className="flex-1">
              <p className="font-semibold text-orange-900 mb-1">
                ⚠️ Düşük Skorlu Eşleştirmeler
              </p>
              <p className="text-sm text-orange-700">
                <span className="font-bold">{lowScoreCount}</span> adet eşleştirme <span className="font-semibold">&lt;70% skor</span> ile yapılmış.
                Bu eşleştirmeleri kontrol etmeniz önerilir.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Conflicts - Multiple Matches */}
      {conflictCount > 0 && (
        <div className="bg-gradient-to-br from-red-50 to-red-100 rounded-lg p-4 border border-red-200 col-span-full lg:col-span-2">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-red-200 rounded-lg">
              <Activity className="w-5 h-5 text-red-700" />
            </div>
            <div className="flex-1">
              <p className="font-semibold text-red-900 mb-1">
                ⚠️ Çakışan Eşleştirmeler
              </p>
              <p className="text-sm text-red-700">
                <span className="font-bold">{conflictCount}</span> adet kayıt birden fazla detay ile eşleşmiş.
                Manuel kontrol gerekebilir.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
