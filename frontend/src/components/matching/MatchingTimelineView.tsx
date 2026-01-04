/**
 * Matching Timeline View - Display matches in chronological timeline
 */
import React from 'react';
import {
  Link2, Calendar, CheckCircle2, AlertCircle, Clock,
  Target, Activity, TrendingUp
} from 'lucide-react';
import { DialogRecordMatch } from './MatchingManagement';

interface MatchingTimelineViewProps {
  matches: DialogRecordMatch[];
}

export default function MatchingTimelineView({ matches }: MatchingTimelineViewProps) {
  // Group matches by date
  const groupedMatches = matches.reduce((acc, match) => {
    const date = new Date(match.matched_at).toLocaleDateString('tr-TR');
    if (!acc[date]) {
      acc[date] = [];
    }
    acc[date].push(match);
    return acc;
  }, {} as Record<string, DialogRecordMatch[]>);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'matched':
        return <CheckCircle2 className="w-5 h-5 text-green-600" />;
      case 'pending':
        return <Clock className="w-5 h-5 text-yellow-600" />;
      case 'failed':
        return <AlertCircle className="w-5 h-5 text-red-600" />;
      case 'manual':
        return <Target className="w-5 h-5 text-purple-600" />;
      default:
        return <Activity className="w-5 h-5 text-gray-600" />;
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 90) return 'text-green-600 bg-green-50';
    if (score >= 80) return 'text-blue-600 bg-blue-50';
    if (score >= 70) return 'text-yellow-600 bg-yellow-50';
    return 'text-orange-600 bg-orange-50';
  };

  if (matches.length === 0) {
    return (
      <div className="bg-white rounded-lg border-2 border-dashed border-gray-300 p-12 text-center">
        <Calendar className="w-16 h-16 text-gray-300 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-gray-600 mb-2">Eşleştirme Bulunamadı</h3>
        <p className="text-gray-500">Seçili filtrelere göre hiç eşleştirme kaydı yok.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {Object.entries(groupedMatches).map(([date, dateMatches]) => (
        <div key={date}>
          {/* Date Header */}
          <div className="flex items-center gap-3 mb-4">
            <div className="bg-purple-100 text-purple-700 px-4 py-2 rounded-lg font-semibold flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              {date}
            </div>
            <div className="flex-1 h-px bg-gray-300"></div>
            <span className="text-sm text-gray-500">{dateMatches.length} eşleştirme</span>
          </div>

          {/* Timeline Items */}
          <div className="relative ml-8">
            {/* Timeline Line */}
            <div className="absolute left-0 top-0 bottom-0 w-0.5 bg-gray-200"></div>

            {/* Timeline Events */}
            <div className="space-y-6">
              {dateMatches
                .sort((a, b) => new Date(b.matched_at).getTime() - new Date(a.matched_at).getTime())
                .map((match, index) => (
                  <div key={match.id} className="relative pl-8">
                    {/* Timeline Dot */}
                    <div className="absolute left-0 top-2 -ml-2.5 w-5 h-5 rounded-full bg-white border-2 border-purple-600 flex items-center justify-center">
                      <div className="w-2 h-2 rounded-full bg-purple-600"></div>
                    </div>

                    {/* Event Card */}
                    <div
                      className={`bg-white rounded-lg border-2 p-4 transition-all hover:shadow-md ${
                        match.is_primary ? 'border-purple-300' : 'border-gray-200'
                      }`}
                    >
                      {/* Header */}
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-2">
                          {getStatusIcon(match.status)}
                          <div>
                            <h4 className="font-semibold text-gray-800">
                              {match.dialog_name || `Dialog #${match.dialog}`}
                            </h4>
                            <p className="text-xs text-gray-500">
                              {new Date(match.matched_at).toLocaleTimeString('tr-TR')} · {match.matched_by}
                            </p>
                          </div>
                        </div>

                        {/* Score */}
                        <div className={`px-3 py-1 rounded-lg font-bold ${getScoreColor(match.match_score)}`}>
                          {match.match_score}%
                        </div>
                      </div>

                      {/* Match Info */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-gray-50 p-3 rounded">
                          <p className="text-xs text-gray-600 mb-1">Ana Kayıt</p>
                          <p className="text-sm font-medium text-gray-900">
                            {match.source_table_name} #{match.source_record_id}
                          </p>
                        </div>
                        <div className="bg-gray-50 p-3 rounded">
                          <p className="text-xs text-gray-600 mb-1">Detay Kayıt</p>
                          <p className="text-sm font-medium text-gray-900">
                            {match.target_table_name} #{match.target_record_id}
                          </p>
                        </div>
                      </div>

                      {/* Badges */}
                      <div className="flex items-center gap-2 mt-3 pt-3 border-t">
                        {match.is_primary && (
                          <span className="px-2 py-0.5 bg-purple-100 text-purple-700 text-xs font-semibold rounded">
                            PRIMARY
                          </span>
                        )}
                        <span className="text-xs text-gray-500">ID: {match.id}</span>
                      </div>

                      {/* Criteria Summary */}
                      {match.match_criteria && Object.keys(match.match_criteria).length > 0 && (
                        <div className="mt-3 pt-3 border-t">
                          <p className="text-xs text-gray-600 mb-2">Eşleşen Kriterler:</p>
                          <div className="flex flex-wrap gap-1">
                            {Object.entries(match.match_criteria).map(([field, criteria]: [string, any]) => (
                              <span
                                key={field}
                                className={`px-2 py-0.5 rounded text-xs ${
                                  criteria.matched
                                    ? 'bg-green-100 text-green-700'
                                    : 'bg-red-100 text-red-700'
                                }`}
                              >
                                {field}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      ))}

      {/* Stats Footer */}
      <div className="bg-gradient-to-r from-purple-50 to-blue-50 rounded-lg p-4 border border-purple-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-purple-600" />
            <span className="font-semibold text-gray-800">Timeline Özeti</span>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <div>
              <span className="text-gray-600">Toplam: </span>
              <span className="font-bold text-gray-900">{matches.length}</span>
            </div>
            <div>
              <span className="text-gray-600">Tarih Aralığı: </span>
              <span className="font-bold text-gray-900">{Object.keys(groupedMatches).length} gün</span>
            </div>
            <div>
              <span className="text-gray-600">Ortalama Skor: </span>
              <span className="font-bold text-gray-900">
                {(matches.reduce((sum, m) => sum + m.match_score, 0) / matches.length).toFixed(1)}%
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
