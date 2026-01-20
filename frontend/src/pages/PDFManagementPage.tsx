/**
 * PDF Template Management Page
 * Manage PDF export templates with real-time preview
 */
import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { FileText, Plus, Edit2, Trash2, Eye, Check, X, Copy, Star } from 'lucide-react';
import apiClient from '@/services/api';

interface PDFTemplate {
  id?: number;
  name: string;
  template_type: 'table_pdf' | 'report_pdf';
  is_default: boolean;

  // Page Settings
  page_size: string;
  orientation: string;
  margin_top: number;
  margin_bottom: number;
  margin_left: number;
  margin_right: number;

  // Header Settings
  header_enabled: boolean;
  header_text: string;
  header_font_size: number;
  header_color: string;
  header_logo_url?: string;
  header_company_info?: string;

  // Table Styles
  table_header_bg_color: string;
  table_header_text_color: string;
  table_header_font_size: number;
  table_data_font_size: number;
  table_data_text_color: string;
  table_cell_padding_top: number;
  table_cell_padding_bottom: number;
  table_cell_padding_left: number;
  table_cell_padding_right: number;
  table_border_width: number;
  table_border_color: string;
  table_row_alternating_colors: boolean;
  table_row_bg_color_1: string;
  table_row_bg_color_2: string;

  // Footer Settings
  footer_enabled: boolean;
  footer_page_numbers: boolean;
  footer_date_time: boolean;
  footer_custom_text: string;
  footer_font_size: number;

  // Font
  font_family: string;
}

const defaultTemplate: Partial<PDFTemplate> = {
  name: '',
  template_type: 'table_pdf',
  is_default: false,
  page_size: 'A4',
  orientation: 'landscape',
  margin_top: 30,
  margin_bottom: 18,
  margin_left: 20,
  margin_right: 20,
  header_enabled: false,
  header_text: '',
  header_font_size: 20,
  header_color: '#000000',
  table_header_bg_color: '#4A90E2',
  table_header_text_color: '#FFFFFF',
  table_header_font_size: 7,
  table_data_font_size: 6,
  table_data_text_color: '#000000',
  table_cell_padding_top: 4,
  table_cell_padding_bottom: 4,
  table_cell_padding_left: 3,
  table_cell_padding_right: 3,
  table_border_width: 0.5,
  table_border_color: '#808080',
  table_row_alternating_colors: true,
  table_row_bg_color_1: '#FFFFFF',
  table_row_bg_color_2: '#F5F5F5',
  footer_enabled: false,
  footer_page_numbers: false,
  footer_date_time: false,
  footer_custom_text: '',
  footer_font_size: 8,
  font_family: 'DejaVuSans'
};

