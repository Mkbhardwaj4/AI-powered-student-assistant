import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  BrainCircuit,
  FileSearch,
  GraduationCap,
  Lightbulb,
  Menu,
  X,
} from 'lucide-react';
import { AuthUser } from '../types/assistant';
import { AppPage } from '../types/navigation';

interface LandingPageProps {
  user?: AuthUser | null;
  onNavigate: (page: AppPage) => void;
}

const FEATURES = [
  {
    id: 'ai-learning',
    title: 'AI-Powered Learning',
    description:
      'Converse naturally with an intelligent academic assistant grounded directly in your course notes rather than generic web answers.',
    icon: BrainCircuit,
    span: 'lg:col-span-7',
  },
  {
    id: 'pdf-qa',
    title: 'PDF-Based Question Answering',
    description:
      'Upload PDF, ask doubts, and revise in an efficient manner so you can resolve concepts clearly and revise quickly.',
    icon: FileSearch,
    span: 'lg:col-span-5',
  },
  {
    id: 'concept-clarity',
    title: 'Smart Concept Explanations',
    description:
      'Break down complex hardware, memory, and algorithmic topics into plain language, step-by-step comparisons, and concrete examples.',
    icon: Lightbulb,
    span: 'lg:col-span-5',
  },
  {
    id: 'exam-prep',
    title: 'Faster Exam Preparation',
    description:
      'Summarize dense chapters, review core definitions, and practice exam-style questions directly from your verified study material.',
    icon: GraduationCap,
    span: 'lg:col-span-7',
  },
];

