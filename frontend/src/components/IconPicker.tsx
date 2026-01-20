/**
 * Icon Picker Component
 * Modern Lucide icon selector with professional design
 */
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, type LucideIcon } from 'lucide-react';
import {
  // Genel
  Clipboard, File, FileText, Files, Folder, FolderOpen, Archive, BookOpen,
  Calendar, Clock, Tag, Star, Heart, Flag, Bookmark,

  // İş ve Yönetim
  Building, Building2, Briefcase, Package, Package2, Boxes, Store,
  Users, User, UserCircle, UserCheck, UserPlus, UsersRound, Contact,

  // Finans
  DollarSign, CreditCard, Wallet, Receipt, Banknote, TrendingUp, TrendingDown,
  PieChart, BarChart3, LineChart, Activity,

  // E-Ticaret
  ShoppingCart, ShoppingBag, Gift, Truck, PackageOpen, PackageCheck,

  // İletişim
  Phone, Mail, MessageSquare, MessageCircle, Send, Inbox,

  // Sistem
  Settings, Wrench, Database, Server, HardDrive, Cpu,
  Code, Terminal, GitBranch, Layers, Component,

  // Medya
  Image, Video, Music, Film, Camera, Mic,

  // Navigasyon
  Home, Map, MapPin, Navigation, Compass, Target,

  // Aksiyonlar
  Plus, Minus, Edit, Trash2, Download, Upload, Save, Search,
  Filter, SlidersHorizontal, Check, X, AlertCircle, Info,

  // Diğer
  Bell, Shield, Lock, Key, Eye, Zap, Sparkles, Award, Trophy,
  Globe, Wifi, Cloud, Rocket, Crown, Diamond
} from 'lucide-react';
import { cn } from '@/utils/cn';

interface IconPickerProps {
  value: string;
  onChange: (icon: string) => void;
  className?: string;
}

interface IconOption {
  name: string;
  icon: LucideIcon;
  label: string;
  category: string;
  color: string;
}

