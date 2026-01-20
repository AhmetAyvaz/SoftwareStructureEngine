/**
 * Login Page
 */
import { useState, useEffect, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Loader2, X, Key, Mail, User } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import axios from '@/api/axios';

const REMEMBER_ME_KEY = 'megayapi_remember_username';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [customization, setCustomization] = useState<any>(null);

  // Forgot Password Modal States
  const [showForgotPasswordModal, setShowForgotPasswordModal] = useState(false);
  const [resetUsername, setResetUsername] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [emailLoading, setEmailLoading] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');
  const [sendingReset, setSendingReset] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  // Load saved username and customization settings on component mount
  useEffect(() => {
    const savedUsername = localStorage.getItem(REMEMBER_ME_KEY);
    if (savedUsername) {
      setUsername(savedUsername);
      setRememberMe(true);
    }

    // Fetch customization settings
    fetch('/api/metadata/customization/')
      .then(res => res.json())
      .then(data => {
        setCustomization(data);
        // Update browser title
        document.title = data?.browser_title || 'MegaYapı';
      })
      .catch(err => console.error('Failed to fetch customization:', err));
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(username, password);

      // Save or clear username based on "Remember Me" checkbox
      if (rememberMe) {
        localStorage.setItem(REMEMBER_ME_KEY, username);
      } else {
        localStorage.removeItem(REMEMBER_ME_KEY);
      }

      navigate('/');
    } catch (err: any) {
      setError(err.message || 'Giriş başarısız');
    } finally {
      setLoading(false);
    }
  }

  // Open forgot password modal
  function handleForgotPassword(e: React.MouseEvent) {
    e.preventDefault();
    setShowForgotPasswordModal(true);
    setResetError('');
    setResetSuccess('');

    // Don't auto-fill - user must enter username manually
    setResetUsername('');
    setResetEmail('');
  }

  // Fetch email from username
  async function fetchEmailForUsername(usernameValue: string) {
    if (!usernameValue) {
      setResetEmail('');
      return;
    }

    setEmailLoading(true);
    setResetError('');

    try {
      const response = await axios.post('/auth/get-email-from-username/', {
        username: usernameValue
      });
      setResetEmail(response.data.email);
    } catch (err: any) {
      setResetEmail('');
      setResetError(err.response?.data?.error || 'Kullanıcı bulunamadı');
    } finally {
      setEmailLoading(false);
    }
  }

  // Handle username change in modal
  function handleResetUsernameChange(value: string) {
    setResetUsername(value);
    setResetError('');
    // Fetch email when username changes
    if (value.trim()) {
      fetchEmailForUsername(value.trim());
    } else {
      setResetEmail('');
    }
  }

  // Send password reset email
  async function handleSendResetEmail() {
    if (!resetEmail) {
      setResetError('Email adresi bulunamadı');
      return;
    }

    if (!resetUsername) {
      setResetError('Kullanıcı adı gereklidir');
      return;
    }

    setSendingReset(true);
    setResetError('');
    setResetSuccess('');

    try {
      await axios.post('/auth/forgot-password/', {
        username: resetUsername,
        email: resetEmail
      });
      setResetSuccess('Şifre sıfırlama bağlantısı email adresinize gönderildi!');
      setTimeout(() => {
        setShowForgotPasswordModal(false);
      }, 3000);
    } catch (err: any) {
      const errorMessage = err.response?.data?.error || 'Email gönderimi başarısız';
      setResetError(errorMessage);
      console.error('Password reset error:', err.response?.data);
    } finally {
      setSendingReset(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="bg-white p-8 rounded-2xl shadow-2xl w-full max-w-md">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-2">
            {customization?.login_title || 'MegaYapı'}
          </h1>
          <p className="text-gray-600">{customization?.login_subtitle || 'Hoş Geldiniz'}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Kullanıcı Adı
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="Kullanıcı adınızı girin"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Şifre
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="••••••••"
              required
            />
          </div>

          <div className="flex items-center">
            <input
              id="remember-me"
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded cursor-pointer"
            />
            <label htmlFor="remember-me" className="ml-2 block text-sm text-gray-700 cursor-pointer">
              Beni Hatırla
            </label>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Giriş yapılıyor...
              </>
            ) : (
              'Giriş Yap'
            )}
          </button>

          <div className="text-center">
            <button
              type="button"
              onClick={handleForgotPassword}
              className="text-sm text-blue-600 hover:underline"
            >
              Şifremi Unuttum
            </button>
          </div>
        </form>
      </div>

      {/* Forgot Password Modal */}
      <AnimatePresence>
        {showForgotPasswordModal && (
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[9999]"
            onClick={() => setShowForgotPasswordModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4"
            >
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                  <Key className="w-6 h-6 text-blue-600" />
                  Şifre Değiştir
                </h3>
                <button
                  onClick={() => setShowForgotPasswordModal(false)}
                  className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
                  title="Kapat"
                >
                  <X className="w-5 h-5 text-gray-500" />
                </button>
              </div>

              {/* Content */}
              <div className="p-6 space-y-4">
                {/* Info Message */}
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-800">
                  Şifrenizi değiştirmek için email adresinize gönderilecek 6 haneli kodu kullanmanız gerekmektedir.
                </div>

                {/* Username Input */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Kullanıcı Adı
                  </label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="text"
                      value={resetUsername}
                      onChange={(e) => handleResetUsernameChange(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="Kullanıcı adınızı girin"
                    />
                  </div>
                </div>

                {/* Email Input (Read-only) */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email Adresi
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                      type="email"
                      value={resetEmail}
                      readOnly
                      className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg bg-gray-50 text-gray-700 cursor-not-allowed"
                      placeholder={emailLoading ? "Email adresi yükleniyor..." : "Email adresi otomatik gelecek"}
                    />
                    {emailLoading && (
                      <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-500 animate-spin" />
                    )}
                  </div>
                </div>

                {/* Error Message */}
                {resetError && (
                  <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                    {resetError}
                  </div>
                )}

                {/* Success Message */}
                {resetSuccess && (
                  <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm">
                    {resetSuccess}
                  </div>
                )}

                {/* Submit Button */}
                <button
                  onClick={handleSendResetEmail}
                  disabled={!resetEmail || sendingReset || emailLoading}
                  className="w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {sendingReset ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Gönderiliyor...
                    </>
                  ) : (
                    'OTP Kodu Gönder'
                  )}
                </button>

                {/* Cancel Button */}
                <button
                  onClick={() => setShowForgotPasswordModal(false)}
                  className="w-full bg-gray-100 text-gray-700 py-3 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  İptal
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
