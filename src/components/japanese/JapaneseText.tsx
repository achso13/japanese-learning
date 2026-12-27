import React from 'react';
import { parseJapaneseMarkup } from '../../lib/japanese';
import { useAppStore } from '../../store/useAppStore';

interface JapaneseTextProps {
  text: string;
  className?: string;
  /** Override global furigana toggle (e.g., for Kanji Quiz reading questions) */
  forceHideFurigana?: boolean;
  /** Force show furigana regardless of global setting */
  forceShowFurigana?: boolean;
}

export const JapaneseText: React.FC<JapaneseTextProps> = ({
  text,
  className = '',
  forceHideFurigana = false,
  forceShowFurigana = false,
}) => {
  const { state } = useAppStore();
  const showFurigana = forceHideFurigana
    ? false
    : forceShowFurigana
      ? true
      : state.settings.showFurigana;

  const runs = parseJapaneseMarkup(text);

  return (
    <span
      className={`font-jp ${showFurigana ? '' : 'furigana-hidden'} ${className}`}
    >
      {runs.map((run, runIdx) => {
        const inner = run.atoms.map((atom, atomIdx) => {
          if (atom.kind === 'ruby') {
            return (
              <ruby key={atomIdx} className="jp-ruby">
                {atom.base}
                <rt>{atom.rt}</rt>
              </ruby>
            );
          }
          return <React.Fragment key={atomIdx}>{atom.text}</React.Fragment>;
        });

        if (run.highlight) {
          return (
            <mark key={runIdx} className="jp-highlight">
              {inner}
            </mark>
          );
        }
        return <React.Fragment key={runIdx}>{inner}</React.Fragment>;
      })}
    </span>
  );
};