// Modern, professional icon set
const ICON_OPTIONS: IconOption[] = [
  // Genel (Mavi tonu)
  { name: 'Clipboard', icon: Clipboard, label: 'Pano', category: 'Genel', color: 'text-blue-600' },
  { name: 'File', icon: File, label: 'Dosya', category: 'Genel', color: 'text-blue-600' },
  { name: 'FileText', icon: FileText, label: 'Döküman', category: 'Genel', color: 'text-blue-600' },
  { name: 'Files', icon: Files, label: 'Dosyalar', category: 'Genel', color: 'text-blue-600' },
  { name: 'Folder', icon: Folder, label: 'Klasör', category: 'Genel', color: 'text-blue-600' },
  { name: 'FolderOpen', icon: FolderOpen, label: 'Açık Klasör', category: 'Genel', color: 'text-blue-600' },
  { name: 'Archive', icon: Archive, label: 'Arşiv', category: 'Genel', color: 'text-blue-600' },
  { name: 'BookOpen', icon: BookOpen, label: 'Kitap', category: 'Genel', color: 'text-blue-600' },
  { name: 'Calendar', icon: Calendar, label: 'Takvim', category: 'Genel', color: 'text-blue-600' },
  { name: 'Clock', icon: Clock, label: 'Saat', category: 'Genel', color: 'text-blue-600' },
  { name: 'Tag', icon: Tag, label: 'Etiket', category: 'Genel', color: 'text-blue-600' },
  { name: 'Star', icon: Star, label: 'Yıldız', category: 'Genel', color: 'text-blue-600' },
  { name: 'Bookmark', icon: Bookmark, label: 'İşaret', category: 'Genel', color: 'text-blue-600' },

  // İş ve Yönetim (Mor tonu)
  { name: 'Building', icon: Building, label: 'Bina', category: 'İş', color: 'text-purple-600' },
  { name: 'Building2', icon: Building2, label: 'Ofis', category: 'İş', color: 'text-purple-600' },
  { name: 'Briefcase', icon: Briefcase, label: 'Çanta', category: 'İş', color: 'text-purple-600' },
  { name: 'Store', icon: Store, label: 'Mağaza', category: 'İş', color: 'text-purple-600' },
  { name: 'Package', icon: Package, label: 'Paket', category: 'İş', color: 'text-purple-600' },
  { name: 'Package2', icon: Package2, label: 'Kutu', category: 'İş', color: 'text-purple-600' },
  { name: 'Boxes', icon: Boxes, label: 'Kutular', category: 'İş', color: 'text-purple-600' },

  // Kullanıcılar (Yeşil tonu)
  { name: 'Users', icon: Users, label: 'Kullanıcılar', category: 'Kullanıcı', color: 'text-green-600' },
  { name: 'User', icon: User, label: 'Kullanıcı', category: 'Kullanıcı', color: 'text-green-600' },
  { name: 'UserCircle', icon: UserCircle, label: 'Profil', category: 'Kullanıcı', color: 'text-green-600' },
  { name: 'UserCheck', icon: UserCheck, label: 'Onaylı', category: 'Kullanıcı', color: 'text-green-600' },
  { name: 'UserPlus', icon: UserPlus, label: 'Yeni Kullanıcı', category: 'Kullanıcı', color: 'text-green-600' },
  { name: 'UsersRound', icon: UsersRound, label: 'Takım', category: 'Kullanıcı', color: 'text-green-600' },
  { name: 'Contact', icon: Contact, label: 'Kişi', category: 'Kullanıcı', color: 'text-green-600' },

  // Finans (Turuncu tonu)
  { name: 'DollarSign', icon: DollarSign, label: 'Para', category: 'Finans', color: 'text-orange-600' },
  { name: 'CreditCard', icon: CreditCard, label: 'Kredi Kartı', category: 'Finans', color: 'text-orange-600' },
  { name: 'Wallet', icon: Wallet, label: 'Cüzdan', category: 'Finans', color: 'text-orange-600' },
  { name: 'Receipt', icon: Receipt, label: 'Fatura', category: 'Finans', color: 'text-orange-600' },
  { name: 'Banknote', icon: Banknote, label: 'Nakit', category: 'Finans', color: 'text-orange-600' },
  { name: 'TrendingUp', icon: TrendingUp, label: 'Artış', category: 'Finans', color: 'text-orange-600' },
  { name: 'TrendingDown', icon: TrendingDown, label: 'Azalış', category: 'Finans', color: 'text-orange-600' },
  { name: 'PieChart', icon: PieChart, label: 'Pasta Grafik', category: 'Finans', color: 'text-orange-600' },
  { name: 'BarChart3', icon: BarChart3, label: 'Bar Grafik', category: 'Finans', color: 'text-orange-600' },
  { name: 'LineChart', icon: LineChart, label: 'Çizgi Grafik', category: 'Finans', color: 'text-orange-600' },
  { name: 'Activity', icon: Activity, label: 'Aktivite', category: 'Finans', color: 'text-orange-600' },

  // E-Ticaret (Pembe tonu)
  { name: 'ShoppingCart', icon: ShoppingCart, label: 'Sepet', category: 'E-Ticaret', color: 'text-pink-600' },
  { name: 'ShoppingBag', icon: ShoppingBag, label: 'Çanta', category: 'E-Ticaret', color: 'text-pink-600' },
  { name: 'Gift', icon: Gift, label: 'Hediye', category: 'E-Ticaret', color: 'text-pink-600' },
  { name: 'Truck', icon: Truck, label: 'Kargo', category: 'E-Ticaret', color: 'text-pink-600' },
  { name: 'PackageOpen', icon: PackageOpen, label: 'Açık Paket', category: 'E-Ticaret', color: 'text-pink-600' },
  { name: 'PackageCheck', icon: PackageCheck, label: 'Teslim Edildi', category: 'E-Ticaret', color: 'text-pink-600' },

  // İletişim (Cyan tonu)
  { name: 'Phone', icon: Phone, label: 'Telefon', category: 'İletişim', color: 'text-cyan-600' },
  { name: 'Mail', icon: Mail, label: 'Email', category: 'İletişim', color: 'text-cyan-600' },
  { name: 'MessageSquare', icon: MessageSquare, label: 'Mesaj', category: 'İletişim', color: 'text-cyan-600' },
  { name: 'MessageCircle', icon: MessageCircle, label: 'Sohbet', category: 'İletişim', color: 'text-cyan-600' },
  { name: 'Send', icon: Send, label: 'Gönder', category: 'İletişim', color: 'text-cyan-600' },
  { name: 'Inbox', icon: Inbox, label: 'Gelen Kutusu', category: 'İletişim', color: 'text-cyan-600' },

  // Sistem (Gri tonu)
  { name: 'Settings', icon: Settings, label: 'Ayarlar', category: 'Sistem', color: 'text-gray-700' },
  { name: 'Wrench', icon: Wrench, label: 'Araçlar', category: 'Sistem', color: 'text-gray-700' },
  { name: 'Database', icon: Database, label: 'Veritabanı', category: 'Sistem', color: 'text-gray-700' },
  { name: 'Server', icon: Server, label: 'Sunucu', category: 'Sistem', color: 'text-gray-700' },
  { name: 'HardDrive', icon: HardDrive, label: 'Disk', category: 'Sistem', color: 'text-gray-700' },
  { name: 'Cpu', icon: Cpu, label: 'İşlemci', category: 'Sistem', color: 'text-gray-700' },
  { name: 'Code', icon: Code, label: 'Kod', category: 'Sistem', color: 'text-gray-700' },
  { name: 'Terminal', icon: Terminal, label: 'Terminal', category: 'Sistem', color: 'text-gray-700' },
  { name: 'GitBranch', icon: GitBranch, label: 'Git', category: 'Sistem', color: 'text-gray-700' },
  { name: 'Layers', icon: Layers, label: 'Katmanlar', category: 'Sistem', color: 'text-gray-700' },
  { name: 'Component', icon: Component, label: 'Bileşen', category: 'Sistem', color: 'text-gray-700' },

  // Navigasyon (İndigo tonu)
  { name: 'Home', icon: Home, label: 'Ana Sayfa', category: 'Navigasyon', color: 'text-indigo-600' },
  { name: 'Map', icon: Map, label: 'Harita', category: 'Navigasyon', color: 'text-indigo-600' },
  { name: 'MapPin', icon: MapPin, label: 'Konum', category: 'Navigasyon', color: 'text-indigo-600' },
  { name: 'Navigation', icon: Navigation, label: 'Yön', category: 'Navigasyon', color: 'text-indigo-600' },
  { name: 'Compass', icon: Compass, label: 'Pusula', category: 'Navigasyon', color: 'text-indigo-600' },
  { name: 'Target', icon: Target, label: 'Hedef', category: 'Navigasyon', color: 'text-indigo-600' },

  // Medya (Kırmızı tonu)
  { name: 'Image', icon: Image, label: 'Resim', category: 'Medya', color: 'text-red-600' },
  { name: 'Video', icon: Video, label: 'Video', category: 'Medya', color: 'text-red-600' },
  { name: 'Music', icon: Music, label: 'Müzik', category: 'Medya', color: 'text-red-600' },
  { name: 'Film', icon: Film, label: 'Film', category: 'Medya', color: 'text-red-600' },
  { name: 'Camera', icon: Camera, label: 'Kamera', category: 'Medya', color: 'text-red-600' },
  { name: 'Mic', icon: Mic, label: 'Mikrofon', category: 'Medya', color: 'text-red-600' },

  // Özel (Amber tonu)
  { name: 'Bell', icon: Bell, label: 'Bildirim', category: 'Özel', color: 'text-amber-600' },
  { name: 'Shield', icon: Shield, label: 'Güvenlik', category: 'Özel', color: 'text-amber-600' },
  { name: 'Lock', icon: Lock, label: 'Kilit', category: 'Özel', color: 'text-amber-600' },
  { name: 'Key', icon: Key, label: 'Anahtar', category: 'Özel', color: 'text-amber-600' },
  { name: 'Eye', icon: Eye, label: 'Görünüm', category: 'Özel', color: 'text-amber-600' },
  { name: 'Zap', icon: Zap, label: 'Hızlı', category: 'Özel', color: 'text-amber-600' },
  { name: 'Sparkles', icon: Sparkles, label: 'Özel', category: 'Özel', color: 'text-amber-600' },
  { name: 'Award', icon: Award, label: 'Ödül', category: 'Özel', color: 'text-amber-600' },
  { name: 'Trophy', icon: Trophy, label: 'Kupa', category: 'Özel', color: 'text-amber-600' },
  { name: 'Globe', icon: Globe, label: 'Dünya', category: 'Özel', color: 'text-amber-600' },
  { name: 'Cloud', icon: Cloud, label: 'Bulut', category: 'Özel', color: 'text-amber-600' },
  { name: 'Rocket', icon: Rocket, label: 'Roket', category: 'Özel', color: 'text-amber-600' },
  { name: 'Crown', icon: Crown, label: 'Kraliyet', category: 'Özel', color: 'text-amber-600' },
  { name: 'Diamond', icon: Diamond, label: 'Elmas', category: 'Özel', color: 'text-amber-600' },
];

