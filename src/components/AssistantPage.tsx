import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Bot,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Loader2,
  RotateCcw,
  Send,
  Trash2,
} from 'lucide-react';
import {
  ASSISTANT_SUGGESTED_PROMPTS,
  ASSISTANT_WELCOME_MESSAGE,
} from '../data/knowledgeBase';
import {
  AssistantConfigState,
  ChatMessage,
} from '../types/assistant';
import { AppPage } from '../types/navigation';

interface AssistantPageProps {
  config: AssistantConfigState;
  messages: ChatMessage[];
  isStreaming: boolean;
  errorMessage: string | null;
  initialCopiedPrompt?: string | null;
  onClearInitialPrompt?: () => void;
  onSendMessage: (text: string) => void;
  onClearConversation: () => void;
  onDismissError: () => void;
  onNavigate: (page: AppPage) => void;
}

export function AssistantPage({
  config,
  messages,
  isStreaming,
  errorMessage,
  initialCopiedPrompt,
  onClearInitialPrompt,
  onSendMessage,
  onClearConversation,
  onDismissError,
  onNavigate,
}: AssistantPageProps) {
  const [input, setInput] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState<string | null>(initialCopiedPrompt ?? null);
  const [embedKey, setEmbedKey] = useState(0);
  const [embedLoading, setEmbedLoading] = useState(true);
  const [embedError, setEmbedError] = useState(false);
  const [embedSlowHint, setEmbedSlowHint] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  useEffect(() => {
    if (initialCopiedPrompt) {
      setCopiedPrompt(initialCopiedPrompt);
      const timer = window.setTimeout(() => {
        setCopiedPrompt(null);
        onClearInitialPrompt?.();
      }, 6000);
      return () => window.clearTimeout(timer);
    }
  }, [initialCopiedPrompt, onClearInitialPrompt]);

  useEffect(() => {
    if (config.mode === 'embed') {
      setEmbedLoading(true);
      setEmbedError(false);
      setEmbedSlowHint(false);
      const slowTimer = window.setTimeout(() => {
        setEmbedSlowHint(true);
      }, 8000);
      return () => window.clearTimeout(slowTimer);
    }
  }, [config.mode, config.embedUrl, embedKey]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;
    setInput('');
    onSendMessage(trimmed);
  };

  const handlePromptClick = async (promptText: string) => {
    if (config.mode === 'embed') {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(promptText);
        }
      } catch {
        // Ignore clipboard restriction in restricted preview contexts
      }
      setCopiedPrompt(promptText);
      window.setTimeout(() => setCopiedPrompt(null), 4000);
      return;
    }

    if (!isStreaming) {
      onSendMessage(promptText);
    }
  };

  if (config.mode === 'loading') {
    return (
      <div className="flex min-h-[540px] flex-col items-center justify-center rounded-2xl border border-[#DFDCF4] bg-white p-8 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#4F46E5]" />
        <p className="mt-3 font-display text-base font-semibold text-[#111836]">
          Preparing StudyMate AI Assistant...
        </p>
      </div>
    );
  }

  // Mode B: Seamless Embedded Chatbot View (when configured via embed URL)
  if (config.mode === 'embed' && config.embedUrl) {
    return (
      <div className="space-y-5">
        {/* Welcome & Suggested Prompts */}
        <section className="rounded-2xl border border-[#E6E4F4] bg-white p-5 sm:p-6">
          <div className="flex items-start gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#6D28D9] text-white">
              <Bot className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-[#4338CA]">StudyMate AI Assistant</p>
              <p className="mt-1 text-sm leading-relaxed text-[#1E293B] sm:text-base">
                {ASSISTANT_WELCOME_MESSAGE}
              </p>
            </div>
          </div>

          <div className="mt-4 border-t border-[#F0EEF9] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#64748B]">
                Suggested prompts — click to copy into the assistant below
              </span>
              {copiedPrompt && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D]">
                  <Check className="h-3.5 w-3.5" />
                  <span>Copied: &ldquo;{copiedPrompt}&rdquo;</span>
                </span>
              )}
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {ASSISTANT_SUGGESTED_PROMPTS.map((item) => {
                const isCopied = copiedPrompt === item.prompt;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handlePromptClick(item.prompt)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 cursor-pointer ${
                      isCopied
                        ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#166534]'
                        : 'border-[#E2E0F2] bg-[#FAF9FF] text-[#1E293B] hover:border-[#C5BFF0] hover:bg-[#F3F1FC]'
                    }`}
                  >
                    {isCopied ? (
                      <Check className="h-3.5 w-3.5 text-[#15803D]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-[#4338CA]" />
                    )}
                    <span>{item.prompt}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Responsive Embedded Chat Container */}
        <section className="overflow-hidden rounded-2xl border border-[#DFDCF4] bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEAF8] bg-[#FAF9FF] px-4 py-3 sm:px-6">
            <span className="font-display text-sm font-semibold text-[#111836]">
              StudyMate AI Chat
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEmbedKey((prev) => prev + 1)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFDCF4] bg-white px-3 py-1.5 text-xs font-medium text-[#1E293B] transition hover:bg-[#F4F2FF] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reload Chat</span>
              </button>
              <a
                href={config.embedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E293B] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[#0F172A] whitespace-nowrap shrink-0"
              >
                <span>Open Study Assistant</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          <div className="relative w-full bg-white">
            {embedLoading && !embedError && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/95 px-6 text-center">
                <Loader2 className="h-8 w-8 animate-spin text-[#4F46E5]" />
                <p className="mt-3 font-display text-base font-semibold text-[#111836]">
                  Loading StudyMate AI Assistant...
                </p>
                {embedSlowHint && (
                  <div className="mt-4 max-w-md rounded-xl border border-[#E6E4F4] bg-[#FAF9FF] p-4 text-xs text-[#475569]">
                    <p>
                      Taking longer than expected? Some browsers restrict embedded windows. You can
                      open the study assistant directly in a new tab.
                    </p>
                    <a
                      href={config.embedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#2563EB] to-[#6D28D9] px-4 py-2 text-xs font-medium text-white"
                    >
                      <span>Open Study Assistant</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                )}
              </div>
            )}

            {embedError ? (
              <div className="flex min-h-[520px] flex-col items-center justify-center px-6 py-12 text-center">
                <AlertCircle className="h-10 w-10 text-[#DC2626]" />
                <h3 className="mt-4 font-display text-lg font-semibold text-[#111836]">
                  Unable to Display Embedded Assistant
                </h3>
                <p className="mt-2 max-w-md text-sm text-[#475569]">
                  Your browser blocked the embedded chat window. You can launch the study
                  assistant directly in a dedicated tab.
                </p>
                <a
                  href={config.embedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] px-5 py-2.5 text-sm font-medium text-white"
                >
                  <span>Open Study Assistant</span>
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>
            ) : (
              <iframe
                key={`${config.embedUrl}-${embedKey}`}
                src={config.embedUrl}
                title="StudyMate AI Study Assistant"
                className="block h-[580px] w-full border-0 sm:h-[680px] lg:h-[750px]"
                allow="microphone"
                onLoad={() => {
                  setEmbedLoading(false);
                  setEmbedSlowHint(false);
                }}
                onError={() => {
                  setEmbedLoading(false);
                  setEmbedError(true);
                }}
              />
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#ECEAF8] bg-[#FAF9FF] px-4 py-2.5 text-xs text-[#64748B] sm:px-6">
            <span>Answers grounded in your uploaded study materials</span>
            <button
              type="button"
              onClick={() => setEmbedError((prev) => !prev)}
              className="font-medium text-[#4338CA] hover:underline cursor-pointer"
            >
              {embedError ? 'Show Embedded View' : 'Frame blocked? Switch to fallback'}
            </button>
          </div>
        </section>
      </div>
    );
  }

  // Mode A: Native StudyMate AI Chat Interface (streaming via /api/chat backend proxy)
  return (
    <div className="flex flex-col gap-5">
      {/* Suggested Prompts Strip */}
      <section className="rounded-2xl border border-[#E6E4F4] bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#64748B]">
            Quick Study Prompts
          </span>
          <button
            type="button"
            onClick={() => onNavigate('materials')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4338CA] hover:underline cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>View Study Materials</span>
          </button>
        </div>

        <div className="mt-2.5 flex flex-wrap gap-2">
          {ASSISTANT_SUGGESTED_PROMPTS.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={isStreaming}
              onClick={() => handlePromptClick(item.prompt)}
              className="rounded-xl border border-[#E2E0F2] bg-[#FAF9FF] px-3 py-1.5 text-xs font-medium text-[#1E293B] transition hover:border-[#C5BFF0] hover:bg-[#F3F1FC] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {item.prompt}
            </button>
          ))}
        </div>
      </section>

      {/* Main Central Chat Interface */}
      <section
        aria-label="StudyMate AI Chat Workspace"
        className="flex h-[620px] flex-col overflow-hidden rounded-2xl border border-[#DFDCF4] bg-white shadow-xs sm:h-[680px] lg:h-[740px]"
      >
        {/* Chat Header */}
        <div className="flex items-center justify-between gap-4 border-b border-[#ECEAF8] bg-[#FAF9FF] px-5 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2563EB] to-[#6D28D9] text-white">
              <Bot className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-sm font-semibold text-[#111836] sm:text-base">
                StudyMate AI Assistant
              </h2>
              <p className="text-xs text-[#64748B]">
                Answers grounded in your uploaded study materials
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClearConversation}
            disabled={isStreaming || messages.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFDCF4] bg-white px-3 py-1.5 text-xs font-medium text-[#334155] transition hover:bg-[#F4F2FF] disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear Chat</span>
          </button>
        </div>

        {/* Scrollable Messages Area */}
        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-6 sm:px-6">
          {/* Initial Welcome Message (AI on left) */}
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EEF2FF] text-[#4338CA]">
              <Bot className="h-4 w-4" />
            </div>
            <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-[#E8E6F5] bg-[#FAF9FF] px-4 py-3.5 text-sm leading-relaxed text-[#1E293B] sm:max-w-[75%]">
              {ASSISTANT_WELCOME_MESSAGE}
            </div>
          </div>

          {/* Conversation Messages */}
          {messages.map((msg) =>
            msg.role === 'user' ? (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-gradient-to-r from-[#2563EB] to-[#6D28D9] px-4 py-3 text-sm leading-relaxed text-white shadow-xs sm:max-w-[75%]">
                  <p className="whitespace-pre-wrap">{msg.content}</p>
                  <p className="mt-1.5 text-right font-mono text-[11px] text-white/75 tabular-nums">
                    {msg.timestamp}
                  </p>
                </div>
              </div>
            ) : (
              <div key={msg.id} className="flex items-start gap-3">
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    msg.isError
                      ? 'bg-[#FEF2F2] text-[#DC2626]'
                      : 'bg-[#EEF2FF] text-[#4338CA]'
                  }`}
                >
                  {msg.isError ? (
                    <AlertCircle className="h-4 w-4" />
                  ) : (
                    <Bot className="h-4 w-4" />
                  )}
                </div>

                <div
                  className={`max-w-[85%] rounded-2xl rounded-tl-sm border px-4 py-3.5 text-sm leading-relaxed sm:max-w-[78%] ${
                    msg.isError
                      ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                      : 'border-[#E8E6F5] bg-[#FAF9FF] text-[#1E293B]'
                  }`}
                >
                  <div className="whitespace-pre-wrap">{msg.content}</div>

                  {/* Retrieved Knowledge Base Citations (if returned by RAG backend) */}
                  {msg.sources && msg.sources.length > 0 && (
                    <div className="mt-3.5 border-t border-[#E6E4F4] pt-2.5">
                      <p className="text-[11px] font-semibold text-[#4338CA]">
                        Referenced Study Material
                      </p>
                      <div className="mt-1.5 space-y-1.5">
                        {msg.sources.slice(0, 3).map((src, idx) => (
                          <div
                            key={`${msg.id}-src-${idx}`}
                            className="flex items-start gap-2 text-xs text-[#475569]"
                          >
                            <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6366F1]" />
                            <span>
                              <span className="font-medium text-[#111836]">
                                {src.documentName}
                              </span>
                              {src.excerpt ? ` — "${src.excerpt}..."` : ''}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <p className="mt-2 font-mono text-[11px] text-[#64748B] tabular-nums">
                    {msg.timestamp}
                  </p>
                </div>
              </div>
            )
          )}

          {/* Loading Indicator */}
          {isStreaming && (
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EEF2FF] text-[#4338CA]">
                <Loader2 className="h-4 w-4 animate-spin" />
              </div>
              <div className="rounded-2xl rounded-tl-sm border border-[#E8E6F5] bg-[#FAF9FF] px-4 py-3 text-sm text-[#475569]">
                Searching study notes and preparing your explanation...
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Inline Error Alert Banner */}
        {errorMessage && (
          <div
            role="alert"
            className="mx-4 mb-3 flex items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#991B1B] sm:mx-6"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={onDismissError}
              className="font-semibold underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Message Input Bar */}
        <form
          onSubmit={handleSubmit}
          className="border-t border-[#ECEAF8] bg-[#FAF9FF] p-3.5 sm:p-4"
        >
          <div className="flex items-center gap-3">
            <label htmlFor="study-question-input" className="sr-only">
              Ask a question about your study materials
            </label>
            <input
              id="study-question-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isStreaming}
              placeholder="Ask a question about your study notes (e.g., Explain instruction pipelining)..."
              className="min-w-0 flex-1 rounded-xl border border-[#D8D5EE] bg-white px-4 py-3 text-sm text-[#111836] placeholder:text-[#94A3B8] focus:border-[#4F46E5] focus:outline-none disabled:bg-[#F3F2FA]"
            />
            <button
              type="submit"
              disabled={isStreaming || !input.trim()}
              className="inline-flex h-[46px] items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] px-5 text-sm font-semibold text-white shadow-xs transition hover:opacity-95 disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F46E5] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isStreaming ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">Send</span>
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
