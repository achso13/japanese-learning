import React, { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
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
import { MochiNeko } from '../cute/MochiNeko';
import { BOUNCY_SPRING } from '../../lib/motionPresets';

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

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname]);

  const toggleTheme = () => {
    updateSettings({ theme: isDark ? 'light' : 'dark' });
  };

  return (
    <div className="min-h-dvh text-[var(--text-primary)]">
      {/* Desktop Sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-64 md:flex-col border-r-[1.5px] border-[var(--border)] bg-[var(--bg-surface)]/95 backdrop-blur-md">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-[var(--border)]">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-beni-soft)] border border-[var(--border-strong)] shadow-sm">
            <MochiNeko mood="wave" size={38} staticPose />
          </div>
          <div>
            <div className="text-base font-black tracking-tight text-[var(--text-primary)]">
              NihonNote
            </div>
            <div className="text-xs font-semibold text-[var(--text-muted)]">
              Buku Saku N5 &amp; N4
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1.5 p-3" aria-label="Navigasi utama">
          {NAV_ITEMS.map(({ to, label, icon: Icon, exact }) => (
            <NavLink
              key={to}
              to={to}
              end={exact}
              className={({ isActive }) =>
                `relative z-0 flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-bold transition-colors ${
                  isActive
                    ? 'text-[var(--accent-beni)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={BOUNCY_SPRING}
                      className="absolute inset-0 -z-10 rounded-2xl bg-[var(--accent-beni-soft)] border border-[var(--border-strong)]/60"
                    />
                  )}
                  <motion.span
                    className="flex items-center gap-3"
                    whileTap={{ scale: 0.94 }}
                  >
                    <motion.span
                      animate={isActive ? { scale: [1, 1.2, 1], rotate: [0, -8, 6, 0] } : { scale: 1, rotate: 0 }}
                      transition={{ duration: 0.35 }}
                      className="inline-flex"
                    >
                      <Icon className="h-[19px] w-[19px]" />
                    </motion.span>
                    {label}
                  </motion.span>
                  <AnimatePresence>
                    {to === '/quiz' && wrongCount > 0 && (
                      <motion.span
                        key={wrongCount}
                        initial={{ scale: 0.4, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.4, opacity: 0 }}
                        transition={BOUNCY_SPRING}
                        className="rounded-full bg-[var(--btn-primary-bg)] px-2 py-0.5 text-[11px] font-extrabold text-white shadow-sm"
                      >
                        {wrongCount}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-[var(--border)] p-4 space-y-2">
          {!online && (
            <div className="flex items-center gap-2 rounded-2xl bg-[var(--accent-ochre-soft)] px-3 py-2 text-xs font-bold text-[var(--accent-ochre)]">
              <WifiOff className="h-3.5 w-3.5" />
              Mode Offline Aktif
            </div>
          )}
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={toggleTheme}
            className="btn-squishy-soft flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <span>{isDark ? 'Cozy Dark Mode' : 'Mode Terang'}</span>
            <motion.span
              key={isDark ? 'moon' : 'sun'}
              initial={{ rotate: -60, scale: 0.6, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              transition={BOUNCY_SPRING}
              className="inline-flex"
            >
              {isDark ? <Sun className="h-4 w-4 text-[var(--accent-ochre)]" /> : <Moon className="h-4 w-4 text-[var(--accent-indigo)]" />}
            </motion.span>
          </motion.button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="sticky top-0 z-30 flex min-h-[calc(3.5rem+env(safe-area-inset-top))] items-center justify-between border-b-[1.5px] border-[var(--border)] bg-[var(--bg-surface)]/95 px-4 pb-2 backdrop-blur-md md:hidden pt-safe">
        <NavLink to="/" className="flex items-center gap-2.5">
          <motion.div
            whileTap={{ scale: 0.9, rotate: -6 }}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-beni-soft)] border border-[var(--border-strong)]"
          >
            <MochiNeko mood="wave" size={32} staticPose />
          </motion.div>
          <div className="leading-tight">
            <div className="text-sm font-black tracking-tight">NihonNote</div>
            <div className="text-[11px] font-semibold text-[var(--text-muted)]">JLPT N5 &amp; N4</div>
          </div>
        </NavLink>

        <div className="flex items-center gap-2">
          {!online && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-ochre-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--accent-ochre)]">
              <WifiOff className="h-3 w-3" />
              Offline
            </span>
          )}
          <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            onClick={toggleTheme}
            aria-label={isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
            className="btn-squishy-soft flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] cursor-pointer"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={isDark ? 'sun' : 'moon'}
                initial={{ rotate: -45, scale: 0.5, opacity: 0 }}
                animate={{ rotate: 0, scale: 1, opacity: 1 }}
                exit={{ rotate: 45, scale: 0.5, opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="inline-flex"
              >
                {isDark ? (
                  <Sun className="h-4 w-4 text-[var(--accent-ochre)]" />
                ) : (
                  <Moon className="h-4 w-4 text-[var(--accent-indigo)]" />
                )}
              </motion.span>
            </AnimatePresence>
          </motion.button>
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
        className="fixed inset-x-0 bottom-0 z-30 border-t-[1.5px] border-[var(--border)] bg-[var(--bg-surface)]/95 backdrop-blur-md md:hidden pb-safe"
        aria-label="Navigasi bawah"
      >
        <div className="grid grid-cols-5 px-1.5 pt-1.5 pb-0.5">
          {NAV_ITEMS.map(({ to, label, icon: Icon, exact }) => (
            <NavLink
              key={to}
              to={to}
              end={exact}
              className={({ isActive }) =>
                `relative z-0 flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1 text-[11px] font-bold transition-colors ${
                  isActive ? 'text-[var(--accent-beni)]' : 'text-[var(--text-muted)]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="mobile-nav-pill"
                      transition={BOUNCY_SPRING}
                      className="absolute inset-x-1 inset-y-0.5 -z-10 rounded-2xl bg-[var(--accent-beni-soft)]"
                    />
                  )}
                  <motion.span
                    className="relative flex items-center justify-center"
                    whileTap={{ scale: 0.85 }}
                    animate={isActive ? { y: -1, scale: 1.08 } : { y: 0, scale: 1 }}
                    transition={BOUNCY_SPRING}
                  >
                    <Icon className={`h-5 w-5 ${isActive ? 'stroke-[2.4]' : 'stroke-[2]'}`} />
                    <AnimatePresence>
                      {to === '/quiz' && wrongCount > 0 && (
                        <motion.span
                          key={wrongCount}
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          exit={{ scale: 0 }}
                          transition={BOUNCY_SPRING}
                          className="absolute -right-2.5 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--btn-primary-bg)] px-1 text-[9px] font-extrabold text-white shadow-sm"
                        >
                          {wrongCount > 99 ? '99+' : wrongCount}
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </motion.span>
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
};