export default function IconPicker({ value, onChange, className }: IconPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('Tümü');

  const categories = ['Tümü', ...Array.from(new Set(ICON_OPTIONS.map(i => i.category)))];

  const filteredIcons = selectedCategory === 'Tümü'
    ? ICON_OPTIONS
    : ICON_OPTIONS.filter(i => i.category === selectedCategory);

  const selectedIcon = ICON_OPTIONS.find(i => i.name === value);
  const SelectedIconComponent = selectedIcon?.icon || Clipboard;

  return (
    <div className={cn('relative', className)}>
      {/* Selected Icon Display */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-4 py-2.5 border border-gray-300 rounded-lg flex items-center justify-between hover:border-blue-400 transition-colors bg-white"
      >
        <div className="flex items-center gap-3">
          <div className={cn('p-1.5 rounded-lg bg-gray-50', selectedIcon?.color || 'text-gray-600')}>
            <SelectedIconComponent className="w-5 h-5" />
          </div>
          <span className="text-sm font-medium text-gray-700">
            {selectedIcon?.label || 'İkon Seç'}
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
              className="absolute top-full left-0 mt-2 w-full md:w-[500px] bg-white border border-gray-200 rounded-xl shadow-2xl z-20"
            >
              {/* Category Tabs */}
              <div className="border-b border-gray-200 p-3 flex gap-2 overflow-x-auto scrollbar-thin">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={cn(
                      'px-4 py-2 text-sm font-medium rounded-lg whitespace-nowrap transition-all',
                      selectedCategory === cat
                        ? 'bg-gradient-to-r from-blue-500 to-indigo-500 text-white shadow-md'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    )}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Icon Grid */}
              <div className="p-4 max-h-96 overflow-y-auto">
                <div className="grid grid-cols-8 gap-2">
                  {filteredIcons.map((icon) => {
                    const IconComponent = icon.icon;
                    return (
                      <button
                        key={icon.name}
                        type="button"
                        onClick={() => {
                          onChange(icon.name);
                          setIsOpen(false);
                        }}
                        className={cn(
                          'p-3 rounded-lg transition-all hover:scale-110 group relative',
                          value === icon.name
                            ? 'bg-blue-50 ring-2 ring-blue-500'
                            : 'hover:bg-gray-50'
                        )}
                        title={icon.label}
                      >
                        <IconComponent className={cn('w-6 h-6', icon.color)} />
                        {/* Tooltip */}
                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 bg-gray-900 text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
                          {icon.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Footer */}
              <div className="border-t border-gray-200 px-4 py-3 bg-gray-50 rounded-b-xl">
                <p className="text-xs text-gray-600 text-center font-medium">
                  {filteredIcons.length} ikon • {selectedCategory}
                </p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
