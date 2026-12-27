import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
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
  QuizQuestion,
  QuizSessionKind,
  Level,
} from '../../types/content';
import { isQuestionCorrect, shuffleOrderTokens } from '../../lib/quizUtils';
import { useAppStore } from '../../store/useAppStore';
import { JapaneseText } from '../japanese/JapaneseText';
import { SpeakButton } from '../japanese/SpeakButton';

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
  /** Initial state for exam mode resume */
  initialExamSession?: ActiveJlptSession;
  sectionRanges?: ActiveJlptSession['sectionRanges'];
  timerEnabled?: boolean;
  initialRemainingSeconds?: number;
  /** If true, answering correctly removes the question from wrongQuestions queue */
  resolveWrongOnCorrect?: boolean;
  /** Hide furigana on promptJp (used by Kanji reading quiz so readings aren't spoiled) */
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
  bacaan: 'Bacaan (Dokkai)',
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

  // Build deterministic shuffled token map once per session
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

  const currentQuestion = questions[currentIndex];

  const finalizeRef = React.useRef<() => void>(() => undefined);

  // Active exam countdown timer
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

  // Persist active JLPT simulation automatically on changes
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
    } else if (resolveWrongOnCorrect) {
      resolveWrongQuestion(q.id);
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
      <div className="paper-card rounded-2xl p-6 text-center">
        <p className="text-sm text-[var(--text-secondary)]">
          Belum ada soal tersedia untuk filter yang dipilih.
        </p>
        <button
          type="button"
          onClick={onExit}
          className="mt-4 rounded-xl bg-[var(--accent-beni)] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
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
        <div className="paper-card rounded-2xl p-6 text-center">
          <div
            className={`mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl ${
              passed
                ? 'bg-[var(--accent-matcha-soft)] text-[var(--accent-matcha)]'
                : 'bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
            }`}
          >
            <Award className="h-8 w-8" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            {title}
          </p>
          <h2 className="mt-1 text-3xl font-extrabold text-[var(--text-primary)]">
            {percent}%
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Benar <strong className="text-[var(--text-primary)]">{score}</strong> dari{' '}
            <strong className="text-[var(--text-primary)]">{total}</strong> soal
          </p>
          <div className="mt-3 flex justify-center">
            <span
              className={`rounded-full px-3.5 py-1 text-xs font-bold ${
                passed
                  ? 'bg-[var(--accent-matcha-soft)] text-[var(--accent-matcha)]'
                  : 'bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
              }`}
            >
              {passed
                ? mode === 'exam'
                  ? 'Lulus Simulasi (≥60%)'
                  : 'Mantap! Terus pertahankan'
                : 'Perlu latihan lagi (target ≥60%)'}
            </span>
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
                    className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3"
                  >
                    <div className="text-[11px] font-semibold text-[var(--text-muted)]">
                      {sec.label.split(':')[0]}
                    </div>
                    <div className="mt-1 flex items-baseline justify-between">
                      <span className="text-lg font-extrabold text-[var(--text-primary)]">
                        {secScore}/{slice.length}
                      </span>
                      <span className="text-xs font-semibold text-[var(--text-secondary)]">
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
              className="min-h-11 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-5 py-2.5 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              Selesai
            </button>
            {footerAction && (
              <button
                type="button"
                onClick={footerAction.onClick}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--accent-beni)] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[var(--accent-beni-hover)] cursor-pointer"
              >
                {footerAction.label}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Full Question-by-Question Review */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-[var(--text-secondary)]">
            Pembahasan Lengkap ({total} Soal)
          </h3>
          {questions.map((q, idx) => {
            const ans = answers[q.id];
            const ok = isQuestionCorrect(q, ans, shuffledTokenMap[q.id]);
            return (
              <div key={q.id} className="paper-card rounded-2xl p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 text-[var(--text-secondary)]">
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
                <p className="text-sm font-semibold text-[var(--text-primary)]">{q.prompt}</p>
                {q.type === 'mcq' && q.promptJp && (
                  <p className="text-base text-[var(--text-primary)]">
                    <JapaneseText text={q.promptJp} forceHideFurigana={hidePromptFurigana} />
                  </p>
                )}
                {q.type === 'mcq' ? (
                  <div className="text-xs space-y-1">
                    {!ok && typeof ans === 'number' && (
                      <p className="text-[var(--accent-beni)]">
                        Jawabanmu: <JapaneseText text={q.options[ans]} />
                      </p>
                    )}
                    <p className="text-[var(--accent-matcha)] font-semibold">
                      Jawaban benar: <JapaneseText text={q.options[q.answerIndex]} />
                    </p>
                  </div>
                ) : (
                  <div className="text-xs space-y-1">
                    <p className="text-[var(--accent-matcha)] font-semibold">
                      Urutan benar: <JapaneseText text={q.answerJp} />
                    </p>
                    {state.settings.showRomaji && (
                      <p className="text-[var(--text-muted)]">{q.answerRomaji}</p>
                    )}
                  </div>
                )}
                <p className="rounded-xl bg-[var(--bg-subtle)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {q.explanation}
                </p>
              </div>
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
      <div className="paper-card rounded-2xl p-3.5 space-y-2">
        <div className="text-[11px] font-bold leading-snug text-[var(--accent-indigo)]">
          {activeSection ? activeSection.label : title}
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 text-sm font-bold text-[var(--text-primary)] whitespace-nowrap">
            Soal {currentIndex + 1}/{questions.length}
            <span className="ml-1.5 text-xs font-medium text-[var(--text-muted)]">
              · {CATEGORY_LABELS[q.category] ?? q.category}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {mode === 'exam' && timerEnabled && (
              <button
                type="button"
                onClick={() => setTimerPaused((p) => !p)}
                className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-bold tabular-nums cursor-pointer ${
                  remainingSeconds < 120
                    ? 'border-[var(--accent-beni)] bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
                    : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                }`}
                aria-label={timerPaused ? 'Lanjutkan timer' : 'Jeda timer'}
              >
                <Clock className="h-3.5 w-3.5" />
                {formatTimer(remainingSeconds)}
                {timerPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
              </button>
            )}
            {mode === 'exam' && (
              <button
                type="button"
                onClick={() => setNavOpen((v) => !v)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] cursor-pointer"
                aria-label="Daftar nomor soal"
              >
                <Grid3x3 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={handleSaveAndExitExam}
              className="min-h-9 rounded-xl border border-[var(--border)] px-3 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            >
              {mode === 'exam' ? 'Simpan' : 'Keluar'}
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
          <div
            className="h-full rounded-full bg-[var(--accent-beni)] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Optional Exam Question Navigator */}
        {mode === 'exam' && navOpen && (
          <div className="border-t border-[var(--border)] pt-3">
            <div className="mb-2 flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>Terjawab: {answeredCount}/{questions.length}</span>
              <button
                type="button"
                onClick={handleFinalizeExam}
                className="font-bold text-[var(--accent-beni)] hover:underline cursor-pointer"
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
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setCurrentIndex(i);
                      setNavOpen(false);
                    }}
                    className={`flex h-8 items-center justify-center rounded-lg text-xs font-bold cursor-pointer ${
                      isCurr
                        ? 'bg-[var(--accent-beni)] text-white'
                        : isAnswered
                          ? 'bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Dokkai Passage Card (if question has reading passage) */}
      {q.type === 'mcq' && q.passage && (
        <div className="paper-card rounded-2xl p-4 space-y-2.5 border-l-4 border-l-[var(--accent-indigo)]">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wide text-[var(--accent-indigo)]">
                Bacaan Dokkai
              </div>
              {q.passage.title && (
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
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
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-indigo)] cursor-pointer"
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
          {showPassageTranslation[q.id] && (
            <p className="rounded-xl bg-[var(--bg-subtle)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
              {q.passage.translation}
            </p>
          )}
        </div>
      )}

      {/* Question Card */}
      <div className="paper-card rounded-2xl p-5 space-y-4">
        <div className="space-y-2">
          <p className="text-sm font-semibold text-[var(--text-secondary)]">{q.prompt}</p>
          {q.type === 'mcq' && q.promptJp && (
            <div className="flex items-start justify-between gap-3 rounded-xl bg-[var(--bg-subtle)] p-3.5">
              <div className="space-y-1">
                <p className="text-xl leading-relaxed font-medium text-[var(--text-primary)]">
                  <JapaneseText
                    text={q.promptJp}
                    forceHideFurigana={hidePromptFurigana}
                  />
                </p>
                {state.settings.showRomaji && q.promptRomaji && !hidePromptFurigana && (
                  <p className="text-xs text-[var(--text-muted)]">{q.promptRomaji}</p>
                )}
              </div>
              {!hidePromptFurigana && (
                <SpeakButton text={q.promptJp} onNotice={onNotice} />
              )}
            </div>
          )}

          {q.type === 'order' && (
            <div className="rounded-xl bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--text-primary)]">
              <span className="text-xs font-semibold text-[var(--text-muted)]">Arti kalimat: </span>
              <span className="font-semibold">{q.meaningHint}</span>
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

              return (
                <button
                  key={optIdx}
                  type="button"
                  onClick={() => handleSelectMcq(optIdx)}
                  disabled={isRevealed}
                  className={`flex min-h-13 w-full items-center gap-3 rounded-xl border-2 px-4 py-3 text-left text-sm font-semibold transition-colors cursor-pointer disabled:cursor-default ${btnStyle}`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                      isRevealed && isCorrectOption
                        ? 'bg-[var(--accent-matcha)] text-white'
                        : isRevealed && selected && !isCorrectOption
                          ? 'bg-[var(--accent-beni)] text-white'
                          : selected
                            ? 'bg-[var(--accent-indigo)] text-white'
                            : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {['A', 'B', 'C', 'D'][optIdx]}
                  </span>
                  <span className="flex-1 leading-snug text-[15px]">
                    <JapaneseText text={opt} />
                  </span>
                  {isRevealed && isCorrectOption && (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--accent-matcha)]" />
                  )}
                  {isRevealed && selected && !isCorrectOption && (
                    <XCircle className="h-5 w-5 shrink-0 text-[var(--accent-beni)]" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Susun Kalimat Tap-Chip Builder */}
        {q.type === 'order' && (() => {
          const pool = shuffledTokenMap[q.id] ?? q.tokens;
          const selectedIndices = Array.isArray(userAns) ? (userAns as number[]) : [];
          return (
            <div className="space-y-4">
              {/* Target Sentence Slot */}
              <div className="min-h-18 rounded-2xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] p-3">
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-[var(--text-muted)]">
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
                    selectedIndices.map((chipIdx, pos) => (
                      <button
                        key={`${chipIdx}-${pos}`}
                        type="button"
                        onClick={() => handleToggleOrderChip(chipIdx)}
                        disabled={isRevealed}
                        className="min-h-10 rounded-xl border border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] px-3.5 py-1.5 text-base font-semibold text-[var(--text-primary)] transition-transform active:scale-95 cursor-pointer disabled:cursor-default"
                      >
                        <JapaneseText text={pool[chipIdx]} />
                      </button>
                    ))
                  )}
                </div>
              </div>

              {/* Word Bank Chips */}
              <div className="flex flex-wrap gap-2">
                {pool.map((tok, chipIdx) => {
                  const used = selectedIndices.includes(chipIdx);
                  return (
                    <button
                      key={chipIdx}
                      type="button"
                      onClick={() => handleToggleOrderChip(chipIdx)}
                      disabled={used || isRevealed}
                      className={`min-h-11 rounded-xl border px-4 py-2 text-base font-semibold transition-all cursor-pointer ${
                        used
                          ? 'border-[var(--border)] bg-[var(--bg-inset)] text-transparent pointer-events-none opacity-40'
                          : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--accent-indigo)] hover:bg-[var(--accent-indigo-soft)] active:scale-95'
                      }`}
                    >
                      <JapaneseText text={tok} />
                    </button>
                  );
                })}
              </div>

              {mode === 'instant' && !isRevealed && (
                <button
                  type="button"
                  onClick={handleCheckOrderInstant}
                  disabled={selectedIndices.length !== pool.length}
                  className="min-h-11 w-full rounded-xl bg-[var(--accent-beni)] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[var(--accent-beni-hover)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  Periksa Jawaban
                </button>
              )}
            </div>
          );
        })()}

        {/* Instant Feedback & Explanation */}
        {isRevealed && (
          <div
            className={`rounded-2xl border p-4 space-y-2 ${
              isCorrectNow
                ? 'border-[var(--accent-matcha)] bg-[var(--accent-matcha-soft)]'
                : 'border-[var(--accent-beni)] bg-[var(--accent-beni-soft)]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div
                className={`flex items-center gap-2 text-sm font-bold ${
                  isCorrectNow ? 'text-[var(--accent-matcha)]' : 'text-[var(--accent-beni)]'
                }`}
              >
                {isCorrectNow ? (
                  <>
                    <CheckCircle2 className="h-5 w-5" /> Jawaban Benar!
                  </>
                ) : (
                  <>
                    <XCircle className="h-5 w-5" /> Kurang Tepat — Disimpan ke Ulangi Soal Salah
                  </>
                )}
              </div>
              {q.type === 'order' && <SpeakButton text={q.answerJp} onNotice={onNotice} />}
            </div>

            {q.type === 'order' && (
              <div className="rounded-xl bg-[var(--bg-surface)]/80 p-2.5">
                <div className="text-xs font-semibold text-[var(--text-muted)]">
                  Jawaban tepat:
                </div>
                <div className="mt-0.5 text-base font-bold text-[var(--text-primary)]">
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

            <p className="text-sm leading-relaxed text-[var(--text-primary)]">{q.explanation}</p>
          </div>
        )}
      </div>

      {/* Bottom Thumb Navigation */}
      <div className="flex items-center gap-2.5">
        {mode === 'exam' && (
          <button
            type="button"
            onClick={handlePrev}
            disabled={currentIndex === 0}
            className="inline-flex min-h-12 items-center justify-center gap-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" /> Sebelumnya
          </button>
        )}

        {mode === 'instant' ? (
          <button
            type="button"
            onClick={handleNext}
            disabled={!isRevealed}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent-beni)] px-5 text-sm font-bold text-white transition-colors hover:bg-[var(--accent-beni-hover)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            {currentIndex + 1 < questions.length ? 'Soal Berikutnya' : 'Lihat Hasil Akhir'}
            <ChevronRight className="h-4 w-4" />
          </button>
        ) : currentIndex + 1 < questions.length ? (
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent-beni)] px-5 text-sm font-bold text-white hover:bg-[var(--accent-beni-hover)] cursor-pointer"
          >
            Berikutnya
            <ChevronRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleFinalizeExam}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent-matcha)] px-5 text-sm font-bold text-white cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4" /> Selesai &amp; Lihat Nilai
          </button>
        )}
      </div>
    </div>
  );
};
