import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  Clock,
  Play,
  RotateCcw,
  Trash2,
  Zap,
} from 'lucide-react';
import {
  loadLessonIndex,
  loadLevelQuizBank,
  loadQuickDrillPool,
  type QuickDrillCategory,
} from '../lib/dataLoader';
import { buildJlptSimulation } from '../lib/quizUtils';
import { useAppStore } from '../store/useAppStore';
import type {
  ActiveJlptSession,
  LessonIndexItem,
  Level,
  QuizQuestion,
} from '../types/content';
import { QuizRunner } from '../components/quiz/QuizRunner';
import { JapaneseText } from '../components/japanese/JapaneseText';
import { ReadingControlsBar } from '../components/japanese/ReadingControlsBar';
import { Toast } from '../components/common/Toast';
import { MochiNeko } from '../components/cute/MochiNeko';
import { SlidingTabs } from '../components/motion/SlidingTabs';
import { BOUNCY_SPRING } from '../lib/motionPresets';

type HubTab = 'level' | 'materi' | 'wrong';

type ActiveRun =
  | {
      mode: 'instant';
      title: string;
      kind: 'quick-drill' | 'wrong-review';
      level?: Level;
      questions: QuizQuestion[];
      resolveWrongOnCorrect?: boolean;
    }
  | {
      mode: 'exam';
      session: ActiveJlptSession;
    };

