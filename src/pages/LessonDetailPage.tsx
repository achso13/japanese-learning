import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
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
  const [flashFlipped, setFlashFlipped] = useState(false);

  // Mini-check answers state (local per lesson visit)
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

  if (loading) return <LoadingCard label="Membuka bab..." />;
  if (error || !lesson) {
    return (
      <div className="space-y-4">
        <Link
          to="/materi"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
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
      {/* Sticky Top Context Bar */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <Link
            to={`/materi?level=${lesson.level}`}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl px-2 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <ArrowLeft className="h-4 w-4" />
            Daftar {lesson.level}
          </Link>

          <button
            type="button"
            onClick={() => {
              toggleLessonComplete(lesson.id);
              setToast(isCompleted ? 'Bab ditandai belum selesai.' : 'Mantap! Bab ditandai selesai.');
            }}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition-colors cursor-pointer ${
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
          </button>
        </div>

        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span
              className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold ${
                lesson.level === 'N5'
                  ? 'bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
                  : 'bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
              }`}
            >
              {lesson.level} · BAB {lesson.number}
            </span>
            <span className="text-xs font-medium text-[var(--text-muted)]">
              <JapaneseText text={lesson.titleJp} />
            </span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
            {lesson.title}
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">{lesson.summary}</p>
        </div>

        {/* Sticky Reading Controls + Tabs */}
        <div className="sticky top-[53px] md:top-0 z-20 -mx-4 px-4 md:mx-0 md:px-0 py-2 bg-[var(--bg-page)]/95 backdrop-blur-sm border-b border-[var(--border)] space-y-1.5">
          <ReadingControlsBar
            compact
            hideMeaningToggle={tab === 'quiz'}
          />
          <div className="grid grid-cols-4 gap-1 rounded-xl bg-[var(--bg-subtle)] p-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => switchTab(t.id)}
                className={`min-h-9 rounded-lg px-2 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  tab === t.id
                    ? 'bg-[var(--bg-surface)] text-[var(--accent-beni)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* TAB 1: KOSAKATA */}
      {tab === 'kosakata' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[var(--text-muted)]">
              Hafal: <strong className="text-[var(--accent-matcha)]">{masteredCount}</strong>/
              {lesson.vocab.length} kata
            </p>
            <button
              type="button"
              onClick={() => {
                setVocabFlashMode((v) => !v);
                setFlashIdx(0);
                setFlashFlipped(false);
              }}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold cursor-pointer ${
                vocabFlashMode
                  ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo)] text-white'
                  : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--accent-indigo)]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              {vocabFlashMode ? 'Tutup Flashcard' : 'Mode Flashcard Bab'}
            </button>
          </div>

          {vocabFlashMode ? (
            (() => {
              const card = lesson.vocab[flashIdx];
              const mastered = Boolean(state.progress.masteredVocab[card.id]);
              return (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
                    <span>
                      Kartu {flashIdx + 1} / {lesson.vocab.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setFlashIdx(0);
                        setFlashFlipped(false);
                      }}
                      className="inline-flex items-center gap-1 text-[var(--accent-beni)] cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" /> Ulang
                    </button>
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
                    className="paper-card flex min-h-64 flex-col items-center justify-center rounded-3xl p-8 text-center transition-all cursor-pointer select-none"
                  >
                    <span className="mb-3 rounded-md bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
                      {card.pos}
                    </span>
                    <div className="text-4xl font-bold text-[var(--text-primary)]">
                      <JapaneseText text={card.jp} />
                    </div>
                    {!flashFlipped ? (
                      <p className="mt-6 text-xs font-semibold text-[var(--text-muted)]">
                        Ketuk kartu untuk melihat arti &amp; bacaan
                      </p>
                    ) : (
                      <div className="mt-5 space-y-2 border-t border-[var(--border)] pt-4 w-full">
                        <p className="font-jp text-sm text-[var(--text-secondary)]">
                          {card.reading}
                          <span className="ml-2 font-sans text-xs text-[var(--text-muted)]">
                            ({card.romaji})
                          </span>
                        </p>
                        <p className="text-xl font-extrabold text-[var(--accent-beni)]">
                          {card.meaning}
                        </p>
                        {card.example && (
                          <div className="mt-3 rounded-xl bg-[var(--bg-subtle)] p-3 text-left text-xs space-y-0.5">
                            <p className="text-sm text-[var(--text-primary)]">
                              <JapaneseText text={card.example.jp} />
                            </p>
                            <p className="text-[var(--text-secondary)]">{card.example.meaning}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setFlashIdx((i) => Math.max(0, i - 1));
                        setFlashFlipped(false);
                      }}
                      disabled={flashIdx === 0}
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] disabled:opacity-40 cursor-pointer"
                      aria-label="Kartu sebelumnya"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <SpeakButton text={card.jp} size="md" label="Dengar" onNotice={setToast} />
                    <button
                      type="button"
                      onClick={() => toggleVocabMastered(card.id)}
                      className={`min-h-12 flex-1 rounded-xl border px-3 text-xs font-bold cursor-pointer ${
                        mastered
                          ? 'border-[var(--accent-matcha)] bg-[var(--accent-matcha-soft)] text-[var(--accent-matcha)]'
                          : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)]'
                      }`}
                    >
                      {mastered ? '✓ Sudah Hafal' : 'Tandai Hafal'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFlashIdx((i) => Math.min(lesson.vocab.length - 1, i + 1));
                        setFlashFlipped(false);
                      }}
                      disabled={flashIdx === lesson.vocab.length - 1}
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-beni)] text-white disabled:opacity-40 cursor-pointer"
                      aria-label="Kartu berikutnya"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="paper-card divide-y divide-[var(--border)] rounded-2xl">
              {lesson.vocab.map((v) => {
                const mastered = Boolean(state.progress.masteredVocab[v.id]);
                return (
                  <div key={v.id} className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => toggleVocabMastered(v.id)}
                          aria-label={mastered ? 'Batal hafal' : 'Tandai hafal'}
                          className="mt-1 shrink-0 cursor-pointer"
                        >
                          {mastered ? (
                            <CheckCircle2 className="h-5 w-5 text-[var(--accent-matcha)]" />
                          ) : (
                            <Circle className="h-5 w-5 text-[var(--border-strong)]" />
                          )}
                        </button>
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-baseline gap-x-2">
                            <span className="text-lg font-bold text-[var(--text-primary)]">
                              <JapaneseText text={v.jp} />
                            </span>
                            <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text-muted)]">
                              {v.pos}
                            </span>
                          </div>
                          {state.settings.showRomaji && (
                            <div className="text-xs font-medium text-[var(--accent-indigo)]">
                              {v.romaji}
                            </div>
                          )}
                          <div className="text-sm font-medium text-[var(--text-secondary)]">
                            <MeaningText text={v.meaning} itemKey={v.id} />
                          </div>
                        </div>
                      </div>
                      <SpeakButton text={v.jp} onNotice={setToast} />
                    </div>

                    {v.example && (
                      <div className="ml-7.5 rounded-xl bg-[var(--bg-subtle)] px-3 py-2 text-xs space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm text-[var(--text-primary)]">
                            <JapaneseText text={v.example.jp} />
                          </span>
                          <SpeakButton
                            text={v.example.jp}
                            className="h-7 w-7 min-h-7 min-w-7 rounded-lg"
                            onNotice={setToast}
                          />
                        </div>
                        {state.settings.showRomaji && (
                          <div className="text-[11px] text-[var(--text-muted)]">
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
            <article key={g.id} className="paper-card rounded-2xl p-5 space-y-3.5">
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wide text-[var(--accent-indigo)]">
                  Pola {idx + 1}
                </span>
                <h2 className="text-lg font-extrabold text-[var(--text-primary)]">
                  <JapaneseText text={g.title} />
                </h2>
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3.5 py-2.5 font-jp text-sm font-bold text-[var(--accent-beni)]">
                  {g.formula}
                </div>
              </div>

              <p className="text-sm leading-relaxed text-[var(--text-secondary)] whitespace-pre-line">
                {g.explanation}
              </p>

              {g.nuanceOrTrap && (
                <div className="flex items-start gap-2.5 rounded-xl bg-[var(--accent-ochre-soft)] p-3.5 text-xs leading-relaxed text-[var(--text-primary)]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-ochre)]" />
                  <div>
                    <strong className="font-bold text-[var(--accent-ochre)]">Catatan Penting: </strong>
                    {g.nuanceOrTrap}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
                  Contoh Kalimat
                </div>
                {g.examples.map((ex, exIdx) => (
                  <div
                    key={exIdx}
                    className="rounded-xl border border-[var(--border)] bg-[var(--bg-page)] p-3.5 space-y-1"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-base leading-relaxed font-medium text-[var(--text-primary)]">
                        <JapaneseText text={ex.jp} />
                      </p>
                      <SpeakButton text={ex.jp} onNotice={setToast} />
                    </div>
                    {state.settings.showRomaji && (
                      <p className="text-xs text-[var(--accent-indigo)]">{ex.romaji}</p>
                    )}
                    <p className="text-xs text-[var(--text-secondary)]">
                      <MeaningText text={ex.meaning} itemKey={`${g.id}-ex-${exIdx}`} />
                    </p>
                  </div>
                ))}
              </div>
            </article>
          ))}

          {/* Embedded Mini-Checks */}
          {lesson.miniChecks.length > 0 && (
            <section className="space-y-3 pt-2">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-[var(--accent-beni)]" />
                <h2 className="text-sm font-bold text-[var(--text-primary)]">
                  Cek Pemahaman Cepat (Mini-Check)
                </h2>
              </div>
              {lesson.miniChecks.map((mc, mcIdx) => {
                const picked = miniAnswers[mc.id];
                const answered = picked !== undefined;
                const correct = picked === mc.answerIndex;
                return (
                  <div key={mc.id} className="paper-card rounded-2xl p-4 space-y-3">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {mcIdx + 1}. {mc.question}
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
                          <button
                            key={optIdx}
                            type="button"
                            disabled={answered}
                            onClick={() =>
                              setMiniAnswers((prev) => ({ ...prev, [mc.id]: optIdx }))
                            }
                            className={`flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left text-sm font-medium cursor-pointer disabled:cursor-default ${cls}`}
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
                          </button>
                        );
                      })}
                    </div>
                    {answered && (
                      <p
                        className={`rounded-xl p-3 text-xs leading-relaxed ${
                          correct
                            ? 'bg-[var(--accent-matcha-soft)] text-[var(--text-primary)]'
                            : 'bg-[var(--accent-beni-soft)] text-[var(--text-primary)]'
                        }`}
                      >
                        <strong>{correct ? 'Tepat!' : 'Belum tepat.'}</strong> {mc.explanation}
                      </p>
                    )}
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
          <div className="paper-card rounded-2xl p-5 space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[var(--accent-indigo)]">
                  <MessageSquare className="h-3.5 w-3.5" /> Mini Dialog
                </div>
                <h2 className="text-lg font-extrabold text-[var(--text-primary)]">
                  {lesson.dialogue.title}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">{lesson.dialogue.context}</p>
              </div>
              <button
                type="button"
                onClick={handlePlayDialogue}
                className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold cursor-pointer ${
                  playingLineIdx !== null
                    ? 'bg-[var(--accent-beni)] text-white'
                    : 'bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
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
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {(() => {
              const speakers = Array.from(new Set(lesson.dialogue.lines.map((l) => l.speaker)));
              return lesson.dialogue.lines.map((line, i) => {
                const isSecond = speakers.indexOf(line.speaker) % 2 === 1;
                const isSpeaking = playingLineIdx === i;
                return (
                  <div
                    key={i}
                    className={`flex ${isSecond ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`paper-card w-[90%] sm:w-[82%] rounded-2xl p-4 space-y-1.5 transition-colors ${
                        isSpeaking
                          ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)]'
                          : isSecond
                            ? 'rounded-tr-sm bg-[var(--bg-subtle)]'
                            : 'rounded-tl-sm'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[11px] font-bold ${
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
                      <p className="text-base leading-relaxed font-medium text-[var(--text-primary)]">
                        <JapaneseText text={line.jp} />
                      </p>
                      {state.settings.showRomaji && (
                        <p className="text-xs text-[var(--text-muted)]">{line.romaji}</p>
                      )}
                      <p className="text-xs text-[var(--text-secondary)]">
                        <MeaningText text={line.meaning} itemKey={`${lesson.id}-dlg-${i}`} />
                      </p>
                    </div>
                  </div>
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

      {/* Prev / Next Bab Footer */}
      {tab !== 'quiz' && (
        <div className="flex items-center justify-between gap-3 border-t border-[var(--border)] pt-5">
          {prevId ? (
            <Link
              to={`/materi/${prevId}`}
              className="paper-card inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-xs font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <ArrowLeft className="h-4 w-4" /> Bab {lesson.number - 1}
            </Link>
          ) : (
            <span />
          )}
          {nextId ? (
            <Link
              to={`/materi/${nextId}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--accent-beni)] px-4 text-xs font-bold text-white hover:bg-[var(--accent-beni-hover)]"
            >
              Bab {lesson.number + 1} <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <Link
              to="/quiz"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--accent-matcha)] px-4 text-xs font-bold text-white"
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