export function LandingPage({ user, onNavigate }: LandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <div id="home" className="min-h-screen bg-[#FAF9FF] text-[#111836]">
      {/* Top Navigation Bar — 3-Zone Contract */}
      <header className="sticky top-0 z-30 border-b border-[#E7E5F5] bg-white/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-5 py-4 sm:px-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#home"
            className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#111836] whitespace-nowrap shrink-0"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#2563EB] to-[#6D28D9] text-white">
              <BookOpen className="h-4 w-4" />
            </span>
            <span>StudyMate AI</span>
          </a>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 text-sm font-medium text-[#475569] md:flex"
          >
            <a
              href="#home"
              className="transition-colors hover:text-[#111836] hover:underline hover:underline-offset-4 whitespace-nowrap shrink-0"
            >
              Home
            </a>
            <a
              href="#features"
              className="transition-colors hover:text-[#111836] hover:underline hover:underline-offset-4 whitespace-nowrap shrink-0"
            >
              Features
            </a>
            <a
              href="#about"
              className="transition-colors hover:text-[#111836] hover:underline hover:underline-offset-4 whitespace-nowrap shrink-0"
            >
              About
            </a>
          </nav>

          {/* Zone 3: Auth & Primary Action */}
          <div className="flex items-center gap-3 shrink-0">
            {!user && (
              <button
                type="button"
                onClick={() => onNavigate('auth')}
                className="hidden rounded-xl border border-[#DCD9F2] bg-white px-4 py-2 text-sm font-medium text-[#1E293B] transition hover:bg-[#F5F3FF] whitespace-nowrap shrink-0 sm:inline-flex cursor-pointer"
              >
                Log In
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="hidden rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] px-5 py-2.5 text-sm font-medium text-white shadow-xs transition hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] whitespace-nowrap shrink-0 sm:inline-flex cursor-pointer"
            >
              {user ? 'Open Dashboard' : 'Get Started'}
            </button>

            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E4E2F4] bg-white text-[#111836] md:hidden cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Navigation */}
        {mobileMenuOpen && (
          <div className="border-t border-[#E7E5F5] bg-white px-5 py-4 md:hidden">
            <nav className="flex flex-col gap-3 text-sm font-medium text-[#334155]">
              <a
                href="#home"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 hover:text-[#111836]"
              >
                Home
              </a>
              <a
                href="#features"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 hover:text-[#111836]"
              >
                Features
              </a>
              <a
                href="#about"
                onClick={() => setMobileMenuOpen(false)}
                className="py-1.5 hover:text-[#111836]"
              >
                About
              </a>
              {!user && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigate('auth');
                  }}
                  className="mt-1 inline-flex w-full items-center justify-center rounded-xl border border-[#DCD9F2] bg-white px-5 py-2.5 text-sm font-medium text-[#1E293B] cursor-pointer"
                >
                  Log In
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate('dashboard');
                }}
                className="mt-1 inline-flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] px-5 py-2.5 text-sm font-medium text-white cursor-pointer"
              >
                {user ? 'Open Dashboard' : 'Get Started'}
              </button>
            </nav>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#F2EFFF] via-[#FAF9FF] to-[#FAF9FF] pt-14 pb-20 lg:pt-20 lg:pb-24">
        <div className="mx-auto grid max-w-7xl items-stretch gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:gap-12">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-sm font-medium text-[#4338CA]">
              Learn Smarter · Understand Faster · Prepare Better
            </p>

            <h1 className="mt-4 max-w-xl font-display text-[clamp(2.25rem,4vw,3.65rem)] font-bold leading-[1.08] tracking-tight text-[#0F172A] text-balance">
              Your Personal AI Study Companion
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#475569] sm:text-lg">
              Turn your study materials into an intelligent learning experience. Upload your PDFs,
              ask questions and understand difficult concepts with AI.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('assistant')}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Start Studying</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <a
                href="#features"
                className="inline-flex items-center gap-2 rounded-xl border border-[#DCD9F2] bg-white px-6 py-3 text-sm font-semibold text-[#1E293B] transition hover:border-[#C4BEF0] hover:bg-[#F5F3FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] whitespace-nowrap shrink-0"
              >
                <span>Explore Features</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[280px] overflow-hidden rounded-2xl border border-[#DFDCF4] bg-white p-2 shadow-sm sm:min-h-[380px]">
              {heroImgFailed ? (
                <div className="flex h-full min-h-[340px] flex-col items-center justify-center rounded-xl bg-gradient-to-br from-[#EEF2FF] via-[#F5F3FF] to-[#E0E7FF] p-8 text-center">
                  <GraduationCap className="h-12 w-12 text-[#4338CA]" />
                  <p className="mt-3 font-display text-lg font-semibold text-[#111836]">
                    StudyMate AI Workspace
                  </p>
                  <p className="mt-1 max-w-xs text-sm text-[#475569]">
                    AI study companion connected to your uploaded study notes.
                  </p>
                </div>
              ) : (
                <img
                  src="/src/assets/images/hero_studymate_academic_1795335161767.jpg"
                  alt="University library study desk with academic textbooks, handwritten lecture notes, and a laptop for AI-assisted studying"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="h-full w-full rounded-xl object-cover"
                />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="border-t border-[#EAE8F6] bg-white py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#4338CA]">Core Capabilities</p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl text-balance">
              Built for deep comprehension, not generic answers
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#475569]">
              Every response is tailored directly to your uploaded study notes and course materials.
            </p>
          </div>

          <div className="mt-12 grid gap-6 lg:grid-cols-12">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <article
                  key={feature.id}
                  className={`${feature.span} rounded-2xl border border-[#E6E4F4] bg-[#FAF9FF] p-7 transition-colors hover:border-[#CFCBF0]`}
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#4338CA] shadow-2xs">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-5 font-display text-lg font-semibold text-[#111836]">
                    {feature.title}
                  </h3>
                  <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-[#475569]">
                    {feature.description}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="border-t border-[#EAE8F6] bg-[#FAF9FF] py-20">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="grid items-center gap-10 rounded-2xl border border-[#E6E4F4] bg-gradient-to-br from-[#F4F1FF] via-white to-[#EEF2FF] p-8 sm:p-12 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <p className="text-sm font-medium text-[#4338CA]">About StudyMate AI</p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl text-balance">
                Built Around Your Uploaded Study Materials
              </h2>
              <p className="mt-3 max-w-2xl text-base leading-relaxed text-[#475569]">
                StudyMate AI pairs a calm, student-focused web interface with an intelligent AI
                study companion built around your uploaded PDF materials—including lecture handouts,
                textbooks, and revision notes. Upload PDFs, ask doubts, and revise efficiently.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:opacity-95 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Quiet Footer */}
      <footer className="border-t border-[#E7E5F5] bg-white py-10">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-5 sm:flex-row sm:items-center sm:px-8">
          <div>
            <p className="font-display text-base font-bold text-[#111836]">StudyMate AI</p>
            <p className="mt-1 text-xs text-[#64748B]">
              Learn Smarter. Understand Faster. Prepare Better.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#475569]">
            <a href="#features" className="hover:text-[#111836]">
              Features
            </a>
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="hover:text-[#111836] cursor-pointer"
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="hover:text-[#111836] cursor-pointer"
            >
              AI Study Assistant
            </button>
            <button
              type="button"
              onClick={() => onNavigate('materials')}
              className="hover:text-[#111836] cursor-pointer"
            >
              Study Materials
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
