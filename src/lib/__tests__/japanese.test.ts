import { describe, expect, it } from 'vitest';
import {
  normalizeForCompare,
  parseJapaneseMarkup,
  splitJapaneseSegments,
  stripMarkup,
  toReadingText,
} from '../japanese';

describe('japanese markup utilities', () => {
  it('parses furigana into ruby atoms', () => {
    const runs = parseJapaneseMarkup('私[わたし]は学生[がくせい]です。');
    expect(runs).toHaveLength(1);
    expect(runs[0].highlight).toBe(false);
    expect(runs[0].atoms).toEqual([
      { kind: 'ruby', base: '私', rt: 'わたし' },
      { kind: 'text', text: 'は' },
      { kind: 'ruby', base: '学生', rt: 'がくせい' },
      { kind: 'text', text: 'です。' },
    ]);
  });

  it('parses nested furigana inside highlight delimiters', () => {
    const runs = parseJapaneseMarkup('ご飯[はん]を{{食[た]べて ください}}。');
    expect(runs).toHaveLength(3);
    expect(runs[1].highlight).toBe(true);
    expect(runs[1].atoms).toEqual([
      { kind: 'ruby', base: '食', rt: 'た' },
      { kind: 'text', text: 'べて ください' },
    ]);
  });

  it('strips markup cleanly for TTS and plain copy', () => {
    expect(stripMarkup('毎日[まいにち]{{電車[でんしゃ]で}}行[い]きます。')).toBe(
      '毎日電車で行きます。',
    );
  });

  it('converts furigana markup into kana reading text', () => {
    expect(toReadingText('日本語[にほんご]を{{勉強[べんきょう]}}します。')).toBe(
      'にほんごをべんきょうします。',
    );
  });

  it('normalizes whitespace and punctuation for order comparison', () => {
    expect(normalizeForCompare('私[わたし]は 学生[がくせい] です。')).toBe('私は学生です');
  });

  it('splits Japanese and Latin/Indonesian segments cleanly', () => {
    expect(splitJapaneseSegments('Pegawai bank')).toEqual([
      { isJp: false, text: 'Pegawai bank' },
    ]);
    expect(splitJapaneseSegments('ひ・か・ニチ・ジツ')).toEqual([
      { isJp: true, text: 'ひ・か・ニチ・ジツ' },
    ]);
    expect(splitJapaneseSegments('折れました (oremashita)')).toEqual([
      { isJp: true, text: '折れました' },
      { isJp: false, text: ' (oremashita)' },
    ]);
    expect(splitJapaneseSegments('KB1 は KB2 です')).toEqual([
      { isJp: false, text: 'KB1 ' },
      { isJp: true, text: 'は' },
      { isJp: false, text: ' KB2 ' },
      { isJp: true, text: 'です' },
    ]);
  });
});
