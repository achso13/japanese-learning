import React from 'react';
import { parseJapaneseMarkup, splitJapaneseSegments } from '../../lib/japanese';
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
  const wrapperClass = `${showFurigana ? '' : 'furigana-hidden'} ${className}`.trim();

  return (
    <span className={wrapperClass || undefined}>
      {runs.map((run, runIdx) => {
        const inner = run.atoms.map((atom, atomIdx) => {
          if (atom.kind === 'ruby') {
            return (
              <ruby key={atomIdx} className="jp-ruby jp-script">
                {atom.base}
                <rt>{atom.rt}</rt>
              </ruby>
            );
          }
          const segments = splitJapaneseSegments(atom.text);
          return (
            <React.Fragment key={atomIdx}>
              {segments.map((seg, segIdx) =>
                seg.isJp ? (
                  <span key={segIdx} className="jp-script">
                    {seg.text}
                  </span>
                ) : (
                  <React.Fragment key={segIdx}>{seg.text}</React.Fragment>
                ),
              )}
            </React.Fragment>
          );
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
