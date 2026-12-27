import React, { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  BookOpen,
  ClipboardCheck,
  Home,
  Languages,
  Moon,
  Sun,
  WifiOff,
  Wrench,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

const NAV_ITEMS = [
  { to: '/', label: 'Beranda', icon: Home, exact: true },
  { to: '/materi', label: 'Materi', icon: BookOpen, exact: false },
  { to: '/kanji', label: 'Kanji', icon: Languages, exact: false },
  { to: '/quiz', label: 'Quiz', icon: ClipboardCheck, exact: false },
  { to: '/alat', label: 'Alat', icon: Wrench, exact: false },
] as const;

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isDark, state, updateSettings } = useAppStore();
  const [online, setOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const location = useLocation();
  const wrongCount = Object.keys(state.progress.wrongQuestions).length;

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Scroll to top when navigating routes
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname]);

  const toggleTheme = () => {
    updateSettings({ theme: isDark ? 'light' : 'dark' });
  };

  return (
    <div className="min-h-dvh bg-[var(--bg-page)] text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-64 md:flex-col border-r border-[var(--border)] bg-[var(--bg-surface)]">
        <div className="flex items-center gap-3 px-6 py-5 border-b border-[var(--border)]">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-beni)] text-white font-jp font-bold text-lg shadow-sm">
            日
          </div>
          <div>
            <div className="text-base font-extrabold tracking-tight text-[var(--text-primary)]">
              NihonNote
            </div>
            <div className="text-xs text-[var(--text-muted)]">Buku Saku N5 &amp; N4</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Navigasi utama">
          {NAV_ITEMS.map(({ to, label, icon: Icon, exact }) => (
            <NavLink
              key={to}
              to={to}
              end={exact}
              className={({ isActive }) =>
                `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                  isActive
                    ? 'bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                }`
              }
            >
              <span className="flex items-center gap-3">
                <Icon className="h-[18px] w-[18px]" />
                {label}
              </span>
              {to === '/quiz' && wrongCount > 0 && (
                <span className="rounded-full bg-[var(--accent-beni)] px-2 py-0.5 text-[11px] font-bold text-white">
                  {wrongCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-[var(--border)] p-4 space-y-2">
          {!online && (
            <div className="flex items-center gap-2 rounded-xl bg-[var(--accent-ochre-soft)] px-3 py-2 text-xs font-semibold text-[var(--accent-ochre)]">
              <WifiOff className="h-3.5 w-3.5" />
              Mode Offline Aktif
            </div>
          )}
          <button
            type="button"
            onClick={toggleTheme}
            className="flex w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <span>{isDark ? 'Mode Gelap' : 'Mode Terang'}</span>
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[var(--border)] bg-[var(--bg-surface)]/95 px-4 py-2.5 backdrop-blur-md md:hidden pt-safe">
        <NavLink to="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-beni)] text-white font-jp font-bold text-sm">
            日
          </div>
          <div className="leading-tight">
            <div className="text-sm font-extrabold tracking-tight">NihonNote</div>
            <div className="text-[11px] text-[var(--text-muted)]">JLPT N5 &amp; N4</div>
          </div>
        </NavLink>

        <div className="flex items-center gap-2">
          {!online && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-ochre-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-ochre)]">
              <WifiOff className="h-3 w-3" />
              Offline
            </span>
          )}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] cursor-pointer"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="md:pl-64">
        <main className="mx-auto max-w-4xl px-4 py-5 md:px-8 md:py-8 main-bottom-pad">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--bg-surface)]/95 backdrop-blur-md md:hidden pb-safe"
        aria-label="Navigasi bawah"
      >
        <div className="grid grid-cols-5 px-1 pt-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, exact }) => (
            <NavLink
              key={to}
              to={to}
              end={exact}
              className={({ isActive }) =>
                `relative flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[11px] font-semibold transition-colors ${
                  isActive ? 'text-[var(--accent-beni)]' : 'text-[var(--text-muted)]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="relative flex items-center justify-center">
                    <Icon className={`h-5 w-5 ${isActive ? 'stroke-[2.3]' : 'stroke-[1.9]'}`} />
                    {to === '/quiz' && wrongCount > 0 && (
                      <span className="absolute -right-2.5 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent-beni)] px-1 text-[9px] font-bold text-white">
                        {wrongCount > 99 ? '99+' : wrongCount}
                      </span>
                    )}
                  </span>
                  <span>{label}</span>
                  {isActive && (
                    <span className="absolute bottom-0 h-0.5 w-6 rounded-full bg-[var(--accent-beni)]" />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
};
