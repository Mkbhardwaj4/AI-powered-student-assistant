import {
  ArrowRight,
  BookOpen,
  FolderOpen,
  MessageSquareText,
} from 'lucide-react';
import {
  DASHBOARD_SUGGESTED_QUESTIONS,
} from '../data/knowledgeBase';
import { ChatMessage } from '../types/assistant';
import { AppPage } from '../types/navigation';

interface DashboardPageProps {
  messages: ChatMessage[];
  onNavigate: (page: AppPage) => void;
  onAskSuggestedQuestion: (question: string) => void;
}

export function DashboardPage({
  messages,
  onNavigate,
  onAskSuggestedQuestion,
}: DashboardPageProps) {
  const realUserQuestions = messages.filter((m) => m.role === 'user');

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <section className="rounded-2xl border border-[#E4E2F4] bg-gradient-to-br from-[#F2EFFF] via-white to-[#EEF2FF] p-7 sm:p-9">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
              Welcome to StudyMate AI!
            </h2>
            <p className="mt-2 text-base text-[#475569]">
              Your learning journey starts here.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#64748B]">
              Ask questions grounded in your uploaded study materials, explore concepts in simple
              terms, and prepare for exams with your AI study companion.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MessageSquareText className="h-4 w-4" />
              <span>Ask AI</span>
            </button>
          </div>
        </div>
      </section>

      {/* Primary Workspace Cards */}
      <section className="grid gap-6 md:grid-cols-2">
        {/* Study Assistant Card */}
        <article className="flex flex-col justify-between rounded-2xl border border-[#E6E4F4] bg-white p-7">
          <div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#4338CA]">
              <MessageSquareText className="h-5 w-5" />
            </div>

            <h3 className="mt-5 font-display text-lg font-semibold text-[#111836]">
              Study Assistant
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#475569]">
              Launch the study chat workspace to ask questions, clarify definitions, and review
              course concepts directly from your uploaded notes.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#F0EEF9] pt-5">
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1E293B] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Open Study Assistant</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </article>

        {/* Study Materials Card */}
        <article className="flex flex-col justify-between rounded-2xl border border-[#E6E4F4] bg-white p-7">
          <div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F3E8FF] text-[#6D28D9]">
              <FolderOpen className="h-5 w-5" />
            </div>

            <h3 className="mt-5 font-display text-lg font-semibold text-[#111836]">
              Study Materials
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#475569]">
              Upload PDFs, ask doubts, and revise quickly across your uploaded study materials,
              lecture handouts, and coursework notes.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#F0EEF9] pt-5">
            <button
              type="button"
              onClick={() => onNavigate('materials')}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:opacity-95 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>Upload &amp; View Materials</span>
            </button>
          </div>
        </article>
      </section>

      {/* Real Recent Conversations — rendered only when actual session messages exist */}
      {realUserQuestions.length > 0 && (
        <section className="rounded-2xl border border-[#E6E4F4] bg-white p-7">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-semibold text-[#111836]">
                Recent Questions in This Session
              </h3>
              <p className="mt-1 text-sm text-[#64748B]">
                Questions you asked during your current study session.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('assistant')}
              className="text-xs font-semibold text-[#4338CA] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Continue Conversation
            </button>
          </div>

          <div className="mt-4 divide-y divide-[#F0EEF9] rounded-xl border border-[#ECEAF8]">
            {realUserQuestions.slice(-5).reverse().map((msg) => (
              <div
                key={msg.id}
                className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
              >
                <span className="truncate text-[#1E293B]">{msg.content}</span>
                <span className="font-mono text-xs text-[#64748B] tabular-nums shrink-0">
                  {msg.timestamp}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Suggested Questions */}
      <section className="rounded-2xl border border-[#E6E4F4] bg-white p-7">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#111836]">
            Suggested Questions
          </h3>
          <p className="mt-1 text-sm text-[#64748B]">
            Click any question below to ask the AI Study Assistant right away.
          </p>
        </div>

        <div className="mt-5 divide-y divide-[#F0EEF9] rounded-xl border border-[#ECEAF8]">
          {DASHBOARD_SUGGESTED_QUESTIONS.map((question) => (
            <button
              key={question}
              type="button"
              onClick={() => onAskSuggestedQuestion(question)}
              className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left text-sm text-[#1E293B] transition hover:bg-[#FAF9FF] cursor-pointer"
            >
              <span className="leading-snug">{question}</span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4338CA] whitespace-nowrap shrink-0">
                <span>Ask AI</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
