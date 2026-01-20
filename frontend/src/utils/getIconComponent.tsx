/**
 * Icon Utility - Maps icon names to Lucide React components
 * Used for dynamic icon rendering from string names
 */
import { LucideIcon } from 'lucide-react';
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

// Icon name to component mapping
const ICON_MAP: Record<string, LucideIcon> = {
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
};

/**
 * Get Lucide icon component by name
 * @param iconName - String name of the icon (e.g., "Truck", "Users")
 * @returns LucideIcon component or Clipboard as fallback
 */
export function getIconComponent(iconName: string | undefined | null): LucideIcon {
  if (!iconName) return Clipboard;
  return ICON_MAP[iconName] || Clipboard;
}

/**
 * Render icon component with props
 * @param iconName - String name of the icon
 * @param className - Optional className for the icon
 * @returns JSX Element
 */
export function renderIcon(iconName: string | undefined | null, className?: string) {
  const IconComponent = getIconComponent(iconName);
  return <IconComponent className={className} />;
}
