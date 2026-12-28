import React, { createContext, useContext, useEffect, useMemo, useReducer } from 'react';
import {
  createInitialState,
  parseAndValidateBackup,
  serializeBackup,
  STORAGE_KEY,
} from '../lib/backup';
import type {
  ActiveJlptSession,
  AppSettings,
  AppState,
  KanjiMasteryStatus,
  LessonTab,
  QuizHistoryEntry,
  QuizQuestion,
} from '../types/content';

type Action =
  | { type: 'UPDATE_SETTINGS'; payload: Partial<AppSettings> }
  | { type: 'TOGGLE_LESSON_COMPLETE'; lessonId: string }
  | { type: 'MARK_LESSON_COMPLETE'; lessonId: string }
  | { type: 'SET_LAST_VISITED'; lessonId: string; tab: LessonTab }
  | { type: 'TOGGLE_VOCAB_MASTERED'; vocabId: string }
  | { type: 'SET_KANJI_STATUS'; kanjiId: string; status: KanjiMasteryStatus }
  | { type: 'RECORD_WRONG_QUESTION'; question: QuizQuestion }
  | { type: 'RESOLVE_WRONG_QUESTION'; questionId: string }
  | { type: 'CLEAR_WRONG_QUESTIONS'; level?: 'N5' | 'N4' }
  | { type: 'ADD_QUIZ_HISTORY'; entry: QuizHistoryEntry }
  | { type: 'SAVE_ACTIVE_JLPT'; session: ActiveJlptSession | null }
  | { type: 'IMPORT_STATE'; state: AppState }
  | { type: 'RESET_PROGRESS' };

function loadStateFromStorage(): AppState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const res = parseAndValidateBackup(raw);
    if (res.ok) return res.state;
  } catch {
    // Ignore storage read errors in restricted browsers
  }
  return createInitialState();
}

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'UPDATE_SETTINGS':
      return {
        ...state,
        settings: { ...state.settings, ...action.payload },
      };

    case 'TOGGLE_LESSON_COMPLETE': {
      const exists = state.progress.completedLessons.includes(action.lessonId);
      const completedLessons = exists
        ? state.progress.completedLessons.filter((id) => id !== action.lessonId)
        : [...state.progress.completedLessons, action.lessonId];
      return {
        ...state,
        progress: { ...state.progress, completedLessons },
      };
    }

    case 'MARK_LESSON_COMPLETE': {
      if (state.progress.completedLessons.includes(action.lessonId)) return state;
      return {
        ...state,
        progress: {
          ...state.progress,
          completedLessons: [...state.progress.completedLessons, action.lessonId],
        },
      };
    }

    case 'SET_LAST_VISITED':
      return {
        ...state,
        progress: {
          ...state.progress,
          lastVisitedLesson: {
            id: action.lessonId,
            tab: action.tab,
            timestamp: Date.now(),
          },
        },
      };

    case 'TOGGLE_VOCAB_MASTERED': {
      const next = { ...state.progress.masteredVocab };
      if (next[action.vocabId]) {
        delete next[action.vocabId];
      } else {
        next[action.vocabId] = true;
      }
      return {
        ...state,
        progress: { ...state.progress, masteredVocab: next },
      };
    }

    case 'SET_KANJI_STATUS': {
      const next = { ...state.progress.kanjiStatus };
      if (action.status === 'belum') {
        delete next[action.kanjiId];
      } else {
        next[action.kanjiId] = action.status;
      }
      return {
        ...state,
        progress: { ...state.progress, kanjiStatus: next },
      };
    }

    case 'RECORD_WRONG_QUESTION': {
      const prev = state.progress.wrongQuestions[action.question.id];
      return {
        ...state,
        progress: {
          ...state.progress,
          wrongQuestions: {
            ...state.progress.wrongQuestions,
            [action.question.id]: {
              question: action.question,
              wrongCount: (prev?.wrongCount ?? 0) + 1,
              lastWrongAt: Date.now(),
            },
          },
        },
      };
    }

    case 'RESOLVE_WRONG_QUESTION': {
      if (!state.progress.wrongQuestions[action.questionId]) return state;
      const next = { ...state.progress.wrongQuestions };
      delete next[action.questionId];
      return {
        ...state,
        progress: { ...state.progress, wrongQuestions: next },
      };
    }

    case 'CLEAR_WRONG_QUESTIONS': {
      if (!action.level) {
        return {
          ...state,
          progress: { ...state.progress, wrongQuestions: {} },
        };
      }
      const next = { ...state.progress.wrongQuestions };
      for (const [id, rec] of Object.entries(next)) {
        if (rec.question.level === action.level) {
          delete next[id];
        }
      }
      return {
        ...state,
        progress: { ...state.progress, wrongQuestions: next },
      };
    }

    case 'ADD_QUIZ_HISTORY':
      return {
        ...state,
        progress: {
          ...state.progress,
          quizHistory: [action.entry, ...state.progress.quizHistory].slice(0, 60),
        },
      };

    case 'SAVE_ACTIVE_JLPT':
      return {
        ...state,
        progress: { ...state.progress, activeJlptSession: action.session },
      };

    case 'IMPORT_STATE':
      return action.state;

    case 'RESET_PROGRESS':
      return {
        ...state,
        progress: createInitialState().progress,
      };

    default:
      return state;
  }
}

