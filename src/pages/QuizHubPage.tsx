import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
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
import { ReadingControlsBar } from '../components/japanese/ReadingControlsBar';
import { Toast } from '../components/common/Toast';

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
        <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
          Pusat Quiz &amp; Simulasi
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Latihan cepat per bab, Quick Drill acak, Simulasi JLPT (Moji-Goi, Bunpou, Dokkai), hingga ulangi soal salah.
        </p>
      </div>

      {/* Hub Tabs */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
        <button
          type="button"
          onClick={() => setTab('level')}
          className={`min-h-10 rounded-xl px-2 text-xs font-bold cursor-pointer ${
            tab === 'level'
              ? 'bg-[var(--bg-surface)] text-[var(--accent-beni)] shadow-sm'
              : 'text-[var(--text-secondary)]'
          }`}
        >
          Per Level
        </button>
        <button
          type="button"
          onClick={() => setTab('materi')}
          className={`min-h-10 rounded-xl px-2 text-xs font-bold cursor-pointer ${
            tab === 'materi'
              ? 'bg-[var(--bg-surface)] text-[var(--accent-beni)] shadow-sm'
              : 'text-[var(--text-secondary)]'
          }`}
        >
          Per Materi
        </button>
        <button
          type="button"
          onClick={() => setTab('wrong')}
          className={`min-h-10 rounded-xl px-2 text-xs font-bold cursor-pointer ${
            tab === 'wrong'
              ? 'bg-[var(--bg-surface)] text-[var(--accent-beni)] shadow-sm'
              : 'text-[var(--text-secondary)]'
          }`}
        >
          Soal Salah {totalWrong > 0 ? `(${totalWrong})` : ''}
        </button>
      </div>

      {/* TAB 1: QUIZ PER LEVEL */}
      {tab === 'level' && (
        <div className="space-y-4">
          {/* Resume Saved JLPT Simulation Banner */}
          {state.progress.activeJlptSession && (
            <div className="paper-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] p-4">
              <div>
                <div className="text-xs font-bold text-[var(--accent-indigo)]">
                  Sesi Tersimpan
                </div>
                <div className="text-sm font-extrabold text-[var(--text-primary)]">
                  {state.progress.activeJlptSession.title} — Soal{' '}
                  {state.progress.activeJlptSession.currentIndex + 1}/
                  {state.progress.activeJlptSession.questions.length}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => saveActiveJlpt(null)}
                  className="min-h-9 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-secondary)] cursor-pointer"
                >
                  Hapus
                </button>
                <button
                  type="button"
                  onClick={resumeSavedSim}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[var(--accent-indigo)] px-4 text-xs font-bold text-white cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 fill-current" /> Lanjutkan
                </button>
              </div>
            </div>
          )}

          {/* Level Selector */}
          <div className="grid grid-cols-2 gap-2">
            {(['N5', 'N4'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevel(lvl)}
                className={`min-h-12 rounded-2xl border-2 text-sm font-extrabold transition-colors cursor-pointer ${
                  level === lvl
                    ? lvl === 'N5'
                      ? 'border-[var(--accent-beni)] bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
                      : 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                    : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                Level JLPT {lvl}
              </button>
            ))}
          </div>

          {/* Quick Drill Card */}
          <div className="paper-card rounded-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-matcha-soft)] text-[var(--accent-matcha)]">
                <Zap className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-[var(--text-primary)]">
                  Quick Drill {level}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Koreksi langsung per soal + pembahasan. Cocok untuk latihan singkat di KRL/bus.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-bold text-[var(--text-secondary)]">Jumlah Soal</span>
              <div className="grid grid-cols-3 gap-2">
                {([10, 20, 30] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setDrillCount(n)}
                    className={`min-h-10 rounded-xl border text-xs font-bold cursor-pointer ${
                      drillCount === n
                        ? 'border-[var(--accent-beni)] bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
                        : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {n} Soal
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-bold text-[var(--text-secondary)]">Kategori</span>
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
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setDrillCategory(c.id)}
                    className={`min-h-9 rounded-full border px-3.5 text-xs font-semibold cursor-pointer ${
                      drillCategory === c.id
                        ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                        : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={startQuickDrill}
              disabled={busy}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-beni)] text-sm font-bold text-white hover:bg-[var(--accent-beni-hover)] disabled:opacity-50 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" /> Mulai Quick Drill {level}
            </button>
          </div>

          {/* Simulasi JLPT Card */}
          <div className="paper-card rounded-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]">
                <Award className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-[var(--text-primary)]">
                  Simulasi Ujian JLPT {level}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  3 bagian terstruktur: Moji-Goi, Bunpou, dan Dokkai (bacaan singkat). Skor &amp; pembahasan lengkap di akhir, target lulus ≥60%.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setExamTimerOn((v) => !v)}
              className="flex w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-3 text-left cursor-pointer"
            >
              <span className="flex items-center gap-2.5 text-xs font-bold text-[var(--text-primary)]">
                <Clock className="h-4 w-4 text-[var(--accent-indigo)]" />
                Timer Opsional ({level === 'N5' ? '25 menit' : '35 menit'})
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  examTimerOn
                    ? 'bg-[var(--accent-indigo)] text-white'
                    : 'bg-[var(--bg-inset)] text-[var(--text-secondary)]'
                }`}
              >
                {examTimerOn ? 'AKTIF' : 'MATI (Santai)'}
              </span>
            </button>

            <button
              type="button"
              onClick={startJlptSim}
              disabled={busy}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-indigo)] text-sm font-bold text-white disabled:opacity-50 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" /> Mulai Simulasi JLPT {level}
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: QUIZ PER MATERI */}
      {tab === 'materi' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
            {(['N5', 'N4'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setMateriLevel(lvl)}
                className={`min-h-9 rounded-lg text-xs font-bold cursor-pointer ${
                  materiLevel === lvl
                    ? 'bg-[var(--bg-surface)] text-[var(--accent-beni)] shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {lvl === 'N5' ? 'N5 (Bab 1–25)' : 'N4 (Bab 26–50)'}
              </button>
            ))}
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {lessons
              .filter((l) => l.level === materiLevel)
              .map((l) => {
                const best = bestScoreByLesson[l.id];
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => navigate(`/materi/${l.id}?tab=quiz`)}
                    className="paper-card flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-left transition-colors hover:border-[var(--accent-beni)] cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-[var(--text-muted)]">
                        Bab {l.number} · {l.quizCount} soal
                      </div>
                      <div className="truncate text-sm font-bold text-[var(--text-primary)]">
                        {l.title}
                      </div>
                    </div>
                    {best !== undefined ? (
                      <span
                        className={`shrink-0 rounded-lg px-2 py-1 text-xs font-extrabold tabular-nums ${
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
                  </button>
                );
              })}
          </div>
        </div>
      )}

      {/* TAB 3: ULANGI SOAL SALAH */}
      {tab === 'wrong' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(['semua', 'N5', 'N4'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setWrongFilter(f)}
                  className={`min-h-8 rounded-full border px-3 text-xs font-semibold capitalize cursor-pointer ${
                    wrongFilter === f
                      ? 'border-[var(--accent-beni)] bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
                      : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            {wrongEntries.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  clearWrongQuestions(wrongFilter === 'semua' ? undefined : wrongFilter);
                  setToast('Daftar soal salah dibersihkan.');
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--accent-beni)] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Bersihkan
              </button>
            )}
          </div>

          {wrongEntries.length === 0 ? (
            <div className="paper-card rounded-2xl p-8 text-center space-y-2">
              <RotateCcw className="mx-auto h-8 w-8 text-[var(--accent-matcha)]" />
              <p className="text-sm font-bold text-[var(--text-primary)]">
                Antrean soal salah kosong!
              </p>
              <p className="text-xs text-[var(--text-secondary)]">
                Setiap soal yang dijawab salah di Quiz Bab, Quick Drill, atau Simulasi akan otomatis terkumpul di sini.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <button
                type="button"
                onClick={startWrongReview}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-beni)] text-sm font-bold text-white hover:bg-[var(--accent-beni-hover)] cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" /> Latih Ulang {wrongEntries.length} Soal Salah
              </button>
              <p className="text-xs text-[var(--text-muted)] text-center">
                Soal yang berhasil dijawab benar akan otomatis hilang dari daftar ini.
              </p>
              <div className="paper-card divide-y divide-[var(--border)] rounded-2xl">
                {wrongEntries.slice(0, 15).map((rec) => (
                  <div key={rec.question.id} className="p-3.5 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span className="text-[var(--accent-indigo)]">
                        {rec.question.level} · {rec.question.category}
                      </span>
                      <span className="text-[var(--accent-beni)]">
                        Salah {rec.wrongCount}×
                      </span>
                    </div>
                    <p className="text-sm font-medium text-[var(--text-primary)] line-clamp-2">
                      {rec.question.prompt}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <Toast message={toast} onClose={() => setToast(null)} />
    </div>
  );
};
