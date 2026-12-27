export type JapaneseAtom =
  | { kind: 'text'; text: string }
  | { kind: 'ruby'; base: string; rt: string };

export interface JapaneseRun {
  highlight: boolean;
  atoms: JapaneseAtom[];
}

const FURIGANA_RE = /([\u4E00-\u9FFF\u3400-\u4DBF々ヶヵ]+)\[([^\]]+)\]/g;
const HIGHLIGHT_RE = /\{\{([\s\S]*?)\}\}/g;

function parseAtoms(segment: string): JapaneseAtom[] {
  const atoms: JapaneseAtom[] = [];
  let lastIndex = 0;
  FURIGANA_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = FURIGANA_RE.exec(segment)) !== null) {
    if (match.index > lastIndex) {
      atoms.push({ kind: 'text', text: segment.slice(lastIndex, match.index) });
    }
    atoms.push({ kind: 'ruby', base: match[1], rt: match[2] });
    lastIndex = FURIGANA_RE.lastIndex;
  }

  if (lastIndex < segment.length) {
    atoms.push({ kind: 'text', text: segment.slice(lastIndex) });
  }

  return atoms;
}

/**
 * Parse Japanese inline markup supporting:
 * - Furigana: 漢字[かんじ]
 * - Particle / grammar highlight: {{...}} (can contain furigana inside)
 */
export function parseJapaneseMarkup(input: string): JapaneseRun[] {
  if (!input) return [];
  const runs: JapaneseRun[] = [];
  let lastIndex = 0;
  HIGHLIGHT_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = HIGHLIGHT_RE.exec(input)) !== null) {
    if (match.index > lastIndex) {
      const plainSegment = input.slice(lastIndex, match.index);
      const atoms = parseAtoms(plainSegment);
      if (atoms.length > 0) {
        runs.push({ highlight: false, atoms });
      }
    }
    const hlAtoms = parseAtoms(match[1]);
    if (hlAtoms.length > 0) {
      runs.push({ highlight: true, atoms: hlAtoms });
    }
    lastIndex = HIGHLIGHT_RE.lastIndex;
  }

  if (lastIndex < input.length) {
    const tailAtoms = parseAtoms(input.slice(lastIndex));
    if (tailAtoms.length > 0) {
      runs.push({ highlight: false, atoms: tailAtoms });
    }
  }

  return runs;
}

/**
 * Strip furigana brackets and highlight delimiters while preserving base kanji.
 * Used for TTS speech synthesis, plain copy, and answer grading.
 */
export function stripMarkup(input: string): string {
  if (!input) return '';
  return input
    .replace(HIGHLIGHT_RE, '$1')
    .replace(FURIGANA_RE, '$1');
}

/**
 * Replace kanji[reading] with reading and strip highlight delimiters.
 * Useful for kana-only search and reading hints.
 */
export function toReadingText(input: string): string {
  if (!input) return '';
  return input
    .replace(HIGHLIGHT_RE, '$1')
    .replace(FURIGANA_RE, '$2');
}

/**
 * Normalize text for whitespace-insensitive comparison (e.g. Susun Kalimat grading).
 */
export function normalizeForCompare(input: string): string {
  return stripMarkup(input)
    .replace(/[\s\u3000]+/g, '')
    .replace(/[。、・!?！？,.]/g, '')
    .trim();
}
