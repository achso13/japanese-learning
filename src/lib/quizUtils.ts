import type {
  ActiveJlptSession,
  KanjiEntry,
  KanjiMasteryStatus,
  LevelQuizBank,
  MultipleChoiceQuestion,
  QuizQuestion,
} from '../types/content';
import { normalizeForCompare } from './japanese';

export type KanjiPoolFilter = 'semua' | 'belum-ragu' | 'hafal';

export function filterKanjiByPool(
  kanjiList: KanjiEntry[],
  kanjiStatus: Record<string, KanjiMasteryStatus>,
  poolType: KanjiPoolFilter,
): KanjiEntry[] {
  if (poolType === 'belum-ragu') {
    return kanjiList.filter((k) => (kanjiStatus[k.id] ?? 'belum') !== 'hafal');
  }
  if (poolType === 'hafal') {
    return kanjiList.filter((k) => (kanjiStatus[k.id] ?? 'belum') === 'hafal');
  }
  return kanjiList;
}

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Shuffle Susun Kalimat tokens while guaranteeing the result differs from the original order
 * whenever at least two distinct tokens exist.
 */
export function shuffleOrderTokens(tokens: string[]): string[] {
  if (tokens.length < 2) return [...tokens];
  const uniqueCount = new Set(tokens.map((t) => normalizeForCompare(t))).size;
  if (uniqueCount < 2) return [...tokens];

  const original = tokens.map(normalizeForCompare).join('|');
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const candidate = shuffleArray(tokens);
    if (candidate.map(normalizeForCompare).join('|') !== original) {
      return candidate;
    }
  }
  // Deterministic fallback rotation
  return [...tokens.slice(1), tokens[0]];
}

/**
 * Grade a Susun Kalimat answer using joined stripped text so duplicate chips
 * (e.g., two の particles) are accepted in either slot.
 */
export function checkOrderAnswer(
  selectedIndices: number[],
  shuffledTokens: string[],
  expectedTokens: string[],
): boolean {
  if (selectedIndices.length !== expectedTokens.length) return false;
  const built = selectedIndices
    .map((idx) => shuffledTokens[idx] ?? '')
    .map(normalizeForCompare)
    .join('');
  const expected = expectedTokens.map(normalizeForCompare).join('');
  return built.length > 0 && built === expected;
}

export function isQuestionCorrect(
  question: QuizQuestion,
  answer: number | number[] | undefined,
  shuffledTokens?: string[],
): boolean {
  if (answer === undefined) return false;
  if (question.type === 'mcq') {
    return typeof answer === 'number' && answer === question.answerIndex;
  }
  if (!Array.isArray(answer) || !shuffledTokens) return false;
  return checkOrderAnswer(answer, shuffledTokens, question.tokens);
}

/**
 * Build a structured JLPT simulation keeping questions that share the same
 * reading passage (Dokkai) strictly contiguous.
 */
export function buildJlptSimulation(bank: LevelQuizBank): ActiveJlptSession {
  const mojiGoi = shuffleArray(
    bank.questions.filter((q) => q.category === 'kosakata' || q.category === 'kanji'),
  ).slice(0, 10);

  const bunpou = shuffleArray(
    bank.questions.filter((q) => q.category === 'tata-bahasa'),
  ).slice(0, 10);

  const dokkaiRaw = bank.questions.filter(
    (q): q is MultipleChoiceQuestion => q.category === 'bacaan' && q.type === 'mcq',
  );

  // Group Dokkai questions by passage id/title/jp so they stay contiguous
  const passageGroups = new Map<string, MultipleChoiceQuestion[]>();
  for (const q of dokkaiRaw) {
    const key = q.passage?.id || q.passage?.title || q.passage?.jp || q.id;
    const existing = passageGroups.get(key);
    if (existing) {
      existing.push(q);
    } else {
      passageGroups.set(key, [q]);
    }
  }

  const orderedGroups = shuffleArray(Array.from(passageGroups.values()));
  const dokkai: MultipleChoiceQuestion[] = [];
  for (const group of orderedGroups) {
    if (dokkai.length >= 10 && dokkai.length > 0) break;
    // Keep questions belonging to the same passage together
    dokkai.push(...group);
  }

  const questions: QuizQuestion[] = [];
  const sectionRanges: ActiveJlptSession['sectionRanges'] = [];

  if (mojiGoi.length > 0) {
    const start = questions.length;
    questions.push(...mojiGoi);
    sectionRanges.push({
      key: 'moji-goi',
      label: 'Bagian 1: Moji-Goi (Kosakata & Kanji)',
      startIndex: start,
      endIndex: questions.length - 1,
    });
  }

  if (bunpou.length > 0) {
    const start = questions.length;
    questions.push(...bunpou);
    sectionRanges.push({
      key: 'bunpou',
      label: 'Bagian 2: Bunpou (Tata Bahasa)',
      startIndex: start,
      endIndex: questions.length - 1,
    });
  }

  if (dokkai.length > 0) {
    const start = questions.length;
    questions.push(...dokkai);
    sectionRanges.push({
      key: 'dokkai',
      label: 'Bagian 3: Dokkai (Pemahaman Bacaan)',
      startIndex: start,
      endIndex: questions.length - 1,
    });
  }

  const shuffledTokenMap: Record<string, string[]> = {};
  for (const q of questions) {
    if (q.type === 'order') {
      shuffledTokenMap[q.id] = shuffleOrderTokens(q.tokens);
    }
  }

  const recommendedSeconds =
    (bank.level === 'N5' ? 25 : 35) * 60;

  return {
    id: `jlpt-${bank.level}-${Date.now()}`,
    level: bank.level,
    title: `Simulasi JLPT ${bank.level}`,
    questions,
    sectionRanges,
    answers: {},
    shuffledTokenMap,
    currentIndex: 0,
    timerEnabled: true,
    remainingSeconds: recommendedSeconds,
    passingScorePercent: bank.passingScorePercent || 60,
    savedAt: Date.now(),
  };
}
