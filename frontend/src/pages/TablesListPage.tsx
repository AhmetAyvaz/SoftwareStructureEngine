/**
 * Tables List Page - Dynamic table browser
 */
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Database, Loader2, AlertCircle } from 'lucide-react';
import apiClient from '@/services/api';
import type { TableMetadata } from '@/types';
import { renderIcon } from '@/utils/getIconComponent';

export default function TablesListPage() {
  const { data: tables, isLoading, error } = useQuery({
    queryKey: ['tables'],
    queryFn: () => apiClient.getTableList(),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <p className="text-red-600">Tablolar yüklenirken hata oluştu</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-800">Tüm Sayfalar</h2>
          <p className="text-gray-600 mt-2">
            Sistemdeki {tables?.length || 0} sayfa
          </p>
        </div>
        <a
          href="/admin"
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
        >
          + Yeni Sayfa Oluştur
        </a>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {tables?.map((table, index) => (
          <motion.div
            key={table.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05 }}
          >
            <TableCard table={table} />
          </motion.div>
        ))}
      </div>

      {tables?.length === 0 && (
        <div className="text-center py-12">
          <Database className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500">Henüz sayfa oluşturulmamış</p>
          <a
            href="/admin"
            className="inline-block mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            İlk Sayfanı Oluştur
          </a>
        </div>
      )}
    </div>
  );
}

function TableCard({ table }: { table: TableMetadata }) {
  return (
    <a
      href={`/table/${table.table_name}`}
      className="block bg-white rounded-lg border hover:shadow-lg transition-all group"
    >
      <div className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div className="text-blue-600">
            {renderIcon(table.icon, "w-10 h-10")}
          </div>
          <div className="text-xs px-2 py-1 bg-gray-100 rounded">
            {table.database_alias || 'default'}
          </div>
        </div>

        <h3 className="font-semibold text-lg group-hover:text-blue-600 transition-colors">
          {table.display_name}
        </h3>
        <p className="text-sm text-gray-500 mt-1">{table.table_name}</p>

        {table.description && (
          <p className="text-sm text-gray-600 mt-2 line-clamp-2">
            {table.description}
          </p>
        )}

        <div className="mt-4 pt-4 border-t flex items-center justify-between text-xs text-gray-500">
          <span>Tablo detaylarını gör →</span>
        </div>
      </div>
    </a>
  );
}
