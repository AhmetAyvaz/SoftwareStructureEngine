/**
 * Matching Filters - Advanced filtering for matches
 */
import React from 'react';
import { Filter, Search, Calendar, Sliders } from 'lucide-react';
import { MatchingFiltersState } from './MatchingManagement';

interface MatchingFiltersProps {
  filters: MatchingFiltersState;
  setFilters: (filters: MatchingFiltersState) => void;
  dialogs: any[];
}

export default function MatchingFilters({ filters, setFilters, dialogs }: MatchingFiltersProps) {
  return (
    <div className="bg-white rounded-lg border-2 border-gray-200 p-4">
      <div className="flex items-center gap-2 mb-4">
        <Filter className="w-5 h-5 text-purple-600" />
        <h3 className="font-semibold text-gray-800">Filtreler ve Arama</h3>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Dialog Selection */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Dialog Seç
          </label>
          <select
            value={filters.dialog || ''}
            onChange={(e) => setFilters({ ...filters, dialog: e.target.value ? Number(e.target.value) : null })}
            className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          >
            <option value="">Tümü</option>
            {dialogs.map((dialog) => (
              <option key={dialog.id} value={dialog.id}>
                {dialog.title}
              </option>
            ))}
          </select>
        </div>

        {/* Status Filter */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Durum
          </label>
          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          >
            <option value="all">Tümü</option>
            <option value="matched">Eşleşmiş</option>
            <option value="pending">Beklemede</option>
            <option value="failed">Başarısız</option>
            <option value="manual">Manuel</option>
          </select>
        </div>

        {/* Date Range */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            <Calendar className="w-3 h-3 inline mr-1" />
            Tarih Aralığı
          </label>
          <select
            value={filters.dateRange}
            onChange={(e) => setFilters({ ...filters, dateRange: e.target.value })}
            className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          >
            <option value="1day">Son 1 Gün</option>
            <option value="7days">Son 7 Gün</option>
            <option value="30days">Son 30 Gün</option>
            <option value="all">Tüm Zamanlar</option>
          </select>
        </div>

        {/* Search */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            <Search className="w-3 h-3 inline mr-1" />
            Ara (ID, değer)
          </label>
          <input
            type="text"
            value={filters.searchQuery}
            onChange={(e) => setFilters({ ...filters, searchQuery: e.target.value })}
            placeholder="Ana ID, Detay ID..."
            className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          />
        </div>

        {/* Score Range Slider */}
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-1">
            <Sliders className="w-3 h-3 inline mr-1" />
            Skor Aralığı: {filters.scoreRange[0]}% - {filters.scoreRange[1]}%
          </label>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min="0"
              max="100"
              value={filters.scoreRange[0]}
              onChange={(e) => setFilters({
                ...filters,
                scoreRange: [Number(e.target.value), filters.scoreRange[1]]
              })}
              className="flex-1"
            />
            <input
              type="range"
              min="0"
              max="100"
              value={filters.scoreRange[1]}
              onChange={(e) => setFilters({
                ...filters,
                scoreRange: [filters.scoreRange[0], Number(e.target.value)]
              })}
              className="flex-1"
            />
          </div>
        </div>

        {/* Conflict Toggle */}
        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="showConflicts"
            checked={filters.showConflicts}
            onChange={(e) => setFilters({ ...filters, showConflicts: e.target.checked })}
            className="w-4 h-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
          />
          <label htmlFor="showConflicts" className="text-sm font-medium text-gray-700 cursor-pointer">
            Yalnızca Çakışan Eşleştirmeler
          </label>
        </div>
      </div>
    </div>
  );
}
