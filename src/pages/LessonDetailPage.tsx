import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Layers,
  MessageSquare,
  Play,
  RotateCcw,
  Square,
  XCircle,
} from 'lucide-react';
import { loadLesson } from '../lib/dataLoader';
import { speakSequence, stopSpeaking } from '../lib/tts';
import { useAppStore } from '../store/useAppStore';
import type { Lesson, LessonTab } from '../types/content';
import { JapaneseText } from '../components/japanese/JapaneseText';
import { MeaningText } from '../components/japanese/MeaningText';
import { SpeakButton } from '../components/japanese/SpeakButton';
import { ReadingControlsBar } from '../components/japanese/ReadingControlsBar';
import { QuizRunner } from '../components/quiz/QuizRunner';
import { ErrorCard, LoadingCard } from '../components/common/StateViews';
import { Toast } from '../components/common/Toast';
import { SlidingTabs } from '../components/motion/SlidingTabs';
import { FlipCard3D } from '../components/motion/FlipCard3D';
import { SparkleBurst } from '../components/motion/SparkleBurst';
import { staggerDelay } from '../lib/motionPresets';

const TABS: Array<{ id: LessonTab; label: string }> = [
  { id: 'kosakata', label: 'Kosakata' },
  { id: 'tata-bahasa', label: 'Tata Bahasa' },
  { id: 'dialog', label: 'Dialog' },
  { id: 'quiz', label: 'Quiz Bab' },
];

