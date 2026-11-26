/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AssistantPage } from './components/AssistantPage';
import { AuthPage } from './components/AuthPage';
import { DashboardPage } from './components/DashboardPage';
import { LandingPage } from './components/LandingPage';
import { MaterialsPage } from './components/MaterialsPage';
import { SettingsPage } from './components/SettingsPage';
import { WorkspaceLayout } from './components/WorkspaceLayout';
import {
  AssistantConfigState,
  AuthUser,
  ChatMessage,
  RetrievedSource,
  StudyPreferences,
} from './types/assistant';
import { AppPage } from './types/navigation';
import { apiUrl, parseApiResponse } from './utils/api';

const HASH_TO_PAGE: Record<string, AppPage> = {
  '#/welcome': 'auth',
  '#/login': 'auth',
  '#/dashboard': 'dashboard',
  '#/assistant': 'assistant',
  '#/materials': 'materials',
  '#/settings': 'settings',
};

const PAGE_TO_HASH: Record<AppPage, string> = {
  landing: '',
  auth: '#/welcome',
  dashboard: '#/dashboard',
  assistant: '#/assistant',
  materials: '#/materials',
  settings: '#/settings',
};

const PREFS_STORAGE_KEY = 'studymate_preferences_v1';

const DEFAULT_PREFERENCES: StudyPreferences = {
  responseStyle: 'balanced',
  subjectFocus: 'All Uploaded Study Materials',
};

function getInitialPage(): AppPage {
  if (typeof window === 'undefined') return 'landing';
  return HASH_TO_PAGE[window.location.hash] || 'landing';
}

function loadPreferences(): StudyPreferences {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StudyPreferences>;
        return {
          responseStyle:
            parsed.responseStyle === 'simple' || parsed.responseStyle === 'exam'
              ? parsed.responseStyle
              : 'balanced',
          subjectFocus:
            typeof parsed.subjectFocus === 'string' &&
            parsed.subjectFocus.trim() &&
            !parsed.subjectFocus.includes('COA')
              ? parsed.subjectFocus
              : DEFAULT_PREFERENCES.subjectFocus,
        };
      }
    }
  } catch {
    // Ignore storage read issues
  }
  return DEFAULT_PREFERENCES;
}

