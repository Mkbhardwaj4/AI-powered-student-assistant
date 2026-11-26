import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Loader2,
  User,
} from 'lucide-react';
import { AuthUser } from '../types/assistant';
import { apiUrl, parseApiResponse } from '../utils/api';

interface AuthPageProps {
  noticeMessage?: string | null;
  onAuthSuccess: (token: string, user: AuthUser) => void;
  onBackHome: () => void;
}

export function AuthPage({
  noticeMessage,
  onAuthSuccess,
  onBackHome,
}: AuthPageProps) {
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSuccessMessage(null);

    const displayName = name.trim() || 'Student';
    setSubmitting(true);

    let resolvedToken = `local-session-${Date.now()}`;
    let resolvedUser: AuthUser = {
      id: `usr-${Date.now()}`,
      name: displayName,
      email: `${displayName.toLowerCase().replace(/[^a-z0-9]+/g, '.') || 'student'}@studymate.local`,
      createdAt: new Date().toISOString(),
    };

    try {
      const res = await fetch(apiUrl('/api/auth/login'), {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ name: displayName }),
      });

      const result = await parseApiResponse<{
        token?: string;
        user?: AuthUser;
      }>(res);

      if (result.ok && result.data?.token && result.data?.user) {
        resolvedToken = result.data.token;
        resolvedUser = result.data.user;
      }
    } catch {
      // Proceed smoothly into the workspace even if the backend cannot be reached
    }

    setSuccessMessage(
      `Successfully loaded! Welcome, ${resolvedUser.name}. Opening your workspace...`
    );

    redirectTimerRef.current = window.setTimeout(() => {
      setSubmitting(false);
      onAuthSuccess(resolvedToken, resolvedUser);
    }, 550);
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

      <main className="mx-auto flex max-w-md flex-col justify-center px-5 py-14 sm:py-20">
        <div className="rounded-2xl border border-[#E4E2F4] bg-white p-7 shadow-sm sm:p-8">
          <div className="text-center">
            <p className="text-xs font-medium text-[#4338CA]">
              Learn Smarter · Understand Faster · Prepare Better
            </p>
            <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#0F172A]">
              What is your name?
            </h1>
            <p className="mt-1.5 text-sm text-[#475569]">
              Enter your name below to personalize and open your StudyMate AI workspace.
            </p>
          </div>

          {noticeMessage && !successMessage && (
            <div className="mt-4 rounded-xl border border-[#C7D2FE] bg-[#EEF2FF] px-4 py-2.5 text-xs text-[#312E81]">
              {noticeMessage}
            </div>
          )}

          {successMessage && (
            <div
              role="status"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-xs font-medium text-[#166534]"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
              <span>{successMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="student-name"
                className="block text-xs font-semibold text-[#1E293B]"
              >
                Your Name
              </label>
              <div className="relative mt-1.5">
                <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  id="student-name"
                  type="text"
                  autoFocus
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name (e.g., Aarav Sharma)"
                  className="w-full rounded-xl border border-[#D8D5EE] bg-[#FAF9FF] py-2.5 pr-4 pl-10 text-sm text-[#111836] placeholder:text-[#94A3B8] focus:border-[#4F46E5] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:opacity-95 disabled:opacity-55 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Successfully Loaded...</span>
                </>
              ) : (
                <>
                  <span>Continue to Workspace</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
