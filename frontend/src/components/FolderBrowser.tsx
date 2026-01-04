import { useState, useEffect, useRef } from 'react';
import { X, Home, ChevronRight, FolderOpen } from 'lucide-react';
import apiClient from '@/services/api';

interface FolderBrowserProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (path: string) => void;
  initialPath?: string;
}

export default function FolderBrowser({ isOpen, onClose, onSelect, initialPath }: FolderBrowserProps) {
  const [currentPath, setCurrentPath] = useState(initialPath || '');
  const [manualPath, setManualPath] = useState('');
  const [folders, setFolders] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen) {
      if (!currentPath) {
        fetchFolders('');
      } else {
        fetchFolders(currentPath);
      }
      setManualPath(currentPath);
    }
  }, [isOpen]);

  useEffect(() => {
    setManualPath(currentPath);
  }, [currentPath]);

  const fetchFolders = async (path: string) => {
    setLoading(true);
    setError('');
    setSelectedIndex(-1);
    try {
      const queryPath = path || '';
      const response = await apiClient.get(`/metadata/browse-folders/?path=${encodeURIComponent(queryPath)}`);
      setCurrentPath(response.data.current_path);
      setFolders(response.data.items);
    } catch (err: any) {
      console.error('Folder fetch error:', err);
      setError(err.response?.data?.message || 'Klasörler yüklenirken hata oluştu');
      setFolders([]);
    } finally {
      setLoading(false);
    }
  };

  const handleFolderClick = (folderPath: string, index: number) => {
    setSelectedIndex(index);
    fetchFolders(folderPath);
  };

  const handleFolderDoubleClick = (folderPath: string) => {
    onSelect(folderPath);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (folders.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => Math.min(prev + 1, folders.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter' && selectedIndex >= 0) {
      e.preventDefault();
      fetchFolders(folders[selectedIndex].path);
    }
  };

  const handleManualPathSubmit = () => {
    if (manualPath.trim()) {
      fetchFolders(manualPath.trim());
    }
  };

  const getPathParts = () => {
    if (!currentPath) return [];
    const parts = currentPath.split('/').filter(Boolean);
    return parts;
  };

  const navigateToPathPart = (index: number) => {
    const parts = currentPath.split('/').filter(Boolean);
    const newPath = '/' + parts.slice(0, index + 1).join('/');
    fetchFolders(newPath);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className="bg-white rounded-lg shadow-2xl max-w-3xl w-full mx-4 max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        tabIndex={0}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b bg-gray-50">
          <div className="flex items-center gap-2">
            <FolderOpen className="w-5 h-5 text-blue-600" />
            <h3 className="text-lg font-bold text-gray-800">Klasör Seç</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-200 rounded transition-colors"
            title="Kapat"
          >
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        {/* Breadcrumb Navigation */}
        <div className="px-4 py-2 bg-gray-50 border-b flex items-center gap-1 overflow-x-auto text-sm">
          <button
            onClick={() => fetchFolders('/')}
            className="p-1 hover:bg-gray-200 rounded transition-colors"
            title="Ana Dizin"
          >
            <Home className="w-4 h-4 text-gray-600" />
          </button>
          {getPathParts().map((part, index) => (
            <div key={index} className="flex items-center gap-1">
              <ChevronRight className="w-4 h-4 text-gray-400" />
              <button
                onClick={() => navigateToPathPart(index)}
                className="px-2 py-1 hover:bg-gray-200 rounded transition-colors text-gray-700"
              >
                {part}
              </button>
            </div>
          ))}
        </div>

        {/* Manual Path Input */}
        <div className="px-4 py-3 border-b">
          <div className="flex gap-2">
            <input
              type="text"
              value={manualPath}
              onChange={(e) => setManualPath(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleManualPathSubmit()}
              placeholder="Klasör yolunu girin (örn: /home/user/documents)"
              className="flex-1 px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
            />
            <button
              onClick={handleManualPathSubmit}
              className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
            >
              Git
            </button>
          </div>
        </div>

        {/* Current Path Display */}
        <div className="px-4 py-2 bg-blue-50 border-b">
          <div className="text-xs text-gray-600 mb-1">Mevcut Konum:</div>
          <div className="font-mono text-sm text-blue-900 overflow-x-auto">
            {currentPath || '/'}
          </div>
        </div>

        {/* Error Display */}
        {error && (
          <div className="mx-4 mt-3 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
            {error}
          </div>
        )}

        {/* Folder List */}
        <div
          ref={listRef}
          className="flex-1 overflow-y-auto p-4 min-h-[300px]"
        >
          {loading ? (
            <div className="flex items-center justify-center h-full text-gray-500">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
                <div>Yükleniyor...</div>
              </div>
            </div>
          ) : folders.length === 0 ? (
            <div className="flex items-center justify-center h-full text-gray-500">
              <div className="text-center">
                <FolderOpen className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                <div>Bu konumda klasör bulunamadı</div>
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              {folders.map((folder, index) => (
                <div
                  key={folder.path}
                  onClick={() => handleFolderClick(folder.path, index)}
                  onDoubleClick={() => handleFolderDoubleClick(folder.path)}
                  className={`
                    p-3 rounded-lg cursor-pointer border transition-all
                    ${selectedIndex === index
                      ? 'bg-blue-100 border-blue-300 shadow-sm'
                      : 'hover:bg-gray-50 border-transparent hover:border-gray-200'
                    }
                  `}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">
                      {folder.name === '..' ? '⬆️' : '📁'}
                    </span>
                    <span className="font-medium text-gray-800">
                      {folder.name === '..' ? 'Üst Dizin' : folder.name}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer with Action Buttons */}
        <div className="p-4 border-t bg-gray-50 flex gap-2">
          <button
            onClick={() => onSelect(currentPath)}
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium shadow-sm"
            disabled={!currentPath}
          >
            Bu Klasörü Seç
          </button>
          <button
            onClick={onClose}
            className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-100 transition-colors font-medium"
          >
            İptal
          </button>
        </div>

        {/* Keyboard Hints */}
        <div className="px-4 py-2 border-t bg-gray-100 text-xs text-gray-600">
          <strong>Kısayollar:</strong> ↑↓ Gezinme | Enter: Aç | Çift Tıklama: Seç
        </div>
      </div>
    </div>
  );
}
