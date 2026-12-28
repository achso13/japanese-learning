import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Layers,
  RotateCcw,
  Search,
  Zap,
} from 'lucide-react';
import { loadAllKanji, loadLessonIndex } from '../lib/dataLoader';
import { useAppStore } from '../store/useAppStore';
import type { KanjiEntry, LessonIndexItem } from '../types/content';
import { JapaneseText } from '../components/japanese/JapaneseText';
import { LoadingCard } from '../components/common/StateViews';
import { MochiNeko } from '../components/cute/MochiNeko';
import { AnimatedProgressBar } from '../components/motion/AnimatedPrimitives';
import { BOUNCY_SPRING } from '../lib/motionPresets';

function getGreeting(): string {
  const h = new Date().getHours();
  if (h >= 4 && h < 11) return 'おはようございます';
  if (h >= 11 && h < 18) return 'こんにちは';
  return 'こんばんは';
}

export const HomePage: React.FC = () => {
  const { state } = useAppStore();
  const navigate = useNavigate();
  const [lessons, setLessons] = useState<LessonIndexItem[]>([]);
  const [kanjiList, setKanjiList] = useState<KanjiEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([loadLessonIndex(), loadAllKanji()])
      .then(([idx, kj]) => {
        if (!active) return;
        setLessons(idx);
        setKanjiList(kj);
      })
      .catch(() => {
        // Keep graceful empty home UI if offline before cache
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const stats = useMemo(() => {
    const n5Lessons = lessons.filter((l) => l.level === 'N5');
    const n4Lessons = lessons.filter((l) => l.level === 'N4');
    const completedSet = new Set(state.progress.completedLessons);

    const n5Done = n5Lessons.filter((l) => completedSet.has(l.id)).length;
    const n4Done = n4Lessons.filter((l) => completedSet.has(l.id)).length;

    const n5Kanji = kanjiList.filter((k) => k.level === 'N5');
    const n4Kanji = kanjiList.filter((k) => k.level === 'N4');

    const n5KanjiHafal = n5Kanji.filter((k) => state.progress.kanjiStatus[k.id] === 'hafal').length;
    const n4KanjiHafal = n4Kanji.filter((k) => state.progress.kanjiStatus[k.id] === 'hafal').length;

    const wrongCount = Object.keys(state.progress.wrongQuestions).length;
    const raguBelumKanji = kanjiList.filter(
      (k) => (state.progress.kanjiStatus[k.id] ?? 'belum') !== 'hafal',
    ).length;

    return {
      n5Done,
      n5Total: n5Lessons.length || 25,
      n4Done,
      n4Total: n4Lessons.length || 25,
      n5KanjiHafal,
      n5KanjiTotal: n5Kanji.length || 103,
      n4KanjiHafal,
      n4KanjiTotal: n4Kanji.length || 184,
      wrongCount,
      raguBelumKanji,
    };
  }, [lessons, kanjiList, state.progress]);

  const continueLesson = useMemo(() => {
    const last = state.progress.lastVisitedLesson;
    if (last) {
      const found = lessons.find((l) => l.id === last.id);
      if (found) return { lesson: found, tab: last.tab };
    }
    const first = lessons[0];
    return first ? { lesson: first, tab: 'kosakata' as const } : null;
  }, [lessons, state.progress.lastVisitedLesson]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return null;

    const matchedLessons = lessons
      .filter(
        (l) =>
          l.title.toLowerCase().includes(q) ||
          l.titleJp.toLowerCase().includes(q) ||
          l.summary.toLowerCase().includes(q) ||
          `bab ${l.number}`.includes(q) ||
          l.grammarPoints.some((g) => g.toLowerCase().includes(q)),
      )
      .slice(0, 5);

    const matchedKanji = kanjiList
      .filter(
        (k) =>
          k.kanji.includes(q) ||
          k.meaning.toLowerCase().includes(q) ||
          k.romaji.toLowerCase().includes(q) ||
          k.onyomi.some((o) => o.includes(q)) ||
          k.kunyomi.some((ku) => ku.includes(q)),
      )
      .slice(0, 6);

    return { matchedLessons, matchedKanji };
  }, [searchQuery, lessons, kanjiList]);

  const recentHistory = state.progress.quizHistory.slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Cute Hero Card with Mochi-Neko Mascot */}
      <section className="paper-card relative overflow-hidden rounded-3xl p-5 sm:p-6">
        {/* Subtle decorative sakura blossom corner */}
        <svg
          width="88"
          height="88"
          viewBox="0 0 88 88"
          className="pointer-events-none absolute -right-4 -top-4 opacity-20"
          aria-hidden="true"
        >
          <circle cx="44" cy="20" r="14" fill="var(--accent-beni)" />
          <circle cx="67" cy="37" r="14" fill="var(--accent-beni)" />
          <circle cx="58" cy="64" r="14" fill="var(--accent-beni)" />
          <circle cx="30" cy="64" r="14" fill="var(--accent-beni)" />
          <circle cx="21" cy="37" r="14" fill="var(--accent-beni)" />
          <circle cx="44" cy="44" r="9" fill="var(--accent-ochre)" />
        </svg>

        <div className="relative flex items-center justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <p className="inline-block rounded-full bg-[var(--accent-beni-soft)] px-3 py-0.5 text-xs font-semibold text-[var(--accent-beni)]">
              <JapaneseText text={getGreeting()} />
            </p>
            <h1 className="text-2xl font-black tracking-tight text-[var(--text-primary)] md:text-3xl leading-tight">
              Buku Saku JLPT N5 &amp; N4
            </h1>
            <p className="text-sm font-medium text-[var(--text-secondary)]">
              Teman belajar santai di perjalanan bareng Mochi-Neko — siap offline kapan saja!
            </p>
          </div>
          <MochiNeko mood="wave" size={88} className="hidden sm:block" />
          <MochiNeko mood="wave" size={72} className="sm:hidden" />
        </div>
      </section>

      {/* Inline Quick Search */}
      <section className="relative">
        <div className="paper-card flex items-center gap-2.5 rounded-2xl px-4 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-[var(--accent-beni)]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari bab, tata bahasa, atau kanji..."
            aria-label="Pencarian cepat materi dan kanji"
            className="w-full bg-transparent text-sm font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              Hapus
            </button>
          )}
        </div>

        <AnimatePresence>
          {searchResults && (
            <motion.div
              initial={{ opacity: 0, y: -6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={BOUNCY_SPRING}
              className="paper-card mt-2 rounded-2xl p-3 space-y-3"
            >
              {searchResults.matchedLessons.length === 0 &&
              searchResults.matchedKanji.length === 0 ? (
                <p className="py-2 text-center text-xs font-medium text-[var(--text-muted)]">
                  Tidak ada hasil untuk &ldquo;{searchQuery}&rdquo;.
                </p>
              ) : (
                <>
                  {searchResults.matchedLessons.length > 0 && (
                    <div className="space-y-1">
                      <div className="px-2 text-[11px] font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
                        Materi Bab
                      </div>
                      {searchResults.matchedLessons.map((l) => (
                        <Link
                          key={l.id}
                          to={`/materi/${l.id}`}
                          className="flex items-center justify-between rounded-xl px-2.5 py-2 hover:bg-[var(--bg-subtle)]"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm font-bold text-[var(--text-primary)]">
                              Bab {l.number}: {l.title}
                            </div>
                            <div className="truncate text-xs text-[var(--text-muted)]">
                              {l.level} · {l.grammarPoints.slice(0, 2).join(' · ')}
                            </div>
                          </div>
                          <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                        </Link>
                      ))}
                    </div>
                  )}

                  {searchResults.matchedKanji.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="px-2 text-[11px] font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
                        Kanji
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                        {searchResults.matchedKanji.map((k) => (
                          <button
                            key={k.id}
                            type="button"
                            onClick={() => navigate(`/kanji?q=${encodeURIComponent(k.kanji)}`)}
                            className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-left hover:border-[var(--accent-beni)] cursor-pointer"
                          >
                            <span className="font-jp text-xl font-normal text-[var(--text-primary)]">
                              {k.kanji}
                            </span>
                            <div className="min-w-0">
                              <div className="truncate text-xs font-bold text-[var(--text-primary)]">
                                {k.meaning}
                              </div>
                              <div className="text-[11px] text-[var(--text-muted)]">
                                {k.level} · {k.romaji.split(',')[0]}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {loading ? (
        <LoadingCard label="Menyiapkan buku belajar..." />
      ) : (
        <>
          {/* Continue Reading Card */}
          {continueLesson && (
            <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.985 }} transition={BOUNCY_SPRING}>
              <Link
                to={`/materi/${continueLesson.lesson.id}?tab=${continueLesson.tab}`}
                className="paper-card group flex items-center justify-between gap-4 rounded-3xl p-5 transition-colors hover:border-[var(--accent-beni)]"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[var(--accent-beni-soft)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--accent-beni)]">
                      {state.progress.lastVisitedLesson ? 'Lanjutkan Belajar' : 'Mulai Dari Sini'}
                    </span>
                    <span className="text-xs font-bold text-[var(--text-muted)]">
                      {continueLesson.lesson.level} · Bab {continueLesson.lesson.number}
                    </span>
                  </div>
                  <h2 className="truncate text-lg font-black text-[var(--text-primary)]">
                    {continueLesson.lesson.title}
                  </h2>
                  <p className="truncate text-xs font-medium text-[var(--text-secondary)]">
                    <JapaneseText text={continueLesson.lesson.titleJp} /> ·{' '}
                    {continueLesson.lesson.vocabCount} kosakata · ±
                    {continueLesson.lesson.estimatedMinutes} menit
                  </p>
                </div>
                <div className="btn-squishy-primary flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-transform group-hover:translate-x-0.5">
                  <ArrowRight className="h-5 w-5" />
                </div>
              </Link>
            </motion.div>
          )}

          {/* Dual Level Progress Cards */}
          <section className="space-y-2.5">
            <h2 className="text-sm font-extrabold text-[var(--text-secondary)]">
              Progres Kurikulum (50 Bab)
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  {
                    level: 'N5',
                    range: 'Bab 1–25',
                    done: stats.n5Done,
                    total: stats.n5Total,
                    kHafal: stats.n5KanjiHafal,
                    kTotal: stats.n5KanjiTotal,
                    accent: 'var(--accent-beni)',
                    bar: 'var(--btn-primary-bg)',
                    soft: 'var(--accent-beni-soft)',
                  },
                  {
                    level: 'N4',
                    range: 'Bab 26–50',
                    done: stats.n4Done,
                    total: stats.n4Total,
                    kHafal: stats.n4KanjiHafal,
                    kTotal: stats.n4KanjiTotal,
                    accent: 'var(--accent-indigo)',
                    bar: 'var(--btn-indigo-bg)',
                    soft: 'var(--accent-indigo-soft)',
                  },
                ] as const
              ).map((item) => {
                const lessonPct = Math.round((item.done / item.total) * 100);
                const kanjiPct = Math.round((item.kHafal / item.kTotal) * 100);
                return (
                  <motion.div
                    key={item.level}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    transition={BOUNCY_SPRING}
                  >
                    <Link
                      to={`/materi?level=${item.level}`}
                      className="paper-card block rounded-3xl p-4 space-y-3 transition-colors hover:border-[var(--border-strong)]"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="rounded-xl px-2.5 py-1 text-xs font-black"
                            style={{ backgroundColor: item.soft, color: item.accent }}
                          >
                            JLPT {item.level}
                          </span>
                          <span className="text-xs font-semibold text-[var(--text-muted)]">
                            {item.range}
                          </span>
                        </div>
                        <span className="text-xs font-black text-[var(--text-secondary)]">
                          {lessonPct}%
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        <div>
                          <div className="mb-1 flex justify-between text-xs">
                            <span className="font-semibold text-[var(--text-secondary)]">Materi Bab</span>
                            <span className="font-extrabold tabular-nums text-[var(--text-primary)]">
                              {item.done}/{item.total}
                            </span>
                          </div>
                          <AnimatedProgressBar percent={lessonPct} color={item.bar} />
                        </div>

                        <div>
                          <div className="mb-1 flex justify-between text-xs">
                            <span className="font-semibold text-[var(--text-secondary)]">Kanji Hafal</span>
                            <span className="font-extrabold tabular-nums text-[var(--text-primary)]">
                              {item.kHafal}/{item.kTotal}
                            </span>
                          </div>
                          <AnimatedProgressBar percent={kanjiPct} color="var(--btn-matcha-bg)" />
                        </div>
                      </div>
                    </Link>
                  </motion.div>
                );
              })}
            </div>
          </section>

          {/* Commuter Quick Actions */}
          <section className="space-y-2.5">
            <h2 className="text-sm font-extrabold text-[var(--text-secondary)]">
              Aksi Cepat Transum
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-3">
              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} transition={BOUNCY_SPRING}>
                <Link
                  to="/quiz?tab=wrong"
                  className={`paper-card flex items-center gap-3 rounded-3xl p-4 transition-colors ${
                    stats.wrongCount > 0
                      ? 'border-[var(--accent-beni)] bg-[var(--accent-beni-soft)]/50'
                      : 'hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                      stats.wrongCount > 0
                        ? 'bg-[var(--btn-primary-bg)] text-white shadow-sm'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <RotateCcw className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-[var(--text-primary)]">
                      Ulangi Soal Salah
                    </div>
                    <div className="text-xs font-medium text-[var(--text-secondary)]">
                      {stats.wrongCount > 0 ? `${stats.wrongCount} soal menunggu` : 'Belum ada soal salah'}
                    </div>
                  </div>
                </Link>
              </motion.div>

              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} transition={BOUNCY_SPRING}>
                <Link
                  to="/kanji?mode=flashcard&pool=belum-ragu"
                  className="paper-card flex items-center gap-3 rounded-3xl p-4 transition-colors hover:border-[var(--border-strong)]"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]">
                    <Layers className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-[var(--text-primary)]">
                      Flashcard Kanji
                    </div>
                    <div className="text-xs font-medium text-[var(--text-secondary)]">
                      {stats.raguBelumKanji} belum/ragu
                    </div>
                  </div>
                </Link>
              </motion.div>

              <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} transition={BOUNCY_SPRING}>
                <Link
                  to="/quiz?tab=level&quick=10"
                  className="paper-card flex items-center gap-3 rounded-3xl p-4 transition-colors hover:border-[var(--border-strong)]"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-matcha-soft)] text-[var(--accent-matcha)]">
                    <Zap className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-[var(--text-primary)]">
                      Quick Drill 10
                    </div>
                    <div className="text-xs font-medium text-[var(--text-secondary)]">
                      Latihan cepat N5/N4
                    </div>
                  </div>
                </Link>
              </motion.div>
            </div>
          </section>

          {/* Recent Quiz History */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-[var(--text-secondary)]">
                Riwayat Latihan Terakhir
              </h2>
              <Link
                to="/quiz"
                className="text-xs font-extrabold text-[var(--accent-beni)] hover:underline"
              >
                Buka Quiz
              </Link>
            </div>
            {recentHistory.length === 0 ? (
              <div className="paper-card flex items-center gap-3 rounded-3xl p-4 text-sm font-medium text-[var(--text-secondary)]">
                <BookOpen className="h-5 w-5 shrink-0 text-[var(--accent-beni)]" />
                <span>
                  Belum ada riwayat quiz. Selesaikan bab pertamamu atau coba Quick Drill 10 soal!
                </span>
              </div>
            ) : (
              <div className="paper-card divide-y divide-[var(--border)] rounded-3xl">
                {recentHistory.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 px-4 py-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      {item.passed !== false ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--accent-matcha)]" />
                      ) : (
                        <ClipboardList className="h-5 w-5 shrink-0 text-[var(--accent-beni)]" />
                      )}
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-[var(--text-primary)]">
                          {item.label}
                        </div>
                        <div className="text-xs font-medium text-[var(--text-muted)]">
                          {new Date(item.timestamp).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                          })}{' '}
                          · {item.score}/{item.total} benar
                        </div>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-xl px-2.5 py-1 text-xs font-black tabular-nums ${
                        item.percent >= 60
                          ? 'bg-[var(--accent-matcha-soft)] text-[var(--accent-matcha)]'
                          : 'bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
                      }`}
                    >
                      {item.percent}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};
