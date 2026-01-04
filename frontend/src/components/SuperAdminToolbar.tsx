/**
 * Super Admin Toolbar
 * Floating toolbar for page management (only visible to super admins)
 */
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Settings,
  Edit,
  Trash2,
  Copy,
  Plus,
  X,
  Eye,
  EyeOff,
} from 'lucide-react';
import { cn } from '@/utils/cn';

interface SuperAdminToolbarProps {
  pageSlug: string;
  onEdit?: () => void;
  onDelete?: () => void;
  onDuplicate?: () => void;
  onAddButton?: () => void;
}

export default function SuperAdminToolbar({
  pageSlug,
  onEdit,
  onDelete,
  onDuplicate,
  onAddButton,
}: SuperAdminToolbarProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isVisible, setIsVisible] = useState(true);

  // Check if user is super admin (you can replace this with actual auth check)
  const isSuperAdmin = true; // TODO: Replace with actual auth check

  if (!isSuperAdmin || !isVisible) {
    return null;
  }

  const actions = [
    {
      icon: Edit,
      label: 'Sayfayı Düzenle',
      onClick: onEdit,
      color: 'blue',
    },
    {
      icon: Plus,
      label: 'Buton Ekle',
      onClick: onAddButton,
      color: 'green',
    },
    {
      icon: Copy,
      label: 'Kopyala',
      onClick: onDuplicate,
      color: 'purple',
    },
    {
      icon: Trash2,
      label: 'Sayfayı Sil',
      onClick: onDelete,
      color: 'red',
    },
  ];

  return (
    <>
      {/* Main Floating Button */}
      <motion.div
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="fixed bottom-6 right-6 z-50"
      >
        {/* Toggle Button */}
        <motion.button
          onClick={() => setIsExpanded(!isExpanded)}
          className={cn(
            'w-14 h-14 rounded-full shadow-lg flex items-center justify-center',
            'bg-gradient-to-r from-purple-600 to-blue-600 text-white',
            'hover:shadow-xl transition-shadow'
          )}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <motion.div
            animate={{ rotate: isExpanded ? 45 : 0 }}
            transition={{ duration: 0.2 }}
          >
            <Settings className="w-6 h-6" />
          </motion.div>
        </motion.button>

        {/* Action Menu */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.8, y: 20 }}
              className="absolute bottom-16 right-0 bg-white rounded-lg shadow-xl border p-2 min-w-[200px]"
            >
              {/* Header */}
              <div className="px-3 py-2 border-b">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-600">
                    🔧 Süper Admin
                  </span>
                  <button
                    onClick={() => setIsVisible(false)}
                    className="p-1 hover:bg-gray-100 rounded"
                  >
                    <EyeOff className="w-3 h-3 text-gray-400" />
                  </button>
                </div>
                <p className="text-xs text-gray-500 mt-1">Sayfa: {pageSlug}</p>
              </div>

              {/* Actions */}
              <div className="py-1 space-y-1">
                {actions.map((action, index) => (
                  <motion.button
                    key={action.label}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                    onClick={() => {
                      action.onClick?.();
                      setIsExpanded(false);
                    }}
                    className={cn(
                      'w-full flex items-center gap-3 px-3 py-2 rounded',
                      'text-sm text-gray-700 hover:bg-gray-50',
                      'transition-colors'
                    )}
                  >
                    <action.icon
                      className={cn(
                        'w-4 h-4',
                        action.color === 'blue' && 'text-blue-500',
                        action.color === 'green' && 'text-green-500',
                        action.color === 'purple' && 'text-purple-500',
                        action.color === 'red' && 'text-red-500'
                      )}
                    />
                    <span>{action.label}</span>
                  </motion.button>
                ))}
              </div>

              {/* Footer */}
              <div className="border-t pt-2 mt-1">
                <a
                  href="/admin"
                  className="block text-xs text-center text-blue-600 hover:text-blue-700 py-1"
                >
                  → Admin Panel'e Git
                </a>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>

      {/* Hidden Button (to show toolbar again) */}
      {!isVisible && (
        <motion.button
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          onClick={() => setIsVisible(true)}
          className="fixed bottom-6 right-6 z-40 p-2 bg-gray-200 rounded-full shadow hover:bg-gray-300"
          title="Admin Toolbar'ı Göster"
        >
          <Eye className="w-4 h-4 text-gray-600" />
        </motion.button>
      )}
    </>
  );
}
