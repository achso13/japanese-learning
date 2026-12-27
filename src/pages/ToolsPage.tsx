import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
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
  ConjugationAdjectivePreset,
  ConjugationData,
  ConjugationVerbPreset,
  KanaCell,
  KanaData,
  ThemeMode,
} from '../types/content';
import { SpeakButton } from '../components/japanese/SpeakButton';
import { ErrorCard, LoadingCard } from '../components/common/StateViews';
import { Toast } from '../components/common/Toast';

type ToolsTab = 'konjugasi' | 'kana' | 'pengaturan';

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
        <h1 className="text-2xl font-extrabold tracking-tight text-[var(--text-primary)]">
          Alat &amp; Referensi
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Tabel konjugasi interaktif, cheat-sheet Hiragana/Katakana, pengaturan baca, dan backup JSON.
        </p>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
        {(
          [
            { id: 'konjugasi', label: 'Konjugasi' },
            { id: 'kana', label: 'Kana' },
            { id: 'pengaturan', label: 'Pengaturan' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-10 rounded-xl px-2 text-xs font-bold cursor-pointer ${
              tab === t.id
                ? 'bg-[var(--bg-surface)] text-[var(--accent-beni)] shadow-sm'
                : 'text-[var(--text-secondary)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading && tab !== 'pengaturan' && <LoadingCard label="Memuat data referensi..." />}
      {error && tab !== 'pengaturan' && <ErrorCard message={error} onRetry={loadRefs} />}

      {/* TAB 1: KONJUGASI INTERAKTIF */}
      {tab === 'konjugasi' && !loading && !error && conjData && (
        <div className="space-y-4">
          <div className="paper-card flex items-center gap-2 rounded-xl px-3.5 py-2">
            <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
            <input
              type="search"
              value={conjSearch}
              onChange={(e) => setConjSearch(e.target.value)}
              placeholder="Cari kata kerja atau kata sifat..."
              className="w-full bg-transparent text-sm focus:outline-none placeholder:text-[var(--text-muted)]"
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
              <button
                key={f.id}
                type="button"
                onClick={() => setConjFilter(f.id)}
                className={`min-h-8 whitespace-nowrap rounded-full border px-3 text-xs font-semibold cursor-pointer ${
                  conjFilter === f.id
                    ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                    : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Horizontal Chip Picker */}
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {wordList.map((entry) => {
              const isSelected =
                selectedWord?.kind === entry.kind && selectedWord.item.id === entry.item.id;
              return (
                <button
                  key={`${entry.kind}-${entry.item.id}`}
                  type="button"
                  onClick={() => setSelectedWord(entry)}
                  className={`shrink-0 rounded-xl border px-3.5 py-2 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[var(--accent-beni)] bg-[var(--accent-beni-soft)]'
                      : 'border-[var(--border)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="font-jp text-base font-bold text-[var(--text-primary)]">
                    {entry.item.dict}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)]">{entry.item.meaning}</div>
                </button>
              );
            })}
          </div>

          {selectedWord && (
            <div className="paper-card rounded-2xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-3.5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-[var(--accent-indigo-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--accent-indigo)]">
                      {selectedWord.kind === 'verb'
                        ? `Kelompok ${selectedWord.item.group}`
                        : selectedWord.item.type === 'i'
                          ? 'Kata Sifat-い'
                          : 'Kata Sifat-な'}
                    </span>
                    <span className="text-xs font-semibold text-[var(--text-muted)]">
                      {selectedWord.item.level}
                    </span>
                  </div>
                  <div className="mt-1 flex items-baseline gap-2.5">
                    <h2 className="font-jp text-2xl font-extrabold text-[var(--text-primary)]">
                      {selectedWord.item.dict}
                    </h2>
                    <span className="font-jp text-sm text-[var(--text-secondary)]">
                      {selectedWord.item.reading}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)]">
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
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[var(--text-primary)]">
                          {f.label}
                        </span>
                        <span className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                          {f.levelTag}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)]">{f.shortHint}</p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <div className="text-right">
                        <div className="font-jp text-base font-bold text-[var(--text-primary)]">
                          <span>{f.stem}</span>
                          <span className="text-[var(--accent-beni)]">{f.ending}</span>
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {state.settings.showFurigana ? f.kana : ''} {f.romaji}
                        </div>
                      </div>
                      <SpeakButton
                        text={f.kanji}
                        className="h-8 w-8 min-h-8 min-w-8 rounded-lg"
                        onNotice={(msg) => setToast({ msg })}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Quick Rules Summary */}
          {conjData.rules.length > 0 && (
            <div className="space-y-2.5 pt-2">
              <h2 className="text-sm font-bold text-[var(--text-secondary)]">
                Ringkasan Rumus Perubahan
              </h2>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {conjData.rules.map((r) => (
                  <div key={r.id} className="paper-card rounded-2xl p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[var(--text-primary)]">{r.name}</span>
                      <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
                        {r.level}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">{r.summary}</p>
                    <p className="rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1.5 font-jp text-xs font-semibold text-[var(--accent-beni)]">
                      {r.pattern}
                    </p>
                    <p className="font-jp text-xs text-[var(--text-muted)]">{r.example}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CHEAT-SHEET KANA */}
      {tab === 'kana' && !loading && !error && kanaData && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
            {(['hiragana', 'katakana'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setKanaScript(s)}
                className={`min-h-10 rounded-lg text-sm font-bold capitalize cursor-pointer ${
                  kanaScript === s
                    ? 'bg-[var(--bg-surface)] text-[var(--accent-beni)] shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'seion', label: 'Dasar (Seion)' },
                { id: 'dakuten', label: 'Dakuten (゛)' },
                { id: 'handakuten', label: 'Handakuten (゜)' },
                { id: 'yoon', label: 'Gabungan (Yoon)' },
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setKanaGroup(g.id)}
                className={`min-h-8 whitespace-nowrap rounded-full border px-3 text-xs font-semibold cursor-pointer ${
                  kanaGroup === g.id
                    ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                    : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          <p className="text-xs text-[var(--text-muted)]">
            Ketuk huruf mana saja untuk mendengar pelafalannya.
          </p>

          <div className="paper-card rounded-2xl p-3 sm:p-4 space-y-2">
            {kanaData[kanaScript][kanaGroup].map((row, rIdx) => (
              <div
                key={rIdx}
                className={`grid gap-2 ${kanaGroup === 'yoon' ? 'grid-cols-3' : 'grid-cols-5'}`}
              >
                {row.map((cell, cIdx) =>
                  cell ? (
                    <button
                      key={cIdx}
                      type="button"
                      onClick={() => handleSpeakKana(cell)}
                      className="flex min-h-16 flex-col items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg-page)] transition-colors hover:border-[var(--accent-beni)] hover:bg-[var(--accent-beni-soft)] active:scale-95 cursor-pointer"
                    >
                      <span className="font-jp text-2xl font-bold text-[var(--text-primary)]">
                        {cell.kana}
                      </span>
                      <span className="text-[11px] font-semibold text-[var(--text-muted)]">
                        {cell.romaji}
                      </span>
                    </button>
                  ) : (
                    <div key={cIdx} className="min-h-16 rounded-xl bg-transparent" />
                  ),
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: PENGATURAN & BACKUP */}
      {tab === 'pengaturan' && (
        <div className="space-y-4">
          {/* Appearance */}
          <div className="paper-card rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-extrabold text-[var(--text-primary)]">Tampilan</h2>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'light', label: 'Terang', icon: Sun },
                  { id: 'dark', label: 'Gelap', icon: Moon },
                  { id: 'system', label: 'Sistem', icon: null },
                ] as Array<{ id: ThemeMode; label: string; icon: React.ElementType | null }>
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => updateSettings({ theme: id })}
                  className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                    state.settings.theme === id
                      ? 'border-[var(--accent-beni)] bg-[var(--accent-beni-soft)] text-[var(--accent-beni)]'
                      : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {Icon && <Icon className="h-3.5 w-3.5" />}
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Reading Defaults */}
          <div className="paper-card rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-extrabold text-[var(--text-primary)]">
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
              <button
                key={opt.key}
                type="button"
                onClick={() => updateSettings({ [opt.key]: !state.settings[opt.key] })}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-3 text-left cursor-pointer"
              >
                <div>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">{opt.label}</div>
                  <div className="text-xs text-[var(--text-muted)]">{opt.desc}</div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                    state.settings[opt.key]
                      ? 'bg-[var(--accent-matcha)] text-white'
                      : 'bg-[var(--bg-inset)] text-[var(--text-secondary)]'
                  }`}
                >
                  {state.settings[opt.key] ? 'ON' : 'OFF'}
                </span>
              </button>
            ))}

            <div className="pt-1 space-y-2">
              <div className="text-xs font-bold text-[var(--text-secondary)]">
                Kecepatan Suara (TTS Jepang)
              </div>
              <div className="flex gap-2">
                {([1, 0.75] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => updateSettings({ ttsRate: r })}
                    className={`min-h-10 flex-1 rounded-xl border text-xs font-bold cursor-pointer ${
                      state.settings.ttsRate === r
                        ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                        : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {r === 1 ? 'Normal (1.0x)' : 'Pelan (0.75x)'}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const res = speakJapanese('こんにちは、よろしくおねがいします。', state.settings.ttsRate);
                    if (!res.supported) {
                      setToast({ msg: 'TTS tidak didukung di browser ini.', tone: 'error' });
                    } else if (!res.hasJapaneseVoice) {
                      setToast({ msg: 'Suara Jepang tidak terdeteksi.', tone: 'info' });
                    }
                  }}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 text-xs font-bold text-[var(--text-primary)] cursor-pointer"
                >
                  <Volume2 className="h-4 w-4" /> Tes
                </button>
              </div>
            </div>
          </div>

          {/* Backup JSON */}
          <div className="paper-card rounded-2xl p-5 space-y-3">
            <div>
              <h2 className="text-sm font-extrabold text-[var(--text-primary)]">
                Backup &amp; Pulihkan Progres (.json)
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Semua progres disimpan lokal di HP/browser ini. Export secara berkala atau saat ganti perangkat.
              </p>
            </div>
            <div className="grid sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  exportBackup();
                  setToast({ msg: 'File backup JSON berhasil diunduh.', tone: 'success' });
                }}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent-indigo)] px-4 text-xs font-bold text-white cursor-pointer"
              >
                <Download className="h-4 w-4" /> Export Progres (.json)
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 text-xs font-bold text-[var(--text-primary)] cursor-pointer"
              >
                <Upload className="h-4 w-4" /> Import Progres (.json)
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleImportFile}
              />
            </div>
          </div>

          {/* Danger Zone: Reset */}
          <div className="paper-card rounded-2xl p-5 space-y-3">
            <div>
              <h2 className="text-sm font-extrabold text-[var(--accent-beni)]">Reset Progres</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Menghapus seluruh bab selesai, status kanji, kosakata hafal, soal salah, dan riwayat quiz. Pengaturan tema tetap tersimpan.
              </p>
            </div>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--accent-beni)] px-4 text-xs font-bold text-[var(--accent-beni)] cursor-pointer"
              >
                <Trash2 className="h-4 w-4" /> Reset Semua Progres
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    resetProgress();
                    setConfirmReset(false);
                    setToast({ msg: 'Semua progres telah direset.', tone: 'info' });
                  }}
                  className="min-h-10 rounded-xl bg-[var(--accent-beni)] px-4 text-xs font-bold text-white cursor-pointer"
                >
                  Ya, Hapus Permanen
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="min-h-10 rounded-xl border border-[var(--border)] px-4 text-xs font-semibold text-[var(--text-secondary)] cursor-pointer"
                >
                  Batal
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <Toast
        message={toast?.msg ?? null}
        tone={toast?.tone}
        onClose={() => setToast(null)}
      />
    </div>
  );
};
