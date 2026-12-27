import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, Search } from 'lucide-react';
import { loadLessonIndex } from '../lib/dataLoader';
import { useAppStore } from '../store/useAppStore';
import type { LessonIndexItem, Level } from '../types/content';
import { JapaneseText } from '../components/japanese/JapaneseText';
import { ErrorCard, LoadingCard } from '../components/common/StateViews';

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
        <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
          Materi Interaktif
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          50 bab terstruktur mengikuti alur Minna no Nihongo (Bab 1–25 N5, Bab 26–50 N4).
        </p>
      </div>

      {/* Level Segmented Control */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
        {(['N5', 'N4'] as const).map((lvl) => {
          const active = level === lvl;
          return (
            <button
              key={lvl}
              type="button"
              onClick={() => handleLevelChange(lvl)}
              className={`min-h-11 rounded-xl px-4 py-2 text-sm font-bold transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--bg-surface)] text-[var(--accent-beni)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              JLPT {lvl}
              <span className="ml-1.5 text-xs font-medium opacity-75">
                ({lvl === 'N5' ? 'Bab 1–25' : 'Bab 26–50'})
              </span>
            </button>
          );
        })}
      </div>

      {/* Search + Status Filter */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="paper-card flex flex-1 items-center gap-2 rounded-xl px-3.5 py-2">
          <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari judul bab atau pola tata bahasa..."
            className="w-full bg-transparent text-sm focus:outline-none placeholder:text-[var(--text-muted)]"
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
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`min-h-9 whitespace-nowrap rounded-full border px-3.5 text-xs font-semibold cursor-pointer ${
                statusFilter === f.id
                  ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                  : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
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
          {filtered.map((item) => {
            const done = completedSet.has(item.id);
            return (
              <Link
                key={item.id}
                to={`/materi/${item.id}`}
                className={`paper-card group flex items-start gap-3.5 rounded-2xl p-4 transition-colors hover:border-[var(--accent-beni)] ${
                  done ? 'border-[var(--accent-matcha)]/40' : ''
                }`}
              >
                {/* Hanko-style chapter badge */}
                <div
                  className={`flex h-13 w-13 shrink-0 flex-col items-center justify-center rounded-xl font-jp leading-tight ${
                    done
                      ? 'bg-[var(--accent-matcha-soft)] text-[var(--accent-matcha)]'
                      : item.level === 'N5'
                        ? 'bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
                        : 'bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                  }`}
                >
                  <span className="text-[10px] font-semibold opacity-80">BAB</span>
                  <span className="text-lg font-extrabold tabular-nums">
                    {String(item.number).padStart(2, '0')}
                  </span>
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-beni)] transition-colors">
                        {item.title}
                      </h2>
                      <p className="text-xs text-[var(--text-muted)]">
                        <JapaneseText text={item.titleJp} />
                      </p>
                    </div>
                    {done && (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--accent-matcha)]" />
                    )}
                  </div>

                  <p className="line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {item.summary}
                  </p>

                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {item.grammarPoints.slice(0, 3).map((g, i) => (
                      <span
                        key={i}
                        className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]"
                      >
                        <JapaneseText text={g} />
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center gap-3 pt-1 text-[11px] font-medium text-[var(--text-muted)]">
                    <span>{item.vocabCount} kosakata</span>
                    <span>•</span>
                    <span>{item.quizCount} soal quiz</span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" /> ±{item.estimatedMinutes} mnt
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}

          {filtered.length === 0 && (
            <div className="paper-card rounded-2xl p-8 text-center text-sm text-[var(--text-secondary)]">
              Tidak ada bab yang cocok dengan filter atau kata kunci pencarian.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
