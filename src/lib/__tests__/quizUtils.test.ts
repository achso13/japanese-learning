import { describe, expect, it } from 'vitest';
import type { KanjiEntry, LevelQuizBank, MultipleChoiceQuestion } from '../../types/content';
import {
  buildJlptSimulation,
  checkOrderAnswer,
  filterKanjiByPool,
  shuffleOrderTokens,
} from '../quizUtils';

describe('quizUtils', () => {
  it('shuffles order tokens so they differ from the original order', () => {
    const tokens = ['私[わたし]は', '明日[あした]', '東京[とうきょう]へ', '行[い]きます。'];
    for (let i = 0; i < 20; i += 1) {
      const shuffled = shuffleOrderTokens(tokens);
      expect(shuffled).toHaveLength(tokens.length);
      expect(shuffled.join('|')).not.toBe(tokens.join('|'));
    }
  });

  it('accepts duplicate chips in either slot during Susun Kalimat grading', () => {
    const expected = ['私[わたし]', 'の', '母[はは]', 'の', '本[ほん]です'];
    const shuffled = ['の', '本[ほん]です', '私[わたし]', '母[はは]', 'の'];
    // Pick index 2 (私), 4 (の), 3 (母), 0 (の), 1 (本です) — swapped duplicates!
    expect(checkOrderAnswer([2, 4, 3, 0, 1], shuffled, expected)).toBe(true);
    // Wrong order should fail
    expect(checkOrderAnswer([2, 0, 1, 4, 3], shuffled, expected)).toBe(false);
  });

  it('keeps Dokkai questions sharing a passage strictly contiguous in JLPT simulation', () => {
    const makeDoc = (id: string, pId: string, title: string): MultipleChoiceQuestion => ({
      id,
      type: 'mcq',
      level: 'N5',
      category: 'bacaan',
      passage: { id: pId, title, jp: `本文 ${pId}`, translation: `Terjemahan ${pId}` },
      prompt: `Q ${id}`,
      options: ['a', 'b', 'c', 'd'],
      answerIndex: 0,
      explanation: 'exp',
    });

    const bank: LevelQuizBank = {
      level: 'N5',
      title: 'Test',
      description: 'Test',
      passingScorePercent: 60,
      recommendedMinutes: 25,
      questions: [
        {
          id: 'k1',
          type: 'mcq',
          level: 'N5',
          category: 'kosakata',
          prompt: 'v',
          options: ['a', 'b', 'c', 'd'],
          answerIndex: 0,
          explanation: 'e',
        },
        {
          id: 'g1',
          type: 'mcq',
          level: 'N5',
          category: 'tata-bahasa',
          prompt: 'g',
          options: ['a', 'b', 'c', 'd'],
          answerIndex: 0,
          explanation: 'e',
        },
        makeDoc('d1a', 'p1', 'Cerita 1'),
        makeDoc('d2a', 'p2', 'Cerita 2'),
        makeDoc('d1b', 'p1', 'Cerita 1'),
        makeDoc('d2b', 'p2', 'Cerita 2'),
      ],
    };

    const sim = buildJlptSimulation(bank);
    const dokkaiRange = sim.sectionRanges.find((s) => s.key === 'dokkai');
    expect(dokkaiRange).toBeDefined();
    const dokkaiSlice = sim.questions.slice(
      dokkaiRange!.startIndex,
      dokkaiRange!.endIndex + 1,
    ) as MultipleChoiceQuestion[];

    const passageIds = dokkaiSlice.map((q) => q.passage?.id);
    // Check contiguous grouping: once a passage id changes, it must not reappear
    const closed = new Set<string>();
    let prev = '';
    for (const pid of passageIds) {
      if (pid !== prev) {
        if (prev) closed.add(prev);
        expect(closed.has(pid!)).toBe(false);
        prev = pid!;
      }
    }
  });

  it('filters kanji by mastery pool treating missing status as belum', () => {
    const makeKanji = (id: string, kanji: string): KanjiEntry => ({
      id,
      kanji,
      level: 'N5',
      category: 'Dasar',
      lessonNumber: 1,
      meaning: id,
      onyomi: [],
      kunyomi: [],
      romaji: id,
      strokes: 1,
      mnemonic: id,
      jukugo: [],
      example: { jp: kanji, romaji: id, meaning: id },
    });

    const list = [makeKanji('k1', '一'), makeKanji('k2', '二'), makeKanji('k3', '三')];
    const status = { k1: 'hafal' as const, k2: 'ragu' as const };

    expect(filterKanjiByPool(list, status, 'semua').map((k) => k.id)).toEqual(['k1', 'k2', 'k3']);
    expect(filterKanjiByPool(list, status, 'hafal').map((k) => k.id)).toEqual(['k1']);
    expect(filterKanjiByPool(list, status, 'belum-ragu').map((k) => k.id)).toEqual(['k2', 'k3']);
    expect(filterKanjiByPool(list, {}, 'hafal')).toEqual([]);
  });
});