interface AppStoreValue {
  state: AppState;
  isDark: boolean;
  updateSettings: (patch: Partial<AppSettings>) => void;
  toggleLessonComplete: (lessonId: string) => void;
  markLessonComplete: (lessonId: string) => void;
  setLastVisited: (lessonId: string, tab: LessonTab) => void;
  toggleVocabMastered: (vocabId: string) => void;
  setKanjiStatus: (kanjiId: string, status: KanjiMasteryStatus) => void;
  recordWrongQuestion: (question: QuizQuestion) => void;
  resolveWrongQuestion: (questionId: string) => void;
  clearWrongQuestions: (level?: 'N5' | 'N4') => void;
  addQuizHistory: (entry: QuizHistoryEntry) => void;
  saveActiveJlpt: (session: ActiveJlptSession | null) => void;
  exportBackup: () => void;
  importBackup: (rawJson: string) => { ok: boolean; error?: string };
  resetProgress: () => void;
}

const AppStoreContext = createContext<AppStoreValue | null>(null);

export const AppStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(reducer, undefined, loadStateFromStorage);

  // Sync to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Quota exceeded or restricted environment
    }
  }, [state]);

  // Apply dark mode class cleanly
  const isDark = useMemo(() => {
    if (state.settings.theme === 'dark') return true;
    if (state.settings.theme === 'light') return false;
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  }, [state.settings.theme]);

  useEffect(() => {
    const root = document.documentElement;
    const palette = state.settings.colorPalette;
    root.dataset.palette = palette;
    root.dataset.jpFont = state.settings.japaneseFont;

    const LIGHT_META: Record<string, string> = {
      sakura: '#FFF7F9',
      matcha: '#F6FBF6',
      soda: '#F3FAFF',
    };
    const DARK_META: Record<string, string> = {
      sakura: '#1C1619',
      matcha: '#151B18',
      soda: '#141922',
    };

    const apply = (dark: boolean) => {
      root.classList.toggle('dark', dark);
      const metas = document.querySelectorAll('meta[name="theme-color"]');
      metas.forEach((m) => {
        m.setAttribute('content', dark ? DARK_META[palette] : LIGHT_META[palette]);
      });
    };
    apply(isDark);

    if (state.settings.theme === 'system' && window.matchMedia) {
      const mql = window.matchMedia('(prefers-color-scheme: dark)');
      const listener = (e: MediaQueryListEvent) => apply(e.matches);
      mql.addEventListener('change', listener);
      return () => mql.removeEventListener('change', listener);
    }
    return undefined;
  }, [isDark, state.settings.theme, state.settings.colorPalette, state.settings.japaneseFont]);

  const value = useMemo<AppStoreValue>(
    () => ({
      state,
      isDark,
      updateSettings: (payload) => dispatch({ type: 'UPDATE_SETTINGS', payload }),
      toggleLessonComplete: (lessonId) => dispatch({ type: 'TOGGLE_LESSON_COMPLETE', lessonId }),
      markLessonComplete: (lessonId) => dispatch({ type: 'MARK_LESSON_COMPLETE', lessonId }),
      setLastVisited: (lessonId, tab) => dispatch({ type: 'SET_LAST_VISITED', lessonId, tab }),
      toggleVocabMastered: (vocabId) => dispatch({ type: 'TOGGLE_VOCAB_MASTERED', vocabId }),
      setKanjiStatus: (kanjiId, status) => dispatch({ type: 'SET_KANJI_STATUS', kanjiId, status }),
      recordWrongQuestion: (question) => dispatch({ type: 'RECORD_WRONG_QUESTION', question }),
      resolveWrongQuestion: (questionId) =>
        dispatch({ type: 'RESOLVE_WRONG_QUESTION', questionId }),
      clearWrongQuestions: (level) => dispatch({ type: 'CLEAR_WRONG_QUESTIONS', level }),
      addQuizHistory: (entry) => dispatch({ type: 'ADD_QUIZ_HISTORY', entry }),
      saveActiveJlpt: (session) => dispatch({ type: 'SAVE_ACTIVE_JLPT', session }),
      exportBackup: () => {
        const json = serializeBackup(state);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const dateStr = new Date().toISOString().slice(0, 10);
        a.href = url;
        a.download = `nihonnote-backup-${dateStr}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      },
      importBackup: (rawJson: string) => {
        const res = parseAndValidateBackup(rawJson);
        if (!res.ok) return { ok: false, error: res.error };
        dispatch({ type: 'IMPORT_STATE', state: res.state });
        return { ok: true };
      },
      resetProgress: () => dispatch({ type: 'RESET_PROGRESS' }),
    }),
    [state, isDark],
  );

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
};

export function useAppStore(): AppStoreValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error('useAppStore must be used inside AppStoreProvider');
  }
  return ctx;
}
