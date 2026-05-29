'use client';

import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { useLanguage } from '@/hooks/use-language';
import { ROUTES } from '@/lib/constants';
import { authAPI } from '@/lib/api';
import toast from 'react-hot-toast';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { TextButton } from '@/components/ui/text-button';
import { KimThanhLogo } from '@/components/ui/kimthanh-logo';
import { TurnstileWidget } from '@/components/ui/turnstile-widget';

const IS_DEV = process.env.NODE_ENV !== 'production';

// Backoff delays in seconds: 1st fail=0, 2nd=5, 3rd=15, 4th=30, 5th+=60
const BACKOFF_SECONDS = [0, 5, 15, 30, 60];

const loginSchema = z.object({
  username: z.string().min(1, 'Vui lòng nhập tên đăng nhập'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
  rememberMe: z.boolean().optional(),
})

const forgotSchema = z.object({
  email: z.string().email('Email không hợp lệ'),
})

type LoginFormData = z.infer<typeof loginSchema>
type ForgotFormData = z.infer<typeof forgotSchema>

export default function LoginPage() {
  const [showForgot, setShowForgot] = useState(false);
  const [failCount, setFailCount] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Countdown ticker
  useEffect(() => {
    if (cooldown <= 0) return;
    timerRef.current = setInterval(() => setCooldown((c) => {
      if (c <= 1) { clearInterval(timerRef.current!); return 0; }
      return c - 1;
    }), 1000);
    return () => clearInterval(timerRef.current!);
  }, [cooldown]);

  const startCooldown = useCallback((fails: number) => {
    const delay = BACKOFF_SECONDS[Math.min(fails, BACKOFF_SECONDS.length - 1)];
    if (delay > 0) setCooldown(delay);
  }, []);

  const { login } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();

  const loginForm = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: '', password: '', rememberMe: false },
  });

  const forgotForm = useForm<ForgotFormData>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });

  const handleLogin = loginForm.handleSubmit(async (data) => {
    if (cooldown > 0) return;
    try {
      await login(data.username, data.password, turnstileToken ?? undefined);
      setFailCount(0);
      setTurnstileToken(null);
      toast.success(t('login.welcome'));
      router.replace(ROUTES.DASHBOARD);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: unknown } } };
      const detail = axiosErr.response?.data?.detail;
      let errorMessage = t('login.failed');
      if (typeof detail === 'string') errorMessage = detail;
      else if (Array.isArray(detail)) errorMessage = detail.map((d: { msg?: string }) => d.msg || String(d)).join(', ');
      toast.error(errorMessage);
      localStorage.removeItem('access_token');
      localStorage.removeItem('user_data');
      const nextFail = failCount + 1;
      setFailCount(nextFail);
      startCooldown(nextFail);
      setTurnstileToken(null); // force re-verify on next attempt
    }
  });

  const handleForgotPassword = forgotForm.handleSubmit(async (data) => {
    try {
      await authAPI.forgotPassword(data.email);
      toast.success(t('login.resetEmailSent'));
      setShowForgot(false);
      forgotForm.reset();
    } catch {
      toast.error(t('login.failed'));
    }
  });

  return (
    <div className="min-h-screen grid md:grid-cols-2">
      {/* Left — brand panel */}
      <aside className="hidden md:flex flex-col justify-between p-12 text-white bg-gradient-to-br from-blue-700 via-blue-600 to-indigo-700">
        <div>
          <div className="flex items-center gap-3">
            <img
              src="/landing/logo.png"
              alt="KimThanh logo"
              className="w-12 h-12 bg-white/15 backdrop-blur rounded-xl p-1 object-contain"
            />
            <span className="text-xl font-bold">KimThanh Clinic</span>
          </div>
        </div>
        <div>
          <h2 className="text-4xl font-extrabold leading-tight">{t('login.heroHeadline')}</h2>
          <ul className="mt-8 space-y-3 text-blue-100">
            <li className="flex gap-3"><span>✓</span> {t('login.usp1')}</li>
            <li className="flex gap-3"><span>✓</span> {t('login.usp2')}</li>
            <li className="flex gap-3"><span>✓</span> {t('login.usp3')}</li>
          </ul>
          <div className="mt-10 grid grid-cols-3 gap-5">
            <div><div className="text-2xl font-bold">1.2k+</div><div className="text-xs opacity-80">{t('login.statsClinics')}</div></div>
            <div><div className="text-2xl font-bold">98%</div><div className="text-xs opacity-80">{t('login.statsUptime')}</div></div>
            <div><div className="text-2xl font-bold">4.9★</div><div className="text-xs opacity-80">{t('login.statsRating')}</div></div>
          </div>
        </div>
        <div className="text-xs opacity-70">{t('login.copyright')}</div>
      </aside>

      {/* Right — form */}
      <main className="flex items-center justify-center p-6 bg-slate-50">
        <div className="w-full max-w-sm">
          <div className="md:hidden flex justify-center mb-6">
            <KimThanhLogo />
          </div>

          {!showForgot ? (
            <>
              <h1 className="text-2xl font-bold text-slate-900">{t('login.title')}</h1>
              <p className="text-sm text-slate-500 mt-1">{t('login.subtitle')}</p>
              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                <Input
                  label={t('login.username')}
                  type="text"
                  placeholder={t('login.usernamePlaceholder')}
                  error={loginForm.formState.errors.username?.message}
                  disabled={loginForm.formState.isSubmitting}
                  {...loginForm.register('username')}
                />
                <Input
                  label={t('login.password')}
                  type="password"
                  placeholder={t('login.passwordPlaceholder')}
                  error={loginForm.formState.errors.password?.message}
                  disabled={loginForm.formState.isSubmitting}
                  {...loginForm.register('password')}
                />
                <div className="flex items-center justify-between">
                  <Checkbox
                    label={t('login.rememberMe')}
                    {...loginForm.register('rememberMe')}
                  />
                  <TextButton onClick={() => setShowForgot(true)}>
                    {t('login.forgotPassword')}
                  </TextButton>
                </div>
                <TurnstileWidget
                  onSuccess={setTurnstileToken}
                  onExpire={() => setTurnstileToken(null)}
                  onError={() => setTurnstileToken(null)}
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={loginForm.formState.isSubmitting}
                  disabled={cooldown > 0}
                  className="w-full"
                >
                  {loginForm.formState.isSubmitting
                    ? t('login.signingIn')
                    : cooldown > 0
                      ? `Thử lại sau ${cooldown}s`
                      : t('login.signIn')}
                </Button>
              </form>

              {IS_DEV && (
                <div className="mt-6 text-xs bg-amber-50 border border-amber-200 rounded-lg p-3 text-amber-900">
                  <div className="font-semibold mb-1">⚠️ {t('login.demoCredentials')}</div>
                  <div>admin / admin123 · doctor / doctor123 · staff / staff123</div>
                </div>
              )}
            </>
          ) : (
            <>
              <h1 className="text-2xl font-bold text-slate-900">{t('login.forgotPasswordTitle')}</h1>
              <p className="text-sm text-slate-500 mt-1">{t('login.forgotPasswordDesc')}</p>
              <form onSubmit={handleForgotPassword} className="mt-6 space-y-4">
                <Input
                  label={t('login.emailLabel')}
                  type="email"
                  placeholder={t('login.emailPlaceholder')}
                  error={forgotForm.formState.errors.email?.message}
                  disabled={forgotForm.formState.isSubmitting}
                  {...forgotForm.register('email')}
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={forgotForm.formState.isSubmitting}
                  className="w-full"
                >
                  {forgotForm.formState.isSubmitting ? t('login.sending') : t('login.sendResetLink')}
                </Button>
                <TextButton
                  onClick={() => { setShowForgot(false); forgotForm.reset(); }}
                  className="w-full"
                >
                  ← {t('login.backToLogin')}
                </TextButton>
              </form>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
