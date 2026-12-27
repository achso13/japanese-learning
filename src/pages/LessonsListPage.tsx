import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { CheckCircle2, Clock, Search } from 'lucide-react';
import { loadLessonIndex } from '../lib/dataLoader';
import { useAppStore } from '../store/useAppStore';
import type { LessonIndexItem, Level } from '../types/content';
import { JapaneseText } from '../components/japanese/JapaneseText';
import { ErrorCard, LoadingCard } from '../components/common/StateViews';
import { SlidingTabs } from '../components/motion/SlidingTabs';
import { BOUNCY_SPRING, staggerDelay } from '../lib/motionPresets';

export const LessonsListPage: React.FC = () => {
  const { state } = useAppStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialLevel: Level = searchParams.get('level') === 'N4' ? 'N4' : 'N5';

  const [level, setLevel] = useState<Level>(initialLevel);
  const [statusFilter, setStatusFilter] = useState<'semua' | 'belum' | 'selesai'>('semua');
  const [query, setQuery] = useState('');
  const [lessons, setLessons] = useState<LessonIndexItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchList = () => {
    setLoading(true);
    setError(null);
    loadLessonIndex()
      .then((data) => setLessons(data))
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchList();
  }, []);

  const handleLevelChange = (next: Level) => {
    setLevel(next);
    setSearchParams({ level: next }, { replace: true });
  };

  const completedSet = useMemo(
    () => new Set(state.progress.completedLessons),
    [state.progress.completedLessons],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return lessons.filter((item) => {
      if (item.level !== level) return false;
      const done = completedSet.has(item.id);
      if (statusFilter === 'selesai' && !done) return false;
      if (statusFilter === 'belum' && done) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.titleJp.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        `bab ${item.number}`.includes(q) ||
        item.grammarPoints.some((g) => g.toLowerCase().includes(q))
      );
    });
  }, [lessons, level, statusFilter, query, completedSet]);

  const doneInLevel = lessons.filter((l) => l.level === level && completedSet.has(l.id)).length;
  const totalInLevel = lessons.filter((l) => l.level === level).length || 25;

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-black tracking-tight text-[var(--text-primary)]">
          Materi Interaktif
        </h1>
        <p className="text-sm font-medium text-[var(--text-secondary)]">
          50 bab terstruktur mengikuti alur Minna no Nihongo (Bab 1–25 N5, Bab 26–50 N4).
        </p>
      </div>

      {/* Sliding Level Switch */}
      <SlidingTabs
        layoutId="lessons-level-tab"
        value={level}
        onChange={handleLevelChange}
        tabs={[
          { id: 'N5', label: 'JLPT N5 (Bab 1–25)' },
          { id: 'N4', label: 'JLPT N4 (Bab 26–50)' },
        ]}
      />

      {/* Search + Status Filter */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="paper-card flex flex-1 items-center gap-2 rounded-2xl px-3.5 py-2">
          <Search className="h-4 w-4 shrink-0 text-[var(--accent-beni)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari judul bab atau pola tata bahasa..."
            className="w-full bg-transparent text-sm font-medium focus:outline-none placeholder:text-[var(--text-muted)]"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'semua', label: 'Semua' },
              { id: 'belum', label: 'Belum' },
              { id: 'selesai', label: 'Selesai' },
            ] as const
          ).map((f) => (
            <motion.button
              key={f.id}
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={() => setStatusFilter(f.id)}
              className={`min-h-9 whitespace-nowrap rounded-full border-[1.5px] px-3.5 text-xs font-bold cursor-pointer ${
                statusFilter === f.id
                  ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                  : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              {f.label}
            </motion.button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
        <span>
          Menampilkan <strong className="text-[var(--text-primary)]">{filtered.length}</strong> bab
        </span>
        <span>
          Selesai: <strong className="text-[var(--accent-matcha)]">{doneInLevel}</strong>/{totalInLevel}
        </span>
      </div>

      {loading && <LoadingCard label="Memuat daftar 50 bab..." />}
      {error && <ErrorCard message={error} onRetry={fetchList} />}

      {!loading && !error && (
        <div className="grid gap-3">
          {filtered.map((item, idx) => {
            const done = completedSet.has(item.id);
            return (
              <motion.div
                key={`${level}-${item.id}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: staggerDelay(idx, 12, 0.025) }}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.985 }}
              >
                <Link
                  to={`/materi/${item.id}`}
                  className={`paper-card group flex items-start gap-3.5 rounded-3xl p-4 transition-colors hover:border-[var(--accent-beni)] ${
                    done ? 'border-[var(--accent-matcha)]/60' : ''
                  }`}
                >
                  <div
                    className={`flex h-13 w-13 shrink-0 flex-col items-center justify-center rounded-2xl font-jp leading-tight border ${
                      done
                        ? 'bg-[var(--accent-matcha-soft)] text-[var(--accent-matcha)] border-[var(--accent-matcha)]/30'
                        : item.level === 'N5'
                          ? 'bg-[var(--accent-beni-soft)] text-[var(--accent-beni)] border-[var(--accent-beni)]/25'
                          : 'bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)] border-[var(--accent-indigo)]/25'
                    }`}
                  >
                    <span className="text-[10px] font-bold opacity-85">BAB</span>
                    <span className="text-lg font-extrabold tabular-nums">
                      {String(item.number).padStart(2, '0')}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="text-base font-extrabold text-[var(--text-primary)] group-hover:text-[var(--accent-beni)] transition-colors">
                          {item.title}
                        </h2>
                        <p className="text-xs font-medium text-[var(--text-muted)]">
                          <JapaneseText text={item.titleJp} />
                        </p>
                      </div>
                      {done && (
                        <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={BOUNCY_SPRING}>
                          <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--accent-matcha)]" />
                        </motion.span>
                      )}
                    </div>

                    <p className="line-clamp-2 text-xs font-medium leading-relaxed text-[var(--text-secondary)]">
                      {item.summary}
                    </p>

                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      {item.grammarPoints.slice(0, 3).map((g, i) => (
                        <span
                          key={i}
                          className="rounded-lg bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]"
                        >
                          <JapaneseText text={g} />
                        </span>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 pt-1 text-[11px] font-semibold text-[var(--text-muted)]">
                      <span className="whitespace-nowrap">{item.vocabCount} kosakata</span>
                      <span aria-hidden="true">•</span>
                      <span className="whitespace-nowrap">{item.quizCount} soal quiz</span>
                      <span aria-hidden="true">•</span>
                      <span className="inline-flex items-center gap-1 whitespace-nowrap">
                        <Clock className="h-3 w-3" /> ±{item.estimatedMinutes} mnt
                      </span>
                    </div>
                  </div>
                </Link>
              </motion.div>
            );
          })}

          {filtered.length === 0 && (
            <div className="paper-card rounded-3xl p-8 text-center text-sm font-semibold text-[var(--text-secondary)]">
              Tidak ada bab yang cocok dengan filter atau kata kunci pencarian.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