export default function PDFManagementPage() {
  const [selectedTemplate, setSelectedTemplate] = useState<PDFTemplate | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [formData, setFormData] = useState<Partial<PDFTemplate>>(defaultTemplate);
  const [activeTab, setActiveTab] = useState<'basic' | 'page' | 'header' | 'table' | 'footer'>('basic');
  const queryClient = useQueryClient();

  // Fetch templates
  const { data: templates, isLoading } = useQuery({
    queryKey: ['pdf-templates'],
    queryFn: async () => {
      const response = await apiClient.get('/metadata/pdf-templates/');
      return response.data;
    }
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiClient.delete(`/metadata/pdf-templates/${id}/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pdf-templates'] });
    }
  });

  // Set default mutation
  const setDefaultMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiClient.post(`/metadata/pdf-templates/${id}/set_default/`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pdf-templates'] });
    }
  });

  // Save mutation (create or update)
  const saveMutation = useMutation({
    mutationFn: async (data: Partial<PDFTemplate>) => {
      if (data.id) {
        // Update existing
        const response = await apiClient.put(`/metadata/pdf-templates/${data.id}/`, data);
        return response.data;
      } else {
        // Create new
        const response = await apiClient.post('/metadata/pdf-templates/', data);
        return response.data;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pdf-templates'] });
      setIsEditing(false);
      setFormData(defaultTemplate);
    }
  });

  // Handle edit button click
  const handleEdit = (template: PDFTemplate | null) => {
    if (template) {
      setFormData(template);
    } else {
      setFormData(defaultTemplate);
    }
    setSelectedTemplate(template);
    setIsEditing(true);
    setActiveTab('basic');
  };

  // Handle form submit
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveMutation.mutate(formData);
  };

  // Handle form field change
  const handleChange = (field: keyof PDFTemplate, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
            <FileText className="w-7 h-7" />
            PDF Yönetimi
          </h2>
          <p className="text-gray-600 mt-2">PDF template'lerini oluştur ve yönet</p>
        </div>
        <button
          onClick={() => handleEdit(null)}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2"
        >
          <Plus className="w-5 h-5" />
          Yeni Template
        </button>
      </div>

      {/* Template List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {isLoading ? (
          <div className="col-span-3 text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Yükleniyor...</p>
          </div>
        ) : templates?.length === 0 ? (
          <div className="col-span-3 text-center py-12 bg-gray-50 rounded-lg">
            <FileText className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600">Henüz template oluşturulmamış</p>
          </div>
        ) : (
          templates?.map((template: PDFTemplate) => (
            <div
              key={template.id}
              className="bg-white rounded-xl shadow-md border border-gray-200 p-6 hover:shadow-lg transition-shadow"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <h3 className="font-semibold text-lg text-gray-800 flex items-center gap-2">
                    {template.name}
                    {template.is_default && (
                      <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                    )}
                  </h3>
                  <p className="text-sm text-gray-500 mt-1">
                    {template.template_type === 'table_pdf' ? 'Tablo PDF' : 'Rapor PDF'}
                  </p>
                  <div className="flex gap-2 mt-2 text-xs text-gray-600">
                    <span className="bg-gray-100 px-2 py-1 rounded">{template.page_size}</span>
                    <span className="bg-gray-100 px-2 py-1 rounded">
                      {template.orientation === 'landscape' ? 'Yatay' : 'Dikey'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2 mt-4">
                <button
                  onClick={() => {
                    setSelectedTemplate(template);
                    setShowPreview(true);
                  }}
                  className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-2 rounded-lg flex items-center justify-center gap-2 text-sm"
                >
                  <Eye className="w-4 h-4" />
                  Önizle
                </button>
                <button
                  onClick={() => handleEdit(template)}
                  className="flex-1 bg-blue-50 hover:bg-blue-100 text-blue-600 px-3 py-2 rounded-lg flex items-center justify-center gap-2 text-sm"
                >
                  <Edit2 className="w-4 h-4" />
                  Düzenle
                </button>
                {!template.is_default && (
                  <button
                    onClick={() => setDefaultMutation.mutate(template.id)}
                    className="bg-yellow-50 hover:bg-yellow-100 text-yellow-600 px-3 py-2 rounded-lg"
                    title="Varsayılan Yap"
                  >
                    <Star className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={() => {
                    if (confirm(`"${template.name}" template'ini silmek istediğinize emin misiniz?`)) {
                      deleteMutation.mutate(template.id);
                    }
                  }}
                  className="bg-red-50 hover:bg-red-100 text-red-600 px-3 py-2 rounded-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Edit/Create Dialog */}
      {isEditing && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 overflow-y-auto">
          <div className="bg-white rounded-xl p-6 max-w-5xl w-full mx-4 my-8">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl font-bold text-gray-800">
                {selectedTemplate ? 'Template Düzenle' : 'Yeni Template'}
              </h3>
              <button
                onClick={() => setIsEditing(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex gap-2 mb-6 border-b">
              {[
                { id: 'basic', label: 'Temel Bilgiler' },
                { id: 'page', label: 'Sayfa Ayarları' },
                { id: 'header', label: 'Başlık' },
                { id: 'table', label: 'Tablo Stilleri' },
                { id: 'footer', label: 'Alt Bilgi' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`px-4 py-2 font-medium transition-colors ${
                    activeTab === tab.id
                      ? 'text-blue-600 border-b-2 border-blue-600'
                      : 'text-gray-600 hover:text-gray-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Basic Info Tab */}
              {activeTab === 'basic' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Template Adı *
                    </label>
                    <input
                      type="text"
                      value={formData.name || ''}
                      onChange={(e) => handleChange('name', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Template Tipi *
                    </label>
                    <select
                      value={formData.template_type || 'table_pdf'}
                      onChange={(e) => handleChange('template_type', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="table_pdf">Tablo PDF</option>
                      <option value="report_pdf">Rapor PDF</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Font Ailesi
                    </label>
                    <select
                      value={formData.font_family || 'DejaVuSans'}
                      onChange={(e) => handleChange('font_family', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="DejaVuSans">DejaVu Sans (Türkçe destekli)</option>
                      <option value="Helvetica">Helvetica</option>
                      <option value="Times">Times New Roman</option>
                      <option value="Courier">Courier</option>
                    </select>
                  </div>

                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      checked={formData.is_default || false}
                      onChange={(e) => handleChange('is_default', e.target.checked)}
                      className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                    />
                    <label className="ml-2 text-sm font-medium text-gray-700">
                      Varsayılan template olarak ayarla
                    </label>
                  </div>
                </div>
              )}

              {/* Page Settings Tab */}
              {activeTab === 'page' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Sayfa Boyutu
                      </label>
                      <select
                        value={formData.page_size || 'A4'}
                        onChange={(e) => handleChange('page_size', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="A4">A4</option>
                        <option value="A3">A3</option>
                        <option value="Letter">Letter</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Yönelim
                      </label>
                      <select
                        value={formData.orientation || 'landscape'}
                        onChange={(e) => handleChange('orientation', e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="landscape">Yatay (Landscape)</option>
                        <option value="portrait">Dikey (Portrait)</option>
                      </select>
                    </div>
                  </div>

                  <div className="border-t pt-4 mt-4">
                    <h4 className="font-medium text-gray-700 mb-3">Kenar Boşlukları (mm)</h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm text-gray-600 mb-1">Üst</label>
                        <input
                          type="number"
                          value={formData.margin_top || 30}
                          onChange={(e) => handleChange('margin_top', parseInt(e.target.value))}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-sm text-gray-600 mb-1">Alt</label>
                        <input
                          type="number"
                          value={formData.margin_bottom || 18}
                          onChange={(e) => handleChange('margin_bottom', parseInt(e.target.value))}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-sm text-gray-600 mb-1">Sol</label>
                        <input
                          type="number"
                          value={formData.margin_left || 20}
                          onChange={(e) => handleChange('margin_left', parseInt(e.target.value))}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-sm text-gray-600 mb-1">Sağ</label>
                        <input
                          type="number"
                          value={formData.margin_right || 20}
                          onChange={(e) => handleChange('margin_right', parseInt(e.target.value))}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Header Tab */}
              {activeTab === 'header' && (
                <div className="space-y-4">
                  <div className="flex items-center mb-4">
                    <input
                      type="checkbox"
                      checked={formData.header_enabled || false}
                      onChange={(e) => handleChange('header_enabled', e.target.checked)}
                      className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                    />
                    <label className="ml-2 text-sm font-medium text-gray-700">
                      Başlığı etkinleştir
                    </label>
                  </div>

                  {formData.header_enabled && (
                    <>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Başlık Metni
                        </label>
                        <input
                          type="text"
                          value={formData.header_text || ''}
                          onChange={(e) => handleChange('header_text', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          placeholder="Örn: Şirket Raporu"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Font Boyutu
                          </label>
                          <input
                            type="number"
                            value={formData.header_font_size || 20}
                            onChange={(e) => handleChange('header_font_size', parseInt(e.target.value))}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                          />
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Renk
                          </label>
                          <input
                            type="color"
                            value={formData.header_color || '#000000'}
                            onChange={(e) => handleChange('header_color', e.target.value)}
                            className="w-full h-10 px-1 py-1 border border-gray-300 rounded-lg cursor-pointer"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Logo URL (opsiyonel)
                        </label>
                        <input
                          type="text"
                          value={formData.header_logo_url || ''}
                          onChange={(e) => handleChange('header_logo_url', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                          placeholder="https://example.com/logo.png"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Şirket Bilgileri (opsiyonel)
                        </label>
                        <textarea
                          value={formData.header_company_info || ''}
                          onChange={(e) => handleChange('header_company_info', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                          rows={3}
                          placeholder="Adres, telefon, email vb."
                        />
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Table Styles Tab */}
              {activeTab === 'table' && (
                <div className="space-y-6">
                  {/* Header Styles */}
                  <div className="border-b pb-4">
                    <h4 className="font-medium text-gray-700 mb-3">Tablo Başlığı</h4>
                    <div className="grid grid-cols-3 gap-4">
                      <div>
                        <label className="block text-sm text-gray-600 mb-1">Arkaplan Rengi</label>
                        <input
                          type="color"
                          value={formData.table_header_bg_color || '#4A90E2'}
                          onChange={(e) => handleChange('table_header_bg_color', e.target.value)}
                          className="w-full h-10 px-1 py-1 border border-gray-300 rounded-lg cursor-pointer"
                        />
                      </div>
                      <div>
                        <label className="block text-sm text-gray-600 mb-1">Metin Rengi</label>
                        <input
                          type="color"
                          value={formData.table_header_text_color || '#FFFFFF'}
                          onChange={(e) => handleChange('table_header_text_color', e.target.value)}
                          className="w-full h-10 px-1 py-1 border border-gray-300 rounded-lg cursor-pointer"
                        />
                      </div>
                      <div>
                        <label className="block text-sm text-gray-600 mb-1">Font Boyutu</label>
                        <input
                          type="number"
                          value={formData.table_header_font_size || 7}
                          onChange={(e) => handleChange('table_header_font_size', parseInt(e.target.value))}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Data Styles */}
                  <div className="border-b pb-4">
                    <h4 className="font-medium text-gray-700 mb-3">Veri Satırları</h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm text-gray-600 mb-1">Metin Rengi</label>
                        <input
                          type="color"
                          value={formData.table_data_text_color || '#000000'}
                          onChange={(e) => handleChange('table_data_text_color', e.target.value)}
                          className="w-full h-10 px-1 py-1 border border-gray-300 rounded-lg cursor-pointer"
                        />
                      </div>
                      <div>
                        <label className="block text-sm text-gray-600 mb-1">Font Boyutu</label>
                        <input
                          type="number"
                          value={formData.table_data_font_size || 6}
                          onChange={(e) => handleChange('table_data_font_size', parseInt(e.target.value))}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Cell Padding */}
                  <div className="border-b pb-4">
                    <h4 className="font-medium text-gray-700 mb-3">Hücre İç Boşlukları (pt)</h4>
                    <div className="grid grid-cols-4 gap-4">
                      <div>
                        <label className="block text-sm text-gray-600 mb-1">Üst</label>
                        <input
                          type="number"
                          value={formData.table_cell_padding_top || 4}
                          onChange={(e) => handleChange('table_cell_padding_top', parseInt(e.target.value))}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-sm text-gray-600 mb-1">Alt</label>
                        <input
                          type="number"
                          value={formData.table_cell_padding_bottom || 4}
                          onChange={(e) => handleChange('table_cell_padding_bottom', parseInt(e.target.value))}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-sm text-gray-600 mb-1">Sol</label>
                        <input
                          type="number"
                          value={formData.table_cell_padding_left || 3}
                          onChange={(e) => handleChange('table_cell_padding_left', parseInt(e.target.value))}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-sm text-gray-600 mb-1">Sağ</label>
                        <input
                          type="number"
                          value={formData.table_cell_padding_right || 3}
                          onChange={(e) => handleChange('table_cell_padding_right', parseInt(e.target.value))}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Borders */}
                  <div className="border-b pb-4">
                    <h4 className="font-medium text-gray-700 mb-3">Kenarlıklar</h4>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm text-gray-600 mb-1">Kalınlık (pt)</label>
                        <input
                          type="number"
                          step="0.1"
                          value={formData.table_border_width || 0.5}
                          onChange={(e) => handleChange('table_border_width', parseFloat(e.target.value))}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-sm text-gray-600 mb-1">Renk</label>
                        <input
                          type="color"
                          value={formData.table_border_color || '#808080'}
                          onChange={(e) => handleChange('table_border_color', e.target.value)}
                          className="w-full h-10 px-1 py-1 border border-gray-300 rounded-lg cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Alternating Rows */}
                  <div>
                    <div className="flex items-center mb-3">
                      <input
                        type="checkbox"
                        checked={formData.table_row_alternating_colors || false}
                        onChange={(e) => handleChange('table_row_alternating_colors', e.target.checked)}
                        className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                      />
                      <label className="ml-2 text-sm font-medium text-gray-700">
                        Alternatif satır renkleri kullan
                      </label>
                    </div>

                    {formData.table_row_alternating_colors && (
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm text-gray-600 mb-1">1. Satır Rengi</label>
                          <input
                            type="color"
                            value={formData.table_row_bg_color_1 || '#FFFFFF'}
                            onChange={(e) => handleChange('table_row_bg_color_1', e.target.value)}
                            className="w-full h-10 px-1 py-1 border border-gray-300 rounded-lg cursor-pointer"
                          />
                        </div>
                        <div>
                          <label className="block text-sm text-gray-600 mb-1">2. Satır Rengi</label>
                          <input
                            type="color"
                            value={formData.table_row_bg_color_2 || '#F5F5F5'}
                            onChange={(e) => handleChange('table_row_bg_color_2', e.target.value)}
                            className="w-full h-10 px-1 py-1 border border-gray-300 rounded-lg cursor-pointer"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Footer Tab */}
              {activeTab === 'footer' && (
                <div className="space-y-4">
                  <div className="flex items-center mb-4">
                    <input
                      type="checkbox"
                      checked={formData.footer_enabled || false}
                      onChange={(e) => handleChange('footer_enabled', e.target.checked)}
                      className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                    />
                    <label className="ml-2 text-sm font-medium text-gray-700">
                      Alt bilgiyi etkinleştir
                    </label>
                  </div>

                  {formData.footer_enabled && (
                    <>
                      <div className="flex items-center">
                        <input
                          type="checkbox"
                          checked={formData.footer_page_numbers || false}
                          onChange={(e) => handleChange('footer_page_numbers', e.target.checked)}
                          className="w-4 h-4 text-blue-600 border-gray-300 rounded"
                        />
                        <label className="ml-2 text-sm text-gray-700">
                          Sayfa numaralarını göster
                        </label>
                      </div>

                      <div className="flex items-center">
                        <input
                          type="checkbox"
                          checked={formData.footer_date_time || false}
                          onChange={(e) => handleChange('footer_date_time', e.target.checked)}
                          className="w-4 h-4 text-blue-600 border-gray-300 rounded"
                        />
                        <label className="ml-2 text-sm text-gray-700">
                          Tarih ve saat göster
                        </label>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Özel Metin
                        </label>
                        <input
                          type="text"
                          value={formData.footer_custom_text || ''}
                          onChange={(e) => handleChange('footer_custom_text', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                          placeholder="Örn: Gizli - Sadece yetkili personel için"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Font Boyutu
                        </label>
                        <input
                          type="number"
                          value={formData.footer_font_size || 8}
                          onChange={(e) => handleChange('footer_font_size', parseInt(e.target.value))}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                        />
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Form Actions */}
              <div className="flex justify-end gap-3 pt-6 border-t">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={saveMutation.isPending}
                  className="px-4 py-2 text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
                >
                  {saveMutation.isPending ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      Kaydediliyor...
                    </>
                  ) : (
                    <>
                      <Check className="w-5 h-5" />
                      Kaydet
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Dialog */}
      {showPreview && selectedTemplate && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 max-w-6xl w-full mx-4 h-[90vh] flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold">{selectedTemplate.name} - Önizleme</h3>
              <button
                onClick={() => setShowPreview(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="flex-1 border rounded-lg overflow-hidden">
              <iframe
                src={`http://localhost:8000/api/metadata/pdf-templates/${selectedTemplate.id}/preview/`}
                className="w-full h-full"
                title="PDF Preview"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
