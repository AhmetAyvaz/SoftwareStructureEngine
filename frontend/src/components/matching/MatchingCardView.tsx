/**
 * Matching Card View - Display matches in card layout
 */
import React, { useState } from 'react';
import {
  Link2, TrendingUp, AlertCircle, CheckCircle2, Eye,
  Trash2, Calendar, Target, Activity, ChevronDown, ChevronUp
} from 'lucide-react';
import { DialogRecordMatch } from './MatchingManagement';

interface MatchingCardViewProps {
  matches: DialogRecordMatch[];
  onDelete: (id: number) => void;
  onRefresh: () => void;
}

export default function MatchingCardView({ matches, onDelete, onRefresh }: MatchingCardViewProps) {
  const [expandedCards, setExpandedCards] = useState<Set<number>>(new Set());

  const toggleCard = (id: number) => {
    const newExpanded = new Set(expandedCards);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedCards(newExpanded);
  };

  const getStatusBadge = (status: string) => {
    const badges = {
      matched: { bg: 'bg-green-100', text: 'text-green-700', label: 'Eşleşmiş' },
      pending: { bg: 'bg-yellow-100', text: 'text-yellow-700', label: 'Beklemede' },
      failed: { bg: 'bg-red-100', text: 'text-red-700', label: 'Başarısız' },
      manual: { bg: 'bg-purple-100', text: 'text-purple-700', label: 'Manuel' },
    };
    const badge = badges[status as keyof typeof badges] || badges.pending;
    return (
      <span className={`px-2 py-1 rounded text-xs font-medium ${badge.bg} ${badge.text}`}>
        {badge.label}
      </span>
    );
  };

  const getScoreBadge = (score: number) => {
    if (score >= 90) {
      return { bg: 'bg-green-500', label: 'Mükemmel', icon: <CheckCircle2 className="w-3 h-3" /> };
    } else if (score >= 80) {
      return { bg: 'bg-blue-500', label: 'İyi', icon: <TrendingUp className="w-3 h-3" /> };
    } else if (score >= 70) {
      return { bg: 'bg-yellow-500', label: 'Orta', icon: <Activity className="w-3 h-3" /> };
    } else {
      return { bg: 'bg-orange-500', label: 'Düşük', icon: <AlertCircle className="w-3 h-3" /> };
    }
  };

  if (matches.length === 0) {
    return (
      <div className="bg-white rounded-lg border-2 border-dashed border-gray-300 p-12 text-center">
        <Link2 className="w-16 h-16 text-gray-300 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-gray-600 mb-2">Eşleştirme Bulunamadı</h3>
        <p className="text-gray-500">Seçili filtrelere göre hiç eşleştirme kaydı yok.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {matches.map((match) => {
        const isExpanded = expandedCards.has(match.id);
        const scoreBadge = getScoreBadge(match.match_score);

        return (
          <div
            key={match.id}
            className={`bg-white rounded-lg border-2 transition-all ${
              match.is_primary ? 'border-purple-300 shadow-md' : 'border-gray-200'
            }`}
          >
            {/* Card Header */}
            <div className="p-4">
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    {match.is_primary && (
                      <span className="px-2 py-0.5 bg-purple-100 text-purple-700 text-xs font-semibold rounded">
                        PRIMARY
                      </span>
                    )}
                    {getStatusBadge(match.status)}
                    <span className="text-xs text-gray-500">
                      ID: {match.id}
                    </span>
                  </div>
                  <h3 className="font-semibold text-gray-800 flex items-center gap-2">
                    <Target className="w-4 h-4 text-purple-600" />
                    {match.dialog_name || `Dialog #${match.dialog}`}
                  </h3>
                </div>

                {/* Score Badge */}
                <div className="flex flex-col items-end gap-1">
                  <div className={`${scoreBadge.bg} text-white px-3 py-1 rounded-lg flex items-center gap-1`}>
                    {scoreBadge.icon}
                    <span className="font-bold">{match.match_score}%</span>
                  </div>
                  <span className="text-xs text-gray-500">{scoreBadge.label}</span>
                </div>
              </div>

              {/* Main Info */}
              <div className="grid grid-cols-2 gap-4 mb-3">
                <div className="bg-blue-50 p-3 rounded-lg">
                  <p className="text-xs text-blue-600 mb-1">Ana Kayıt</p>
                  <p className="font-semibold text-blue-900">
                    {match.source_table_name} #{match.source_record_id}
                  </p>
                </div>
                <div className="bg-green-50 p-3 rounded-lg">
                  <p className="text-xs text-green-600 mb-1">Detay Kayıt</p>
                  <p className="font-semibold text-green-900">
                    {match.target_table_name} #{match.target_record_id}
                  </p>
                </div>
              </div>

              {/* Metadata */}
              <div className="flex items-center gap-4 text-xs text-gray-600">
                <div className="flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {new Date(match.matched_at).toLocaleString('tr-TR')}
                </div>
                <div className="flex items-center gap-1">
                  <Activity className="w-3 h-3" />
                  {match.matched_by}
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 mt-3 pt-3 border-t">
                <button
                  onClick={() => toggleCard(match.id)}
                  className="flex-1 px-3 py-2 bg-gray-100 text-gray-700 rounded hover:bg-gray-200 transition-colors flex items-center justify-center gap-2 text-sm"
                >
                  {isExpanded ? (
                    <>
                      <ChevronUp className="w-4 h-4" />
                      Detayları Gizle
                    </>
                  ) : (
                    <>
                      <Eye className="w-4 h-4" />
                      Detayları Göster
                    </>
                  )}
                </button>
                <button
                  onClick={() => {
                    if (confirm('Bu eşleştirmeyi silmek istediğinize emin misiniz?')) {
                      onDelete(match.id);
                    }
                  }}
                  className="px-3 py-2 bg-red-100 text-red-700 rounded hover:bg-red-200 transition-colors flex items-center gap-2 text-sm"
                >
                  <Trash2 className="w-4 h-4" />
                  Sil
                </button>
              </div>
            </div>

            {/* Expanded Details */}
            {isExpanded && (
              <div className="border-t bg-gray-50 p-4 space-y-4">
                {/* Match Criteria */}
                <div>
                  <h4 className="font-semibold text-gray-800 mb-2 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-green-600" />
                    Eşleştirme Kriterleri
                  </h4>
                  <div className="bg-white rounded border p-3 space-y-2">
                    {match.match_criteria && Object.keys(match.match_criteria).length > 0 ? (
                      Object.entries(match.match_criteria).map(([field, criteria]: [string, any]) => (
                        <div key={field} className="flex items-center justify-between text-sm">
                          <span className="font-medium text-gray-700">{field}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-500">{criteria.operator}</span>
                            <span className="text-xs text-gray-500">Ağırlık: {criteria.weight}</span>
                            {criteria.matched ? (
                              <CheckCircle2 className="w-4 h-4 text-green-600" />
                            ) : (
                              <AlertCircle className="w-4 h-4 text-red-600" />
                            )}
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-gray-500">Kriter bilgisi yok</p>
                    )}
                  </div>
                </div>

                {/* Matched Fields */}
                <div>
                  <h4 className="font-semibold text-gray-800 mb-2 flex items-center gap-2">
                    <Activity className="w-4 h-4 text-blue-600" />
                    Eşleşen Alanlar
                  </h4>
                  <div className="bg-white rounded border p-3 space-y-2">
                    {match.matched_fields && Object.keys(match.matched_fields).length > 0 ? (
                      Object.entries(match.matched_fields).map(([field, values]: [string, any]) => (
                        <div key={field} className="border-b pb-2 last:border-b-0">
                          <p className="text-xs font-semibold text-gray-600 mb-1">{field}</p>
                          <div className="grid grid-cols-2 gap-2 text-sm">
                            <div className="bg-blue-50 p-2 rounded">
                              <p className="text-xs text-blue-600 mb-1">Ana Kayıt</p>
                              <p className="font-mono text-blue-900 break-all">
                                {values.source_value !== null && values.source_value !== undefined
                                  ? String(values.source_value)
                                  : '-'}
                              </p>
                            </div>
                            <div className="bg-green-50 p-2 rounded">
                              <p className="text-xs text-green-600 mb-1">Detay Kayıt</p>
                              <p className="font-mono text-green-900 break-all">
                                {values.target_value !== null && values.target_value !== undefined
                                  ? String(values.target_value)
                                  : '-'}
                              </p>
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-gray-500">Alan bilgisi yok</p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
