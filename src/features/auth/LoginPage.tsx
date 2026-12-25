import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, ArrowLeft, CheckCircle2, Lock, ShieldCheck, Smartphone } from 'lucide-react';
import type { z } from 'zod';
import { useAuth } from '@/app/providers/AuthProvider';
import { PurpleLogo } from '@/components/common/PurpleLogo';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Input';
import { env } from '@/constants/env';
import { forgotPasswordSchema, loginSchema } from '@/schemas/adminSchemas';
import { cn } from '@/utils/cn';

type LoginValues = z.infer<typeof loginSchema>;
type ForgotValues = z.infer<typeof forgotPasswordSchema>;

export function LoginPage() {
  const {
    isAuthenticated,
    isLoading,
    signIn,
    sendPhoneOtp,
    verifyPhoneOtp,
    requestPasswordReset,
    authError,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState<'login' | 'otp' | 'forgot'>('login');
  const [formError, setFormError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);

  // Real Supabase Phone OTP state (never hardcoded in frontend)
  const [phone, setPhone] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpDigits, setOtpDigits] = useState(['', '', '', '']);
  const [otpSubmitting, setOtpSubmitting] = useState(false);

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const forgotForm = useForm<ForgotValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  if (!isLoading && isAuthenticated) {
    const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
    return <Navigate to={from || '/super-admin/dashboard'} replace />;
  }

  const onLogin = async (values: LoginValues) => {
    setFormError(null);
    try {
      await signIn(values.email, values.password);
      navigate('/super-admin/dashboard', { replace: true });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to sign in');
    }
  };

  const onSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleaned = phone.trim();
    if (!/^\+[1-9]\d{7,14}$/.test(cleaned)) {
      setFormError('Enter phone number in international format, e.g. +919876543210');
      return;
    }
    setOtpSubmitting(true);
    try {
      await sendPhoneOtp(cleaned);
      setOtpSent(true);
      setOtpDigits(['', '', '', '']);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to send OTP');
    } finally {
      setOtpSubmitting(false);
    }
  };

  const onVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const token = otpDigits.join('');
    if (token.length !== 4) {
      setFormError('Enter the 4-digit OTP code');
      return;
    }
    setOtpSubmitting(true);
    try {
      await verifyPhoneOtp(phone.trim(), token);
      navigate('/super-admin/dashboard', { replace: true });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Invalid or expired OTP');
    } finally {
      setOtpSubmitting(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    setOtpDigits((prev) => {
      const next = [...prev];
      next[index] = digit;
      return next;
    });
    if (digit && index < 3) {
      document.getElementById(`otp-digit-${index + 1}`)?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      document.getElementById(`otp-digit-${index - 1}`)?.focus();
    }
  };

  const onForgot = async (values: ForgotValues) => {
    setFormError(null);
    try {
      await requestPasswordReset(values.email);
      setResetSent(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to send reset email');
    }
  };

  const activeError = formError ?? authError;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--bg-canvas)] px-4 py-10">
      <div className="w-full max-w-[420px]">
        <div className="mb-7 flex flex-col items-center text-center">
          <PurpleLogo />
          <h1 className="mt-5 text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            {mode === 'forgot' ? 'Reset administrator password' : 'Sign in to Admin Console'}
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {mode === 'forgot'
              ? 'Enter your staff email to receive a secure recovery link.'
              : 'Restricted access for authorized PURPLE staff only.'}
          </p>
        </div>

        <div className="surface-card p-6">
          {mode !== 'forgot' && (
            <div className="mb-5 grid grid-cols-2 gap-1 rounded-full border border-[var(--border-default)] bg-[var(--bg-subtle)] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setFormError(null);
                }}
                className={cn(
                  'cursor-pointer rounded-full py-1.5 text-xs font-semibold transition',
                  mode === 'login'
                    ? 'bg-[#0D0D10] text-white dark:bg-white dark:text-[#0D0D10]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                )}
              >
                Email & Password
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('otp');
                  setFormError(null);
                }}
                className={cn(
                  'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-semibold transition',
                  mode === 'otp'
                    ? 'bg-[#0D0D10] text-white dark:bg-white dark:text-[#0D0D10]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                )}
              >
                <Smartphone className="h-3.5 w-3.5" />
                Phone OTP
              </button>
            </div>
          )}

          {!env.isSupabaseConfigured && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#F5DFB0] bg-[var(--status-warning-bg)] p-3 text-xs text-[var(--text-primary)] dark:border-[#4A381B]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-warning)]" />
              <div>
                <p className="font-semibold">Environment not configured</p>
                <p className="mt-0.5 text-[var(--text-secondary)]">
                  Set <code>VITE_SUPABASE_ANON_KEY</code> (publishable key) in <code>.env</code>.
                </p>
              </div>
            </div>
          )}

          {activeError && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#F3C2C7] bg-[var(--status-danger-bg)] p-3 text-xs text-[var(--status-danger)] dark:border-[#55232A]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{activeError}</span>
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-4">
              <Field
                label="Staff Email"
                htmlFor="email"
                error={loginForm.formState.errors.email?.message}
                required
              >
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="admin@purple.app"
                  {...loginForm.register('email')}
                />
              </Field>

              <Field
                label="Password"
                htmlFor="password"
                error={loginForm.formState.errors.password?.message}
                required
              >
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••••••"
                  {...loginForm.register('password')}
                />
              </Field>

              <div className="flex items-center justify-between pt-0.5">
                <span className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                  <Lock className="h-3 w-3" />
                  RBAC enforced server-side
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setFormError(null);
                    setResetSent(false);
                  }}
                  className="cursor-pointer text-xs font-medium text-[var(--purple-primary)] hover:underline"
                >
                  Forgot password?
                </button>
              </div>

              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full rounded-full"
                loading={loginForm.formState.isSubmitting}
                disabled={!env.isSupabaseConfigured}
              >
                Sign in securely
              </Button>
            </form>
          ) : mode === 'otp' ? (
            !otpSent ? (
              <form onSubmit={onSendOtp} className="space-y-4">
                <Field
                  label="Admin Phone Number"
                  htmlFor="phone"
                  hint="Uses Supabase Auth SMS OTP (e.g. +919876543210)."
                  required
                >
                  <Input
                    id="phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="+919876543210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </Field>
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  className="w-full rounded-full"
                  loading={otpSubmitting}
                  disabled={!env.isSupabaseConfigured}
                >
                  Send 4-digit OTP
                </Button>
              </form>
            ) : (
              <form onSubmit={onVerifyOtp} className="space-y-5">
                <div className="text-center">
                  <p className="text-xs text-[var(--text-secondary)]">
                    Enter the 4-digit code sent to{' '}
                    <span className="font-semibold text-[var(--text-primary)]">{phone}</span>
                  </p>
                </div>

                <div className="flex items-center justify-center gap-3">
                  {otpDigits.map((digit, idx) => (
                    <input
                      key={idx}
                      id={`otp-digit-${idx}`}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleOtpChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      aria-label={`OTP digit ${idx + 1}`}
                      className="h-14 w-12 rounded-2xl border border-[var(--border-default)] bg-[var(--bg-subtle)] text-center text-xl font-bold text-[var(--text-primary)] transition focus:border-[var(--purple-primary)] focus:bg-[var(--bg-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--purple-primary)]/20"
                    />
                  ))}
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  className="w-full rounded-full"
                  loading={otpSubmitting}
                >
                  Verify & Sign in
                </Button>

                <button
                  type="button"
                  onClick={() => {
                    setOtpSent(false);
                    setFormError(null);
                  }}
                  className="flex w-full cursor-pointer items-center justify-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Change phone number
                </button>
              </form>
            )
          ) : resetSent ? (
            <div className="space-y-4 py-2 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[var(--status-success-bg)] text-[var(--status-success)]">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-[var(--text-primary)]">Recovery email sent</p>
              <p className="text-xs text-[var(--text-secondary)]">
                Check your inbox for a password reset link.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="w-full rounded-full"
                onClick={() => {
                  setMode('login');
                  setResetSent(false);
                }}
              >
                Back to sign in
              </Button>
            </div>
          ) : (
            <form onSubmit={forgotForm.handleSubmit(onForgot)} className="space-y-4">
              <Field
                label="Staff Email"
                htmlFor="reset-email"
                error={forgotForm.formState.errors.email?.message}
                required
              >
                <Input
                  id="reset-email"
                  type="email"
                  placeholder="admin@purple.app"
                  {...forgotForm.register('email')}
                />
              </Field>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full rounded-full"
                loading={forgotForm.formState.isSubmitting}
                disabled={!env.isSupabaseConfigured}
              >
                Send reset link
              </Button>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setFormError(null);
                }}
                className="flex w-full cursor-pointer items-center justify-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to sign in
              </button>
            </form>
          )}
        </div>

        <p className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-[var(--text-muted)]">
          <ShieldCheck className="h-3.5 w-3.5 text-[var(--purple-primary)]" />
          All actions are recorded in immutable audit logs.
        </p>
      </div>
    </div>
  );
}
