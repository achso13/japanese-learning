import React, { useState } from 'react';
import { Volume2 } from 'lucide-react';
import { speakJapanese } from '../../lib/tts';
import { useAppStore } from '../../store/useAppStore';

interface SpeakButtonProps {
  text: string;
  size?: 'sm' | 'md';
  label?: string;
  className?: string;
  onNotice?: (message: string) => void;
}

export const SpeakButton: React.FC<SpeakButtonProps> = ({
  text,
  size = 'sm',
  label,
  className = '',
  onNotice,
}) => {
  const { state } = useAppStore();
  const [speaking, setSpeaking] = useState(false);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    const res = speakJapanese(text, state.settings.ttsRate, {
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });

    if (!res.supported) {
      onNotice?.('Browser ini belum mendukung fitur audio (SpeechSynthesis).');
    } else if (!res.hasJapaneseVoice) {
      onNotice?.('Suara Jepang tidak terdeteksi di perangkat ini. Cek pengaturan TTS HP.');
    }
  };

  const sizeClass =
    size === 'sm' ? 'h-9 w-9 min-h-9 min-w-9' : 'h-11 px-3.5 gap-2 text-sm font-medium';

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={label ? label : 'Dengar pelafalan Jepang'}
      title={label ? label : `Putar suara (${state.settings.ttsRate}x)`}
      className={`inline-flex shrink-0 items-center justify-center rounded-xl border border-[var(--border)] transition-colors cursor-pointer ${
        speaking
          ? 'bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)] border-[var(--accent-indigo)]'
          : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--accent-indigo)] hover:bg-[var(--accent-indigo-soft)]'
      } ${sizeClass} ${className}`}
    >
      <Volume2 className={`${size === 'sm' ? 'h-4 w-4' : 'h-4 w-4'} ${speaking ? 'animate-pulse' : ''}`} />
      {label && size === 'md' && <span>{label}</span>}
    </button>
  );
};
