import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BatteryCharging,
  Check,
  Download,
  Moon,
  Search,
  Sun,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { conjugateAdjective, conjugateVerb } from '../lib/conjugator';
import { loadConjugationData, loadKanaData } from '../lib/dataLoader';
import { speakJapanese } from '../lib/tts';
import { useAppStore } from '../store/useAppStore';
import type {
  ColorPalette,
  ConjugationAdjectivePreset,
  ConjugationData,
  ConjugationVerbPreset,
  JapaneseFont,
  KanaCell,
  KanaData,
  ThemeMode,
} from '../types/content';
import { SpeakButton } from '../components/japanese/SpeakButton';
import { JapaneseText } from '../components/japanese/JapaneseText';
import { ErrorCard, LoadingCard } from '../components/common/StateViews';
import { Toast } from '../components/common/Toast';
import { SlidingTabs } from '../components/motion/SlidingTabs';
import { BOUNCY_SPRING } from '../lib/motionPresets';

type ToolsTab = 'konjugasi' | 'kana' | 'pengaturan';

const PALETTE_OPTIONS: Array<{
  id: ColorPalette;
  name: string;
  desc: string;
  swatches: [string, string, string];
}> = [
  {
    id: 'sakura',
    name: 'Sakura Mochi',
    desc: 'Pink sakura, mint & krem hangat',
    swatches: ['#E0477B', '#4D78E3', '#2BA175'],
  },
  {
    id: 'matcha',
    name: 'Matcha Latte',
    desc: 'Hijau matcha, peach & susu',
    swatches: ['#2D9566', '#DC684A', '#E6B24C'],
  },
  {
    id: 'soda',
    name: 'Cream Soda',
    desc: 'Biru langit, berry & melon',
    swatches: ['#2D80DC', '#DF5288', '#23A294'],
  },
];

const JP_FONT_OPTIONS: Array<{
  id: JapaneseFont;
  name: string;
  desc: string;
  family: string;
}> = [
  {
    id: 'klee',
    name: 'Klee One',
    desc: 'Gaya buku pelajaran, goresan jelas',
    family: "'Klee One', 'Hiragino Sans', 'Yu Gothic', sans-serif",
  },
  {
    id: 'zen-maru',
    name: 'Zen Maru Gothic',
    desc: 'Bulat cute tapi ramping',
    family: "'Zen Maru Gothic', 'Hiragino Maru Gothic ProN', 'Yu Gothic', sans-serif",
  },
  {
    id: 'biz-ud',
    name: 'BIZ UDPGothic',
    desc: 'Tajam Universal Design',
    family: "'BIZ UDPGothic', 'Yu Gothic', 'Meiryo', sans-serif",
  },
  {
    id: 'noto',
    name: 'Noto Sans JP',
    desc: 'Standar modern bersih',
    family: "'Noto Sans JP', 'Hiragino Kaku Gothic ProN', 'Yu Gothic', sans-serif",
  },
];

