import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Layers,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { loadKanjiList } from '../lib/dataLoader';
import { shuffleArray } from '../lib/quizUtils';
import { useAppStore } from '../store/useAppStore';
import type {
  KanjiEntry,
  KanjiMasteryStatus,
  Level,
  MultipleChoiceQuestion,
} from '../types/content';
import { JapaneseText } from '../components/japanese/JapaneseText';
import { SpeakButton } from '../components/japanese/SpeakButton';
import { QuizRunner } from '../components/quiz/QuizRunner';
import { ErrorCard, LoadingCard } from '../components/common/StateViews';
import { Toast } from '../components/common/Toast';

type KanjiMode = 'list' | 'flashcard' | 'quiz';
type KanjiQuizKind = 'mixed' | 'kanji-to-meaning' | 'kanji-to-reading' | 'meaning-to-kanji';

function buildKanjiQuizQuestions(
  pool: KanjiEntry[],
  allSameLevel: KanjiEntry[],
  kind: KanjiQuizKind,
  count: number,
): MultipleChoiceQuestion[] {
  const chosen = shuffleArray(pool).slice(0, count);
  return chosen.map((target, idx) => {
    const qType: Exclude<KanjiQuizKind, 'mixed'> =
      kind === 'mixed'
        ? (['kanji-to-meaning', 'kanji-to-reading', 'meaning-to-kanji'][idx % 3] as Exclude<
            KanjiQuizKind,
            'mixed'
          >)
        : kind;

    const distractors = shuffleArray(
      allSameLevel.filter((k) => k.id !== target.id && k.meaning !== target.meaning),
    ).slice(0, 3);

    const readText = (k: KanjiEntry) => {
      const readings = [...k.kunyomi, ...k.onyomi].slice(0, 2).join('・');
      return readings || k.romaji;
    };

    const candidates = shuffleArray([target, ...distractors]);
    const answerIndex = candidates.findIndex((c) => c.id === target.id) as 0 | 1 | 2 | 3;

    if (qType === 'kanji-to-reading') {
      return {
        id: `kj-q-${target.id}-${Date.now()}-${idx}`,
        type: 'mcq',
        level: target.level,
        category: 'kanji',
        prompt: 'Apa cara baca (Kun/On) yang tepat untuk kanji berikut?',
        promptJp: target.kanji,
        options: candidates.map(readText) as [string, string, string, string],
        answerIndex,
        explanation: `${target.kanji} berarti "${target.meaning}". Onyomi: ${target.onyomi.join('・') || '-'} | Kunyomi: ${target.kunyomi.join('・') || '-'}. Tips: ${target.mnemonic}`,
      };
    }

    if (qType === 'meaning-to-kanji') {
      return {
        id: `kj-q-${target.id}-${Date.now()}-${idx}`,
        type: 'mcq',
        level: target.level,
        category: 'kanji',
        prompt: `Manakah kanji yang berarti "${target.meaning}"?`,
        options: candidates.map((c) => c.kanji) as [string, string, string, string],
        answerIndex,
        explanation: `Kanji ${target.kanji} (${target.romaji}) berarti "${target.meaning}". Contoh: ${target.jukugo[0]?.word ?? target.kanji} (${target.jukugo[0]?.meaning ?? target.meaning}).`,
      };
    }

    return {
      id: `kj-q-${target.id}-${Date.now()}-${idx}`,
      type: 'mcq',
      level: target.level,
      category: 'kanji',
      prompt: 'Apa arti kanji berikut dalam Bahasa Indonesia?',
      promptJp: target.kanji,
      options: candidates.map((c) => c.meaning) as [string, string, string, string],
      answerIndex,
      explanation: `${target.kanji} (${target.romaji}) berarti "${target.meaning}". Mnemonik: ${target.mnemonic}`,
    };
  });
}

const STATUS_BADGE: Record<KanjiMasteryStatus, { label: string; dot: string; soft: string; text: string }> = {
  belum: { label: 'Belum', dot: 'bg-[var(--border-strong)]', soft: 'bg-[var(--bg-subtle)]', text: 'text-[var(--text-secondary)]' },
  ragu: { label: 'Ragu', dot: 'bg-[var(--accent-ochre)]', soft: 'bg-[var(--accent-ochre-soft)]', text: 'text-[var(--accent-ochre)]' },
  hafal: { label: 'Hafal', dot: 'bg-[var(--accent-matcha)]', soft: 'bg-[var(--accent-matcha-soft)]', text: 'text-[var(--accent-matcha)]' },
};

