import { describe, expect, it } from 'vitest';
import {
  createInitialState,
  parseAndValidateBackup,
  serializeBackup,
} from '../backup';

describe('backup serialization and validation', () => {
  it('round-trips a populated AppState including colorPalette, japaneseFont, and reducedMotion', () => {
    const state = createInitialState();
    state.settings.theme = 'dark';
    state.settings.colorPalette = 'matcha';
    state.settings.japaneseFont = 'zen-maru';
    state.settings.reducedMotion = true;
    state.settings.showRomaji = true;
    state.settings.ttsRate = 0.75;
    state.progress.completedLessons = ['bab-01', 'bab-02'];
    state.progress.kanjiStatus = { 'kanji-n5-001': 'hafal', 'kanji-n5-002': 'ragu' };
    state.progress.masteredVocab = { 'bab-01-v01': true };

    const json = serializeBackup(state);
    const res = parseAndValidateBackup(json);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.state.settings).toEqual(state.settings);
      expect(res.state.settings.colorPalette).toBe('matcha');
      expect(res.state.settings.japaneseFont).toBe('zen-maru');
      expect(res.state.settings.reducedMotion).toBe(true);
      expect(res.state.progress.completedLessons).toEqual(['bab-01', 'bab-02']);
      expect(res.state.progress.kanjiStatus).toEqual({
        'kanji-n5-001': 'hafal',
        'kanji-n5-002': 'ragu',
      });
    }
  });

  it('defaults colorPalette, japaneseFont, and reducedMotion for older backups', () => {
    const legacyRaw = JSON.stringify({
      version: 1,
      settings: {
        theme: 'light',
        showFurigana: true,
        showRomaji: false,
        hideMeaning: false,
        ttsRate: 1,
      },
      progress: {
        completedLessons: ['bab-01'],
        masteredVocab: {},
        kanjiStatus: {},
        wrongQuestions: {},
        quizHistory: [],
        lastVisitedLesson: null,
        activeJlptSession: null,
      },
    });
    const res = parseAndValidateBackup(legacyRaw);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.state.settings.colorPalette).toBe('sakura');
      expect(res.state.settings.japaneseFont).toBe('klee');
      expect(res.state.settings.reducedMotion).toBe(false);
    }
  });

  it('rejects malformed or incompatible JSON', () => {
    expect(parseAndValidateBackup('').ok).toBe(false);
    expect(parseAndValidateBackup('{not json').ok).toBe(false);
    expect(parseAndValidateBackup('{"foo":"bar"}').ok).toBe(false);
    expect(parseAndValidateBackup('{"version":2,"settings":{},"progress":{}}').ok).toBe(false);
  });

  it('filters invalid palette, font, and kanji status entries gracefully', () => {
    const raw = JSON.stringify({
      version: 1,
      settings: {
        theme: 'light',
        colorPalette: 'rainbow',
        japaneseFont: 'comic-sans',
        reducedMotion: 'yes',
        showFurigana: true,
        showRomaji: false,
        hideMeaning: false,
        ttsRate: 1,
      },
      progress: {
        completedLessons: ['bab-01', 123],
        kanjiStatus: { 'kanji-n5-001': 'hafal', bad: 'invalid' },
        masteredVocab: { 'bab-01-v01': true, 'bab-01-v02': false },
      },
    });
    const res = parseAndValidateBackup(raw);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.state.settings.colorPalette).toBe('sakura');
      expect(res.state.settings.japaneseFont).toBe('klee');
      expect(res.state.settings.reducedMotion).toBe(false);
      expect(res.state.progress.completedLessons).toEqual(['bab-01']);
      expect(res.state.progress.kanjiStatus).toEqual({ 'kanji-n5-001': 'hafal' });
      expect(res.state.progress.masteredVocab).toEqual({ 'bab-01-v01': true });
    }
  });
});