export const ToolsPage: React.FC = () => {
  const { state, updateSettings, exportBackup, importBackup, resetProgress } = useAppStore();
  const [tab, setTab] = useState<ToolsTab>('konjugasi');
  const [toast, setToast] = useState<{ msg: string; tone?: 'info' | 'success' | 'error' } | null>(
    null,
  );

  // Conjugation state
  const [conjData, setConjData] = useState<ConjugationData | null>(null);
  const [conjFilter, setConjFilter] = useState<'semua' | 'g1' | 'g2' | 'g3' | 'adj-i' | 'adj-na'>(
    'semua',
  );
  const [conjSearch, setConjSearch] = useState('');
  const [selectedWord, setSelectedWord] = useState<
    | { kind: 'verb'; item: ConjugationVerbPreset }
    | { kind: 'adj'; item: ConjugationAdjectivePreset }
    | null
  >(null);

  // Kana state
  const [kanaData, setKanaData] = useState<KanaData | null>(null);
  const [kanaScript, setKanaScript] = useState<'hiragana' | 'katakana'>('hiragana');
  const [kanaGroup, setKanaGroup] = useState<'seion' | 'dakuten' | 'handakuten' | 'yoon'>('seion');

  // Loading & error
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Reset confirmation
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadRefs = () => {
    setLoading(true);
    setError(null);
    Promise.all([loadConjugationData(), loadKanaData()])
      .then(([c, k]) => {
        setConjData(c);
        setKanaData(k);
        if (c.verbs.length > 0) {
          setSelectedWord({ kind: 'verb', item: c.verbs[0] });
        }
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadRefs();
  }, []);

  const wordList = useMemo(() => {
    if (!conjData) return [];
    const q = conjSearch.trim().toLowerCase();
    const verbs = conjData.verbs
      .filter((v) => {
        if (conjFilter === 'g1' && v.group !== 1) return false;
        if (conjFilter === 'g2' && v.group !== 2) return false;
        if (conjFilter === 'g3' && v.group !== 3) return false;
        if (conjFilter === 'adj-i' || conjFilter === 'adj-na') return false;
        if (!q) return true;
        return (
          v.dict.includes(q) ||
          v.reading.includes(q) ||
          v.romaji.toLowerCase().includes(q) ||
          v.meaning.toLowerCase().includes(q)
        );
      })
      .map((item) => ({ kind: 'verb' as const, item }));

    const adjs = conjData.adjectives
      .filter((a) => {
        if (conjFilter === 'g1' || conjFilter === 'g2' || conjFilter === 'g3') return false;
        if (conjFilter === 'adj-i' && a.type !== 'i') return false;
        if (conjFilter === 'adj-na' && a.type !== 'na') return false;
        if (!q) return true;
        return (
          a.dict.includes(q) ||
          a.reading.includes(q) ||
          a.romaji.toLowerCase().includes(q) ||
          a.meaning.toLowerCase().includes(q)
        );
      })
      .map((item) => ({ kind: 'adj' as const, item }));

    return [...verbs, ...adjs];
  }, [conjData, conjFilter, conjSearch]);

  const conjugatedForms = useMemo(() => {
    if (!selectedWord) return [];
    return selectedWord.kind === 'verb'
      ? conjugateVerb(selectedWord.item)
      : conjugateAdjective(selectedWord.item);
  }, [selectedWord]);

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const res = importBackup(text);
      if (res.ok) {
        setToast({ msg: 'Backup progres berhasil diimpor!', tone: 'success' });
      } else {
        setToast({ msg: res.error ?? 'Backup gagal diimpor.', tone: 'error' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSpeakKana = (cell: KanaCell) => {
    const res = speakJapanese(cell.kana, state.settings.ttsRate);
    if (!res.supported) {
      setToast({ msg: 'Browser belum mendukung audio TTS.', tone: 'error' });
    } else if (!res.hasJapaneseVoice) {
      setToast({ msg: 'Suara Jepang belum terpasang di perangkat.', tone: 'info' });
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-black tracking-tight text-[var(--text-primary)]">
          Alat &amp; Referensi
        </h1>
        <p className="text-sm font-medium text-[var(--text-secondary)]">
          Tabel konjugasi interaktif, Kana stiker, tema warna cute, hemat baterai, dan backup JSON.
        </p>
      </div>

      {/* Sliding Tabs */}
      <SlidingTabs
        layoutId="tools-tab"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'konjugasi', label: 'Konjugasi' },
          { id: 'kana', label: 'Kana' },
          { id: 'pengaturan', label: 'Pengaturan' },
        ]}
      />

      {loading && tab !== 'pengaturan' && <LoadingCard label="Memuat data referensi..." />}
      {error && tab !== 'pengaturan' && <ErrorCard message={error} onRetry={loadRefs} />}

      <AnimatePresence mode="wait">
        {/* TAB 1: KONJUGASI INTERAKTIF */}
        {tab === 'konjugasi' && !loading && !error && conjData && (
          <motion.div
            key="tools-konjugasi"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="space-y-4"
          >
            <div className="paper-card flex items-center gap-2 rounded-2xl px-3.5 py-2">
              <Search className="h-4 w-4 shrink-0 text-[var(--accent-beni)]" />
              <input
                type="search"
                value={conjSearch}
                onChange={(e) => setConjSearch(e.target.value)}
                placeholder="Cari kata kerja atau kata sifat..."
                className="w-full bg-transparent text-sm font-medium focus:outline-none placeholder:text-[var(--text-muted)]"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'semua', label: 'Semua' },
                  { id: 'g1', label: 'Kel. I (Godan)' },
                  { id: 'g2', label: 'Kel. II (Ichidan)' },
                  { id: 'g3', label: 'Kel. III' },
                  { id: 'adj-i', label: 'Sifat-い' },
                  { id: 'adj-na', label: 'Sifat-な' },
                ] as const
              ).map((f) => (
                <motion.button
                  key={f.id}
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={() => setConjFilter(f.id)}
                  className={`min-h-8 whitespace-nowrap rounded-full border-[1.5px] px-3 text-xs font-bold cursor-pointer ${
                    conjFilter === f.id
                      ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                      : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {f.label}
                </motion.button>
              ))}
            </div>

            {/* Horizontal Chip Picker */}
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {wordList.map((entry) => {
                const isSelected =
                  selectedWord?.kind === entry.kind && selectedWord.item.id === entry.item.id;
                return (
                  <motion.button
                    key={`${entry.kind}-${entry.item.id}`}
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    onClick={() => setSelectedWord(entry)}
                    className={`shrink-0 rounded-2xl border-[1.5px] px-3.5 py-2 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[var(--accent-beni)] bg-[var(--accent-beni-soft)]'
                        : 'border-[var(--border)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="font-jp text-base font-normal text-[var(--text-primary)]">
                      {entry.item.dict}
                    </div>
                    <div className="text-[11px] font-medium text-[var(--text-muted)]">
                      {entry.item.meaning}
                    </div>
                  </motion.button>
                );
              })}
            </div>

            {selectedWord && (
              <motion.div
                key={`${selectedWord.kind}-${selectedWord.item.id}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18 }}
                className="paper-card rounded-3xl p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-3.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-xl bg-[var(--accent-indigo-soft)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--accent-indigo)]">
                        {selectedWord.kind === 'verb'
                          ? `Kelompok ${selectedWord.item.group}`
                          : selectedWord.item.type === 'i'
                            ? 'Kata Sifat-い'
                            : 'Kata Sifat-な'}
                      </span>
                      <span className="text-xs font-bold text-[var(--text-muted)]">
                        {selectedWord.item.level}
                      </span>
                    </div>
                    <div className="mt-1 flex items-baseline gap-2.5">
                      <h2 className="font-jp text-2xl font-normal text-[var(--text-primary)]">
                        {selectedWord.item.dict}
                      </h2>
                      <span className="font-jp text-sm font-normal text-[var(--text-secondary)]">
                        {selectedWord.item.reading}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-[var(--text-secondary)]">
                      {selectedWord.item.meaning} ({selectedWord.item.romaji})
                    </p>
                  </div>
                  <SpeakButton
                    text={selectedWord.item.dict}
                    onNotice={(msg) => setToast({ msg })}
                  />
                </div>

                <div className="divide-y divide-[var(--border)]">
                  {conjugatedForms.map((f) => (
                    <div
                      key={f.id}
                      className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                    >
                      <div className="flex items-start justify-between gap-2 sm:block min-w-0">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-extrabold text-[var(--text-primary)]">
                              {f.label}
                            </span>
                            <span className="rounded-lg bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                              {f.levelTag}
                            </span>
                          </div>
                          <p className="text-[11px] font-medium text-[var(--text-muted)]">{f.shortHint}</p>
                        </div>
                        <SpeakButton
                          text={f.kanji}
                          className="h-8 w-8 min-h-8 min-w-8 rounded-lg sm:hidden"
                          onNotice={(msg) => setToast({ msg })}
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2.5 sm:justify-end sm:min-w-0">
                        <div className="min-w-0 flex-1 rounded-xl bg-[var(--bg-subtle)]/70 px-3 py-2 sm:flex-initial sm:bg-transparent sm:p-0 sm:text-right">
                          <div className="font-jp text-base font-normal text-[var(--text-primary)] break-words">
                            <span>{f.stem}</span>
                            <span className="text-[var(--accent-beni)]">{f.ending}</span>
                          </div>
                          <div className="text-[11px] font-medium text-[var(--text-muted)] break-words leading-snug">
                            {state.settings.showFurigana ? f.kana : ''} {f.romaji}
                          </div>
                        </div>
                        <SpeakButton
                          text={f.kanji}
                          className="hidden sm:inline-flex h-8 w-8 min-h-8 min-w-8 rounded-lg"
                          onNotice={(msg) => setToast({ msg })}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {conjData.rules.length > 0 && (
              <div className="space-y-2.5 pt-2">
                <h2 className="text-sm font-extrabold text-[var(--text-secondary)]">
                  Ringkasan Rumus Perubahan
                </h2>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {conjData.rules.map((r) => (
                    <div key={r.id} className="paper-card rounded-3xl p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-extrabold text-[var(--text-primary)]">{r.name}</span>
                        <span className="rounded-lg bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                          {r.level}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-[var(--text-secondary)]">{r.summary}</p>
                      <p className="rounded-xl bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--accent-beni)]">
                        <JapaneseText text={r.pattern} />
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        <JapaneseText text={r.example} />
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* TAB 2: CHEAT-SHEET KANA */}
        {tab === 'kana' && !loading && !error && kanaData && (
          <motion.div
            key="tools-kana"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="space-y-4"
          >
            <SlidingTabs
              layoutId="kana-script-tab"
              value={kanaScript}
              onChange={setKanaScript}
              size="sm"
              tabs={[
                { id: 'hiragana', label: 'Hiragana' },
                { id: 'katakana', label: 'Katakana' },
              ]}
            />

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'seion', label: 'Dasar (Seion)' },
                  { id: 'dakuten', label: 'Dakuten (゛)' },
                  { id: 'handakuten', label: 'Handakuten (゜)' },
                  { id: 'yoon', label: 'Gabungan (Yoon)' },
                ] as const
              ).map((g) => (
                <motion.button
                  key={g.id}
                  type="button"
                  whileTap={{ scale: 0.92 }}
                  onClick={() => setKanaGroup(g.id)}
                  className={`min-h-8 whitespace-nowrap rounded-full border-[1.5px] px-3 text-xs font-bold cursor-pointer ${
                    kanaGroup === g.id
                      ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                      : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {g.label}
                </motion.button>
              ))}
            </div>

            <p className="text-xs font-semibold text-[var(--text-muted)]">
              Ketuk tuts stiker huruf mana saja untuk mendengar pelafalannya.
            </p>

            <div className="paper-card rounded-3xl p-3 sm:p-4 space-y-2">
              {kanaData[kanaScript][kanaGroup].map((row, rIdx) => (
                <div
                  key={rIdx}
                  className={`grid gap-2 ${kanaGroup === 'yoon' ? 'grid-cols-3' : 'grid-cols-5'}`}
                >
                  {row.map((cell, cIdx) =>
                    cell ? (
                      <motion.button
                        key={`${kanaScript}-${kanaGroup}-${rIdx}-${cIdx}`}
                        type="button"
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.86, y: 2 }}
                        transition={BOUNCY_SPRING}
                        onClick={() => handleSpeakKana(cell)}
                        className="btn-squishy-soft flex min-h-16 flex-col items-center justify-center rounded-2xl hover:border-[var(--accent-beni)] hover:bg-[var(--accent-beni-soft)] cursor-pointer"
                      >
                        <span className="font-jp text-2xl font-normal text-[var(--text-primary)]">
                          {cell.kana}
                        </span>
                        <span className="text-[11px] font-bold text-[var(--text-muted)]">
                          {cell.romaji}
                        </span>
                      </motion.button>
                    ) : (
                      <div key={cIdx} className="min-h-16 rounded-2xl bg-transparent" />
                    ),
                  )}
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* TAB 3: PENGATURAN, THEME SWITCHER & BACKUP */}
        {tab === 'pengaturan' && (
          <motion.div
            key="tools-settings"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="space-y-4"
          >
            {/* 3 Cute Color Palettes */}
            <div className="paper-card rounded-3xl p-5 space-y-3">
              <div>
                <h2 className="text-sm font-black text-[var(--text-primary)]">
                  Tema Warna Cute
                </h2>
                <p className="text-xs font-medium text-[var(--text-muted)]">
                  Pilih palet favoritmu — tersedia versi Light &amp; Cozy Night Dark untuk ketiganya.
                </p>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {PALETTE_OPTIONS.map((p) => {
                  const active = state.settings.colorPalette === p.id;
                  return (
                    <motion.button
                      key={p.id}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => {
                        updateSettings({ colorPalette: p.id });
                        setToast({ msg: `Tema diganti ke ${p.name}!`, tone: 'success' });
                      }}
                      className={`relative flex flex-col items-start gap-2 rounded-2xl border-2 p-3.5 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[var(--accent-beni)] bg-[var(--accent-beni-soft)]/70'
                          : 'border-[var(--border)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          {p.swatches.map((hex, i) => (
                            <span
                              key={i}
                              className="h-5 w-5 rounded-full border-2 border-white shadow-sm"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                        {active && (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--btn-primary-bg)] text-white">
                            <Check className="h-3 w-3 stroke-[3]" />
                          </span>
                        )}
                      </div>
                      <div>
                        <div className="text-sm font-black text-[var(--text-primary)]">
                          {p.name}
                        </div>
                        <div className="text-[11px] font-medium text-[var(--text-secondary)]">
                          {p.desc}
                        </div>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* 4 Japanese Font Alternatives with Live Preview */}
            <div className="paper-card rounded-3xl p-5 space-y-3">
              <div>
                <h2 className="text-sm font-black text-[var(--text-primary)]">
                  Font Huruf Jepang
                </h2>
                <p className="text-xs font-medium text-[var(--text-muted)]">
                  Semua font memakai bobot ringan (400) supaya bentuk goresan kanji konsisten, jelas, dan tidak terlalu tebal.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {JP_FONT_OPTIONS.map((opt) => {
                  const active = state.settings.japaneseFont === opt.id;
                  return (
                    <motion.button
                      key={opt.id}
                      type="button"
                      whileTap={{ scale: 0.95 }}
                      onClick={() => {
                        updateSettings({ japaneseFont: opt.id });
                        setToast({ msg: `Font Jepang diganti ke ${opt.name}!`, tone: 'success' });
                      }}
                      className={`relative flex flex-col items-start gap-1.5 rounded-2xl border-2 p-3 text-left transition-colors cursor-pointer min-w-0 ${
                        active
                          ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)]/70'
                          : 'border-[var(--border)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex w-full items-start justify-between gap-1">
                        <span className="text-xs font-black text-[var(--text-primary)] leading-tight">
                          {opt.name}
                        </span>
                        {active && (
                          <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[var(--btn-indigo-bg)] text-white">
                            <Check className="h-3 w-3 stroke-[3]" />
                          </span>
                        )}
                      </div>
                      <span
                        className="w-full text-[15px] text-[var(--text-primary)] leading-snug"
                        style={{
                          fontFamily: opt.family,
                          fontWeight: 400,
                          fontSynthesisWeight: 'none',
                        }}
                      >
                        曜日 さくら
                      </span>
                      <span className="text-[10px] font-medium leading-tight text-[var(--text-secondary)]">
                        {opt.desc}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* Appearance (Light / Dark / System) */}
            <div className="paper-card rounded-3xl p-5 space-y-3">
              <h2 className="text-sm font-black text-[var(--text-primary)]">Mode Kecerahan</h2>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'light', label: 'Terang', icon: Sun },
                    { id: 'dark', label: 'Gelap', icon: Moon },
                    { id: 'system', label: 'Sistem', icon: null },
                  ] as Array<{ id: ThemeMode; label: string; icon: React.ElementType | null }>
                ).map(({ id, label, icon: Icon }) => (
                  <motion.button
                    key={id}
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => updateSettings({ theme: id })}
                    className={`flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border-[1.5px] text-xs font-extrabold cursor-pointer ${
                      state.settings.theme === id
                        ? 'border-[var(--accent-beni)] bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
                        : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {Icon && <Icon className="h-3.5 w-3.5" />}
                    {label}
                  </motion.button>
                ))}
              </div>
            </div>

            {/* Animasi Ringan (Hemat Baterai) */}
            <div className="paper-card rounded-3xl p-5 space-y-3">
              <h2 className="text-sm font-black text-[var(--text-primary)]">Animasi &amp; Baterai</h2>
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => updateSettings({ reducedMotion: !state.settings.reducedMotion })}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border-[1.5px] border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-3 text-left cursor-pointer"
              >
                <div className="flex items-start gap-2.5">
                  <BatteryCharging className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-matcha)]" />
                  <div>
                    <div className="text-sm font-extrabold text-[var(--text-primary)]">
                      Animasi Ringan (Hemat Baterai)
                    </div>
                    <div className="text-xs font-medium text-[var(--text-muted)]">
                      Kurangi gerak membal &amp; confetti agar nyaman dan irit baterai saat di perjalanan.
                    </div>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold ${
                    state.settings.reducedMotion
                      ? 'bg-[var(--btn-matcha-bg)] text-white'
                      : 'bg-[var(--bg-inset)] text-[var(--text-secondary)]'
                  }`}
                >
                  {state.settings.reducedMotion ? 'ON' : 'OFF'}
                </span>
              </motion.button>
            </div>

            {/* Reading Defaults */}
            <div className="paper-card rounded-3xl p-5 space-y-3">
              <h2 className="text-sm font-black text-[var(--text-primary)]">
                Default Tampilan Baca
              </h2>
              {(
                [
                  {
                    key: 'showFurigana',
                    label: 'Tampilkan Furigana',
                    desc: 'Cara baca hiragana kecil di atas huruf kanji.',
                  },
                  {
                    key: 'showRomaji',
                    label: 'Tampilkan Romaji',
                    desc: 'Bantuan ejaan alfabet Latin di bawah teks Jepang.',
                  },
                  {
                    key: 'hideMeaning',
                    label: 'Mode Intip Arti Default',
                    desc: 'Sembunyikan terjemahan Indonesia (blur) untuk latihan mandiri.',
                  },
                ] as const
              ).map((opt) => (
                <motion.button
                  key={opt.key}
                  type="button"
                  whileTap={{ scale: 0.98 }}
                  onClick={() => updateSettings({ [opt.key]: !state.settings[opt.key] })}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border-[1.5px] border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-3 text-left cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-bold text-[var(--text-primary)]">{opt.label}</div>
                    <div className="text-xs font-medium text-[var(--text-muted)]">{opt.desc}</div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold ${
                      state.settings[opt.key]
                        ? 'bg-[var(--btn-matcha-bg)] text-white'
                        : 'bg-[var(--bg-inset)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {state.settings[opt.key] ? 'ON' : 'OFF'}
                  </span>
                </motion.button>
              ))}

              <div className="pt-1 space-y-2">
                <div className="text-xs font-extrabold text-[var(--text-secondary)]">
                  Kecepatan Suara (TTS Jepang)
                </div>
                <div className="flex gap-2">
                  {([1, 0.75] as const).map((r) => (
                    <motion.button
                      key={r}
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => updateSettings({ ttsRate: r })}
                      className={`min-h-10 flex-1 rounded-2xl border-[1.5px] text-xs font-extrabold cursor-pointer ${
                        state.settings.ttsRate === r
                          ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                          : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {r === 1 ? 'Normal (1.0x)' : 'Pelan (0.75x)'}
                    </motion.button>
                  ))}
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    onClick={() => {
                      const res = speakJapanese('こんにちは、よろしくおねがいします。', state.settings.ttsRate);
                      if (!res.supported) {
                        setToast({ msg: 'TTS tidak didukung di browser ini.', tone: 'error' });
                      } else if (!res.hasJapaneseVoice) {
                        setToast({ msg: 'Suara Jepang tidak terdeteksi.', tone: 'info' });
                      }
                    }}
                    className="btn-squishy-soft inline-flex min-h-10 items-center gap-1.5 rounded-2xl px-3.5 text-xs font-extrabold text-[var(--text-primary)] cursor-pointer"
                  >
                    <Volume2 className="h-4 w-4" /> Tes
                  </motion.button>
                </div>
              </div>
            </div>

            {/* Backup JSON */}
            <div className="paper-card rounded-3xl p-5 space-y-3">
              <div>
                <h2 className="text-sm font-black text-[var(--text-primary)]">
                  Backup &amp; Pulihkan Progres (.json)
                </h2>
                <p className="mt-0.5 text-xs font-medium text-[var(--text-secondary)]">
                  Semua progres &amp; tema pilihanmu disimpan lokal. Export berkala untuk cadangan.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-2.5">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => {
                    exportBackup();
                    setToast({ msg: 'File backup JSON berhasil diunduh.', tone: 'success' });
                  }}
                  className="btn-squishy-indigo inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl px-4 text-xs font-extrabold cursor-pointer"
                >
                  <Download className="h-4 w-4" /> Export Progres (.json)
                </motion.button>
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-squishy-soft inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl px-4 text-xs font-extrabold text-[var(--text-primary)] cursor-pointer"
                >
                  <Upload className="h-4 w-4" /> Import Progres (.json)
                </motion.button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={handleImportFile}
                />
              </div>
            </div>

            {/* Reset */}
            <div className="paper-card rounded-3xl p-5 space-y-3">
              <div>
                <h2 className="text-sm font-black text-[var(--accent-beni)]">Reset Progres</h2>
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  Menghapus seluruh bab selesai, status kanji, kosakata hafal, soal salah, dan riwayat quiz. Pengaturan tema tetap tersimpan.
                </p>
              </div>
              {!confirmReset ? (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-2xl border-[1.5px] border-[var(--accent-beni)] px-4 text-xs font-extrabold text-[var(--accent-beni)] cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" /> Reset Semua Progres
                </motion.button>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => {
                      resetProgress();
                      setConfirmReset(false);
                      setToast({ msg: 'Semua progres telah direset.', tone: 'info' });
                    }}
                    className="btn-squishy-primary min-h-10 rounded-2xl px-4 text-xs font-extrabold cursor-pointer"
                  >
                    Ya, Hapus Permanen
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    onClick={() => setConfirmReset(false)}
                    className="btn-squishy-soft min-h-10 rounded-2xl px-4 text-xs font-bold text-[var(--text-secondary)] cursor-pointer"
                  >
                    Batal
                  </motion.button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Toast
        message={toast?.msg ?? null}
        tone={toast?.tone}
        onClose={() => setToast(null)}
      />
    </div>
  );
};
