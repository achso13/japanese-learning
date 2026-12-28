export type Level = 'N5' | 'N4';

export type LessonTab = 'kosakata' | 'tata-bahasa' | 'dialog' | 'quiz';

export type KanjiMasteryStatus = 'belum' | 'ragu' | 'hafal';

export type QuestionCategory = 'kosakata' | 'kanji' | 'tata-bahasa' | 'bacaan';

export interface ExampleSentence {
  jp: string;
  romaji: string;
  meaning: string;
}

export interface VocabItem {
  id: string;
  jp: string;
  reading: string;
  romaji: string;
  meaning: string;
  pos: string;
  example?: ExampleSentence;
}

export interface GrammarPoint {
  id: string;
  title: string;
  formula: string;
  explanation: string;
  nuanceOrTrap?: string;
  examples: ExampleSentence[];
}

export interface DialogueLine {
  speaker: string;
  jp: string;
  romaji: string;
  meaning: string;
}

export interface MiniCheckItem {
  id: string;
  question: string;
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export interface ReadingPassage {
  id?: string;
  title?: string;
  jp: string;
  romaji?: string;
  translation: string;
}

export interface MultipleChoiceQuestion {
  id: string;
  type: 'mcq';
  level: Level;
  lessonId?: string;
  category: QuestionCategory;
  passage?: ReadingPassage;
  prompt: string;
  promptJp?: string;
  promptRomaji?: string;
  options: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export interface SentenceOrderQuestion {
  id: string;
  type: 'order';
  level: Level;
  lessonId?: string;
  category: 'tata-bahasa';
  prompt: string;
  meaningHint: string;
  tokens: string[];
  answerJp: string;
  answerRomaji: string;
  explanation: string;
}

export type QuizQuestion = MultipleChoiceQuestion | SentenceOrderQuestion;

export interface Lesson {
  id: string;
  number: number;
  level: Level;
  title: string;
  titleJp: string;
  summary: string;
  estimatedMinutes: number;
  vocab: VocabItem[];
  grammar: GrammarPoint[];
  dialogue: {
    title: string;
    context: string;
    lines: DialogueLine[];
  };
  miniChecks: MiniCheckItem[];
  quiz: QuizQuestion[];
}

export interface LessonIndexItem {
  id: string;
  number: number;
  level: Level;
  title: string;
  titleJp: string;
  summary: string;
  grammarPoints: string[];
  vocabCount: number;
  quizCount: number;
  estimatedMinutes: number;
  path: string;
}

export interface KanjiJukugo {
  word: string;
  reading: string;
  romaji: string;
  meaning: string;
}

export interface KanjiEntry {
  id: string;
  kanji: string;
  level: Level;
  category: string;
  lessonNumber: number;
  meaning: string;
  onyomi: string[];
  kunyomi: string[];
  romaji: string;
  strokes: number;
  mnemonic: string;
  jukugo: KanjiJukugo[];
  example: ExampleSentence;
}

export interface LevelQuizBank {
  level: Level;
  title: string;
  description: string;
  passingScorePercent: number;
  recommendedMinutes: number;
  questions: QuizQuestion[];
}

export interface KanaCell {
  kana: string;
  romaji: string;
}

export interface KanaScript {
  label: string;
  seion: Array<Array<KanaCell | null>>;
  dakuten: Array<Array<KanaCell | null>>;
  handakuten: Array<Array<KanaCell | null>>;
  yoon: Array<Array<KanaCell | null>>;
}

export interface KanaData {
  hiragana: KanaScript;
  katakana: KanaScript;
}

export interface ConjugationVerbPreset {
  id: string;
  dict: string;
  reading: string;
  romaji: string;
  group: 1 | 2 | 3;
  meaning: string;
  level: Level;
}

export interface ConjugationAdjectivePreset {
  id: string;
  dict: string;
  reading: string;
  romaji: string;
  type: 'i' | 'na';
  meaning: string;
  level: Level;
}

export interface ConjugationRuleRef {
  id: string;
  name: string;
  level: Level;
  summary: string;
  pattern: string;
  example: string;
}

export interface ConjugationData {
  verbs: ConjugationVerbPreset[];
  adjectives: ConjugationAdjectivePreset[];
  rules: ConjugationRuleRef[];
}

export type ThemeMode = 'light' | 'dark' | 'system';

export type ColorPalette = 'sakura' | 'matcha' | 'soda';

export type JapaneseFont = 'klee' | 'zen-maru' | 'biz-ud' | 'noto';

export interface AppSettings {
  theme: ThemeMode;
  colorPalette: ColorPalette;
  japaneseFont: JapaneseFont;
  reducedMotion: boolean;
  showFurigana: boolean;
  showRomaji: boolean;
  hideMeaning: boolean;
  ttsRate: 1 | 0.75;
}

export interface WrongQuestionRecord {
  question: QuizQuestion;
  wrongCount: number;
  lastWrongAt: number;
}

export type QuizSessionKind =
  | 'lesson'
  | 'quick-drill'
  | 'jlpt-sim'
  | 'kanji'
  | 'wrong-review';

export interface QuizHistoryEntry {
  id: string;
  kind: QuizSessionKind;
  label: string;
  level?: Level;
  lessonId?: string;
  score: number;
  total: number;
  percent: number;
  passed?: boolean;
  timestamp: number;
}

export interface ActiveJlptSession {
  id: string;
  level: Level;
  title: string;
  questions: QuizQuestion[];
  sectionRanges: Array<{
    key: 'moji-goi' | 'bunpou' | 'dokkai';
    label: string;
    startIndex: number;
    endIndex: number;
  }>;
  answers: Record<string, number | number[]>;
  shuffledTokenMap: Record<string, string[]>;
  currentIndex: number;
  timerEnabled: boolean;
  remainingSeconds: number;
  passingScorePercent: number;
  savedAt: number;
}

export interface AppProgress {
  completedLessons: string[];
  lastVisitedLesson: {
    id: string;
    tab: LessonTab;
    timestamp: number;
  } | null;
  masteredVocab: Record<string, boolean>;
  kanjiStatus: Record<string, KanjiMasteryStatus>;
  wrongQuestions: Record<string, WrongQuestionRecord>;
  quizHistory: QuizHistoryEntry[];
  activeJlptSession: ActiveJlptSession | null;
}

export interface AppState {
  version: 1;
  settings: AppSettings;
  progress: AppProgress;
}
