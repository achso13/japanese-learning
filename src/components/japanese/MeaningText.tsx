import React, { useEffect, useState } from 'react';
import { useAppStore } from '../../store/useAppStore';

interface MeaningTextProps {
  text: string;
  className?: string;
  /** Reset local reveal state when item key changes */
  itemKey?: string;
  /** Override global Mode Intip setting */
  forceReveal?: boolean;
}

export const MeaningText: React.FC<MeaningTextProps> = ({
  text,
  className = '',
  itemKey,
  forceReveal = false,
}) => {
  const { state } = useAppStore();
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    setRevealed(false);
  }, [itemKey, state.settings.hideMeaning]);

  const shouldBlur = state.settings.hideMeaning && !revealed && !forceReveal;

  if (!shouldBlur) {
    return (
      <span
        className={`meaning-revealed ${className}`}
        onClick={
          state.settings.hideMeaning && !forceReveal
            ? () => setRevealed(false)
            : undefined
        }
        title={state.settings.hideMeaning && !forceReveal ? 'Ketuk untuk sembunyikan' : undefined}
      >
        {text}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        setRevealed(true);
      }}
      className={`inline text-left meaning-blur focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-beni)] ${className}`}
      aria-label="Ketuk untuk mengintip arti"
      title="Ketuk untuk mengintip arti"
    >
      {text}
    </button>
  );
};
