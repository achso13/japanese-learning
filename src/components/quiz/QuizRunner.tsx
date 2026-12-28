import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Grid3x3,
  Pause,
  Play,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import type {
  ActiveJlptSession,
  Level,
  QuizQuestion,
  QuizSessionKind,
} from '../../types/content';
import { isQuestionCorrect, shuffleOrderTokens } from '../../lib/quizUtils';
import { useAppStore } from '../../store/useAppStore';
import { JapaneseText } from '../japanese/JapaneseText';
import { SpeakButton } from '../japanese/SpeakButton';
import { MochiNeko } from '../cute/MochiNeko';
import { SakuraConfetti } from '../motion/SakuraConfetti';
import { SparkleBurst } from '../motion/SparkleBurst';
import { AnimatedCounter, AnimatedProgressBar } from '../motion/AnimatedPrimitives';
import { BOUNCY_SPRING, GENTLE_SPRING } from '../../lib/motionPresets';

interface QuizSummary {
  score: number;
  total: number;
  percent: number;
  passed: boolean;
  wrongItems: QuizQuestion[];
}

interface QuizRunnerProps {
  title: string;
  kind: QuizSessionKind;
  level?: Level;
  lessonId?: string;
  questions: QuizQuestion[];
  mode: 'instant' | 'exam';
  passingScorePercent?: number;
  initialExamSession?: ActiveJlptSession;
  sectionRanges?: ActiveJlptSession['sectionRanges'];
  timerEnabled?: boolean;
  initialRemainingSeconds?: number;
  resolveWrongOnCorrect?: boolean;
  hidePromptFurigana?: boolean;
  onExit: () => void;
  onFinish?: (summary: QuizSummary) => void;
  onNotice?: (msg: string) => void;
  footerAction?: { label: string; onClick: () => void };
}

