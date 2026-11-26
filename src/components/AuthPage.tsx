import { FormEvent, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { AuthUser } from '../types/assistant';

interface AuthPageProps {
  initialMode?: 'login' | 'signup';
  noticeMessage?: string | null;
  onAuthSuccess: (token: string, user: AuthUser) => void;
  onBackHome: () => void;
}

export function AuthPage({
  initialMode = 'login',
  noticeMessage,
  onAuthSuccess,
  onBackHome,
}: AuthPageProps) {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchMode = (nextMode: 'login' | 'signup') => {
    setMode(nextMode);
    setError(null);
    setPassword('');
    setConfirmPassword('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'signup') {
      if (password.length < 8) {
        setError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match. Please confirm your password.');
        return;
      }
    } else if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const endpoint = mode === 'signup' ? '/api/auth/signup' : '/api/auth/login';
      const bodyPayload =
        mode === 'signup'
          ? { name: name.trim(), email: trimmedEmail, password }
          : { email: trimmedEmail, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      });

      const data = (await res.json()) as {
        token?: string;
        user?: AuthUser;
        error?: string;
      };

      if (!res.ok || !data.token || !data.user) {
        setError(data.error || 'Authentication failed. Please check your details.');
        return;
      }

      onAuthSuccess(data.token, data.user);
    } catch {
      setError('Network error connecting to the server. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F2EFFF] via-[#FAF9FF] to-[#FAF9FF] text-[#111836]">
      <header className="border-b border-[#E7E5F5] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4 sm:px-8">
          <button
            type="button"
            onClick={onBackHome}
            className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#111836] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#2563EB] to-[#6D28D9] text-white">
              <BookOpen className="h-4 w-4" />
            </span>
            <span>StudyMate AI</span>
          </button>

          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DFDCF4] bg-white px-4 py-2 text-xs font-semibold text-[#334155] transition hover:bg-[#FAF9FF] whitespace-nowrap shrink-0 cursor-pointer sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Home</span>
          </button>
        </div>
      </header>

      <main className="mx-auto flex max-w-md flex-col justify-center px-5 py-12 sm:py-16">
        <div className="rounded-2xl border border-[#E4E2F4] bg-white p-7 shadow-sm sm:p-8">
          <div className="text-center">
            <p className="text-xs font-medium text-[#4338CA]">
              Learn Smarter · Understand Faster · Prepare Better
            </p>
            <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#0F172A]">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h1>
            <p className="mt-1.5 text-sm text-[#475569]">
              {mode === 'login'
                ? 'Sign in with your email and password to access your study workspace.'
                : 'Sign up using your email and set a password to start studying.'}
            </p>
          </div>

          {/* Mode Switcher */}
          <div className="mt-6 grid grid-cols-2 rounded-xl border border-[#E6E4F4] bg-[#FAF9FF] p-1">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`rounded-lg py-2 text-sm font-semibold transition cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-[#111836] shadow-2xs'
                  : 'text-[#64748B] hover:text-[#111836]'
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`rounded-lg py-2 text-sm font-semibold transition cursor-pointer ${
                mode === 'signup'
                  ? 'bg-white text-[#111836] shadow-2xs'
                  : 'text-[#64748B] hover:text-[#111836]'
              }`}
            >
              Sign Up
            </button>
          </div>

          {noticeMessage && !error && (
            <div className="mt-4 rounded-xl border border-[#C7D2FE] bg-[#EEF2FF] px-4 py-2.5 text-xs text-[#312E81]">
              {noticeMessage}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'signup' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-xs font-semibold text-[#1E293B]"
                >
                  Full Name <span className="font-normal text-[#64748B]">(optional)</span>
                </label>
                <div className="relative mt-1.5">
                  <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                  <input
                    id="auth-name"
                    type="text"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Aarav Sharma"
                    className="w-full rounded-xl border border-[#D8D5EE] bg-[#FAF9FF] py-2.5 pr-4 pl-10 text-sm text-[#111836] placeholder:text-[#94A3B8] focus:border-[#4F46E5] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold text-[#1E293B]"
              >
                Email Address
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@university.edu"
                  className="w-full rounded-xl border border-[#D8D5EE] bg-[#FAF9FF] py-2.5 pr-4 pl-10 text-sm text-[#111836] placeholder:text-[#94A3B8] focus:border-[#4F46E5] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-[#1E293B]"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === 'signup' ? 'At least 8 characters' : 'Enter your password'
                  }
                  className="w-full rounded-xl border border-[#D8D5EE] bg-[#FAF9FF] py-2.5 pr-11 pl-10 text-sm text-[#111836] placeholder:text-[#94A3B8] focus:border-[#4F46E5] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-1/2 right-3 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#111836] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {mode === 'signup' && (
                <p className="mt-1 text-[11px] text-[#64748B]">
                  Use at least 8 characters to secure your account.
                </p>
              )}
            </div>

            {mode === 'signup' && (
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-xs font-semibold text-[#1E293B]"
                >
                  Confirm Password
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                  <input
                    id="auth-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="w-full rounded-xl border border-[#D8D5EE] bg-[#FAF9FF] py-2.5 pr-4 pl-10 text-sm text-[#111836] placeholder:text-[#94A3B8] focus:border-[#4F46E5] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:opacity-95 disabled:opacity-55 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{mode === 'signup' ? 'Creating Account...' : 'Signing In...'}</span>
                </>
              ) : (
                <>
                  <span>{mode === 'signup' ? 'Create Account' : 'Sign In'}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-[#64748B]">
            {mode === 'login' ? (
              <>
                New to StudyMate AI?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="font-semibold text-[#4338CA] hover:underline cursor-pointer"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-semibold text-[#4338CA] hover:underline cursor-pointer"
                >
                  Log in instead
                </button>
              </>
            )}
          </p>
        </div>
      </main>
    </div>
  );
}
