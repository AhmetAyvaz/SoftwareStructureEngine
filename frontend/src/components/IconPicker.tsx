/**
 * Icon Picker Component
 * Emoji-based icon selector
 */
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/utils/cn';

interface IconPickerProps {
  value: string;
  onChange: (icon: string) => void;
  className?: string;
}

// 30 popüler emoji ikon
const ICON_OPTIONS = [
  { emoji: '📋', label: 'Clipboard', category: 'Genel' },
  { emoji: '📄', label: 'Döküman', category: 'Genel' },
  { emoji: '📊', label: 'Grafik', category: 'Genel' },
  { emoji: '📈', label: 'İstatistik', category: 'Genel' },
  { emoji: '📦', label: 'Kutu', category: 'Genel' },
  { emoji: '🗂️', label: 'Klasör', category: 'Genel' },
  { emoji: '📁', label: 'Dosya', category: 'Genel' },

  { emoji: '👤', label: 'Kullanıcı', category: 'İnsan' },
  { emoji: '👥', label: 'Kullanıcılar', category: 'İnsan' },
  { emoji: '👨‍💼', label: 'Profesyonel', category: 'İnsan' },
  { emoji: '🧑‍💻', label: 'Developer', category: 'İnsan' },

  { emoji: '🏢', label: 'Şirket', category: 'İş' },
  { emoji: '🏪', label: 'Mağaza', category: 'İş' },
  { emoji: '🏭', label: 'Fabrika', category: 'İş' },
  { emoji: '💼', label: 'Çanta', category: 'İş' },
  { emoji: '💰', label: 'Para', category: 'İş' },
  { emoji: '💳', label: 'Kredi Kartı', category: 'İş' },
  { emoji: '🧾', label: 'Fatura', category: 'İş' },

  { emoji: '🛒', label: 'Sepet', category: 'E-Ticaret' },
  { emoji: '📦', label: 'Paket', category: 'E-Ticaret' },
  { emoji: '🚚', label: 'Kargo', category: 'E-Ticaret' },
  { emoji: '🎁', label: 'Hediye', category: 'E-Ticaret' },

  { emoji: '📞', label: 'Telefon', category: 'İletişim' },
  { emoji: '📧', label: 'Email', category: 'İletişim' },
  { emoji: '💬', label: 'Mesaj', category: 'İletişim' },

  { emoji: '⚙️', label: 'Ayarlar', category: 'Sistem' },
  { emoji: '🔧', label: 'Araçlar', category: 'Sistem' },
  { emoji: '🔒', label: 'Güvenlik', category: 'Sistem' },
  { emoji: '📊', label: 'Dashboard', category: 'Sistem' },
  { emoji: '🌟', label: 'Favoriler', category: 'Sistem' },
];

export default function IconPicker({ value, onChange, className }: IconPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('Tümü');

  const categories = ['Tümü', ...Array.from(new Set(ICON_OPTIONS.map(i => i.category)))];

  const filteredIcons = selectedCategory === 'Tümü'
    ? ICON_OPTIONS
    : ICON_OPTIONS.filter(i => i.category === selectedCategory);

  return (
    <div className={cn('relative', className)}>
      {/* Selected Icon Display */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-3 py-2 border rounded-lg flex items-center justify-between hover:border-blue-400 transition-colors"
      >
        <div className="flex items-center gap-2">
          <span className="text-2xl">{value || '📋'}</span>
          <span className="text-sm text-gray-600">
            {ICON_OPTIONS.find(i => i.emoji === value)?.label || 'İkon Seç'}
          </span>
        </div>
        <motion.div
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ duration: 0.2 }}
        >
          <ChevronDown className="w-4 h-4 text-gray-400" />
        </motion.div>
      </button>

      {/* Dropdown */}
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <div
              className="fixed inset-0 z-10"
              onClick={() => setIsOpen(false)}
            />

            {/* Picker Panel */}
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute top-full left-0 mt-2 w-full md:w-96 bg-white border rounded-lg shadow-lg z-20"
            >
              {/* Category Tabs */}
              <div className="border-b p-2 flex gap-1 overflow-x-auto">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={cn(
                      'px-3 py-1 text-xs rounded whitespace-nowrap transition-colors',
                      selectedCategory === cat
                        ? 'bg-blue-500 text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    )}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Icon Grid */}
              <div className="p-3 max-h-64 overflow-y-auto">
                <div className="grid grid-cols-6 gap-2">
                  {filteredIcons.map((icon, index) => (
                    <button
                      key={`${icon.emoji}-${icon.category}-${index}`}
                      type="button"
                      onClick={() => {
                        onChange(icon.emoji);
                        setIsOpen(false);
                      }}
                      className={cn(
                        'p-3 rounded-lg transition-all hover:bg-blue-50 hover:scale-110',
                        value === icon.emoji && 'bg-blue-100 ring-2 ring-blue-500'
                      )}
                      title={icon.label}
                    >
                      <span className="text-2xl">{icon.emoji}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Footer */}
              <div className="border-t p-2 text-xs text-gray-500 text-center">
                {filteredIcons.length} ikon gösteriliyor
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