function formatTimer(totalSec: number): string {
  const s = Math.max(0, totalSec);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const CATEGORY_LABELS: Record<string, string> = {
  kosakata: 'Kosakata',
  kanji: 'Kanji',
  'tata-bahasa': 'Tata Bahasa',
  bacaan: 'Dokkai',
};

export const QuizRunner: React.FC<QuizRunnerProps> = ({
  title,
  kind,
  level,
  lessonId,
  questions,
  mode,
  passingScorePercent = 60,
  initialExamSession,
  sectionRanges,
  timerEnabled = false,
  initialRemainingSeconds = 1500,
  resolveWrongOnCorrect = false,
  hidePromptFurigana = false,
  onExit,
  onFinish,
  onNotice,
  footerAction,
}) => {
  const { state, recordWrongQuestion, resolveWrongQuestion, addQuizHistory, saveActiveJlpt } =
    useAppStore();

  const [sessionId] = useState(
    () => initialExamSession?.id ?? `${kind}-${Date.now()}`,
  );

  const [shuffledTokenMap] = useState<Record<string, string[]>>(() => {
    if (initialExamSession?.shuffledTokenMap) return initialExamSession.shuffledTokenMap;
    const map: Record<string, string[]> = {};
    for (const q of questions) {
      if (q.type === 'order') {
        map[q.id] = shuffleOrderTokens(q.tokens);
      }
    }
    return map;
  });

  const [currentIndex, setCurrentIndex] = useState(initialExamSession?.currentIndex ?? 0);
  const [answers, setAnswers] = useState<Record<string, number | number[]>>(
    initialExamSession?.answers ?? {},
  );
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [showOrderTranslation, setShowOrderTranslation] = useState<Record<string, boolean>>({});
  const [showPassageTranslation, setShowPassageTranslation] = useState<Record<string, boolean>>({});
  const [finished, setFinished] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(
    initialExamSession?.remainingSeconds ?? initialRemainingSeconds,
  );
  const [timerPaused, setTimerPaused] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [resultRecorded, setResultRecorded] = useState(false);
  const [sparkleKey, setSparkleKey] = useState(0);

  const currentQuestion = questions[currentIndex];
  const finalizeRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    if (mode !== 'exam' || !timerEnabled || timerPaused || finished) return;
    if (remainingSeconds <= 0) {
      finalizeRef.current();
      return;
    }
    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode, timerEnabled, timerPaused, finished, remainingSeconds]);

  useEffect(() => {
    if (mode !== 'exam' || finished || !level) return;
    const snapshot: ActiveJlptSession = {
      id: sessionId,
      level,
      title,
      questions,
      sectionRanges: sectionRanges ?? [],
      answers,
      shuffledTokenMap,
      currentIndex,
      timerEnabled,
      remainingSeconds,
      passingScorePercent,
      savedAt: Date.now(),
    };
    saveActiveJlpt(snapshot);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex, answers, timerPaused, finished]);

  const activeSection = useMemo(() => {
    if (!sectionRanges || sectionRanges.length === 0) return null;
    return (
      sectionRanges.find(
        (sec) => currentIndex >= sec.startIndex && currentIndex <= sec.endIndex,
      ) ?? null
    );
  }, [sectionRanges, currentIndex]);

  const recordOutcome = (q: QuizQuestion, answer: number | number[] | undefined) => {
    const correct = isQuestionCorrect(q, answer, shuffledTokenMap[q.id]);
    if (!correct) {
      recordWrongQuestion(q);
    } else {
      setSparkleKey((k) => k + 1);
      if (resolveWrongOnCorrect) {
        resolveWrongQuestion(q.id);
      }
    }
    return correct;
  };

  const computeAndCommitSummary = () => {
    if (resultRecorded) return;
    let score = 0;
    const wrongItems: QuizQuestion[] = [];
    for (const q of questions) {
      const ok = isQuestionCorrect(q, answers[q.id], shuffledTokenMap[q.id]);
      if (ok) {
        score += 1;
        if (mode === 'exam' && resolveWrongOnCorrect) {
          resolveWrongQuestion(q.id);
        }
      } else {
        wrongItems.push(q);
        if (mode === 'exam') {
          recordWrongQuestion(q);
        }
      }
    }
    const total = questions.length;
    const percent = total > 0 ? Math.round((score / total) * 100) : 0;
    const passed = percent >= passingScorePercent;

    addQuizHistory({
      id: sessionId,
      kind,
      label: title,
      level,
      lessonId,
      score,
      total,
      percent,
      passed,
      timestamp: Date.now(),
    });

    if (mode === 'exam') {
      saveActiveJlpt(null);
    }

    setResultRecorded(true);
    setFinished(true);
    onFinish?.({ score, total, percent, passed, wrongItems });
  };

  finalizeRef.current = computeAndCommitSummary;

  const handleFinalizeExam = () => {
    computeAndCommitSummary();
  };

  const handleSaveAndExitExam = () => {
    if (mode === 'exam' && level && !finished) {
      saveActiveJlpt({
        id: sessionId,
        level,
        title,
        questions,
        sectionRanges: sectionRanges ?? [],
        answers,
        shuffledTokenMap,
        currentIndex,
        timerEnabled,
        remainingSeconds,
        passingScorePercent,
        savedAt: Date.now(),
      });
      onNotice?.('Sesi Simulasi JLPT disimpan. Kamu bisa melanjutkannya kapan saja!');
    }
    onExit();
  };

  const handleSelectMcq = (optionIdx: number) => {
    if (!currentQuestion || currentQuestion.type !== 'mcq') return;
    if (mode === 'instant' && revealedIds[currentQuestion.id]) return;

    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: optionIdx }));
    if (mode === 'instant') {
      setRevealedIds((prev) => ({ ...prev, [currentQuestion.id]: true }));
      recordOutcome(currentQuestion, optionIdx);
    }
  };

  const handleToggleOrderChip = (chipIdx: number) => {
    if (!currentQuestion || currentQuestion.type !== 'order') return;
    if (mode === 'instant' && revealedIds[currentQuestion.id]) return;

    const currentSel = Array.isArray(answers[currentQuestion.id])
      ? (answers[currentQuestion.id] as number[])
      : [];
    const nextSel = currentSel.includes(chipIdx)
      ? currentSel.filter((i) => i !== chipIdx)
      : [...currentSel, chipIdx];
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: nextSel }));
  };

  const handleCheckOrderInstant = () => {
    if (!currentQuestion || currentQuestion.type !== 'order') return;
    const sel = Array.isArray(answers[currentQuestion.id])
      ? (answers[currentQuestion.id] as number[])
      : [];
    if (sel.length === 0) return;
    setRevealedIds((prev) => ({ ...prev, [currentQuestion.id]: true }));
    recordOutcome(currentQuestion, sel);
  };

  const handleResetOrder = () => {
    if (!currentQuestion) return;
    if (mode === 'instant' && revealedIds[currentQuestion.id]) return;
    setAnswers((prev) => ({ ...prev, [currentQuestion.id]: [] }));
  };

  const handleNext = () => {
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex(currentIndex + 1);
    } else {
      computeAndCommitSummary();
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };

  if (questions.length === 0) {
    return (
      <div className="paper-card rounded-3xl p-6 text-center space-y-3">
        <MochiNeko mood="sleepy" size={88} className="mx-auto" />
        <p className="text-sm font-semibold text-[var(--text-secondary)]">
          Belum ada soal tersedia untuk filter yang dipilih.
        </p>
        <button
          type="button"
          onClick={onExit}
          className="btn-squishy-primary rounded-2xl px-5 py-2.5 text-sm font-extrabold cursor-pointer"
        >
          Kembali
        </button>
      </div>
    );
  }

  // Final Result & Review Screen
  if (finished) {
    const score = questions.reduce(
      (acc, q) => acc + (isQuestionCorrect(q, answers[q.id], shuffledTokenMap[q.id]) ? 1 : 0),
      0,
    );
    const total = questions.length;
    const percent = Math.round((score / total) * 100);
    const passed = percent >= passingScorePercent;

    return (
      <div className="space-y-5">
        <SakuraConfetti active={passed} />
        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={BOUNCY_SPRING}
          className="paper-card rounded-3xl p-6 text-center"
        >
          <div className="mx-auto mb-1 flex justify-center">
            <MochiNeko mood={passed ? 'cheer' : 'encourage'} size={104} />
          </div>
          <p className="text-xs font-extrabold uppercase tracking-wide text-[var(--text-muted)]">
            {title}
          </p>
          <h2 className="mt-1 text-4xl font-black text-[var(--text-primary)]">
            <AnimatedCounter value={percent} suffix="%" />
          </h2>
          <p className="mt-1 text-sm font-semibold text-[var(--text-secondary)]">
            Benar <strong className="text-[var(--text-primary)]">{score}</strong> dari{' '}
            <strong className="text-[var(--text-primary)]">{total}</strong> soal
          </p>
          <div className="mt-3 flex justify-center">
            <motion.span
              initial={{ scale: 0.7 }}
              animate={{ scale: 1 }}
              transition={BOUNCY_SPRING}
              className={`rounded-full px-4 py-1 text-xs font-extrabold ${
                passed
                  ? 'bg-[var(--accent-matcha-soft)] text-[var(--accent-matcha)]'
                  : 'bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
              }`}
            >
              {passed
                ? mode === 'exam'
                  ? 'Yatta! Lulus Simulasi (≥60%)'
                  : 'Hebat! Mochi-Neko bangga!'
                : 'Semangat! Coba lagi bareng Mochi-Neko'}
            </motion.span>
          </div>

          {sectionRanges && sectionRanges.length > 0 && (
            <div className="mt-5 grid gap-2 sm:grid-cols-3 text-left">
              {sectionRanges.map((sec) => {
                const slice = questions.slice(sec.startIndex, sec.endIndex + 1);
                const secScore = slice.reduce(
                  (a, q) =>
                    a + (isQuestionCorrect(q, answers[q.id], shuffledTokenMap[q.id]) ? 1 : 0),
                  0,
                );
                const secPct = slice.length ? Math.round((secScore / slice.length) * 100) : 0;
                return (
                  <div
                    key={sec.key}
                    className="rounded-2xl border-[1.5px] border-[var(--border)] bg-[var(--bg-subtle)] p-3"
                  >
                    <div className="text-[11px] font-bold text-[var(--text-muted)]">
                      {sec.label.split(':')[0]}
                    </div>
                    <div className="mt-1 flex items-baseline justify-between">
                      <span className="text-lg font-black text-[var(--text-primary)]">
                        {secScore}/{slice.length}
                      </span>
                      <span className="text-xs font-bold text-[var(--text-secondary)]">
                        {secPct}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onClick={onExit}
              className="btn-squishy-soft min-h-11 rounded-2xl px-5 py-2.5 text-sm font-bold text-[var(--text-primary)] cursor-pointer"
            >
              Selesai
            </button>
            {footerAction && (
              <button
                type="button"
                onClick={footerAction.onClick}
                className="btn-squishy-primary inline-flex min-h-11 items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-extrabold cursor-pointer"
              >
                {footerAction.label}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </motion.div>

        {/* Full Question-by-Question Review */}
        <div className="space-y-3">
          <h3 className="text-sm font-extrabold text-[var(--text-secondary)]">
            Pembahasan Lengkap ({total} Soal)
          </h3>
          {questions.map((q, idx) => {
            const ans = answers[q.id];
            const ok = isQuestionCorrect(q, ans, shuffledTokenMap[q.id]);
            return (
              <motion.div
                key={q.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, delay: Math.min(idx, 10) * 0.03 }}
                className="paper-card rounded-2xl p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <span className="rounded-lg bg-[var(--bg-subtle)] px-2 py-0.5 text-[var(--text-secondary)]">
                      #{idx + 1} · {CATEGORY_LABELS[q.category] ?? q.category}
                    </span>
                    {ok ? (
                      <span className="inline-flex items-center gap-1 text-[var(--accent-matcha)]">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Benar
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[var(--accent-beni)]">
                        <XCircle className="h-3.5 w-3.5" /> Salah
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-sm font-bold text-[var(--text-primary)]">
                  <JapaneseText text={q.prompt} forceHideFurigana={hidePromptFurigana} />
                </p>
                {q.type === 'mcq' && q.promptJp && (
                  <p className="text-base text-[var(--text-primary)]">
                    <JapaneseText text={q.promptJp} forceHideFurigana={hidePromptFurigana} />
                  </p>
                )}
                {q.type === 'mcq' ? (
                  <div className="text-xs space-y-1 font-semibold">
                    {!ok && typeof ans === 'number' && (
                      <p className="text-[var(--accent-beni)]">
                        Jawabanmu: <JapaneseText text={q.options[ans]} />
                      </p>
                    )}
                    <p className="text-[var(--accent-matcha)] font-bold">
                      Jawaban benar: <JapaneseText text={q.options[q.answerIndex]} />
                    </p>
                  </div>
                ) : (
                  <div className="text-xs space-y-1">
                    <p className="text-[var(--accent-matcha)] font-bold">
                      Urutan benar: <JapaneseText text={q.answerJp} />
                    </p>
                    {state.settings.showRomaji && (
                      <p className="text-[var(--text-muted)]">{q.answerRomaji}</p>
                    )}
                  </div>
                )}
                <p className="rounded-xl bg-[var(--bg-subtle)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                  <JapaneseText text={q.explanation} />
                </p>
              </motion.div>
            );
          })}
        </div>
      </div>
    );
  }

  // Active Question View
  const q = currentQuestion;
  const userAns = answers[q.id];
  const isRevealed = mode === 'instant' && Boolean(revealedIds[q.id]);
  const isCorrectNow = isRevealed
    ? isQuestionCorrect(q, userAns, shuffledTokenMap[q.id])
    : false;
  const progressPct = Math.round(((currentIndex + 1) / questions.length) * 100);
  const answeredCount = questions.filter((item) => {
    const a = answers[item.id];
    if (item.type === 'mcq') return typeof a === 'number';
    return Array.isArray(a) && a.length === item.tokens.length;
  }).length;

  return (
    <div className="space-y-4">
      {/* Top Quiz Header */}
      <div className="paper-card rounded-3xl p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <div className="text-[11px] font-extrabold leading-snug text-[var(--accent-indigo)]">
            {activeSection ? activeSection.label : title}
          </div>
          <span className="shrink-0 rounded-lg bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-secondary)]">
            {CATEGORY_LABELS[q.category] ?? q.category}
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="shrink-0 text-sm font-black text-[var(--text-primary)] whitespace-nowrap">
            Soal {currentIndex + 1}/{questions.length}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {mode === 'exam' && timerEnabled && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => setTimerPaused((p) => !p)}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border-[1.5px] px-2.5 text-xs font-extrabold tabular-nums cursor-pointer ${
                  remainingSeconds < 120
                    ? 'border-[var(--accent-beni)] bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
                    : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                }`}
                aria-label={timerPaused ? 'Lanjutkan timer' : 'Jeda timer'}
              >
                <Clock className="h-3.5 w-3.5" />
                {formatTimer(remainingSeconds)}
                {timerPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
              </motion.button>
            )}
            {mode === 'exam' && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.9 }}
                onClick={() => setNavOpen((v) => !v)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border-[1.5px] border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] cursor-pointer"
                aria-label="Daftar nomor soal"
              >
                <Grid3x3 className="h-4 w-4" />
              </motion.button>
            )}
            <motion.button
              type="button"
              whileTap={{ scale: 0.92 }}
              onClick={handleSaveAndExitExam}
              className="btn-squishy-soft min-h-9 rounded-xl px-3 text-xs font-bold text-[var(--text-secondary)] cursor-pointer"
            >
              {mode === 'exam' ? 'Simpan' : 'Keluar'}
            </motion.button>
          </div>
        </div>

        <AnimatedProgressBar percent={progressPct} color="var(--btn-primary-bg)" heightClass="h-2" />

        {/* Exam Question Navigator Drawer */}
        <AnimatePresence initial={false}>
          {mode === 'exam' && navOpen && (
            <motion.div
              key="nav-drawer"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={GENTLE_SPRING}
              className="overflow-hidden border-t border-[var(--border)]"
            >
              <div className="pt-3">
                <div className="mb-2 flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
                  <span>Terjawab: {answeredCount}/{questions.length}</span>
                  <button
                    type="button"
                    onClick={handleFinalizeExam}
                    className="font-extrabold text-[var(--accent-beni)] hover:underline cursor-pointer"
                  >
                    Selesai &amp; Nilai
                  </button>
                </div>
                <div className="grid grid-cols-10 gap-1.5">
                  {questions.map((item, i) => {
                    const a = answers[item.id];
                    const isAnswered =
                      item.type === 'mcq'
                        ? typeof a === 'number'
                        : Array.isArray(a) && a.length > 0;
                    const isCurr = i === currentIndex;
                    return (
                      <motion.button
                        key={item.id}
                        type="button"
                        whileTap={{ scale: 0.85 }}
                        onClick={() => {
                          setCurrentIndex(i);
                          setNavOpen(false);
                        }}
                        className={`flex h-8 items-center justify-center rounded-xl text-xs font-extrabold cursor-pointer ${
                          isCurr
                            ? 'bg-[var(--btn-primary-bg)] text-white shadow-sm'
                            : isAnswered
                              ? 'bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                              : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                        }`}
                      >
                        {i + 1}
                      </motion.button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Animated Question Slide */}
      <AnimatePresence mode="wait">
        <motion.div
          key={q.id}
          initial={{ opacity: 0, x: 18 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -18 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-4"
        >
          {/* Dokkai Passage Card */}
          {q.type === 'mcq' && q.passage && (
            <div className="paper-card rounded-3xl p-4 space-y-2.5 border-l-4 border-l-[var(--accent-indigo)]">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wide text-[var(--accent-indigo)]">
                    Bacaan Dokkai
                  </div>
                  {q.passage.title && (
                    <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
                      {q.passage.title}
                    </h3>
                  )}
                </div>
                <SpeakButton text={q.passage.jp} onNotice={onNotice} />
              </div>
              <p className="text-base leading-loose text-[var(--text-primary)] whitespace-pre-line">
                <JapaneseText text={q.passage.jp} />
              </p>
              {state.settings.showRomaji && q.passage.romaji && (
                <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                  {q.passage.romaji}
                </p>
              )}
              <button
                type="button"
                onClick={() =>
                  setShowPassageTranslation((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                }
                className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent-indigo)] cursor-pointer"
              >
                {showPassageTranslation[q.id] ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" /> Sembunyikan terjemahan
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" /> Lihat terjemahan (bantuan)
                  </>
                )}
              </button>
              <AnimatePresence>
                {showPassageTranslation[q.id] && (
                  <motion.p
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden rounded-2xl bg-[var(--bg-subtle)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]"
                  >
                    {q.passage.translation}
                  </motion.p>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Question Card */}
          <div className="paper-card rounded-3xl p-5 space-y-4">
            <div className="space-y-2">
              <p className="text-sm font-bold text-[var(--text-secondary)]">
                <JapaneseText text={q.prompt} forceHideFurigana={hidePromptFurigana} />
              </p>
              {q.type === 'mcq' && q.promptJp && (
                <div className="flex items-start justify-between gap-3 rounded-2xl bg-[var(--bg-subtle)] p-3.5">
                  <div className="space-y-1">
                    <p className="text-xl leading-relaxed font-normal text-[var(--text-primary)]">
                      <JapaneseText
                        text={q.promptJp}
                        forceHideFurigana={hidePromptFurigana}
                      />
                    </p>
                    {state.settings.showRomaji && q.promptRomaji && !hidePromptFurigana && (
                      <p className="text-xs font-medium text-[var(--text-muted)]">{q.promptRomaji}</p>
                    )}
                  </div>
                  {!hidePromptFurigana && (
                    <SpeakButton text={q.promptJp} onNotice={onNotice} />
                  )}
                </div>
              )}

              {q.type === 'order' && (
                <div className="rounded-2xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]">
                  <span className="text-xs font-bold text-[var(--text-muted)]">Arti kalimat: </span>
                  <span className="font-bold">{q.meaningHint}</span>
                </div>
              )}
            </div>

            {/* MCQ Options */}
            {q.type === 'mcq' && (
              <div className="grid gap-2.5">
                {q.options.map((opt, optIdx) => {
                  const selected = userAns === optIdx;
                  const isCorrectOption = optIdx === q.answerIndex;
                  let btnStyle =
                    'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]';

                  if (isRevealed) {
                    if (isCorrectOption) {
                      btnStyle =
                        'border-[var(--accent-matcha)] bg-[var(--accent-matcha-soft)] text-[var(--text-primary)]';
                    } else if (selected && !isCorrectOption) {
                      btnStyle =
                        'border-[var(--accent-beni)] bg-[var(--accent-beni-soft)] text-[var(--text-primary)]';
                    } else {
                      btnStyle =
                        'border-[var(--border)] bg-[var(--bg-surface)] opacity-60 text-[var(--text-secondary)]';
                    }
                  } else if (selected) {
                    btnStyle =
                      'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--text-primary)]';
                  }

                  const animState = isRevealed && selected
                    ? isCorrectOption
                      ? { scale: [1, 1.03, 1] }
                      : { x: [0, -7, 7, -5, 5, 0] }
                    : {};

                  return (
                    <motion.button
                      key={optIdx}
                      type="button"
                      animate={animState}
                      transition={{ duration: 0.32 }}
                      whileTap={isRevealed ? undefined : { scale: 0.97 }}
                      onClick={() => handleSelectMcq(optIdx)}
                      disabled={isRevealed}
                      className={`relative flex min-h-13 w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-sm font-medium transition-colors cursor-pointer disabled:cursor-default ${btnStyle}`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                          isRevealed && isCorrectOption
                            ? 'bg-[var(--btn-matcha-bg)] text-white'
                            : isRevealed && selected && !isCorrectOption
                              ? 'bg-[var(--btn-primary-bg)] text-white'
                              : selected
                                ? 'bg-[var(--btn-indigo-bg)] text-white'
                                : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {['A', 'B', 'C', 'D'][optIdx]}
                      </span>
                      <span className="flex-1 leading-snug text-[15px]">
                        <JapaneseText text={opt} />
                      </span>
                      {isRevealed && isCorrectOption && (
                        <span className="relative inline-flex">
                          <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--accent-matcha)]" />
                          {selected && <SparkleBurst triggerKey={sparkleKey} />}
                        </span>
                      )}
                      {isRevealed && selected && !isCorrectOption && (
                        <XCircle className="h-5 w-5 shrink-0 text-[var(--accent-beni)]" />
                      )}
                    </motion.button>
                  );
                })}
              </div>
            )}

            {/* Susun Kalimat Tap-Chip Builder with shared layoutId glide */}
            {q.type === 'order' && (() => {
              const pool = shuffledTokenMap[q.id] ?? q.tokens;
              const selectedIndices = Array.isArray(userAns) ? (userAns as number[]) : [];
              return (
                <LayoutGroup id={`order-${q.id}`}>
                  <div className="space-y-4">
                    <div className="min-h-20 rounded-2xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] p-3">
                      <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-[var(--text-muted)]">
                        <span>Susunan kalimatmu ({selectedIndices.length}/{pool.length}):</span>
                        {selectedIndices.length > 0 && !isRevealed && (
                          <button
                            type="button"
                            onClick={handleResetOrder}
                            className="inline-flex items-center gap-1 text-[var(--accent-beni)] cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" /> Reset
                          </button>
                        )}
                      </div>
                      <div className="flex min-h-10 flex-wrap items-center gap-2">
                        {selectedIndices.length === 0 ? (
                          <span className="text-xs italic text-[var(--text-muted)]">
                            Ketuk potongan kata di bawah untuk menyusun kalimat...
                          </span>
                        ) : (
                          selectedIndices.map((chipIdx) => (
                            <motion.button
                              key={`slot-${chipIdx}`}
                              layoutId={`${q.id}-chip-${chipIdx}`}
                              transition={BOUNCY_SPRING}
                              type="button"
                              whileTap={isRevealed ? undefined : { scale: 0.92 }}
                              onClick={() => handleToggleOrderChip(chipIdx)}
                              disabled={isRevealed}
                              className="min-h-10 rounded-xl border-[1.5px] border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] px-3.5 py-1.5 text-base font-medium text-[var(--text-primary)] shadow-sm cursor-pointer disabled:cursor-default"
                            >
                              <JapaneseText text={pool[chipIdx]} />
                            </motion.button>
                          ))
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {pool.map((tok, chipIdx) => {
                        const used = selectedIndices.includes(chipIdx);
                        if (used) {
                          // Plain non-layoutId placeholder prevents duplicate layoutIds and hides rt furigana cleanly
                          return (
                            <div
                              key={`empty-${chipIdx}`}
                              aria-hidden="true"
                              className="min-h-11 rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg-inset)]/55 px-4 py-2 text-base font-medium select-none"
                            >
                              <span className="invisible">
                                <JapaneseText text={tok} />
                              </span>
                            </div>
                          );
                        }
                        return (
                          <motion.button
                            key={`bank-${chipIdx}`}
                            layoutId={`${q.id}-chip-${chipIdx}`}
                            transition={BOUNCY_SPRING}
                            type="button"
                            whileTap={isRevealed ? undefined : { scale: 0.9 }}
                            onClick={() => handleToggleOrderChip(chipIdx)}
                            disabled={isRevealed}
                            className="btn-squishy-soft min-h-11 rounded-xl px-4 py-2 text-base font-medium text-[var(--text-primary)] hover:border-[var(--accent-indigo)] hover:bg-[var(--accent-indigo-soft)] cursor-pointer disabled:opacity-60"
                          >
                            <JapaneseText text={tok} />
                          </motion.button>
                        );
                      })}
                    </div>

                    {mode === 'instant' && !isRevealed && (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={handleCheckOrderInstant}
                        disabled={selectedIndices.length !== pool.length}
                        className="btn-squishy-primary min-h-12 w-full rounded-2xl px-4 py-2.5 text-sm font-extrabold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                      >
                        Periksa Jawaban
                      </motion.button>
                    )}
                  </div>
                </LayoutGroup>
              );
            })()}

            {/* Instant Feedback & Explanation */}
            <AnimatePresence>
              {isRevealed && (
                <motion.div
                  initial={{ opacity: 0, y: 10, scale: 0.97 }}
                  animate={
                    isCorrectNow
                      ? { opacity: 1, y: 0, scale: 1 }
                      : { opacity: 1, y: 0, scale: 1, x: [0, -5, 5, -3, 3, 0] }
                  }
                  transition={{ duration: 0.3 }}
                  className={`relative rounded-2xl border-[1.5px] p-4 space-y-2 ${
                    isCorrectNow
                      ? 'border-[var(--accent-matcha)] bg-[var(--accent-matcha-soft)]'
                      : 'border-[var(--accent-beni)] bg-[var(--accent-beni-soft)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className={`relative flex items-center gap-2 text-sm font-extrabold ${
                        isCorrectNow ? 'text-[var(--accent-matcha)]' : 'text-[var(--accent-beni)]'
                      }`}
                    >
                      {isCorrectNow ? (
                        <>
                          <CheckCircle2 className="h-5 w-5" /> Jawaban Benar!
                          <SparkleBurst triggerKey={sparkleKey} />
                        </>
                      ) : (
                        <>
                          <XCircle className="h-5 w-5" /> Kurang Tepat — Disimpan ke Soal Salah
                        </>
                      )}
                    </div>
                    {q.type === 'order' && <SpeakButton text={q.answerJp} onNotice={onNotice} />}
                  </div>

                  {q.type === 'order' && (
                    <div className="rounded-xl bg-[var(--bg-surface)]/85 p-2.5">
                      <div className="text-xs font-bold text-[var(--text-muted)]">
                        Jawaban tepat:
                      </div>
                      <div className="mt-0.5 text-base font-normal text-[var(--text-primary)]">
                        <JapaneseText text={q.answerJp} />
                      </div>
                      {(state.settings.showRomaji || showOrderTranslation[q.id]) && (
                        <div className="text-xs text-[var(--text-secondary)]">{q.answerRomaji}</div>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setShowOrderTranslation((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                        }
                        className="sr-only"
                      >
                        toggle
                      </button>
                    </div>
                  )}

                  <p className="text-sm font-medium leading-relaxed text-[var(--text-primary)]">
                    <JapaneseText text={q.explanation} />
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Bottom Thumb Navigation */}
      <div className="flex items-center gap-2.5">
        {mode === 'exam' && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={handlePrev}
            disabled={currentIndex === 0}
            className="btn-squishy-soft inline-flex min-h-12 items-center justify-center gap-1 rounded-2xl px-4 text-sm font-bold text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" /> Sebelumnya
          </motion.button>
        )}

        {mode === 'instant' ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={handleNext}
            disabled={!isRevealed}
            className="btn-squishy-primary inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-5 text-sm font-extrabold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            {currentIndex + 1 < questions.length ? 'Soal Berikutnya' : 'Lihat Hasil Akhir'}
            <ChevronRight className="h-4 w-4" />
          </motion.button>
        ) : currentIndex + 1 < questions.length ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={handleNext}
            className="btn-squishy-primary inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-5 text-sm font-extrabold cursor-pointer"
          >
            Berikutnya
            <ChevronRight className="h-4 w-4" />
          </motion.button>
        ) : (
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={handleFinalizeExam}
            className="btn-squishy-matcha inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-5 text-sm font-extrabold cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4" /> Selesai &amp; Lihat Nilai
          </motion.button>
        )}
      </div>
    </div>
  );
};
