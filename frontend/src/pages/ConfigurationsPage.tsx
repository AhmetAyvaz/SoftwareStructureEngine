/**
 * Modern System Configurations Page
 */
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Settings, Mail, CheckCircle, Send, Clock, History, Trash2, X, Calendar, Users, FileText, Upload, Eye, Power, AlertCircle, Key } from 'lucide-react';

export default function ConfigurationsPage() {
  const [activeTab, setActiveTab] = useState('smtp');

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          <Mail className="w-7 h-7" />
          Mail Yönetimi
        </h2>
        <p className="text-gray-600 mt-2">E-posta ayarları ve yapılandırmalar</p>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-xl shadow-md border border-gray-200">
        <div className="border-b border-gray-200">
          <nav className="flex">
            <button
              onClick={() => setActiveTab('smtp')}
              className={`px-6 py-4 text-sm font-medium border-b-2 flex items-center gap-2 ${
                activeTab === 'smtp'
                  ? 'border-indigo-500 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <Mail className="w-4 h-4" />
              SMTP Ayarları
            </button>
            <button
              onClick={() => setActiveTab('email')}
              className={`px-6 py-4 text-sm font-medium border-b-2 flex items-center gap-2 ${
                activeTab === 'email'
                  ? 'border-indigo-500 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <Send className="w-4 h-4" />
              Mail Gönder
            </button>
            <button
              onClick={() => setActiveTab('template')}
              className={`px-6 py-4 text-sm font-medium border-b-2 flex items-center gap-2 ${
                activeTab === 'template'
                  ? 'border-indigo-500 text-indigo-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <Key className="w-4 h-4" />
              Şifre Sıfırlama Metni
            </button>
          </nav>
        </div>

        <div className="p-6">
          {activeTab === 'smtp' && <SMTPSettingsTab />}
          {activeTab === 'email' && <EmailSendTab />}
          {activeTab === 'template' && <PasswordResetTemplateTab />}
        </div>
      </div>
    </div>
  );
}

// SMTP Settings Component (keep the existing one - not changing this)
function SMTPSettingsTab() {
  const queryClient = useQueryClient();

  const { data: settings, isLoading } = useQuery({
    queryKey: ['smtp-settings'],
    queryFn: async () => {
      const response = await fetch('/api/metadata/smtp-settings/');
      if (!response.ok) throw new Error('Failed to fetch SMTP settings');
      const data = await response.json();
      return data[0] || data;
    }
  });

  const updateMutation = useMutation({
    mutationFn: async (formData: any) => {
      const response = await fetch(`/api/metadata/smtp-settings/1/`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      if (!response.ok) throw new Error('Failed to update settings');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['smtp-settings'] });
      alert('SMTP ayarları kaydedildi!');
    }
  });

  const testMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/metadata/smtp-settings/test_connection/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await response.json();
      if (data.status === 'success') {
        alert(data.message);
      } else {
        alert(`Hata: ${data.message}`);
      }
      return data;
    }
  });

  const [formData, setFormData] = useState({
    smtp_host: '',
    smtp_port: 587,
    smtp_username: '',
    smtp_password: '',
    use_tls: true,
    use_ssl: false,
    from_email: '',
    from_name: '',
    is_active: true
  });

  React.useEffect(() => {
    if (settings && settings.smtp_host) {
      setFormData({
        smtp_host: settings.smtp_host || '',
        smtp_port: Number(settings.smtp_port) || 587,
        smtp_username: settings.smtp_username || '',
        smtp_password: '',
        use_tls: settings.use_tls ?? true,
        use_ssl: settings.use_ssl ?? false,
        from_email: settings.from_email || '',
        from_name: settings.from_name || '',
        is_active: settings.is_active ?? true
      });
    }
  }, [settings]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate(formData);
  };

  if (isLoading) return <div>Yükleniyor...</div>;

  const isConfigured = settings && settings.smtp_host;

  return (
    <div className="space-y-6">
      {isConfigured && (
        <div className={`p-4 rounded-lg border-2 ${
          settings.is_active ? 'bg-green-50 border-green-200' : 'bg-gray-50 border-gray-200'
        }`}>
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-semibold text-gray-900 flex items-center gap-2">
                <CheckCircle className={`w-5 h-5 ${settings.is_active ? 'text-green-600' : 'text-gray-400'}`} />
                SMTP Yapılandırması
              </h4>
              <div className="mt-2 text-sm text-gray-600 space-y-1">
                <p><strong>Host:</strong> {settings.smtp_host}:{settings.smtp_port}</p>
                <p><strong>Kullanıcı:</strong> {settings.smtp_username}</p>
                <p><strong>Gönderen:</strong> {settings.from_email} {settings.from_name && `(${settings.from_name})`}</p>
                <p><strong>Şifreleme:</strong> {settings.use_tls ? 'TLS' : settings.use_ssl ? 'SSL' : 'Yok'}</p>
                <p><strong>Durum:</strong>
                  <span className={`ml-2 px-2 py-1 rounded text-xs font-medium ${
                    settings.is_active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                  }`}>
                    {settings.is_active ? 'Aktif' : 'Pasif'}
                  </span>
                </p>
              </div>
            </div>
            <div className="text-sm text-gray-500">
              Son güncelleme: {new Date(settings.updated_at).toLocaleString('tr-TR')}
            </div>
          </div>
        </div>
      )}

      {!isConfigured && (
        <div className="p-4 bg-yellow-50 border-2 border-yellow-200 rounded-lg">
          <p className="text-yellow-800 font-medium">⚠️ SMTP henüz yapılandırılmamış</p>
          <p className="text-sm text-yellow-700 mt-1">Aşağıdaki formu doldurarak e-posta gönderimini etkinleştirin.</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6 max-w-2xl">
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">SMTP Host</label>
            <input type="text" value={formData.smtp_host} onChange={(e) => setFormData({ ...formData, smtp_host: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg" placeholder="smtp.gmail.com" required />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Port</label>
            <input type="number" value={formData.smtp_port} onChange={(e) => setFormData({ ...formData, smtp_port: parseInt(e.target.value) })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg" required />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Kullanıcı Adı</label>
            <input type="text" value={formData.smtp_username} onChange={(e) => setFormData({ ...formData, smtp_username: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg" required />
          </div>
          <div className="col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Şifre {isConfigured && <span className="text-xs text-gray-500">(değiştirmek için yeni şifre girin)</span>}
            </label>
            <input type="password" value={formData.smtp_password} onChange={(e) => setFormData({ ...formData, smtp_password: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg"
              placeholder={isConfigured ? "Değiştirmek için yeni şifre girin" : "••••••••"}
              required={!isConfigured} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Gönderen E-posta</label>
            <input type="email" value={formData.from_email} onChange={(e) => setFormData({ ...formData, from_email: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg" required />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Gönderen İsim</label>
            <input type="text" value={formData.from_name} onChange={(e) => setFormData({ ...formData, from_name: e.target.value })}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg" />
          </div>
          <div className="col-span-2 flex gap-6">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={formData.use_tls} onChange={(e) => setFormData({ ...formData, use_tls: e.target.checked })} className="w-4 h-4" />
              <span className="text-sm text-gray-700">TLS Kullan (Port 587)</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={formData.use_ssl} onChange={(e) => setFormData({ ...formData, use_ssl: e.target.checked })} className="w-4 h-4" />
              <span className="text-sm text-gray-700">SSL Kullan (Port 465)</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={formData.is_active} onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })} className="w-4 h-4" />
              <span className="text-sm text-gray-700">Aktif</span>
            </label>
          </div>
        </div>
        <div className="flex gap-3">
          <button type="submit" disabled={updateMutation.isPending}
            className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2">
            <CheckCircle className="w-4 h-4" />
            {updateMutation.isPending ? 'Kaydediliyor...' : 'Kaydet'}
          </button>
          <button type="button" onClick={() => testMutation.mutate()} disabled={testMutation.isPending}
            className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50">
            {testMutation.isPending ? 'Test ediliyor...' : 'Bağlantıyı Test Et'}
          </button>
        </div>
      </form>
    </div>
  );
}

// Modern Email Send Component
function EmailSendTab() {
  const queryClient = useQueryClient();
  const [recipientInput, setRecipientInput] = useState('');
  const [ccInput, setCcInput] = useState('');
  const bodyRef = React.useRef<HTMLDivElement>(null);
  const [showHistory, setShowHistory] = useState(false);

  const [formData, setFormData] = useState({
    recipients: [] as string[],
    cc_recipients: [] as string[],
    subject: '',
    body: '',
    schedule_type: 'immediate',
    schedule_interval: 'daily',
    schedule_time: '09:00',
    next_send_date: '',
  });

  // Fetch scheduled emails
  const { data: scheduledEmails } = useQuery({
    queryKey: ['scheduled-emails'],
    queryFn: async () => {
      const response = await fetch('/api/metadata/email-templates/');
      if (!response.ok) throw new Error('Failed');
      return response.json();
    },
    refetchInterval: 30000,
  });

  // Fetch email logs
  const { data: emailLogs } = useQuery({
    queryKey: ['email-logs'],
    queryFn: async () => {
      const response = await fetch('/api/metadata/email-logs/');
      if (!response.ok) throw new Error('Failed');
      return response.json();
    },
    refetchInterval: 10000,
  });

  // Send mutation
  const sendMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await fetch('/api/metadata/email-templates/send_email/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (!response.ok) throw new Error('Failed');
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['email-logs'] });
      alert(data.message || 'E-posta gönderildi!');
      setFormData({ recipients: [], cc_recipients: [], subject: '', body: '', schedule_type: 'immediate', schedule_interval: 'daily', schedule_time: '09:00', next_send_date: '' });
      setRecipientInput('');
      setCcInput('');
      if (bodyRef.current) bodyRef.current.innerHTML = '';
    },
  });

  // Delete mutations
  const deleteLogMutation = useMutation({
    mutationFn: async (id: number) => {
      await fetch(`/api/metadata/email-logs/${id}/`, { method: 'DELETE' });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['email-logs'] }),
  });

  const deleteScheduledMutation = useMutation({
    mutationFn: async (id: number) => {
      await fetch(`/api/metadata/email-templates/${id}/`, { method: 'DELETE' });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scheduled-emails'] });
      alert('Zamanlı e-posta silindi!');
    },
  });

  const clearAllLogsMutation = useMutation({
    mutationFn: async () => {
      await fetch('/api/metadata/email-logs/clear_all/', { method: 'POST' });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['email-logs'] });
      alert('Tüm loglar silindi!');
    },
  });

  const handleAddRecipient = () => {
    if (recipientInput.trim()) {
      const emails = recipientInput.split(',').map(e => e.trim()).filter(e => e);
      setFormData(prev => ({ ...prev, recipients: [...prev.recipients, ...emails] }));
      setRecipientInput('');
    }
  };

  const handleSendEmail = () => {
    if (formData.recipients.length === 0) {
      alert('En az bir alıcı eklemelisiniz!');
      return;
    }
    if (!formData.subject || !formData.body) {
      alert('Konu ve içerik zorunludur!');
      return;
    }

    if (formData.schedule_type === 'immediate') {
      sendMutation.mutate({ recipients: formData.recipients, cc_recipients: formData.cc_recipients, subject: formData.subject, body: formData.body });
    } else {
      if (!formData.next_send_date) {
        alert('İlk gönderim tarihini seçmelisiniz!');
        return;
      }
      fetch('/api/metadata/email-templates/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `${formData.subject} - ${new Date().toLocaleString('tr-TR')}`,
          recipients: formData.recipients,
          cc_recipients: formData.cc_recipients,
          subject: formData.subject,
          body: formData.body,
          schedule_type: 'recurring',
          schedule_interval: formData.schedule_interval,
          schedule_time: formData.schedule_time,
          next_send_date: formData.next_send_date,
          is_active: true,
        })
      }).then(() => {
        alert(`Zamanlı e-posta kaydedildi!`);
        queryClient.invalidateQueries({ queryKey: ['scheduled-emails'] });
        setFormData({ recipients: [], cc_recipients: [], subject: '', body: '', schedule_type: 'immediate', schedule_interval: 'daily', schedule_time: '09:00', next_send_date: '' });
        setRecipientInput('');
        if (bodyRef.current) bodyRef.current.innerHTML = '';
      });
    }
  };

  return (
    <div className="space-y-4">
      {/* Action Bar */}
      <div className="flex justify-between items-center">
        <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
          <Mail className="w-6 h-6 text-indigo-600" />
          E-posta Yönetimi
        </h3>
        <button
          onClick={() => setShowHistory(!showHistory)}
          className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-lg hover:from-purple-700 hover:to-indigo-700 flex items-center gap-2 shadow-lg"
        >
          <History className="w-4 h-4" />
          Geçmiş ({emailLogs?.length || 0})
        </button>
      </div>

      {/* Main Content - 3 Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Column 1 & 2: Email Form */}
        <div className="lg:col-span-2 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-6 border-2 border-indigo-200 shadow-lg">
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-indigo-300">
              <Send className="w-5 h-5 text-indigo-600" />
              <h4 className="font-bold text-indigo-900">Yeni E-posta Oluştur</h4>
            </div>

            {/* Recipients */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <Users className="w-4 h-4" />
                Alıcılar ({formData.recipients.length})
              </label>
              <div className="flex gap-2">
                <input type="text" value={recipientInput} onChange={(e) => setRecipientInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddRecipient())}
                  className="flex-1 px-4 py-2 border-2 border-indigo-200 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  placeholder="email@example.com (virgülle ayırabilirsiniz)" />
                <button type="button" onClick={handleAddRecipient}
                  className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-medium">
                  Ekle
                </button>
              </div>
              <div className="flex flex-wrap gap-2 mt-2">
                {formData.recipients.map((email, index) => (
                  <span key={index} className="inline-flex items-center gap-1 px-3 py-1 bg-indigo-600 text-white rounded-full text-sm font-medium shadow">
                    {email}
                    <button onClick={() => setFormData(prev => ({ ...prev, recipients: prev.recipients.filter((_, i) => i !== index) }))}
                      className="hover:bg-indigo-700 rounded-full p-0.5">×</button>
                  </span>
                ))}
              </div>
            </div>

            {/* Subject */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Konu
              </label>
              <input type="text" value={formData.subject} onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                className="w-full px-4 py-2 border-2 border-indigo-200 rounded-lg focus:ring-2 focus:ring-indigo-500"
                placeholder="E-posta konusu" />
            </div>

            {/* Body */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">İçerik (HTML)</label>
              <div ref={bodyRef} contentEditable
                onInput={(e) => setFormData({ ...formData, body: e.currentTarget.innerHTML })}
                className="w-full min-h-[150px] px-4 py-2 border-2 border-indigo-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                style={{ whiteSpace: 'pre-wrap' }} />
              <p className="text-xs text-gray-500 mt-1">HTML: &lt;b&gt;Kalın&lt;/b&gt;, &lt;i&gt;İtalik&lt;/i&gt;</p>
            </div>

            {/* Schedule Options */}
            <div className="bg-white/50 rounded-lg p-4 border-2 border-indigo-200">
              <label className="block text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Gönderim Tipi
              </label>
              <div className="space-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" checked={formData.schedule_type === 'immediate'}
                    onChange={() => setFormData({ ...formData, schedule_type: 'immediate' })} className="w-4 h-4" />
                  <span className="text-sm font-medium">⚡ Hemen Gönder</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" checked={formData.schedule_type === 'recurring'}
                    onChange={() => setFormData({ ...formData, schedule_type: 'recurring' })} className="w-4 h-4" />
                  <span className="text-sm font-medium">🔄 Zamanlı & Tekrarlayan</span>
                </label>

                {formData.schedule_type === 'recurring' && (
                  <div className="ml-6 space-y-3 bg-white p-3 rounded border border-indigo-200">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">Sıklık</label>
                      <select value={formData.schedule_interval} onChange={(e) => setFormData({ ...formData, schedule_interval: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded text-sm">
                        <option value="hourly">Her Saat</option>
                        <option value="daily">Her Gün</option>
                        <option value="weekly">Her Hafta</option>
                        <option value="monthly">Her Ay</option>
                      </select>
                    </div>
                    {formData.schedule_interval !== 'hourly' && (
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">Saat</label>
                        <input type="time" value={formData.schedule_time} onChange={(e) => setFormData({ ...formData, schedule_time: e.target.value })}
                          className="w-full px-3 py-2 border border-gray-300 rounded text-sm" />
                      </div>
                    )}
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">İlk Gönderim</label>
                      <input type="datetime-local" value={formData.next_send_date} onChange={(e) => setFormData({ ...formData, next_send_date: e.target.value })}
                        className="w-full px-3 py-2 border border-gray-300 rounded text-sm" />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Send Button */}
            <button onClick={handleSendEmail} disabled={sendMutation.isPending}
              className={`w-full py-3 text-white rounded-lg font-bold text-lg shadow-lg flex items-center justify-center gap-2 ${
                formData.schedule_type === 'immediate'
                  ? 'bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700'
                  : 'bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700'
              } disabled:opacity-50`}>
              <Send className="w-5 h-5" />
              {sendMutation.isPending ? 'İşleniyor...' : formData.schedule_type === 'immediate' ? 'Hemen Gönder' : 'Zamanla & Kaydet'}
            </button>
          </div>
        </div>

        {/* Column 3: Scheduled Emails */}
        <div className="bg-gradient-to-br from-orange-50 to-yellow-50 rounded-xl p-6 border-2 border-orange-200 shadow-lg">
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-orange-300">
            <h4 className="font-bold text-orange-900 flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Zamanlı Gönderimler
            </h4>
            <span className="px-2 py-1 bg-orange-600 text-white text-xs font-bold rounded-full">{scheduledEmails?.length || 0}</span>
          </div>
          <div className="space-y-3 max-h-[600px] overflow-y-auto">
            {scheduledEmails && scheduledEmails.length === 0 && (
              <p className="text-sm text-gray-500 italic text-center py-8">Henüz zamanlı e-posta yok</p>
            )}
            {scheduledEmails && scheduledEmails.map((email: any) => (
              <div key={email.id} className={`p-3 rounded-lg border-2 ${
                email.is_active ? 'bg-white border-green-300' : 'bg-gray-50 border-gray-300'
              } shadow hover:shadow-md transition-shadow`}>
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    <h5 className="font-semibold text-sm text-gray-900 flex items-center gap-1">
                      {email.is_active ? <Power className="w-3 h-3 text-green-500" /> : <Power className="w-3 h-3 text-gray-400" />}
                      {email.subject}
                    </h5>
                    <div className="text-xs text-gray-600 mt-1 space-y-0.5">
                      <p className="flex items-center gap-1">
                        <Users className="w-3 h-3" />
                        {email.recipients.slice(0, 2).join(', ')}
                        {email.recipients.length > 2 && ` +${email.recipients.length - 2}`}
                      </p>
                      <p className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {email.schedule_interval === 'daily' ? 'Her Gün' : email.schedule_interval === 'weekly' ? 'Her Hafta' : email.schedule_interval === 'monthly' ? 'Her Ay' : 'Her Saat'}
                        {email.schedule_time && ` ${email.schedule_time}`}
                      </p>
                      {email.next_send_date && (
                        <p className="text-xs text-blue-600 font-medium">
                          Sonraki: {new Date(email.next_send_date).toLocaleString('tr-TR')}
                        </p>
                      )}
                    </div>
                  </div>
                  <button onClick={() => deleteScheduledMutation.mutate(email.id)}
                    className="p-1 hover:bg-red-100 rounded text-red-600">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* History Modal */}
      {showHistory && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowHistory(false)}>
          <div className="bg-white rounded-xl max-w-4xl w-full max-h-[80vh] overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white p-4 flex justify-between items-center">
              <h3 className="text-xl font-bold flex items-center gap-2">
                <History className="w-6 h-6" />
                Gönderim Geçmişi
              </h3>
              <div className="flex gap-2">
                <button onClick={() => {
                  if (confirm('Tüm loglar silinecek! Emin misiniz?')) clearAllLogsMutation.mutate();
                }} className="px-3 py-1 bg-red-500 hover:bg-red-600 rounded text-sm flex items-center gap-1">
                  <Trash2 className="w-3 h-3" /> Tümünü Sil
                </button>
                <button onClick={() => setShowHistory(false)} className="p-1 hover:bg-white/20 rounded">
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>
            <div className="p-6 overflow-y-auto max-h-[calc(80vh-80px)]">
              <div className="space-y-3">
                {emailLogs && emailLogs.length === 0 && (
                  <p className="text-gray-500 italic text-center py-8">Henüz gönderim yapılmamış</p>
                )}
                {emailLogs && emailLogs.map((log: any) => (
                  <div key={log.id} className={`p-4 rounded-lg border-2 ${
                    log.status === 'success' ? 'bg-green-50 border-green-200' :
                    log.status === 'failed' ? 'bg-red-50 border-red-200' : 'bg-yellow-50 border-yellow-200'
                  }`}>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="font-semibold text-gray-900">{log.subject}</h4>
                        <p className="text-sm text-gray-600 mt-1">
                          <strong>Alıcı:</strong> {log.recipients.join(', ')}
                        </p>
                        {log.cc_recipients && log.cc_recipients.length > 0 && (
                          <p className="text-sm text-gray-600"><strong>CC:</strong> {log.cc_recipients.join(', ')}</p>
                        )}
                        <p className="text-xs text-gray-500 mt-2">{new Date(log.sent_at).toLocaleString('tr-TR')}</p>
                        {log.error_message && (
                          <p className="text-sm text-red-600 mt-2"><strong>Hata:</strong> {log.error_message}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                          log.status === 'success' ? 'bg-green-600 text-white' :
                          log.status === 'failed' ? 'bg-red-600 text-white' : 'bg-yellow-600 text-white'
                        }`}>
                          {log.status === 'success' ? '✓ Başarılı' : log.status === 'failed' ? '✗ Başarısız' : '⏳ Bekliyor'}
                        </span>
                        <button onClick={() => deleteLogMutation.mutate(log.id)}
                          className="p-2 hover:bg-red-100 rounded text-red-600">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Password Reset Template Tab
function PasswordResetTemplateTab() {
  const queryClient = useQueryClient();

  const { data: settings, isLoading } = useQuery({
    queryKey: ['smtp-settings'],
    queryFn: async () => {
      const response = await fetch('/api/metadata/smtp-settings/');
      if (!response.ok) throw new Error('Failed to fetch SMTP settings');
      const data = await response.json();
      return data[0] || data;
    }
  });

  const [template, setTemplate] = useState('');

  React.useEffect(() => {
    if (settings?.password_reset_template) {
      setTemplate(settings.password_reset_template);
    }
  }, [settings]);

  const updateMutation = useMutation({
    mutationFn: async (templateData: string) => {
      const response = await fetch(`/api/metadata/smtp-settings/1/`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password_reset_template: templateData })
      });
      if (!response.ok) throw new Error('Failed to update template');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['smtp-settings'] });
      alert('Şifre sıfırlama metni kaydedildi!');
    },
    onError: (error) => {
      alert(`Hata: ${error.message}`);
    }
  });

  const handleSave = () => {
    updateMutation.mutate(template);
  };

  const handleReset = () => {
    const defaultTemplate = `Merhaba {user_full_name},

Şifrenizi sıfırlamak için aşağıdaki bağlantıya tıklayın:

{reset_url}

Bu bağlantı 24 saat geçerlidir.

Eğer bu isteği siz yapmadıysanız, bu e-postayı görmezden gelebilirsiniz.

Saygılarımızla,
Software Structure Ekibi`;
    setTemplate(defaultTemplate);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Info Card */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-blue-800">
            <p className="font-semibold mb-2">Kullanılabilir Değişkenler:</p>
            <ul className="space-y-1 list-disc list-inside">
              <li><code className="bg-blue-100 px-2 py-0.5 rounded">{'{user_full_name}'}</code> - Kullanıcının adı ve soyadı</li>
              <li><code className="bg-blue-100 px-2 py-0.5 rounded">{'{reset_url}'}</code> - Şifre sıfırlama bağlantısı</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Template Editor */}
      <div>
        <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
          <FileText className="w-4 h-4" />
          Email Metni
        </label>
        <textarea
          value={template}
          onChange={(e) => setTemplate(e.target.value)}
          rows={15}
          className="w-full px-4 py-3 border-2 border-indigo-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 font-mono text-sm"
          placeholder="Email metnini buraya yazın..."
        />
        <p className="text-xs text-gray-500 mt-2">
          Yukarıdaki değişkenleri kullanarak kişiselleştirilmiş email metni oluşturabilirsiniz.
        </p>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-3">
        <button
          onClick={handleSave}
          disabled={updateMutation.isPending}
          className="px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2 font-medium"
        >
          <CheckCircle className="w-5 h-5" />
          {updateMutation.isPending ? 'Kaydediliyor...' : 'Kaydet'}
        </button>
        <button
          onClick={handleReset}
          className="px-6 py-3 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 flex items-center gap-2 font-medium"
        >
          <History className="w-5 h-5" />
          Varsayılana Dön
        </button>
      </div>

      {/* Preview Section */}
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
        <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
          <Eye className="w-4 h-4" />
          Önizleme
        </h3>
        <div className="bg-white p-4 rounded border border-gray-300 whitespace-pre-wrap text-sm">
          {template
            .replace('{user_full_name}', 'Ahmet Tunahan Ayvaz')
            .replace('{reset_url}', 'http://localhost:5174/reset-password/EXAMPLE_TOKEN')}
        </div>
      </div>
    </div>
  );
}
