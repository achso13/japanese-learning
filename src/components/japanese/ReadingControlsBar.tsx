import React from 'react';
import { Eye, EyeOff, Gauge, Languages, Type } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

interface ReadingControlsBarProps {
  compact?: boolean;
  hideMeaningToggle?: boolean;
  hideRomajiToggle?: boolean;
}

export const ReadingControlsBar: React.FC<ReadingControlsBarProps> = ({
  compact = false,
  hideMeaningToggle = false,
  hideRomajiToggle = false,
}) => {
  const { state, updateSettings } = useAppStore();
  const { showFurigana, showRomaji, hideMeaning, ttsRate } = state.settings;

  const pillClass = (active: boolean, tone: 'beni' | 'indigo' = 'beni') =>
    `inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer select-none min-h-8 ${
      active
        ? tone === 'beni'
          ? 'bg-[var(--accent-beni-soft)] border-[var(--accent-beni)] text-[var(--accent-beni)]'
          : 'bg-[var(--accent-indigo-soft)] border-[var(--accent-indigo)] text-[var(--accent-indigo)]'
        : 'bg-[var(--bg-surface)] border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
    }`;

  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 ${
        compact ? 'py-1' : 'py-2'
      }`}
      role="toolbar"
      aria-label="Kontrol baca"
    >
      <button
        type="button"
        onClick={() => updateSettings({ showFurigana: !showFurigana })}
        className={pillClass(showFurigana, 'beni')}
        aria-pressed={showFurigana}
      >
        <Type className="h-3.5 w-3.5" />
        <span>Furigana</span>
      </button>

      {!hideRomajiToggle && (
        <button
          type="button"
          onClick={() => updateSettings({ showRomaji: !showRomaji })}
          className={pillClass(showRomaji, 'indigo')}
          aria-pressed={showRomaji}
        >
          <Languages className="h-3.5 w-3.5" />
          <span>Romaji</span>
        </button>
      )}

      {!hideMeaningToggle && (
        <button
          type="button"
          onClick={() => updateSettings({ hideMeaning: !hideMeaning })}
          className={pillClass(hideMeaning, 'beni')}
          aria-pressed={hideMeaning}
          aria-label={hideMeaning ? 'Tampilkan arti' : 'Sembunyikan arti (Mode Intip)'}
        >
          {hideMeaning ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          <span>{hideMeaning ? 'Arti Blur' : 'Intip Arti'}</span>
        </button>
      )}

      <button
        type="button"
        onClick={() => updateSettings({ ttsRate: ttsRate === 1 ? 0.75 : 1 })}
        className={pillClass(ttsRate === 0.75, 'indigo')}
        aria-label="Ubah kecepatan suara Jepang"
      >
        <Gauge className="h-3.5 w-3.5" />
        <span>{ttsRate === 1 ? '1x' : '0.75x'}</span>
      </button>
    </div>
  );
};
