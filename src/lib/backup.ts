import type {
  AppSettings,
  AppState,
  ColorPalette,
  JapaneseFont,
  KanjiMasteryStatus,
} from '../types/content';

export const STORAGE_KEY = 'nihonnote_state_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  colorPalette: 'sakura',
  japaneseFont: 'klee',
  reducedMotion: false,
  showFurigana: true,
  showRomaji: false,
  hideMeaning: false,
  ttsRate: 1,
};

export function createInitialState(): AppState {
  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS },
    progress: {
      completedLessons: [],
      lastVisitedLesson: null,
      masteredVocab: {},
      kanjiStatus: {},
      wrongQuestions: {},
      quizHistory: [],
      activeJlptSession: null,
    },
  };
}

export function serializeBackup(state: AppState): string {
  return JSON.stringify(
    {
      app: 'NihonNote',
      exportedAt: new Date().toISOString(),
      state,
    },
    null,
    2,
  );
}

export type BackupParseResult =
  | { ok: true; state: AppState }
  | { ok: false; error: string };

const VALID_THEMES = new Set(['light', 'dark', 'system']);
const VALID_PALETTES = new Set<ColorPalette>(['sakura', 'matcha', 'soda']);
const VALID_JP_FONTS = new Set<JapaneseFont>(['klee', 'zen-maru', 'biz-ud', 'noto']);
const VALID_KANJI_STATUS = new Set<KanjiMasteryStatus>(['belum', 'ragu', 'hafal']);

export function parseAndValidateBackup(rawJson: string): BackupParseResult {
  if (!rawJson || !rawJson.trim()) {
    return { ok: false, error: 'File backup kosong.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Format JSON tidak valid. Pastikan file berasal dari Export NihonNote.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Struktur backup tidak dikenali.' };
  }

  const obj = parsed as Record<string, unknown>;
  const candidate =
    obj.state && typeof obj.state === 'object' ? (obj.state as Record<string, unknown>) : obj;

  if (candidate.version !== 1 || !candidate.settings || !candidate.progress) {
    return {
      ok: false,
      error: 'Versi atau struktur data backup tidak sesuai dengan NihonNote.',
    };
  }

  const rawSettings = candidate.settings as Record<string, unknown>;
  const rawProgress = candidate.progress as Record<string, unknown>;

  if (typeof rawSettings !== 'object' || typeof rawProgress !== 'object') {
    return { ok: false, error: 'Bagian settings atau progress tidak valid.' };
  }

  const theme =
    typeof rawSettings.theme === 'string' && VALID_THEMES.has(rawSettings.theme)
      ? (rawSettings.theme as AppSettings['theme'])
      : DEFAULT_SETTINGS.theme;

  const colorPalette: ColorPalette =
    typeof rawSettings.colorPalette === 'string' &&
    VALID_PALETTES.has(rawSettings.colorPalette as ColorPalette)
      ? (rawSettings.colorPalette as ColorPalette)
      : DEFAULT_SETTINGS.colorPalette;

  const japaneseFont: JapaneseFont =
    typeof rawSettings.japaneseFont === 'string' &&
    VALID_JP_FONTS.has(rawSettings.japaneseFont as JapaneseFont)
      ? (rawSettings.japaneseFont as JapaneseFont)
      : DEFAULT_SETTINGS.japaneseFont;

  const reducedMotion =
    typeof rawSettings.reducedMotion === 'boolean'
      ? rawSettings.reducedMotion
      : DEFAULT_SETTINGS.reducedMotion;

  const ttsRate: 1 | 0.75 = rawSettings.ttsRate === 0.75 ? 0.75 : 1;

  const completedLessons = Array.isArray(rawProgress.completedLessons)
    ? rawProgress.completedLessons.filter((x): x is string => typeof x === 'string')
    : [];

  const masteredVocab: Record<string, boolean> = {};
  if (rawProgress.masteredVocab && typeof rawProgress.masteredVocab === 'object') {
    for (const [k, v] of Object.entries(rawProgress.masteredVocab as Record<string, unknown>)) {
      if (typeof v === 'boolean' && v) masteredVocab[k] = true;
    }
  }

  const kanjiStatus: Record<string, KanjiMasteryStatus> = {};
  if (rawProgress.kanjiStatus && typeof rawProgress.kanjiStatus === 'object') {
    for (const [k, v] of Object.entries(rawProgress.kanjiStatus as Record<string, unknown>)) {
      if (typeof v === 'string' && VALID_KANJI_STATUS.has(v as KanjiMasteryStatus)) {
        kanjiStatus[k] = v as KanjiMasteryStatus;
      }
    }
  }

  const wrongQuestions =
    rawProgress.wrongQuestions && typeof rawProgress.wrongQuestions === 'object'
      ? (rawProgress.wrongQuestions as AppState['progress']['wrongQuestions'])
      : {};

  const quizHistory = Array.isArray(rawProgress.quizHistory)
    ? rawProgress.quizHistory.slice(0, 100)
    : [];

  const lastVisitedLesson =
    rawProgress.lastVisitedLesson && typeof rawProgress.lastVisitedLesson === 'object'
      ? (rawProgress.lastVisitedLesson as AppState['progress']['lastVisitedLesson'])
      : null;

  const activeJlptSession =
    rawProgress.activeJlptSession && typeof rawProgress.activeJlptSession === 'object'
      ? (rawProgress.activeJlptSession as AppState['progress']['activeJlptSession'])
      : null;

  return {
    ok: true,
    state: {
      version: 1,
      settings: {
        theme,
        colorPalette,
        japaneseFont,
        reducedMotion,
        showFurigana:
          typeof rawSettings.showFurigana === 'boolean'
            ? rawSettings.showFurigana
            : DEFAULT_SETTINGS.showFurigana,
        showRomaji:
          typeof rawSettings.showRomaji === 'boolean'
            ? rawSettings.showRomaji
            : DEFAULT_SETTINGS.showRomaji,
        hideMeaning:
          typeof rawSettings.hideMeaning === 'boolean'
            ? rawSettings.hideMeaning
            : DEFAULT_SETTINGS.hideMeaning,
        ttsRate,
      },
      progress: {
        completedLessons,
        lastVisitedLesson,
        masteredVocab,
        kanjiStatus,
        wrongQuestions,
        quizHistory,
        activeJlptSession,
      },
    },
  };
}