export const LessonDetailPage: React.FC = () => {
  const { lessonId = 'bab-01' } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { state, toggleLessonComplete, setLastVisited, toggleVocabMastered, markLessonComplete } =
    useAppStore();

  const initialTabParam = searchParams.get('tab') as LessonTab | null;
  const validInitialTab: LessonTab =
    initialTabParam && TABS.some((t) => t.id === initialTabParam) ? initialTabParam : 'kosakata';

  const [tab, setTab] = useState<LessonTab>(validInitialTab);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Vocab flashcard state
  const [vocabFlashMode, setVocabFlashMode] = useState(false);
  const [flashIdx, setFlashIdx] = useState(0);
  const [flashDir, setFlashDir] = useState(1);
  const [flashFlipped, setFlashFlipped] = useState(false);

  // Sparkle trigger keys
  const [completeSparkle, setCompleteSparkle] = useState(0);
  const [vocabSparkleMap, setVocabSparkleMap] = useState<Record<string, number>>({});

  // Mini-check answers state
  const [miniAnswers, setMiniAnswers] = useState<Record<string, number>>({});

  // Dialogue sequence playback
  const [playingLineIdx, setPlayingLineIdx] = useState<number | null>(null);
  const seqCancelRef = useRef<(() => void) | null>(null);

  const loadData = () => {
    setLoading(true);
    setError(null);
    loadLesson(lessonId)
      .then((data) => {
        setLesson(data);
        setVocabFlashMode(false);
        setFlashIdx(0);
        setFlashFlipped(false);
        setMiniAnswers({});
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
    return () => {
      seqCancelRef.current?.();
      stopSpeaking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId]);

  useEffect(() => {
    if (lesson) {
      setLastVisited(lesson.id, tab);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson?.id, tab]);

  useEffect(() => {
    const param = searchParams.get('tab') as LessonTab | null;
    if (param && TABS.some((t) => t.id === param) && param !== tab) {
      setTab(param);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const switchTab = (next: LessonTab) => {
    seqCancelRef.current?.();
    setPlayingLineIdx(null);
    setTab(next);
    setSearchParams({ tab: next }, { replace: true });
  };

  const handlePlayDialogue = () => {
    if (!lesson) return;
    if (playingLineIdx !== null) {
      seqCancelRef.current?.();
      seqCancelRef.current = null;
      setPlayingLineIdx(null);
      return;
    }
    const ctrl = speakSequence(
      lesson.dialogue.lines.map((l) => l.jp),
      state.settings.ttsRate,
      {
        onLineStart: (idx) => setPlayingLineIdx(idx),
        onComplete: () => {
          setPlayingLineIdx(null);
          seqCancelRef.current = null;
        },
        onError: () => {
          setToast('Audio dialog gagal diputar. Pastikan suara Jepang aktif di perangkat.');
        },
      },
    );
    if (!ctrl.supported) {
      setToast('Browser ini belum mendukung fitur audio (SpeechSynthesis).');
      return;
    }
    seqCancelRef.current = ctrl.cancel;
  };

  const handleToggleVocab = (vocabId: string) => {
    const wasMastered = Boolean(state.progress.masteredVocab[vocabId]);
    toggleVocabMastered(vocabId);
    if (!wasMastered) {
      setVocabSparkleMap((prev) => ({ ...prev, [vocabId]: (prev[vocabId] ?? 0) + 1 }));
    }
  };

  if (loading) return <LoadingCard label="Membuka bab..." />;
  if (error || !lesson) {
    return (
      <div className="space-y-4">
        <Link
          to="/materi"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali ke Daftar Bab
        </Link>
        <ErrorCard message={error ?? 'Bab tidak ditemukan.'} onRetry={loadData} />
      </div>
    );
  }

  const isCompleted = state.progress.completedLessons.includes(lesson.id);
  const prevId = lesson.number > 1 ? `bab-${String(lesson.number - 1).padStart(2, '0')}` : null;
  const nextId = lesson.number < 50 ? `bab-${String(lesson.number + 1).padStart(2, '0')}` : null;
  const masteredCount = lesson.vocab.filter((v) => state.progress.masteredVocab[v.id]).length;

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <Link
            to={`/materi?level=${lesson.level}`}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl px-2 py-1 text-xs font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <ArrowLeft className="h-4 w-4" />
            Daftar {lesson.level}
          </Link>

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => {
              toggleLessonComplete(lesson.id);
              if (!isCompleted) setCompleteSparkle((k) => k + 1);
              setToast(isCompleted ? 'Bab ditandai belum selesai.' : 'Yatta! Bab ditandai selesai!');
            }}
            className={`relative inline-flex min-h-9 items-center gap-1.5 rounded-full border-[1.5px] px-3.5 text-xs font-extrabold transition-colors cursor-pointer ${
              isCompleted
                ? 'border-[var(--accent-matcha)] bg-[var(--accent-matcha-soft)] text-[var(--accent-matcha)]'
                : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent-matcha)]'
            }`}
          >
            {isCompleted ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" /> Selesai
              </>
            ) : (
              <>
                <Circle className="h-3.5 w-3.5" /> Tandai Selesai
              </>
            )}
            <SparkleBurst triggerKey={completeSparkle} />
          </motion.button>
        </div>

        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span
              className={`rounded-xl px-2.5 py-0.5 text-[11px] font-black ${
                lesson.level === 'N5'
                  ? 'bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
                  : 'bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
              }`}
            >
              {lesson.level} · BAB {lesson.number}
            </span>
            <span className="text-xs font-semibold text-[var(--text-muted)]">
              <JapaneseText text={lesson.titleJp} />
            </span>
          </div>
          <h1 className="text-2xl font-black tracking-tight text-[var(--text-primary)]">
            {lesson.title}
          </h1>
          <p className="text-sm font-medium text-[var(--text-secondary)]">{lesson.summary}</p>
        </div>
      </div>

      {/* Sticky Reading Controls + Sliding Tabs */}
      <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] md:top-0 z-20 -mx-4 px-4 md:mx-0 md:px-0 py-2 bg-[var(--bg-page)]/95 backdrop-blur-sm border-b border-[var(--border)] space-y-2">
        <ReadingControlsBar compact hideMeaningToggle={tab === 'quiz'} />
        <SlidingTabs
          layoutId={`lesson-tab-${lesson.id}`}
          tabs={TABS}
          value={tab}
          onChange={switchTab}
          size="sm"
        />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={`${lesson.id}-${tab}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* TAB 1: KOSAKATA */}
          {tab === 'kosakata' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[var(--text-muted)]">
                  Hafal: <strong className="text-[var(--accent-matcha)]">{masteredCount}</strong>/
                  {lesson.vocab.length} kata
                </p>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => {
                    setVocabFlashMode((v) => !v);
                    setFlashIdx(0);
                    setFlashFlipped(false);
                  }}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-extrabold cursor-pointer ${
                    vocabFlashMode
                      ? 'btn-squishy-indigo'
                      : 'btn-squishy-soft text-[var(--accent-indigo)]'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  {vocabFlashMode ? 'Tutup Flashcard' : 'Flashcard 3D Bab'}
                </motion.button>
              </div>

              {vocabFlashMode ? (
                (() => {
                  const card = lesson.vocab[flashIdx];
                  const mastered = Boolean(state.progress.masteredVocab[card.id]);
                  return (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between text-xs font-bold text-[var(--text-muted)]">
                        <span>
                          Kartu {flashIdx + 1} / {lesson.vocab.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setFlashDir(-1);
                            setFlashIdx(0);
                            setFlashFlipped(false);
                          }}
                          className="inline-flex items-center gap-1 text-[var(--accent-beni)] cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" /> Ulang
                        </button>
                      </div>

                      <FlipCard3D
                        cardKey={card.id}
                        direction={flashDir}
                        flipped={flashFlipped}
                        onFlip={() => setFlashFlipped((f) => !f)}
                        front={
                          <div className="space-y-4">
                            <span className="inline-block rounded-full bg-[var(--accent-beni-soft)] px-3 py-0.5 text-[11px] font-bold text-[var(--accent-beni)]">
                              {card.pos}
                            </span>
                            <div className="text-4xl sm:text-5xl font-normal text-[var(--text-primary)]">
                              <JapaneseText text={card.jp} />
                            </div>
                            <p className="pt-2 text-xs font-bold text-[var(--text-muted)]">
                              Ketuk kartu untuk balik 3D
                            </p>
                          </div>
                        }
                        back={
                          <div className="w-full space-y-3">
                            <span className="inline-block rounded-full bg-[var(--accent-indigo-soft)] px-3 py-0.5 text-[11px] font-bold text-[var(--accent-indigo)]">
                              {card.pos}
                            </span>
                            <p className="font-jp text-base font-normal text-[var(--text-secondary)]">
                              {card.reading}
                              <span className="ml-2 font-sans text-xs font-semibold text-[var(--text-muted)]">
                                ({card.romaji})
                              </span>
                            </p>
                            <p className="text-2xl font-black text-[var(--accent-beni)]">
                              {card.meaning}
                            </p>
                            {card.example && (
                              <div className="rounded-2xl bg-[var(--bg-subtle)] p-3 text-left text-xs space-y-0.5">
                                <p className="text-sm font-normal text-[var(--text-primary)]">
                                  <JapaneseText text={card.example.jp} />
                                </p>
                                <p className="text-[var(--text-secondary)]">{card.example.meaning}</p>
                              </div>
                            )}
                          </div>
                        }
                      />

                      <div className="flex items-center gap-2.5">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.9 }}
                          onClick={() => {
                            setFlashDir(-1);
                            setFlashIdx((i) => Math.max(0, i - 1));
                            setFlashFlipped(false);
                          }}
                          disabled={flashIdx === 0}
                          className="btn-squishy-soft flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl disabled:opacity-40 cursor-pointer"
                          aria-label="Kartu sebelumnya"
                        >
                          <ChevronLeft className="h-5 w-5" />
                        </motion.button>
                        <SpeakButton text={card.jp} size="md" label="Dengar" className="h-12" onNotice={setToast} />
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.94 }}
                          onClick={() => handleToggleVocab(card.id)}
                          className={`relative min-h-12 flex-1 rounded-2xl px-3 text-xs font-extrabold cursor-pointer ${
                            mastered
                              ? 'btn-squishy-matcha'
                              : 'btn-squishy-soft text-[var(--text-primary)]'
                          }`}
                        >
                          {mastered ? '✓ Sudah Hafal' : 'Tandai Hafal'}
                          <SparkleBurst triggerKey={vocabSparkleMap[card.id] ?? 0} />
                        </motion.button>
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.9 }}
                          onClick={() => {
                            setFlashDir(1);
                            setFlashIdx((i) => Math.min(lesson.vocab.length - 1, i + 1));
                            setFlashFlipped(false);
                          }}
                          disabled={flashIdx === lesson.vocab.length - 1}
                          className="btn-squishy-primary flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl disabled:opacity-40 cursor-pointer"
                          aria-label="Kartu berikutnya"
                        >
                          <ChevronRight className="h-5 w-5" />
                        </motion.button>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="paper-card divide-y divide-[var(--border)] rounded-3xl">
                  {lesson.vocab.map((v) => {
                    const mastered = Boolean(state.progress.masteredVocab[v.id]);
                    return (
                      <div key={v.id} className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <motion.button
                              type="button"
                              whileTap={{ scale: 0.8 }}
                              onClick={() => handleToggleVocab(v.id)}
                              aria-label={mastered ? 'Batal hafal' : 'Tandai hafal'}
                              className="relative mt-1 shrink-0 cursor-pointer"
                            >
                              {mastered ? (
                                <CheckCircle2 className="h-5 w-5 text-[var(--accent-matcha)]" />
                              ) : (
                                <Circle className="h-5 w-5 text-[var(--border-strong)]" />
                              )}
                              <SparkleBurst triggerKey={vocabSparkleMap[v.id] ?? 0} />
                            </motion.button>
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-baseline gap-x-2">
                                <span className="text-lg font-normal text-[var(--text-primary)]">
                                  <JapaneseText text={v.jp} />
                                </span>
                                <span className="rounded-lg bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                                  {v.pos}
                                </span>
                              </div>
                              {state.settings.showRomaji && (
                                <div className="text-xs font-bold text-[var(--accent-indigo)]">
                                  {v.romaji}
                                </div>
                              )}
                              <div className="text-sm font-semibold text-[var(--text-secondary)]">
                                <MeaningText text={v.meaning} itemKey={v.id} />
                              </div>
                            </div>
                          </div>
                          <SpeakButton text={v.jp} onNotice={setToast} />
                        </div>

                        {v.example && (
                          <div className="ml-7.5 rounded-2xl bg-[var(--bg-subtle)] px-3 py-2 text-xs space-y-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-normal text-[var(--text-primary)]">
                                <JapaneseText text={v.example.jp} />
                              </span>
                              <SpeakButton
                                text={v.example.jp}
                                className="h-7 w-7 min-h-7 min-w-7 rounded-lg"
                                onNotice={setToast}
                              />
                            </div>
                            {state.settings.showRomaji && (
                              <div className="text-[11px] font-medium text-[var(--text-muted)]">
                                {v.example.romaji}
                              </div>
                            )}
                            <div className="text-[var(--text-secondary)]">
                              <MeaningText text={v.example.meaning} itemKey={`${v.id}-ex`} />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: TATA BAHASA + MINI CHECK */}
          {tab === 'tata-bahasa' && (
            <div className="space-y-5">
              {lesson.grammar.map((g, idx) => (
                <motion.article
                  key={g.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, delay: staggerDelay(idx, 6, 0.04) }}
                  className="paper-card rounded-3xl p-5 space-y-3.5"
                >
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--accent-indigo)]">
                      Pola {idx + 1}
                    </span>
                    <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                      <JapaneseText text={g.title} />
                    </h2>
                    <div className="rounded-2xl border-[1.5px] border-[var(--border)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm font-semibold text-[var(--accent-beni)]">
                      <JapaneseText text={g.formula} />
                    </div>
                  </div>

                  <p className="text-sm font-medium leading-relaxed text-[var(--text-secondary)] whitespace-pre-line">
                    <JapaneseText text={g.explanation} />
                  </p>

                  {g.nuanceOrTrap && (
                    <div className="flex items-start gap-2.5 rounded-2xl bg-[var(--accent-ochre-soft)] p-3.5 text-xs font-medium leading-relaxed text-[var(--text-primary)]">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-ochre)]" />
                      <div>
                        <strong className="font-extrabold text-[var(--accent-ochre)]">Catatan Penting: </strong>
                        <JapaneseText text={g.nuanceOrTrap} />
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    <div className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
                      Contoh Kalimat
                    </div>
                    {g.examples.map((ex, exIdx) => (
                      <div
                        key={exIdx}
                        className="rounded-2xl border-[1.5px] border-[var(--border)] bg-[var(--bg-page)] p-3.5 space-y-1"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-base leading-relaxed font-normal text-[var(--text-primary)]">
                            <JapaneseText text={ex.jp} />
                          </p>
                          <SpeakButton text={ex.jp} onNotice={setToast} />
                        </div>
                        {state.settings.showRomaji && (
                          <p className="text-xs font-bold text-[var(--accent-indigo)]">{ex.romaji}</p>
                        )}
                        <p className="text-xs font-medium text-[var(--text-secondary)]">
                          <MeaningText text={ex.meaning} itemKey={`${g.id}-ex-${exIdx}`} />
                        </p>
                      </div>
                    ))}
                  </div>
                </motion.article>
              ))}

              {/* Embedded Mini-Checks */}
              {lesson.miniChecks.length > 0 && (
                <section className="space-y-3 pt-2">
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-[var(--accent-beni)]" />
                    <h2 className="text-sm font-extrabold text-[var(--text-primary)]">
                      Cek Pemahaman Cepat (Mini-Check)
                    </h2>
                  </div>
                  {lesson.miniChecks.map((mc, mcIdx) => {
                    const picked = miniAnswers[mc.id];
                    const answered = picked !== undefined;
                    const correct = picked === mc.answerIndex;
                    return (
                      <div key={mc.id} className="paper-card rounded-3xl p-4 space-y-3">
                        <p className="text-sm font-bold text-[var(--text-primary)]">
                          {mcIdx + 1}. <JapaneseText text={mc.question} />
                        </p>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {mc.options.map((opt, optIdx) => {
                            const isPicked = picked === optIdx;
                            const isRight = optIdx === mc.answerIndex;
                            let cls =
                              'border-[var(--border)] bg-[var(--bg-subtle)] hover:border-[var(--accent-indigo)]';
                            if (answered) {
                              if (isRight) {
                                cls = 'border-[var(--accent-matcha)] bg-[var(--accent-matcha-soft)]';
                              } else if (isPicked) {
                                cls = 'border-[var(--accent-beni)] bg-[var(--accent-beni-soft)]';
                              } else {
                                cls = 'border-[var(--border)] bg-[var(--bg-surface)] opacity-60';
                              }
                            }
                            return (
                              <motion.button
                                key={optIdx}
                                type="button"
                                disabled={answered}
                                whileTap={answered ? undefined : { scale: 0.96 }}
                                animate={
                                  answered && isPicked
                                    ? isRight
                                      ? { scale: [1, 1.04, 1] }
                                      : { x: [0, -6, 6, -4, 4, 0] }
                                    : {}
                                }
                                onClick={() =>
                                  setMiniAnswers((prev) => ({ ...prev, [mc.id]: optIdx }))
                                }
                                className={`flex min-h-11 items-center justify-between gap-2 rounded-2xl border-[1.5px] px-3.5 py-2 text-left text-sm font-medium cursor-pointer disabled:cursor-default ${cls}`}
                              >
                                <span>
                                  <JapaneseText text={opt} />
                                </span>
                                {answered && isRight && (
                                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--accent-matcha)]" />
                                )}
                                {answered && isPicked && !isRight && (
                                  <XCircle className="h-4 w-4 shrink-0 text-[var(--accent-beni)]" />
                                )}
                              </motion.button>
                            );
                          })}
                        </div>
                        <AnimatePresence>
                          {answered && (
                            <motion.p
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              className={`rounded-2xl p-3 text-xs font-medium leading-relaxed ${
                                correct
                                  ? 'bg-[var(--accent-matcha-soft)] text-[var(--text-primary)]'
                                  : 'bg-[var(--accent-beni-soft)] text-[var(--text-primary)]'
                              }`}
                            >
                              <strong>{correct ? 'Tepat!' : 'Belum tepat.'}</strong>{' '}
                              <JapaneseText text={mc.explanation} />
                            </motion.p>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </section>
              )}
            </div>
          )}

          {/* TAB 3: DIALOG */}
          {tab === 'dialog' && (
            <div className="space-y-4">
              <div className="paper-card rounded-3xl p-5 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-[var(--accent-indigo)]">
                      <MessageSquare className="h-3.5 w-3.5" /> Mini Dialog
                    </div>
                    <h2 className="text-lg font-black text-[var(--text-primary)]">
                      {lesson.dialogue.title}
                    </h2>
                    <p className="text-xs font-medium text-[var(--text-secondary)]">
                      {lesson.dialogue.context}
                    </p>
                  </div>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.93 }}
                    onClick={handlePlayDialogue}
                    className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-2xl px-3.5 text-xs font-extrabold cursor-pointer ${
                      playingLineIdx !== null
                        ? 'btn-squishy-primary'
                        : 'btn-squishy-indigo'
                    }`}
                  >
                    {playingLineIdx !== null ? (
                      <>
                        <Square className="h-3.5 w-3.5 fill-current" /> Stop
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5 fill-current" /> Putar Semua
                      </>
                    )}
                  </motion.button>
                </div>
              </div>

              <div className="space-y-3">
                {(() => {
                  const speakers = Array.from(new Set(lesson.dialogue.lines.map((l) => l.speaker)));
                  return lesson.dialogue.lines.map((line, i) => {
                    const isSecond = speakers.indexOf(line.speaker) % 2 === 1;
                    const isSpeaking = playingLineIdx === i;
                    return (
                      <motion.div
                        key={i}
                        initial={{ opacity: 0, x: isSecond ? 16 : -16 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.22, delay: staggerDelay(i, 8, 0.05) }}
                        className={`flex ${isSecond ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`paper-card w-[90%] sm:w-[82%] rounded-3xl p-4 space-y-1.5 transition-colors ${
                            isSpeaking
                              ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)]'
                              : isSecond
                                ? 'rounded-tr-md bg-[var(--bg-subtle)]'
                                : 'rounded-tl-md'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-[11px] font-extrabold ${
                                isSecond ? 'text-[var(--accent-indigo)]' : 'text-[var(--accent-beni)]'
                              }`}
                            >
                              {line.speaker}
                            </span>
                            <SpeakButton
                              text={line.jp}
                              className="h-7 w-7 min-h-7 min-w-7 rounded-lg"
                              onNotice={setToast}
                            />
                          </div>
                          <p className="text-base leading-relaxed font-normal text-[var(--text-primary)]">
                            <JapaneseText text={line.jp} />
                          </p>
                          {state.settings.showRomaji && (
                            <p className="text-xs font-medium text-[var(--text-muted)]">{line.romaji}</p>
                          )}
                          <p className="text-xs font-medium text-[var(--text-secondary)]">
                            <MeaningText text={line.meaning} itemKey={`${lesson.id}-dlg-${i}`} />
                          </p>
                        </div>
                      </motion.div>
                    );
                  });
                })()}
              </div>
            </div>
          )}

          {/* TAB 4: QUIZ BAB */}
          {tab === 'quiz' && (
            <QuizRunner
              key={`${lesson.id}-quiz`}
              title={`Quiz Bab ${lesson.number}: ${lesson.title}`}
              kind="lesson"
              level={lesson.level}
              lessonId={lesson.id}
              questions={lesson.quiz}
              mode="instant"
              onExit={() => switchTab('kosakata')}
              onFinish={(summary) => {
                if (summary.passed) {
                  markLessonComplete(lesson.id);
                }
              }}
              onNotice={setToast}
              footerAction={
                nextId
                  ? {
                      label: `Lanjut Bab ${lesson.number + 1}`,
                      onClick: () => navigate(`/materi/${nextId}`),
                    }
                  : undefined
              }
            />
          )}
        </motion.div>
      </AnimatePresence>

      {/* Prev / Next Bab Footer */}
      {tab !== 'quiz' && (
        <div className="flex items-center justify-between gap-3 border-t border-[var(--border)] pt-5">
          {prevId ? (
            <Link
              to={`/materi/${prevId}`}
              className="btn-squishy-soft inline-flex min-h-11 items-center gap-2 rounded-2xl px-4 text-xs font-extrabold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <ArrowLeft className="h-4 w-4" /> Bab {lesson.number - 1}
            </Link>
          ) : (
            <span />
          )}
          {nextId ? (
            <Link
              to={`/materi/${nextId}`}
              className="btn-squishy-primary inline-flex min-h-11 items-center gap-2 rounded-2xl px-4 text-xs font-extrabold"
            >
              Bab {lesson.number + 1} <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <Link
              to="/quiz"
              className="btn-squishy-matcha inline-flex min-h-11 items-center gap-2 rounded-2xl px-4 text-xs font-extrabold"
            >
              Coba Simulasi JLPT <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      )}

      <Toast message={toast} onClose={() => setToast(null)} />
    </div>
  );
};
