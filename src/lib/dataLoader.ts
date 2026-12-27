import type {
  AppState,
  ConjugationData,
  KanaData,
  KanjiEntry,
  Lesson,
  LessonIndexItem,
  Level,
  LevelQuizBank,
  QuestionCategory,
  QuizQuestion,
} from '../types/content';
import { shuffleArray } from './quizUtils';

const cache = new Map<string, unknown>();

async function fetchJson<T>(url: string): Promise<T> {
  if (cache.has(url)) {
    return cache.get(url) as T;
  }
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Gagal memuat data (${res.status}): ${url}`);
  }
  const data = (await res.json()) as T;
  cache.set(url, data);
  return data;
}

export function loadLessonIndex(): Promise<LessonIndexItem[]> {
  return fetchJson<LessonIndexItem[]>('/data/lessons/index.json');
}

export async function loadLesson(lessonId: string): Promise<Lesson> {
  const index = await loadLessonIndex();
  const entry = index.find((item) => item.id === lessonId);
  if (!entry) {
    // Fallback inference for direct URL navigation
    const match = lessonId.match(/^bab-(\d+)$/);
    const num = match ? parseInt(match[1], 10) : 1;
    const levelDir = num >= 26 ? 'n4' : 'n5';
    return fetchJson<Lesson>(`/data/lessons/${levelDir}/${lessonId}.json`);
  }
  return fetchJson<Lesson>(entry.path);
}

export function loadKanjiList(level: Level): Promise<KanjiEntry[]> {
  return fetchJson<KanjiEntry[]>(`/data/kanji/${level.toLowerCase()}.json`);
}

export async function loadAllKanji(): Promise<KanjiEntry[]> {
  const [n5, n4] = await Promise.all([loadKanjiList('N5'), loadKanjiList('N4')]);
  return [...n5, ...n4];
}

export function loadLevelQuizBank(level: Level): Promise<LevelQuizBank> {
  return fetchJson<LevelQuizBank>(`/data/quizzes/level-${level.toLowerCase()}.json`);
}

export function loadKanaData(): Promise<KanaData> {
  return fetchJson<KanaData>('/data/reference/kana.json');
}

export function loadConjugationData(): Promise<ConjugationData> {
  return fetchJson<ConjugationData>('/data/reference/conjugation.json');
}

export type QuickDrillCategory = 'semua' | QuestionCategory | 'susun-kalimat';

export async function loadQuickDrillPool(
  level: Level,
  category: QuickDrillCategory,
  count: number,
): Promise<QuizQuestion[]> {
  const [bank, index] = await Promise.all([loadLevelQuizBank(level), loadLessonIndex()]);
  const levelLessons = index.filter((l) => l.level === level);
  // Load chapter quizzes in parallel (all precached offline by PWA)
  const sampledLessons = shuffleArray(levelLessons).slice(0, category === 'bacaan' ? 0 : 12);
  const loadedLessons = await Promise.all(
    sampledLessons.map((item) => fetchJson<Lesson>(item.path).catch(() => null)),
  );

  const seenIds = new Set<string>();
  const combined: QuizQuestion[] = [];
  const pushUnique = (q: QuizQuestion) => {
    if (seenIds.has(q.id)) return;
    seenIds.add(q.id);
    combined.push(q);
  };

  for (const q of bank.questions) pushUnique(q);
  for (const lesson of loadedLessons) {
    if (!lesson) continue;
    for (const q of lesson.quiz) pushUnique(q);
  }

  let filtered = combined;
  if (category === 'susun-kalimat') {
    filtered = combined.filter((q) => q.type === 'order');
  } else if (category !== 'semua') {
    filtered = combined.filter((q) => q.category === category);
  }

  // If user requested more susun-kalimat than found in initial 12 chapters, load the rest
  if (category === 'susun-kalimat' && filtered.length < count) {
    const remaining = levelLessons.filter((l) => !sampledLessons.some((s) => s.id === l.id));
    const moreLessons = await Promise.all(
      remaining.map((item) => fetchJson<Lesson>(item.path).catch(() => null)),
    );
    for (const lesson of moreLessons) {
      if (!lesson) continue;
      for (const q of lesson.quiz) {
        if (q.type === 'order' && !seenIds.has(q.id)) {
          seenIds.add(q.id);
          filtered.push(q);
        }
      }
    }
  }

  return shuffleArray(filtered).slice(0, count);
}

export function clearDataCache(): void {
  cache.clear();
}

export type { AppState };
