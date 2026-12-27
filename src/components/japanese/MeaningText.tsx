import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { useAppStore } from '../../store/useAppStore';

interface MeaningTextProps {
  text: string;
  className?: string;
  itemKey?: string;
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
      <motion.span
        initial={state.settings.hideMeaning && !forceReveal ? { opacity: 0.4, scale: 0.96, filter: 'blur(4px)' } : false}
        animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
        transition={{ duration: 0.22 }}
        className={`inline-block meaning-revealed ${className}`}
        onClick={
          state.settings.hideMeaning && !forceReveal
            ? () => setRevealed(false)
            : undefined
        }
        title={state.settings.hideMeaning && !forceReveal ? 'Ketuk untuk sembunyikan' : undefined}
      >
        {text}
      </motion.span>
    );
  }

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.94 }}
      onClick={(e) => {
        e.stopPropagation();
        setRevealed(true);
      }}
      className={`inline text-left meaning-blur focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-beni)] ${className}`}
      aria-label="Ketuk untuk mengintip arti"
      title="Ketuk untuk mengintip arti"
    >
      {text}
    </motion.button>
  );
};
