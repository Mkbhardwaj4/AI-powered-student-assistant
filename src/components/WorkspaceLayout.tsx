import { ReactNode, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Settings,
  X,
} from 'lucide-react';
import { AuthUser } from '../types/assistant';
import { AppPage } from '../types/navigation';

type WorkspacePage = Exclude<AppPage, 'landing' | 'auth'>;

interface WorkspaceLayoutProps {
  currentPage: WorkspacePage;
  user: AuthUser | null;
  onNavigate: (page: AppPage) => void;
  onLogout: () => void;
  children: ReactNode;
}

const SIDEBAR_ITEMS: {
  id: WorkspacePage;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'assistant', label: 'AI Study Assistant', icon: MessageSquareText },
  { id: 'materials', label: 'Study Materials', icon: FolderOpen },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const PAGE_TITLES: Record<WorkspacePage, string> = {
  dashboard: 'Dashboard',
  assistant: 'AI Study Assistant',
  materials: 'Study Materials',
  settings: 'Settings',
};

export function WorkspaceLayout({
  currentPage,
  user,
  onNavigate,
  onLogout,
  children,
}: WorkspaceLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleSelectPage = (page: AppPage) => {
    setSidebarOpen(false);
    onNavigate(page);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between px-4 py-6">
      <div>
        <button
          type="button"
          onClick={() => handleSelectPage('landing')}
          className="flex items-center gap-2.5 px-2 font-display text-lg font-bold tracking-tight text-[#111836] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#2563EB] to-[#6D28D9] text-white">
            <BookOpen className="h-4 w-4" />
          </span>
          <span>StudyMate AI</span>
        </button>

        <nav aria-label="Workspace navigation" className="mt-8 space-y-1.5">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectPage(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-[#2563EB]/10 to-[#6D28D9]/12 text-[#312E81]'
                    : 'text-[#475569] hover:bg-[#F3F1FC] hover:text-[#111836]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${active ? 'text-[#4338CA]' : 'text-[#64748B]'}`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 border-t border-[#E8E6F5] pt-4">
        {user && (
          <div className="rounded-xl bg-[#FAF9FF] px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-[#64748B]">Signed in as</p>
            <p className="truncate text-xs font-semibold text-[#111836]">{user.name}</p>
          </div>
        )}
        <button
          type="button"
          onClick={() => handleSelectPage('landing')}
          className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-medium text-[#475569] transition hover:bg-[#F3F1FC] hover:text-[#111836] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Home</span>
        </button>
        {user && (
          <button
            type="button"
            onClick={() => {
              setSidebarOpen(false);
              onLogout();
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-sm font-medium text-[#475569] transition hover:bg-[#F3F1FC] hover:text-[#111836] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Change Name</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#FAF9FF] text-[#111836]">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden w-[260px] shrink-0 border-r border-[#E6E4F4] bg-white lg:sticky lg:top-0 lg:block lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0F172A]/35 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-50 w-[270px] max-w-[82vw] border-r border-[#E6E4F4] bg-white shadow-xl">
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setSidebarOpen(false)}
              className="absolute top-5 right-4 flex h-9 w-9 items-center justify-center rounded-lg border border-[#E6E4F4] text-[#475569] hover:text-[#111836] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Workspace Header */}
        <header className="sticky top-0 z-20 border-b border-[#E6E4F4] bg-white/92 backdrop-blur-md">
          <div className="flex items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setSidebarOpen(true)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E4E2F4] bg-white text-[#111836] lg:hidden cursor-pointer"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="flex min-w-0 items-center gap-2 text-sm">
                <span className="hidden text-[#64748B] sm:inline">StudyMate AI</span>
                <span className="hidden text-[#94A3B8] sm:inline">/</span>
                <h1 className="truncate font-display text-base font-semibold text-[#111836] sm:text-lg">
                  {PAGE_TITLES[currentPage]}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {currentPage !== 'assistant' && (
                <button
                  type="button"
                  onClick={() => handleSelectPage('assistant')}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#6D28D9] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:opacity-95 whitespace-nowrap shrink-0 sm:text-sm cursor-pointer"
                >
                  <MessageSquareText className="h-4 w-4" />
                  <span>Ask AI</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-7 sm:px-8 sm:py-9">
          {children}
        </main>
      </div>
    </div>
  );
}