export const QuizHubPage: React.FC = () => {
  const { state, clearWrongQuestions, saveActiveJlpt } = useAppStore();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialTabParam = searchParams.get('tab') as HubTab | null;
  const [tab, setTab] = useState<HubTab>(
    initialTabParam && ['level', 'materi', 'wrong'].includes(initialTabParam)
      ? initialTabParam
      : 'level',
  );

  const [level, setLevel] = useState<Level>('N5');
  const [drillCount, setDrillCount] = useState<10 | 20 | 30>(10);
  const [drillCategory, setDrillCategory] = useState<QuickDrillCategory>('semua');
  const [examTimerOn, setExamTimerOn] = useState(true);
  const [wrongFilter, setWrongFilter] = useState<'semua' | Level>('semua');
  const [lessons, setLessons] = useState<LessonIndexItem[]>([]);
  const [materiLevel, setMateriLevel] = useState<Level>('N5');
  const [busy, setBusy] = useState(false);
  const [activeRun, setActiveRun] = useState<ActiveRun | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    loadLessonIndex().then(setLessons).catch(() => undefined);
  }, []);

  const wrongEntries = useMemo(() => {
    return Object.values(state.progress.wrongQuestions)
      .filter((r) => (wrongFilter === 'semua' ? true : r.question.level === wrongFilter))
      .sort((a, b) => b.lastWrongAt - a.lastWrongAt);
  }, [state.progress.wrongQuestions, wrongFilter]);

  const totalWrong = Object.keys(state.progress.wrongQuestions).length;

  const bestScoreByLesson = useMemo(() => {
    const map: Record<string, number> = {};
    for (const h of state.progress.quizHistory) {
      if (h.lessonId && (map[h.lessonId] === undefined || h.percent > map[h.lessonId])) {
        map[h.lessonId] = h.percent;
      }
    }
    return map;
  }, [state.progress.quizHistory]);

  const startQuickDrill = async () => {
    setBusy(true);
    try {
      const qs = await loadQuickDrillPool(level, drillCategory, drillCount);
      if (qs.length === 0) {
        setToast('Belum ada soal yang sesuai filter.');
        return;
      }
      setActiveRun({
        mode: 'instant',
        title: `Quick Drill ${level} (${qs.length} Soal)`,
        kind: 'quick-drill',
        level,
        questions: qs,
      });
    } catch {
      setToast('Gagal memuat bank soal. Cek koneksi atau cache offline.');
    } finally {
      setBusy(false);
    }
  };

  const startJlptSim = async () => {
    setBusy(true);
    try {
      const bank = await loadLevelQuizBank(level);
      const session = buildJlptSimulation(bank);
      session.timerEnabled = examTimerOn;
      setActiveRun({ mode: 'exam', session });
    } catch {
      setToast('Gagal memulai simulasi JLPT.');
    } finally {
      setBusy(false);
    }
  };

  const resumeSavedSim = () => {
    const saved = state.progress.activeJlptSession;
    if (!saved) return;
    setActiveRun({ mode: 'exam', session: saved });
  };

  const startWrongReview = () => {
    if (wrongEntries.length === 0) return;
    setActiveRun({
      mode: 'instant',
      title: `Ulangi Soal Salah (${wrongEntries.length})`,
      kind: 'wrong-review',
      level: wrongFilter === 'semua' ? undefined : wrongFilter,
      questions: wrongEntries.map((e) => e.question),
      resolveWrongOnCorrect: true,
    });
  };

  if (activeRun) {
    return (
      <div className="space-y-4">
        <ReadingControlsBar compact hideMeaningToggle />
        {activeRun.mode === 'instant' ? (
          <QuizRunner
            title={activeRun.title}
            kind={activeRun.kind}
            level={activeRun.level}
            questions={activeRun.questions}
            mode="instant"
            resolveWrongOnCorrect={activeRun.resolveWrongOnCorrect}
            onExit={() => setActiveRun(null)}
            onNotice={setToast}
          />
        ) : (
          <QuizRunner
            title={activeRun.session.title}
            kind="jlpt-sim"
            level={activeRun.session.level}
            questions={activeRun.session.questions}
            mode="exam"
            initialExamSession={activeRun.session}
            sectionRanges={activeRun.session.sectionRanges}
            timerEnabled={activeRun.session.timerEnabled}
            initialRemainingSeconds={activeRun.session.remainingSeconds}
            passingScorePercent={activeRun.session.passingScorePercent}
            onExit={() => setActiveRun(null)}
            onNotice={setToast}
          />
        )}
        <Toast message={toast} onClose={() => setToast(null)} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-black tracking-tight text-[var(--text-primary)]">
          Pusat Quiz &amp; Simulasi
        </h1>
        <p className="text-sm font-medium text-[var(--text-secondary)]">
          Latihan cepat per bab, Quick Drill acak, Simulasi JLPT, hingga ulangi soal salah bareng Mochi-Neko.
        </p>
      </div>

      {/* Sliding Hub Tabs */}
      <SlidingTabs
        layoutId="quiz-hub-tab"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'level', label: 'Per Level' },
          { id: 'materi', label: 'Per Materi' },
          { id: 'wrong', label: totalWrong > 0 ? `Salah (${totalWrong})` : 'Soal Salah' },
        ]}
      />

      <AnimatePresence mode="wait">
        {/* TAB 1: QUIZ PER LEVEL */}
        {tab === 'level' && (
          <motion.div
            key="quiz-level"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="space-y-4"
          >
            {state.progress.activeJlptSession && (
              <motion.div
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={BOUNCY_SPRING}
                className="paper-card flex flex-wrap items-center justify-between gap-3 rounded-3xl border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] p-4"
              >
                <div>
                  <div className="text-xs font-extrabold text-[var(--accent-indigo)]">
                    Sesi Tersimpan
                  </div>
                  <div className="text-sm font-black text-[var(--text-primary)]">
                    {state.progress.activeJlptSession.title} — Soal{' '}
                    {state.progress.activeJlptSession.currentIndex + 1}/
                    {state.progress.activeJlptSession.questions.length}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => saveActiveJlpt(null)}
                    className="btn-squishy-soft min-h-9 rounded-xl px-3 text-xs font-bold text-[var(--text-secondary)] cursor-pointer"
                  >
                    Hapus
                  </button>
                  <button
                    type="button"
                    onClick={resumeSavedSim}
                    className="btn-squishy-indigo inline-flex min-h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-extrabold cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" /> Lanjutkan
                  </button>
                </div>
              </motion.div>
            )}

            <div className="grid grid-cols-2 gap-2">
              {(['N5', 'N4'] as const).map((lvl) => (
                <motion.button
                  key={lvl}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setLevel(lvl)}
                  className={`min-h-12 rounded-2xl border-2 text-sm font-black transition-colors cursor-pointer ${
                    level === lvl
                      ? lvl === 'N5'
                        ? 'border-[var(--accent-beni)] bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
                        : 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                      : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  Level JLPT {lvl}
                </motion.button>
              ))}
            </div>

            {/* Quick Drill Card */}
            <div className="paper-card rounded-3xl p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-matcha-soft)] text-[var(--accent-matcha)]">
                  <Zap className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-black text-[var(--text-primary)]">
                    Quick Drill {level}
                  </h2>
                  <p className="text-xs font-medium text-[var(--text-secondary)]">
                    Koreksi langsung per soal + pembahasan. Cocok untuk latihan singkat di KRL/bus.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-extrabold text-[var(--text-secondary)]">Jumlah Soal</span>
                <div className="grid grid-cols-3 gap-2">
                  {([10, 20, 30] as const).map((n) => (
                    <motion.button
                      key={n}
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      onClick={() => setDrillCount(n)}
                      className={`min-h-10 rounded-2xl border-[1.5px] text-xs font-extrabold cursor-pointer ${
                        drillCount === n
                          ? 'border-[var(--accent-beni)] bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
                          : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {n} Soal
                    </motion.button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-extrabold text-[var(--text-secondary)]">Kategori</span>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'semua', label: 'Semua' },
                      { id: 'kosakata', label: 'Kosakata' },
                      { id: 'kanji', label: 'Kanji' },
                      { id: 'tata-bahasa', label: 'Tata Bahasa' },
                      { id: 'bacaan', label: 'Bacaan' },
                      { id: 'susun-kalimat', label: 'Susun Kalimat' },
                    ] as const
                  ).map((c) => (
                    <motion.button
                      key={c.id}
                      type="button"
                      whileTap={{ scale: 0.92 }}
                      onClick={() => setDrillCategory(c.id)}
                      className={`min-h-9 rounded-full border-[1.5px] px-3.5 text-xs font-bold cursor-pointer ${
                        drillCategory === c.id
                          ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                          : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {c.label}
                    </motion.button>
                  ))}
                </div>
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={startQuickDrill}
                disabled={busy}
                className="btn-squishy-primary inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold disabled:opacity-50 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" /> Mulai Quick Drill {level}
              </motion.button>
            </div>

            {/* Simulasi JLPT Card */}
            <div className="paper-card rounded-3xl p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]">
                  <Award className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-black text-[var(--text-primary)]">
                    Simulasi Ujian JLPT {level}
                  </h2>
                  <p className="text-xs font-medium text-[var(--text-secondary)]">
                    3 bagian terstruktur: Moji-Goi, Bunpou, dan Dokkai (bacaan singkat). Target lulus ≥60%.
                  </p>
                </div>
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => setExamTimerOn((v) => !v)}
                className="flex w-full items-center justify-between rounded-2xl border-[1.5px] border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-3 text-left cursor-pointer"
              >
                <span className="flex items-center gap-2.5 text-xs font-extrabold text-[var(--text-primary)]">
                  <Clock className="h-4 w-4 text-[var(--accent-indigo)]" />
                  Timer Opsional ({level === 'N5' ? '25 menit' : '35 menit'})
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                    examTimerOn
                      ? 'bg-[var(--btn-indigo-bg)] text-white'
                      : 'bg-[var(--bg-inset)] text-[var(--text-secondary)]'
                  }`}
                >
                  {examTimerOn ? 'AKTIF' : 'MATI (Santai)'}
                </span>
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={startJlptSim}
                disabled={busy}
                className="btn-squishy-indigo inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold disabled:opacity-50 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" /> Mulai Simulasi JLPT {level}
              </motion.button>
            </div>
          </motion.div>
        )}

        {/* TAB 2: QUIZ PER MATERI */}
        {tab === 'materi' && (
          <motion.div
            key="quiz-materi"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="space-y-4"
          >
            <SlidingTabs
              layoutId="quiz-materi-level"
              value={materiLevel}
              onChange={setMateriLevel}
              size="sm"
              tabs={[
                { id: 'N5', label: 'N5 (Bab 1–25)' },
                { id: 'N4', label: 'N4 (Bab 26–50)' },
              ]}
            />

            <div className="grid gap-2.5 sm:grid-cols-2">
              {lessons
                .filter((l) => l.level === materiLevel)
                .map((l) => {
                  const best = bestScoreByLesson[l.id];
                  return (
                    <motion.button
                      key={l.id}
                      type="button"
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => navigate(`/materi/${l.id}?tab=quiz`)}
                      className="paper-card flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left transition-colors hover:border-[var(--accent-beni)] cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-[var(--text-muted)]">
                          Bab {l.number} · {l.quizCount} soal
                        </div>
                        <div className="truncate text-sm font-extrabold text-[var(--text-primary)]">
                          {l.title}
                        </div>
                      </div>
                      {best !== undefined ? (
                        <span
                          className={`shrink-0 rounded-xl px-2.5 py-1 text-xs font-black tabular-nums ${
                            best >= 60
                              ? 'bg-[var(--accent-matcha-soft)] text-[var(--accent-matcha)]'
                              : 'bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
                          }`}
                        >
                          {best}%
                        </span>
                      ) : (
                        <Play className="h-4 w-4 shrink-0 text-[var(--accent-beni)]" />
                      )}
                    </motion.button>
                  );
                })}
            </div>
          </motion.div>
        )}

        {/* TAB 3: ULANGI SOAL SALAH */}
        {tab === 'wrong' && (
          <motion.div
            key="quiz-wrong"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {(['semua', 'N5', 'N4'] as const).map((f) => (
                  <motion.button
                    key={f}
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    onClick={() => setWrongFilter(f)}
                    className={`min-h-8 rounded-full border-[1.5px] px-3 text-xs font-bold capitalize cursor-pointer ${
                      wrongFilter === f
                        ? 'border-[var(--accent-beni)] bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
                        : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {f}
                  </motion.button>
                ))}
              </div>
              {wrongEntries.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    clearWrongQuestions(wrongFilter === 'semua' ? undefined : wrongFilter);
                    setToast('Daftar soal salah dibersihkan.');
                  }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[var(--text-muted)] hover:text-[var(--accent-beni)] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Bersihkan
                </button>
              )}
            </div>

            {wrongEntries.length === 0 ? (
              <div className="paper-card rounded-3xl p-8 text-center space-y-2">
                <MochiNeko mood="sleepy" size={96} className="mx-auto" />
                <p className="text-base font-black text-[var(--text-primary)]">
                  Yeay, antrean soal salah kosong!
                </p>
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  Mochi-Neko bisa tidur tenang. Soal yang keliru nanti otomatis terkumpul di sini.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={startWrongReview}
                  className="btn-squishy-primary inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" /> Latih Ulang {wrongEntries.length} Soal Salah
                </motion.button>
                <p className="text-xs font-medium text-[var(--text-muted)] text-center">
                  Soal yang berhasil dijawab benar akan otomatis hilang dari daftar ini.
                </p>
                <div className="paper-card divide-y divide-[var(--border)] rounded-3xl">
                  {wrongEntries.slice(0, 15).map((rec) => (
                    <div key={rec.question.id} className="p-3.5 space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="text-[var(--accent-indigo)]">
                          {rec.question.level} · {rec.question.category}
                        </span>
                        <span className="text-[var(--accent-beni)]">
                          Salah {rec.wrongCount}×
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[var(--text-primary)] line-clamp-2">
                        <JapaneseText text={rec.question.prompt} />
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <Toast message={toast} onClose={() => setToast(null)} />
    </div>
  );
};
