'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';
import { useLanguage } from '@/hooks/use-language';
import { ROUTES } from '@/lib/constants';
import { authAPI } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import toast from 'react-hot-toast';

const IS_DEV = process.env.NODE_ENV !== 'production';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [isSendingReset, setIsSendingReset] = useState(false);

  const { login } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await login(username, password);
      toast.success(t('login.welcome'));
      router.replace(ROUTES.DASHBOARD);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: unknown } } };
      const detail = axiosErr.response?.data?.detail;
      let errorMessage = t('login.failed');
      if (typeof detail === 'string') {
        errorMessage = detail;
      } else if (Array.isArray(detail)) {
        errorMessage = detail.map((d: { msg?: string }) => d.msg || String(d)).join(', ');
      }
      toast.error(errorMessage);
      localStorage.removeItem('access_token');
      localStorage.removeItem('user_data');
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSendingReset(true);
    try {
      await authAPI.forgotPassword(forgotEmail);
      toast.success(t('login.resetEmailSent'));
      setShowForgot(false);
      setForgotEmail('');
    } catch {
      toast.error(t('login.failed'));
    } finally {
      setIsSendingReset(false);
    }
  };

  return (
    <div className="min-h-screen grid md:grid-cols-2">
      {/* Left aside — brand panel with medical hero background */}
      <aside
        className="hidden md:flex flex-col justify-between p-12 text-white relative overflow-hidden bg-cover bg-center"
        style={{ backgroundImage: "url('/medical-hero.png')" }}
      >
        <div className="absolute inset-0 bg-gradient-to-br from-blue-700/90 via-blue-600/85 to-indigo-700/90" />
        <div className="relative z-10 flex items-center gap-3">
          <div className="w-40 h-40 bg-white backdrop-blur rounded-xl flex items-center justify-center">
            <img
              src="/landing/logo.png"
              alt="KimThanh logo"
              className="w-full h-full object-contain"
            />
          </div>
        </div>

        <div className="relative z-10">
          <h2 className="text-4xl font-extrabold leading-tight whitespace-pre-line">
            {t('login.heroHeadline')}
          </h2>
          <ul className="mt-8 space-y-3 text-blue-100">
            <li className="flex gap-3"><span>✓</span> {t('login.usp1')}</li>
            <li className="flex gap-3"><span>✓</span> {t('login.usp2')}</li>
            <li className="flex gap-3"><span>✓</span> {t('login.usp3')}</li>
          </ul>
          <div className="mt-10 grid grid-cols-3 gap-5">
            <div>
              <div className="text-2xl font-bold">1.2k+</div>
              <div className="text-xs opacity-80">{t('login.statsClinics')}</div>
            </div>
            <div>
              <div className="text-2xl font-bold">98%</div>
              <div className="text-xs opacity-80">{t('login.statsUptime')}</div>
            </div>
            <div>
              <div className="text-2xl font-bold">4.9★</div>
              <div className="text-xs opacity-80">{t('login.statsRating')}</div>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs opacity-70">{t('login.copyright')}</div>
      </aside>

      {/* Right side — login / forgot-password form */}
      <main className="flex items-center justify-center p-6 bg-slate-50">
        <div className="w-full max-w-sm">
          {/* Mobile logo */}
          <div className="md:hidden flex items-center gap-2 mb-6 justify-center">
            <img src="/landing/logo.png" alt="KimThanh" className="w-10 h-10 object-contain" />
            <span className="font-bold">KimThanh</span>
          </div>

          {!showForgot ? (
            <Card className="border-0 shadow-xl bg-white">
              <CardHeader className="space-y-1 pb-4">
                <CardTitle className="text-2xl font-bold text-gray-900">{t('login.title')}</CardTitle>
                <CardDescription className="text-gray-600">{t('login.subtitle')}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-gray-700">{t('login.username')}</label>
                    <Input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={t('login.usernamePlaceholder')}
                      required
                      disabled={isLoading}
                      className="h-11"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-sm font-medium text-gray-700">{t('login.password')}</label>
                    <Input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t('login.passwordPlaceholder')}
                      required
                      disabled={isLoading}
                      className="h-11"
                    />
                  </div>

                  {/* Remember me + forgot password */}
                  <div className="flex items-center justify-between text-sm">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="accent-blue-600 w-4 h-4"
                      />
                      {t('login.rememberMe')}
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowForgot(true)}
                      className="text-blue-600 font-medium hover:underline"
                    >
                      {t('login.forgotPassword')}
                    </button>
                  </div>

                  <Button
                    type="submit"
                    className="w-full h-11 font-semibold bg-blue-600 hover:bg-blue-700 text-white"
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>{t('login.signingIn')}</span>
                      </div>
                    ) : (
                      t('login.signIn')
                    )}
                  </Button>
                </form>

                {/* DEV credentials — hidden in production */}
                {IS_DEV && (
                  <div className="text-xs bg-amber-50 border border-amber-200 rounded-lg p-3 text-amber-900">
                    <div className="font-semibold mb-1">⚠️ {t('login.demoCredentials')}</div>
                    <div>admin / admin123 · doctor / doctor123 · staff / staff123</div>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            /* Forgot password form */
            <Card className="border-0 shadow-xl bg-white">
              <CardHeader className="space-y-1 pb-4">
                <CardTitle className="text-2xl font-bold text-gray-900">
                  {t('login.forgotPasswordTitle')}
                </CardTitle>
                <CardDescription className="text-gray-600">
                  {t('login.forgotPasswordDesc')}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                <form onSubmit={handleForgotPassword} className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-sm font-medium text-gray-700">{t('login.emailLabel')}</label>
                    <Input
                      type="email"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder={t('login.emailPlaceholder')}
                      required
                      disabled={isSendingReset}
                      className="h-11"
                    />
                  </div>

                  <Button
                    type="submit"
                    className="w-full h-11 font-semibold bg-blue-600 hover:bg-blue-700 text-white"
                    disabled={isSendingReset}
                  >
                    {isSendingReset ? (
                      <div className="flex items-center gap-2">
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>{t('login.sending')}</span>
                      </div>
                    ) : (
                      t('login.sendResetLink')
                    )}
                  </Button>

                  <button
                    type="button"
                    onClick={() => { setShowForgot(false); setForgotEmail(''); }}
                    className="w-full text-sm text-blue-600 font-medium hover:underline"
                  >
                    ← {t('login.backToLogin')}
                  </button>
                </form>
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}