export const KanjiPage: React.FC = () => {
  const { state, setKanjiStatus } = useAppStore();
  const [searchParams] = useSearchParams();

  const initialMode = (searchParams.get('mode') as KanjiMode | null) ?? 'list';
  const [mode, setMode] = useState<KanjiMode>(
    ['list', 'flashcard', 'quiz'].includes(initialMode) ? initialMode : 'list',
  );
  const [level, setLevel] = useState<Level>('N5');
  const [kanjiList, setKanjiList] = useState<KanjiEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // List filters
  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [category, setCategory] = useState('Semua');
  const [statusFilter, setStatusFilter] = useState<'semua' | KanjiMasteryStatus>('semua');
  const [selected, setSelected] = useState<KanjiEntry | null>(null);

  // Flashcard state
  const [flashPoolType, setFlashPoolType] = useState<'semua' | 'belum-ragu'>(
    searchParams.get('pool') === 'belum-ragu' ? 'belum-ragu' : 'semua',
  );
  const [flashIdx, setFlashIdx] = useState(0);
  const [flashFlipped, setFlashFlipped] = useState(false);

  // Quiz setup state
  const [quizPoolType, setQuizPoolType] = useState<'semua' | 'belum-ragu'>('semua');
  const [quizKind, setQuizKind] = useState<KanjiQuizKind>('mixed');
  const [quizCount, setQuizCount] = useState<10 | 20>(10);
  const [activeQuiz, setActiveQuiz] = useState<MultipleChoiceQuestion[] | null>(null);

  const loadLevel = (lvl: Level) => {
    setLoading(true);
    setError(null);
    loadKanjiList(lvl)
      .then((data) => {
        setKanjiList(data);
        setCategory('Semua');
        setFlashIdx(0);
        setFlashFlipped(false);
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadLevel(level);
  }, [level]);

  // Auto-open modal if navigated from Home search with ?q=漢字
  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam && kanjiList.length > 0) {
      const exact = kanjiList.find((k) => k.kanji === qParam);
      if (exact) setSelected(exact);
    }
  }, [searchParams, kanjiList]);

  const categories = useMemo(
    () => ['Semua', ...Array.from(new Set(kanjiList.map((k) => k.category)))],
    [kanjiList],
  );

  const getStatus = (id: string): KanjiMasteryStatus => state.progress.kanjiStatus[id] ?? 'belum';

  const filteredList = useMemo(() => {
    const q = query.trim().toLowerCase();
    return kanjiList.filter((k) => {
      if (category !== 'Semua' && k.category !== category) return false;
      const st = getStatus(k.id);
      if (statusFilter !== 'semua' && st !== statusFilter) return false;
      if (!q) return true;
      return (
        k.kanji.includes(q) ||
        k.meaning.toLowerCase().includes(q) ||
        k.romaji.toLowerCase().includes(q) ||
        `bab ${k.lessonNumber}`.includes(q) ||
        k.onyomi.some((o) => o.toLowerCase().includes(q)) ||
        k.kunyomi.some((ku) => ku.toLowerCase().includes(q))
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kanjiList, category, statusFilter, query, state.progress.kanjiStatus]);

  const flashPool = useMemo(() => {
    if (flashPoolType === 'belum-ragu') {
      return kanjiList.filter((k) => getStatus(k.id) !== 'hafal');
    }
    return kanjiList;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kanjiList, flashPoolType, state.progress.kanjiStatus]);

  const counts = useMemo(() => {
    let hafal = 0;
    let ragu = 0;
    for (const k of kanjiList) {
      const st = getStatus(k.id);
      if (st === 'hafal') hafal += 1;
      else if (st === 'ragu') ragu += 1;
    }
    return { hafal, ragu, belum: Math.max(0, kanjiList.length - hafal - ragu) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kanjiList, state.progress.kanjiStatus]);

  const startKanjiQuiz = () => {
    const pool =
      quizPoolType === 'belum-ragu'
        ? kanjiList.filter((k) => getStatus(k.id) !== 'hafal')
        : kanjiList;
    if (pool.length === 0) {
      setToast('Semua kanji di level ini sudah Hafal! Ubah filter ke Semua.');
      return;
    }
    setActiveQuiz(buildKanjiQuizQuestions(pool, kanjiList, quizKind, quizCount));
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
          Modul Kanji
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Katalog lengkap kanji N5 &amp; N4 beserta cara baca, mnemonik, jukugo, flashcard, dan quiz.
        </p>
      </div>

      {/* Mode Switch */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
        {(
          [
            { id: 'list', label: 'Daftar Kanji' },
            { id: 'flashcard', label: 'Flashcard' },
            { id: 'quiz', label: 'Quiz Kanji' },
          ] as const
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              setMode(m.id);
              setActiveQuiz(null);
            }}
            className={`min-h-10 rounded-xl px-2 text-xs font-bold transition-colors cursor-pointer ${
              mode === m.id
                ? 'bg-[var(--bg-surface)] text-[var(--accent-beni)] shadow-sm'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Level Switch + Mastery Counters */}
      {!activeQuiz && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-1">
            {(['N5', 'N4'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevel(lvl)}
                className={`min-h-9 rounded-lg px-4 text-xs font-bold cursor-pointer ${
                  level === lvl
                    ? lvl === 'N5'
                      ? 'bg-[var(--accent-beni)] text-white'
                      : 'bg-[var(--accent-indigo)] text-white'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold">
            <span className="rounded-lg bg-[var(--accent-matcha-soft)] px-2.5 py-1 text-[var(--accent-matcha)]">
              Hafal {counts.hafal}
            </span>
            <span className="rounded-lg bg-[var(--accent-ochre-soft)] px-2.5 py-1 text-[var(--accent-ochre)]">
              Ragu {counts.ragu}
            </span>
            <span className="rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1 text-[var(--text-secondary)]">
              Belum {counts.belum}
            </span>
          </div>
        </div>
      )}

      {loading && <LoadingCard label={`Memuat kanji ${level}...`} />}
      {error && <ErrorCard message={error} onRetry={() => loadLevel(level)} />}

      {/* LIST MODE */}
      {!loading && !error && mode === 'list' && (
        <div className="space-y-3.5">
          <div className="paper-card flex items-center gap-2 rounded-xl px-3.5 py-2">
            <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari kanji, arti, on/kun, romaji, atau bab..."
              className="w-full bg-transparent text-sm focus:outline-none placeholder:text-[var(--text-muted)]"
            />
          </div>

          {/* Status Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(['semua', 'belum', 'ragu', 'hafal'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`min-h-8 whitespace-nowrap rounded-full border px-3 text-xs font-semibold capitalize cursor-pointer ${
                  statusFilter === st
                    ? 'border-[var(--accent-beni)] bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
                    : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {/* Category Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`min-h-8 whitespace-nowrap rounded-full border px-3 text-xs font-medium cursor-pointer ${
                  category === cat
                    ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)] font-semibold'
                    : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <p className="text-xs text-[var(--text-muted)]">
            Menampilkan <strong className="text-[var(--text-primary)]">{filteredList.length}</strong>{' '}
            dari {kanjiList.length} kanji {level}
          </p>

          <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
            {filteredList.map((k) => {
              const st = getStatus(k.id);
              return (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setSelected(k)}
                  className="paper-card relative flex flex-col items-center justify-center rounded-2xl p-2.5 text-center transition-colors hover:border-[var(--accent-beni)] cursor-pointer min-h-22"
                >
                  <span
                    className={`absolute right-2 top-2 h-2 w-2 rounded-full ${STATUS_BADGE[st].dot}`}
                    aria-label={STATUS_BADGE[st].label}
                  />
                  <span className="font-jp text-3xl font-bold text-[var(--text-primary)]">
                    {k.kanji}
                  </span>
                  <span className="mt-1 line-clamp-1 w-full text-[11px] font-medium text-[var(--text-secondary)]">
                    {k.meaning}
                  </span>
                </button>
              );
            })}
          </div>

          {filteredList.length === 0 && (
            <div className="paper-card rounded-2xl p-8 text-center text-sm text-[var(--text-secondary)]">
              Tidak ada kanji yang cocok dengan filter saat ini.
            </div>
          )}
        </div>
      )}

      {/* FLASHCARD MODE */}
      {!loading && !error && mode === 'flashcard' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5">
              {(
                [
                  { id: 'semua', label: 'Semua' },
                  { id: 'belum-ragu', label: 'Belum & Ragu' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setFlashPoolType(p.id);
                    setFlashIdx(0);
                    setFlashFlipped(false);
                  }}
                  className={`min-h-8 rounded-lg px-3 text-xs font-semibold cursor-pointer ${
                    flashPoolType === p.id
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-muted)]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setFlashIdx(0);
                setFlashFlipped(false);
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-beni)] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
          </div>

          {flashPool.length === 0 ? (
            <div className="paper-card rounded-2xl p-8 text-center space-y-2">
              <Sparkles className="mx-auto h-8 w-8 text-[var(--accent-matcha)]" />
              <p className="text-sm font-bold text-[var(--text-primary)]">
                Semua kanji {level} sudah Hafal!
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Pindah ke filter &ldquo;Semua&rdquo; untuk mengulang atau naik ke level N4.
              </p>
            </div>
          ) : (
            (() => {
              const safeIdx = Math.min(flashIdx, flashPool.length - 1);
              const k = flashPool[safeIdx];
              const st = getStatus(k.id);
              const setAndAdvance = (nextStatus: KanjiMasteryStatus) => {
                setKanjiStatus(k.id, nextStatus);
                setFlashFlipped(false);
                setFlashIdx((prev) => (prev + 1 < flashPool.length ? prev + 1 : 0));
              };
              return (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5" /> Kartu {safeIdx + 1} / {flashPool.length}
                    </span>
                    <span className={`rounded-md px-2 py-0.5 ${STATUS_BADGE[st].soft} ${STATUS_BADGE[st].text}`}>
                      {STATUS_BADGE[st].label}
                    </span>
                  </div>

                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setFlashFlipped((f) => !f)}
                    onKeyDown={(e) => {
                      if (e.key === ' ' || e.key === 'Enter') {
                        e.preventDefault();
                        setFlashFlipped((f) => !f);
                      }
                    }}
                    className="paper-card flex min-h-80 flex-col items-center justify-center rounded-3xl p-6 text-center cursor-pointer select-none"
                  >
                    <div className="text-xs font-semibold text-[var(--text-muted)] mb-2">
                      {k.category} · {k.strokes} goresan
                    </div>
                    <div className="font-jp text-7xl font-bold text-[var(--text-primary)] leading-none">
                      {k.kanji}
                    </div>

                    {!flashFlipped ? (
                      <p className="mt-8 text-xs font-semibold text-[var(--text-muted)]">
                        Ketuk kartu untuk melihat bacaan, arti &amp; mnemonik
                      </p>
                    ) : (
                      <div className="mt-5 w-full space-y-3 border-t border-[var(--border)] pt-4 text-left">
                        <div className="text-center">
                          <div className="text-2xl font-extrabold text-[var(--accent-beni)]">
                            {k.meaning}
                          </div>
                          <div className="mt-1 flex flex-wrap justify-center gap-3 text-xs font-jp">
                            <span>
                              <strong className="font-sans text-[var(--text-muted)]">On:</strong>{' '}
                              {k.onyomi.join('・') || '-'}
                            </span>
                            <span>
                              <strong className="font-sans text-[var(--text-muted)]">Kun:</strong>{' '}
                              {k.kunyomi.join('・') || '-'}
                            </span>
                          </div>
                        </div>

                        <p className="rounded-xl bg-[var(--accent-ochre-soft)] p-2.5 text-xs text-[var(--text-primary)]">
                          <strong>Tips hafal:</strong> {k.mnemonic}
                        </p>

                        <div className="space-y-1.5">
                          {k.jukugo.slice(0, 2).map((j, i) => (
                            <div
                              key={i}
                              className="flex items-center justify-between rounded-xl bg-[var(--bg-subtle)] px-3 py-2 text-xs"
                            >
                              <div>
                                <span className="font-jp text-sm font-bold text-[var(--text-primary)]">
                                  {j.word}
                                </span>
                                <span className="ml-2 font-jp text-[var(--text-muted)]">
                                  {j.reading}
                                </span>
                                <span className="ml-2 text-[var(--text-secondary)]">
                                  — {j.meaning}
                                </span>
                              </div>
                              <SpeakButton
                                text={j.word}
                                className="h-7 w-7 min-h-7 min-w-7 rounded-lg"
                                onNotice={setToast}
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Thumb-reachable status buttons */}
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setAndAdvance('belum')}
                      className="min-h-12 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-xs font-bold text-[var(--text-secondary)] cursor-pointer"
                    >
                      Belum
                    </button>
                    <button
                      type="button"
                      onClick={() => setAndAdvance('ragu')}
                      className="min-h-12 rounded-xl border border-[var(--accent-ochre)] bg-[var(--accent-ochre-soft)] text-xs font-bold text-[var(--accent-ochre)] cursor-pointer"
                    >
                      Ragu
                    </button>
                    <button
                      type="button"
                      onClick={() => setAndAdvance('hafal')}
                      className="min-h-12 rounded-xl bg-[var(--accent-matcha)] text-xs font-bold text-white cursor-pointer"
                    >
                      Hafal ✓
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        setFlashIdx((i) => Math.max(0, i - 1));
                        setFlashFlipped(false);
                      }}
                      disabled={safeIdx === 0}
                      className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" /> Sebelumnya
                    </button>
                    <SpeakButton text={k.jukugo[0]?.word ?? k.kanji} size="md" label="Dengar" onNotice={setToast} />
                    <button
                      type="button"
                      onClick={() => {
                        setFlashIdx((i) => Math.min(flashPool.length - 1, i + 1));
                        setFlashFlipped(false);
                      }}
                      disabled={safeIdx >= flashPool.length - 1}
                      className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                    >
                      Lewati <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })()
          )}
        </div>
      )}

      {/* QUIZ MODE */}
      {!loading && !error && mode === 'quiz' && !activeQuiz && (
        <div className="paper-card rounded-2xl p-5 space-y-5">
          <div className="space-y-1">
            <h2 className="text-lg font-extrabold text-[var(--text-primary)]">
              Konfigurasi Quiz Kanji {level}
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Soal dibuat otomatis dari katalog {kanjiList.length} kanji {level} (4 pilihan ganda).
            </p>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-[var(--text-secondary)]">Sumber Kanji</label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'semua', label: `Semua (${kanjiList.length})` },
                  { id: 'belum-ragu', label: `Belum & Ragu (${counts.belum + counts.ragu})` },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setQuizPoolType(opt.id)}
                  className={`min-h-11 rounded-xl border text-xs font-bold cursor-pointer ${
                    quizPoolType === opt.id
                      ? 'border-[var(--accent-beni)] bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
                      : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-[var(--text-secondary)]">Tipe Soal</label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'mixed', label: 'Campuran' },
                  { id: 'kanji-to-meaning', label: 'Kanji → Arti' },
                  { id: 'kanji-to-reading', label: 'Kanji → Bacaan' },
                  { id: 'meaning-to-kanji', label: 'Arti → Kanji' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setQuizKind(t.id)}
                  className={`min-h-11 rounded-xl border text-xs font-bold cursor-pointer ${
                    quizKind === t.id
                      ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                      : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-[var(--text-secondary)]">Jumlah Soal</label>
            <div className="grid grid-cols-2 gap-2">
              {([10, 20] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setQuizCount(n)}
                  className={`min-h-11 rounded-xl border text-xs font-bold cursor-pointer ${
                    quizCount === n
                      ? 'border-[var(--accent-beni)] bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
                      : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {n} Soal
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={startKanjiQuiz}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-beni)] px-4 text-sm font-bold text-white hover:bg-[var(--accent-beni-hover)] cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" /> Mulai Quiz Kanji
          </button>
        </div>
      )}

      {mode === 'quiz' && activeQuiz && (
        <QuizRunner
          title={`Quiz Kanji ${level}`}
          kind="kanji"
          level={level}
          questions={activeQuiz}
          mode="instant"
          hidePromptFurigana
          onExit={() => setActiveQuiz(null)}
          onNotice={setToast}
          footerAction={{
            label: 'Main Lagi',
            onClick: startKanjiQuiz,
          }}
        />
      )}

      {/* Kanji Detail Modal / Bottom Sheet */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 backdrop-blur-[2px]"
          onClick={() => setSelected(null)}
        >
          <div
            className="paper-card max-h-[88dvh] w-full sm:max-w-lg overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
            style={{ boxShadow: 'var(--shadow-float)' }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-4">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] font-jp text-5xl font-bold text-[var(--text-primary)]">
                  {selected.kanji}
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-[var(--accent-beni-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent-beni)]">
                      {selected.level}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">
                      {selected.strokes} goresan · {selected.category}
                    </span>
                  </div>
                  <h2 className="text-xl font-extrabold text-[var(--text-primary)]">
                    {selected.meaning}
                  </h2>
                  <Link
                    to={`/materi/bab-${String(selected.lessonNumber).padStart(2, '0')}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-indigo)] hover:underline"
                  >
                    <BookOpen className="h-3.5 w-3.5" /> Terkait Bab {selected.lessonNumber}
                  </Link>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-xl p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                aria-label="Tutup detail kanji"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Status Selector */}
            <div className="grid grid-cols-3 gap-2">
              {(['belum', 'ragu', 'hafal'] as const).map((st) => {
                const active = getStatus(selected.id) === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setKanjiStatus(selected.id, st)}
                    className={`min-h-10 rounded-xl border text-xs font-bold capitalize cursor-pointer ${
                      active
                        ? st === 'hafal'
                          ? 'border-[var(--accent-matcha)] bg-[var(--accent-matcha)] text-white'
                          : st === 'ragu'
                            ? 'border-[var(--accent-ochre)] bg-[var(--accent-ochre-soft)] text-[var(--accent-ochre)]'
                            : 'border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--text-primary)]'
                        : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {st}
                  </button>
                );
              })}
            </div>

            {/* Readings */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[var(--bg-subtle)] p-3">
                <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                  Onyomi (音読み)
                </div>
                <div className="mt-1 font-jp text-sm font-bold text-[var(--text-primary)]">
                  {selected.onyomi.length > 0 ? selected.onyomi.join('・') : '—'}
                </div>
              </div>
              <div className="rounded-xl bg-[var(--bg-subtle)] p-3">
                <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                  Kunyomi (訓読み)
                </div>
                <div className="mt-1 font-jp text-sm font-bold text-[var(--text-primary)]">
                  {selected.kunyomi.length > 0 ? selected.kunyomi.join('・') : '—'}
                </div>
              </div>
            </div>

            {/* Mnemonic */}
            <div className="rounded-xl bg-[var(--accent-ochre-soft)] p-3.5 text-xs leading-relaxed text-[var(--text-primary)]">
              <strong className="font-bold text-[var(--accent-ochre)]">Tips Ingat (Mnemonik): </strong>
              {selected.mnemonic}
            </div>

            {/* Jukugo */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-muted)]">
                Kosakata Gabungan (Jukugo)
              </h3>
              <div className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
                {selected.jukugo.map((j, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 px-3 py-2.5">
                    <div>
                      <div className="flex items-baseline gap-2">
                        <span className="font-jp text-base font-bold text-[var(--text-primary)]">
                          {j.word}
                        </span>
                        <span className="font-jp text-xs text-[var(--text-muted)]">
                          {j.reading}
                        </span>
                      </div>
                      <div className="text-xs text-[var(--text-secondary)]">
                        {j.meaning} <span className="text-[var(--text-muted)]">({j.romaji})</span>
                      </div>
                    </div>
                    <SpeakButton text={j.word} onNotice={setToast} />
                  </div>
                ))}
              </div>
            </div>

            {/* Example Sentence */}
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-page)] p-3.5 space-y-1">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-medium leading-relaxed text-[var(--text-primary)]">
                  <JapaneseText text={selected.example.jp} />
                </p>
                <SpeakButton text={selected.example.jp} onNotice={setToast} />
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">{selected.example.romaji}</p>
              <p className="text-xs text-[var(--text-secondary)]">{selected.example.meaning}</p>
            </div>
          </div>
        </div>
      )}

      <Toast message={toast} onClose={() => setToast(null)} />
    </div>
  );
};