function formatTimeNow(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function isProtectedPage(page: AppPage): boolean {
  return page !== 'landing' && page !== 'auth';
}

export default function App() {
  const [currentPage, setCurrentPage] = useState<AppPage>(() => {
    const initial = getInitialPage();
    return isProtectedPage(initial) ? 'auth' : initial;
  });
  const [pendingPage, setPendingPage] = useState<AppPage | null>(() => {
    const initial = getInitialPage();
    return isProtectedPage(initial) ? initial : null;
  });
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [assistantConfig, setAssistantConfig] = useState<AssistantConfigState>({
    mode: 'loading',
  });
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [conversationId, setConversationId] = useState<string>('');
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [initialCopiedPrompt, setInitialCopiedPrompt] = useState<string | null>(null);
  const [preferences, setPreferences] = useState<StudyPreferences>(loadPreferences);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let active = true;
    const initialPage = getInitialPage();

    fetch(apiUrl('/api/auth/me'), { credentials: 'include' })
      .then((res) => parseApiResponse<{ token?: string; user?: AuthUser }>(res))
      .then((result) => {
        if (!active) return;
        if (result.ok && result.data?.token && result.data?.user) {
          setAuthToken(result.data.token);
          setAuthUser(result.data.user);
          setAuthNotice(null);
          if (isProtectedPage(initialPage)) {
            setPendingPage(null);
            setCurrentPage(initialPage);
          } else if (initialPage === 'auth') {
            setPendingPage(null);
            setCurrentPage('dashboard');
          }
        }
      })
      .catch(() => {
        // Unauthenticated or unreachable session endpoint
      })
      .finally(() => {
        if (active) {
          setAuthChecking(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch(apiUrl('/api/config'), { credentials: 'include' })
      .then((res) => parseApiResponse<AssistantConfigState>(res))
      .then((result) => {
        if (active && result.ok && result.data && result.data.mode) {
          setAssistantConfig(result.data);
        } else if (active) {
          setAssistantConfig({ mode: 'unconfigured' });
        }
      })
      .catch(() => {
        if (active) {
          setAssistantConfig({ mode: 'unconfigured' });
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const pushHashForPage = useCallback((page: AppPage) => {
    const targetHash = PAGE_TO_HASH[page];
    if (typeof window !== 'undefined') {
      if (targetHash) {
        window.history.pushState(null, '', targetHash);
      } else {
        window.history.pushState(null, '', window.location.pathname + window.location.search);
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const handleNavigate = useCallback(
    (page: AppPage) => {
      if (isProtectedPage(page) && !authToken) {
        setPendingPage(page);
        setAuthNotice(null);
        setCurrentPage('auth');
        pushHashForPage('auth');
        return;
      }
      setAuthNotice(null);
      setCurrentPage(page);
      pushHashForPage(page);
    },
    [authToken, pushHashForPage]
  );

  useEffect(() => {
    const onHashChange = () => {
      const next = HASH_TO_PAGE[window.location.hash];
      if (next) {
        if (isProtectedPage(next) && !authToken) {
          setPendingPage(next);
          setAuthNotice(null);
          setCurrentPage('auth');
        } else {
          setCurrentPage(next);
        }
      } else if (!window.location.hash || window.location.hash === '#home') {
        setCurrentPage('landing');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [authToken]);

  const handleAuthSuccess = useCallback(
    (token: string, user: AuthUser) => {
      setAuthToken(token);
      setAuthUser(user);
      setAuthNotice(null);
      const destination =
        pendingPage && isProtectedPage(pendingPage) ? pendingPage : 'dashboard';
      setPendingPage(null);
      setCurrentPage(destination);
      pushHashForPage(destination);
    },
    [pendingPage, pushHashForPage]
  );

  const handleLogout = useCallback(async () => {
    const activeToken = authToken;
    abortControllerRef.current?.abort();
    setAuthToken(null);
    setAuthUser(null);
    setMessages([]);
    setConversationId('');
    setErrorMessage(null);
    setPendingPage(null);
    setAuthNotice(null);
    setCurrentPage('auth');
    pushHashForPage('auth');

    try {
      await fetch(apiUrl('/api/auth/logout'), {
        method: 'POST',
        credentials: 'include',
        headers: {
          'X-Requested-With': 'XMLHttpRequest',
          ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
        },
      });
    } catch {
      // Session cleared locally
    }
  }, [authToken, pushHashForPage]);

  const handleSendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isStreaming) return;

      setErrorMessage(null);
      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        content: trimmed,
        timestamp: formatTimeNow(),
      };

      const assistantMsgId = `assistant-${Date.now() + 1}`;
      setMessages((prev) => [...prev, userMsg]);
      setIsStreaming(true);

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const res = await fetch(apiUrl('/api/chat'), {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
          },
          signal: controller.signal,
          body: JSON.stringify({
            query: trimmed,
            conversationId,
            responseStyle: preferences.responseStyle,
          }),
        });

        const contentType = res.headers.get('content-type') || '';

        if (!res.ok) {
          const parsedErr = await parseApiResponse<unknown>(res);
          const errText =
            parsedErr.errorMessage ||
            'Unable to retrieve an answer right now. Please try again.';
          setErrorMessage(errText);
          setMessages((prev) => [
            ...prev,
            {
              id: assistantMsgId,
              role: 'assistant',
              content: errText,
              timestamp: formatTimeNow(),
              isError: true,
            },
          ]);
          return;
        }

        if (contentType.includes('application/json')) {
          const data = (await res.json()) as {
            answer?: string;
            conversationId?: string;
            sources?: RetrievedSource[];
          };
          if (data.conversationId) {
            setConversationId(data.conversationId);
          }
          setMessages((prev) => [
            ...prev,
            {
              id: assistantMsgId,
              role: 'assistant',
              content: data.answer || 'No response returned from the knowledge engine.',
              timestamp: formatTimeNow(),
              sources: data.sources,
            },
          ]);
          return;
        }

        // Stream SSE response chunks into assistant message bubble
        if (!res.body) {
          throw new Error('Response stream was empty.');
        }

        setMessages((prev) => [
          ...prev,
          {
            id: assistantMsgId,
            role: 'assistant',
            content: '',
            timestamp: formatTimeNow(),
          },
        ]);

        const reader = res.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';
        let accumulated = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            const trimmedLine = line.trim();
            if (!trimmedLine.startsWith('data:')) continue;
            const payload = trimmedLine.slice(5).trim();
            if (!payload) continue;

            try {
              const event = JSON.parse(payload) as {
                type?: string;
                text?: string;
                conversationId?: string;
                sources?: RetrievedSource[];
                message?: string;
              };

              if (event.type === 'chunk' && event.text) {
                accumulated += event.text;
                if (event.conversationId) {
                  setConversationId(event.conversationId);
                }
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId ? { ...m, content: accumulated } : m
                  )
                );
              } else if (event.type === 'replace' && event.text) {
                accumulated = event.text;
                if (event.conversationId) {
                  setConversationId(event.conversationId);
                }
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId ? { ...m, content: accumulated } : m
                  )
                );
              } else if (event.type === 'done') {
                if (event.conversationId) {
                  setConversationId(event.conversationId);
                }
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId
                      ? {
                          ...m,
                          content: accumulated || 'No response generated.',
                          sources: event.sources,
                        }
                      : m
                  )
                );
              } else if (event.type === 'error') {
                const msg = event.message || 'An error occurred while generating the answer.';
                setErrorMessage(msg);
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantMsgId
                      ? { ...m, content: msg, isError: true }
                      : m
                  )
                );
              }
            } catch {
              // Ignore malformed SSE event line
            }
          }
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
        const msg =
          err instanceof Error
            ? err.message
            : 'Network error communicating with the study assistant.';
        setErrorMessage(msg);
        setMessages((prev) => [
          ...prev,
          {
            id: assistantMsgId,
            role: 'assistant',
            content: msg,
            timestamp: formatTimeNow(),
            isError: true,
          },
        ]);
      } finally {
        setIsStreaming(false);
        abortControllerRef.current = null;
      }
    },
    [authToken, conversationId, isStreaming, preferences.responseStyle]
  );

  const handleClearConversation = useCallback(() => {
    abortControllerRef.current?.abort();
    setMessages([]);
    setConversationId('');
    setErrorMessage(null);
  }, []);

  const handleAskSuggestedQuestion = useCallback(
    async (question: string) => {
      handleNavigate('assistant');
      if (assistantConfig.mode === 'embed') {
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(question);
          }
        } catch {
          // Ignore clipboard restriction in restricted preview contexts
        }
        setInitialCopiedPrompt(question);
        return;
      }
      if (assistantConfig.mode === 'api' || assistantConfig.mode === 'unconfigured') {
        void handleSendMessage(question);
      }
    },
    [assistantConfig.mode, handleNavigate, handleSendMessage]
  );

  const handleSavePreferences = useCallback((prefs: StudyPreferences) => {
    setPreferences(prefs);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
      }
    } catch {
      // Ignore storage write issues
    }
  }, []);

  const handleResetPreferences = useCallback(() => {
    setPreferences(DEFAULT_PREFERENCES);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(PREFS_STORAGE_KEY);
      }
    } catch {
      // Ignore storage write issues
    }
  }, []);

  if (currentPage === 'landing') {
    return <LandingPage user={authUser} onNavigate={handleNavigate} />;
  }

  if (authChecking && (currentPage === 'auth' || isProtectedPage(currentPage))) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9FF] text-[#111836]">
        <div className="rounded-2xl border border-[#E4E2F4] bg-white px-6 py-4 text-sm font-medium text-[#475569] shadow-xs">
          Restoring your session...
        </div>
      </div>
    );
  }

  if (currentPage === 'auth' || !authToken) {
    return (
      <AuthPage
        noticeMessage={authNotice}
        onAuthSuccess={handleAuthSuccess}
        onBackHome={() => {
          setPendingPage(null);
          setAuthNotice(null);
          handleNavigate('landing');
        }}
      />
    );
  }

  return (
    <WorkspaceLayout
      currentPage={currentPage}
      user={authUser}
      onNavigate={handleNavigate}
      onLogout={() => void handleLogout()}
    >
      {currentPage === 'dashboard' && (
        <DashboardPage
          messages={messages}
          onNavigate={handleNavigate}
          onAskSuggestedQuestion={(q) => void handleAskSuggestedQuestion(q)}
        />
      )}

      {currentPage === 'assistant' && (
        <AssistantPage
          config={assistantConfig}
          messages={messages}
          isStreaming={isStreaming}
          errorMessage={errorMessage}
          initialCopiedPrompt={initialCopiedPrompt}
          onClearInitialPrompt={() => setInitialCopiedPrompt(null)}
          onSendMessage={(text) => void handleSendMessage(text)}
          onClearConversation={handleClearConversation}
          onDismissError={() => setErrorMessage(null)}
          onNavigate={handleNavigate}
        />
      )}

      {currentPage === 'materials' && (
        <MaterialsPage authToken={authToken} onNavigate={handleNavigate} />
      )}

      {currentPage === 'settings' && (
        <SettingsPage
          config={assistantConfig}
          preferences={preferences}
          onSavePreferences={handleSavePreferences}
          onResetPreferences={handleResetPreferences}
          onNavigate={handleNavigate}
        />
      )}
    </WorkspaceLayout>
  );
}
