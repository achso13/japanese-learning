import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Layers,
  Play,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { loadKanjiList } from '../lib/dataLoader';
import { filterKanjiByPool, shuffleArray, type KanjiPoolFilter } from '../lib/quizUtils';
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
import { MochiNeko } from '../components/cute/MochiNeko';
import { SlidingTabs } from '../components/motion/SlidingTabs';
import { FlipCard3D } from '../components/motion/FlipCard3D';
import { SparkleBurst } from '../components/motion/SparkleBurst';
import { SHEET_SPRING, staggerDelay } from '../lib/motionPresets';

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
  const [flashDir, setFlashDir] = useState(1);
  const [flashFlipped, setFlashFlipped] = useState(false);

  // Sparkle burst keys
  const [modalSparkle, setModalSparkle] = useState(0);
  const [flashSparkle, setFlashSparkle] = useState(0);

  // Quiz setup state
  const [quizPoolType, setQuizPoolType] = useState<KanjiPoolFilter>('semua');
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

  const quizPool = useMemo(
    () => filterKanjiByPool(kanjiList, state.progress.kanjiStatus, quizPoolType),
    [kanjiList, state.progress.kanjiStatus, quizPoolType],
  );

  const startKanjiQuiz = () => {
    if (quizPool.length === 0) {
      if (quizPoolType === 'hafal') {
        setToast(`Belum ada kanji ${level} berstatus Hafal. Tandai dulu di Daftar Kanji atau Flashcard.`);
      } else if (quizPoolType === 'belum-ragu') {
        setToast('Semua kanji di level ini sudah Hafal! Ubah filter ke Semua atau Hafal Saja.');
      } else {
        setToast('Tidak ada kanji yang tersedia untuk filter ini.');
      }
      return;
    }
    setActiveQuiz(buildKanjiQuizQuestions(quizPool, kanjiList, quizKind, quizCount));
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-black tracking-tight text-[var(--text-primary)]">
          Modul Kanji
        </h1>
        <p className="text-sm font-medium text-[var(--text-secondary)]">
          Katalog kanji N5 &amp; N4 beserta cara baca, mnemonik, jukugo, flashcard 3D, dan quiz.
        </p>
      </div>

      {/* Mode Switch */}
      <SlidingTabs
        layoutId="kanji-mode-tab"
        value={mode}
        onChange={(m) => {
          setMode(m);
          setActiveQuiz(null);
        }}
        tabs={[
          { id: 'list', label: 'Daftar Kanji' },
          { id: 'flashcard', label: 'Flashcard 3D' },
          { id: 'quiz', label: 'Quiz Kanji' },
        ]}
      />

      {/* Level Switch + Mastery Counters */}
      {!activeQuiz && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-2xl border-[1.5px] border-[var(--border)] bg-[var(--bg-surface)] p-1">
            {(['N5', 'N4'] as const).map((lvl) => (
              <motion.button
                key={lvl}
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => setLevel(lvl)}
                className={`min-h-9 rounded-xl px-4 text-xs font-extrabold cursor-pointer transition-colors ${
                  level === lvl
                    ? lvl === 'N5'
                      ? 'bg-[var(--btn-primary-bg)] text-white shadow-sm'
                      : 'bg-[var(--btn-indigo-bg)] text-white shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {lvl}
              </motion.button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs font-extrabold">
            <span className="rounded-xl bg-[var(--accent-matcha-soft)] px-2.5 py-1 text-[var(--accent-matcha)]">
              Hafal {counts.hafal}
            </span>
            <span className="rounded-xl bg-[var(--accent-ochre-soft)] px-2.5 py-1 text-[var(--accent-ochre)]">
              Ragu {counts.ragu}
            </span>
            <span className="rounded-xl bg-[var(--bg-subtle)] px-2.5 py-1 text-[var(--text-secondary)]">
              Belum {counts.belum}
            </span>
          </div>
        </div>
      )}

      {loading && <LoadingCard label={`Memuat kanji ${level}...`} />}
      {error && <ErrorCard message={error} onRetry={() => loadLevel(level)} />}

      <AnimatePresence mode="wait">
        {/* LIST MODE */}
        {!loading && !error && mode === 'list' && (
          <motion.div
            key={`list-${level}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="space-y-3.5"
          >
            <div className="paper-card flex items-center gap-2 rounded-2xl px-3.5 py-2">
              <Search className="h-4 w-4 shrink-0 text-[var(--accent-beni)]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari kanji, arti, bacaan, atau bab..."
                className="w-full bg-transparent text-sm font-medium focus:outline-none placeholder:text-[var(--text-muted)]"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(['semua', 'belum', 'ragu', 'hafal'] as const).map((st) => (
                <motion.button
                  key={st}
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={() => setStatusFilter(st)}
                  className={`min-h-8 whitespace-nowrap rounded-full border-[1.5px] px-3 text-xs font-bold capitalize cursor-pointer ${
                    statusFilter === st
                      ? 'border-[var(--accent-beni)] bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
                      : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {st}
                </motion.button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {categories.map((cat) => (
                <motion.button
                  key={cat}
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={() => setCategory(cat)}
                  className={`min-h-8 whitespace-nowrap rounded-full border-[1.5px] px-3 text-xs font-semibold cursor-pointer ${
                    category === cat
                      ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)] font-bold'
                      : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-muted)]'
                  }`}
                >
                  {cat}
                </motion.button>
              ))}
            </div>

            <p className="text-xs font-semibold text-[var(--text-muted)]">
              Menampilkan <strong className="text-[var(--text-primary)]">{filteredList.length}</strong>{' '}
              dari {kanjiList.length} kanji {level}
            </p>

            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
              {filteredList.map((k, idx) => {
                const st = getStatus(k.id);
                return (
                  <motion.button
                    key={k.id}
                    type="button"
                    initial={{ opacity: 0, scale: 0.92 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.18, delay: staggerDelay(idx, 18, 0.015) }}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={() => setSelected(k)}
                    className="paper-card relative flex flex-col items-center justify-center rounded-2xl p-2.5 text-center transition-colors hover:border-[var(--accent-beni)] cursor-pointer min-h-22"
                  >
                    <span
                      className={`absolute right-2 top-2 h-2 w-2 rounded-full ${STATUS_BADGE[st].dot}`}
                      aria-label={STATUS_BADGE[st].label}
                    />
                    <span className="font-jp text-3xl font-normal text-[var(--text-primary)]">
                      {k.kanji}
                    </span>
                    <span className="mt-1 line-clamp-1 w-full text-[11px] font-semibold text-[var(--text-secondary)]">
                      {k.meaning}
                    </span>
                  </motion.button>
                );
              })}
            </div>

            {filteredList.length === 0 && (
              <div className="paper-card rounded-3xl p-8 text-center space-y-2">
                <MochiNeko mood="study" size={84} className="mx-auto" />
                <p className="text-sm font-bold text-[var(--text-secondary)]">
                  Tidak ada kanji yang cocok dengan filter saat ini.
                </p>
              </div>
            )}
          </motion.div>
        )}

        {/* FLASHCARD 3D MODE */}
        {!loading && !error && mode === 'flashcard' && (
          <motion.div
            key={`flash-${level}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="space-y-4"
          >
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
                    className={`min-h-8 rounded-lg px-3 text-xs font-bold cursor-pointer ${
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
                  setFlashDir(-1);
                  setFlashIdx(0);
                  setFlashFlipped(false);
                }}
                className="inline-flex items-center gap-1 text-xs font-extrabold text-[var(--accent-beni)] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
            </div>

            {flashPool.length === 0 ? (
              <div className="paper-card rounded-3xl p-8 text-center space-y-2">
                <MochiNeko mood="sleepy" size={96} className="mx-auto" />
                <p className="text-base font-black text-[var(--text-primary)]">
                  Hebat! Semua kanji {level} sudah Hafal!
                </p>
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  Pindah ke filter &ldquo;Semua&rdquo; untuk mengulang atau lanjut ke level N4.
                </p>
              </div>
            ) : (
              (() => {
                const safeIdx = Math.min(flashIdx, flashPool.length - 1);
                const k = flashPool[safeIdx];
                const st = getStatus(k.id);
                const setAndAdvance = (nextStatus: KanjiMasteryStatus) => {
                  if (nextStatus === 'hafal') setFlashSparkle((s) => s + 1);
                  setKanjiStatus(k.id, nextStatus);
                  setFlashDir(1);
                  setFlashFlipped(false);
                  setFlashIdx((prev) => (prev + 1 < flashPool.length ? prev + 1 : 0));
                };
                return (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-xs font-bold text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1.5">
                        <Layers className="h-3.5 w-3.5" /> Kartu {safeIdx + 1} / {flashPool.length}
                      </span>
                      <span className={`rounded-xl px-2.5 py-0.5 ${STATUS_BADGE[st].soft} ${STATUS_BADGE[st].text}`}>
                        {STATUS_BADGE[st].label}
                      </span>
                    </div>

                    <FlipCard3D
                      cardKey={k.id}
                      direction={flashDir}
                      flipped={flashFlipped}
                      onFlip={() => setFlashFlipped((f) => !f)}
                      front={
                        <div className="space-y-4 py-4">
                          <div className="text-xs font-bold text-[var(--text-muted)]">
                            {k.category} · {k.strokes} goresan
                          </div>
                          <div className="font-jp text-7xl font-normal text-[var(--text-primary)] leading-none">
                            {k.kanji}
                          </div>
                          <p className="pt-4 text-xs font-bold text-[var(--text-muted)]">
                            Ketuk kartu untuk balik 3D
                          </p>
                        </div>
                      }
                      back={
                        <div className="w-full space-y-3 text-left">
                          <div className="text-center">
                            <div className="text-2xl font-black text-[var(--accent-beni)]">
                              {k.meaning}
                            </div>
                            <div className="mt-1 flex flex-wrap justify-center gap-3 text-xs font-jp font-normal">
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

                          <p className="rounded-2xl bg-[var(--accent-ochre-soft)] p-2.5 text-xs font-medium text-[var(--text-primary)]">
                            <strong>Tips hafal:</strong> <JapaneseText text={k.mnemonic} />
                          </p>

                          <div className="space-y-1.5">
                            {k.jukugo.slice(0, 2).map((j, i) => (
                              <div
                                key={i}
                                className="flex items-center justify-between rounded-xl bg-[var(--bg-subtle)] px-3 py-2 text-xs"
                              >
                                <div>
                                  <span className="font-jp text-sm font-normal text-[var(--text-primary)]">
                                    {j.word}
                                  </span>
                                  <span className="ml-2 font-jp text-[var(--text-muted)]">
                                    {j.reading}
                                  </span>
                                  <span className="ml-2 font-medium text-[var(--text-secondary)]">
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
                      }
                    />

                    <div className="grid grid-cols-3 gap-2">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.92 }}
                        onClick={() => setAndAdvance('belum')}
                        className="btn-squishy-soft min-h-12 rounded-2xl text-xs font-extrabold text-[var(--text-secondary)] cursor-pointer"
                      >
                        Belum
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.92 }}
                        onClick={() => setAndAdvance('ragu')}
                        className="min-h-12 rounded-2xl border-[1.5px] border-[var(--accent-ochre)] bg-[var(--accent-ochre-soft)] text-xs font-extrabold text-[var(--accent-ochre)] cursor-pointer"
                      >
                        Ragu
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.92 }}
                        onClick={() => setAndAdvance('hafal')}
                        className="btn-squishy-matcha relative min-h-12 rounded-2xl text-xs font-extrabold cursor-pointer"
                      >
                        Hafal ✓
                        <SparkleBurst triggerKey={flashSparkle} />
                      </motion.button>
                    </div>

                    <div className="flex items-center justify-between">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.92 }}
                        onClick={() => {
                          setFlashDir(-1);
                          setFlashIdx((i) => Math.max(0, i - 1));
                          setFlashFlipped(false);
                        }}
                        disabled={safeIdx === 0}
                        className="btn-squishy-soft inline-flex min-h-11 items-center gap-1 rounded-2xl px-3 text-xs font-bold disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronLeft className="h-4 w-4" /> Sebelumnya
                      </motion.button>
                      <SpeakButton text={k.jukugo[0]?.word ?? k.kanji} size="md" label="Dengar" onNotice={setToast} />
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.92 }}
                        onClick={() => {
                          setFlashDir(1);
                          setFlashIdx((i) => Math.min(flashPool.length - 1, i + 1));
                          setFlashFlipped(false);
                        }}
                        disabled={safeIdx >= flashPool.length - 1}
                        className="btn-squishy-soft inline-flex min-h-11 items-center gap-1 rounded-2xl px-3 text-xs font-bold disabled:opacity-40 cursor-pointer"
                      >
                        Lewati <ChevronRight className="h-4 w-4" />
                      </motion.button>
                    </div>
                  </div>
                );
              })()
            )}
          </motion.div>
        )}

        {/* QUIZ SETUP */}
        {!loading && !error && mode === 'quiz' && !activeQuiz && (
          <motion.div
            key={`quiz-setup-${level}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="paper-card rounded-3xl p-5 space-y-5"
          >
            <div className="space-y-1">
              <h2 className="text-lg font-black text-[var(--text-primary)]">
                Konfigurasi Quiz Kanji {level}
              </h2>
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                Soal dibuat otomatis dari katalog {kanjiList.length} kanji {level} (4 pilihan ganda).
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-extrabold text-[var(--text-secondary)]">Sumber Kanji</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {(
                  [
                    { id: 'semua', label: `Semua (${kanjiList.length})`, span: '' },
                    { id: 'hafal', label: `Hafal Saja (${counts.hafal})`, span: '' },
                    {
                      id: 'belum-ragu',
                      label: `Belum & Ragu (${counts.belum + counts.ragu})`,
                      span: 'col-span-2 sm:col-span-1',
                    },
                  ] as const
                ).map((opt) => (
                  <motion.button
                    key={opt.id}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => setQuizPoolType(opt.id)}
                    className={`min-h-11 rounded-2xl border-[1.5px] px-2 text-xs font-extrabold cursor-pointer ${opt.span} ${
                      quizPoolType === opt.id
                        ? 'border-[var(--accent-beni)] bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
                        : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {opt.label}
                  </motion.button>
                ))}
              </div>
              {quizPool.length === 0 && quizPoolType === 'hafal' ? (
                <p className="text-[11px] font-semibold text-[var(--accent-ochre)]">
                  Belum ada kanji {level} yang ditandai Hafal. Tandai dulu di Daftar Kanji atau Flashcard.
                </p>
              ) : quizPool.length === 0 && quizPoolType === 'belum-ragu' ? (
                <p className="text-[11px] font-semibold text-[var(--accent-matcha)]">
                  Semua kanji {level} sudah Hafal! Pilih &ldquo;Hafal Saja&rdquo; atau &ldquo;Semua&rdquo; untuk mengulang.
                </p>
              ) : quizPool.length > 0 && quizPool.length < quizCount ? (
                <p className="text-[11px] font-semibold text-[var(--text-muted)]">
                  Tersedia {quizPool.length} kanji sesuai filter — quiz akan berisi {quizPool.length} soal.
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <label className="text-xs font-extrabold text-[var(--text-secondary)]">Tipe Soal</label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'mixed', label: 'Campuran' },
                    { id: 'kanji-to-meaning', label: 'Kanji → Arti' },
                    { id: 'kanji-to-reading', label: 'Kanji → Bacaan' },
                    { id: 'meaning-to-kanji', label: 'Arti → Kanji' },
                  ] as const
                ).map((t) => (
                  <motion.button
                    key={t.id}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => setQuizKind(t.id)}
                    className={`min-h-11 rounded-2xl border-[1.5px] text-xs font-extrabold cursor-pointer ${
                      quizKind === t.id
                        ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                        : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {t.label}
                  </motion.button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-extrabold text-[var(--text-secondary)]">Jumlah Soal</label>
              <div className="grid grid-cols-2 gap-2">
                {([10, 20] as const).map((n) => (
                  <motion.button
                    key={n}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => setQuizCount(n)}
                    className={`min-h-11 rounded-2xl border-[1.5px] text-xs font-extrabold cursor-pointer ${
                      quizCount === n
                        ? 'border-[var(--accent-beni)] bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
                        : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {n} Soal
                  </motion.button>
                ))}
              </div>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={startKanjiQuiz}
              className="btn-squishy-primary inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-4 text-sm font-extrabold cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" /> Mulai Quiz Kanji
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>

      {mode === 'quiz' && activeQuiz && (
        <QuizRunner
          title={
            quizPoolType === 'hafal'
              ? `Quiz Kanji ${level} (Hafal)`
              : quizPoolType === 'belum-ragu'
                ? `Quiz Kanji ${level} (Belum & Ragu)`
                : `Quiz Kanji ${level}`
          }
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

      {/* Animated Kanji Detail Modal / Bottom Sheet */}
      <AnimatePresence>
        {selected && (
          <motion.div
            key="kanji-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4 backdrop-blur-[3px]"
            onClick={() => setSelected(null)}
          >
            <motion.div
              key={selected.id}
              initial={{ y: 80, opacity: 0, scale: 0.96 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 80, opacity: 0, scale: 0.96 }}
              transition={SHEET_SPRING}
              className="paper-card max-h-[88dvh] w-full sm:max-w-lg overflow-y-auto rounded-t-3xl sm:rounded-3xl p-5 space-y-4"
              onClick={(e) => e.stopPropagation()}
              style={{ boxShadow: 'var(--shadow-float)' }}
            >
              <div className="mx-auto mb-1 h-1.5 w-12 rounded-full bg-[var(--border-strong)] sm:hidden" />
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-4">
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-[1.5px] border-[var(--border-strong)] bg-[var(--accent-beni-soft)]/50 font-jp text-5xl font-normal text-[var(--text-primary)]">
                    {selected.kanji}
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="rounded-lg bg-[var(--accent-beni-soft)] px-2 py-0.5 text-[11px] font-extrabold text-[var(--accent-beni)]">
                        {selected.level}
                      </span>
                      <span className="text-xs font-semibold text-[var(--text-muted)]">
                        {selected.strokes} goresan · {selected.category}
                      </span>
                    </div>
                    <h2 className="text-xl font-black text-[var(--text-primary)]">
                      {selected.meaning}
                    </h2>
                    <Link
                      to={`/materi/bab-${String(selected.lessonNumber).padStart(2, '0')}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent-indigo)] hover:underline"
                    >
                      <BookOpen className="h-3.5 w-3.5" /> Terkait Bab {selected.lessonNumber}
                    </Link>
                  </div>
                </div>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.85 }}
                  onClick={() => setSelected(null)}
                  className="rounded-xl p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  aria-label="Tutup detail kanji"
                >
                  <X className="h-5 w-5" />
                </motion.button>
              </div>

              {/* Status Selector */}
              <div className="grid grid-cols-3 gap-2">
                {(['belum', 'ragu', 'hafal'] as const).map((st) => {
                  const active = getStatus(selected.id) === st;
                  return (
                    <motion.button
                      key={st}
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      onClick={() => {
                        setKanjiStatus(selected.id, st);
                        if (st === 'hafal') setModalSparkle((s) => s + 1);
                      }}
                      className={`relative min-h-10 rounded-2xl text-xs font-extrabold capitalize cursor-pointer ${
                        active
                          ? st === 'hafal'
                            ? 'btn-squishy-matcha'
                            : st === 'ragu'
                              ? 'border-[1.5px] border-[var(--accent-ochre)] bg-[var(--accent-ochre-soft)] text-[var(--accent-ochre)]'
                              : 'border-[1.5px] border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--text-primary)]'
                          : 'border-[1.5px] border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {st}
                      {st === 'hafal' && <SparkleBurst triggerKey={modalSparkle} />}
                    </motion.button>
                  );
                })}
              </div>

              {/* Readings */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-[var(--bg-subtle)] p-3">
                  <div className="text-[10px] font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
                    Onyomi (音読み)
                  </div>
                  <div className="mt-1 font-jp text-sm font-normal text-[var(--text-primary)]">
                    {selected.onyomi.length > 0 ? selected.onyomi.join('・') : '—'}
                  </div>
                </div>
                <div className="rounded-2xl bg-[var(--bg-subtle)] p-3">
                  <div className="text-[10px] font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
                    Kunyomi (訓読み)
                  </div>
                  <div className="mt-1 font-jp text-sm font-normal text-[var(--text-primary)]">
                    {selected.kunyomi.length > 0 ? selected.kunyomi.join('・') : '—'}
                  </div>
                </div>
              </div>

              {/* Mnemonic */}
              <div className="rounded-2xl bg-[var(--accent-ochre-soft)] p-3.5 text-xs font-medium leading-relaxed text-[var(--text-primary)]">
                <strong className="font-extrabold text-[var(--accent-ochre)]">Tips Ingat (Mnemonik): </strong>
                <JapaneseText text={selected.mnemonic} />
              </div>

              {/* Jukugo */}
              <div className="space-y-2">
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
                  Kosakata Gabungan (Jukugo)
                </h3>
                <div className="divide-y divide-[var(--border)] rounded-2xl border-[1.5px] border-[var(--border)]">
                  {selected.jukugo.map((j, i) => (
                    <div key={i} className="flex items-center justify-between gap-2 px-3 py-2.5">
                      <div>
                        <div className="flex items-baseline gap-2">
                          <span className="font-jp text-base font-normal text-[var(--text-primary)]">
                            {j.word}
                          </span>
                          <span className="font-jp text-xs text-[var(--text-muted)]">
                            {j.reading}
                          </span>
                        </div>
                        <div className="text-xs font-medium text-[var(--text-secondary)]">
                          {j.meaning} <span className="text-[var(--text-muted)]">({j.romaji})</span>
                        </div>
                      </div>
                      <SpeakButton text={j.word} onNotice={setToast} />
                    </div>
                  ))}
                </div>
              </div>

              {/* Example Sentence */}
              <div className="rounded-2xl border-[1.5px] border-[var(--border)] bg-[var(--bg-page)] p-3.5 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-normal leading-relaxed text-[var(--text-primary)]">
                    <JapaneseText text={selected.example.jp} />
                  </p>
                  <SpeakButton text={selected.example.jp} onNotice={setToast} />
                </div>
                <p className="text-[11px] font-medium text-[var(--text-muted)]">{selected.example.romaji}</p>
                <p className="text-xs font-medium text-[var(--text-secondary)]">{selected.example.meaning}</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <Toast message={toast} onClose={() => setToast(null)} />
    </div>
  );
};
