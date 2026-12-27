import { describe, expect, it } from 'vitest';
import { conjugateAdjective, conjugateVerb } from '../conjugator';

function mapById(forms: Array<{ id: string; kanji: string; kana: string }>) {
  return Object.fromEntries(forms.map((f) => [f.id, f]));
}

describe('conjugator', () => {
  it('conjugates all 9 Godan endings accurately', () => {
    const cases: Array<[string, string, string, string, string, string]> = [
      ['買う', 'かう', 'kau', 'かいます', 'かって', 'かわない'],
      ['待つ', 'まつ', 'matsu', 'まちます', 'まって', 'またない'],
      ['乗る', 'のる', 'noru', 'のります', 'のって', 'のらない'],
      ['読む', 'よむ', 'yomu', 'よみます', 'よんで', 'よまない'],
      ['遊ぶ', 'あそぶ', 'asobu', 'あそびます', 'あそんで', 'あそばない'],
      ['死ぬ', 'しぬ', 'shinu', 'しにます', 'しんで', 'しなない'],
      ['書く', 'かく', 'kaku', 'かきます', 'かいて', 'かかない'],
      ['泳ぐ', 'およぐ', 'oyogu', 'およぎます', 'およいで', 'およがない'],
      ['話す', 'はなす', 'hanasu', 'はなします', 'はなして', 'はなさない'],
    ];

    for (const [dict, reading, romaji, masu, te, nai] of cases) {
      const res = mapById(conjugateVerb({ dict, reading, romaji, group: 1, meaning: 'test' }));
      expect(res.masu.kana).toBe(masu);
      expect(res.te.kana).toBe(te);
      expect(res.nai.kana).toBe(nai);
    }
  });

  it('handles 行く and ある exceptions', () => {
    const iku = mapById(
      conjugateVerb({ dict: '行く', reading: 'いく', romaji: 'iku', group: 1, meaning: 'pergi' }),
    );
    expect(iku.te.kana).toBe('いって');
    expect(iku.ta.kana).toBe('いった');

    const aru = mapById(
      conjugateVerb({ dict: 'ある', reading: 'ある', romaji: 'aru', group: 1, meaning: 'ada' }),
    );
    expect(aru.nai.kana).toBe('ない');
  });

  it('conjugates Ichidan verbs', () => {
    const taberu = mapById(
      conjugateVerb({ dict: '食べる', reading: 'たべる', romaji: 'taberu', group: 2, meaning: 'makan' }),
    );
    expect(taberu.masu.kana).toBe('たべます');
    expect(taberu.te.kana).toBe('たべて');
    expect(taberu.nai.kana).toBe('たべない');
    expect(taberu.potential.kana).toBe('たべられる');
    expect(taberu.volitional.kana).toBe('たべよう');
    expect(taberu.passive.kana).toBe('たべられる');
    expect(taberu.causative.kana).toBe('たべさせる');
  });

  it('conjugates irregular する, compound する, and 来る', () => {
    const suru = mapById(
      conjugateVerb({ dict: '勉強する', reading: 'べんきょうする', romaji: 'benkyou suru', group: 3, meaning: 'belajar' }),
    );
    expect(suru.masu.kanji).toBe('勉強します');
    expect(suru.potential.kanji).toBe('勉強できる');
    expect(suru.causative.kanji).toBe('勉強させる');

    const kuru = mapById(
      conjugateVerb({ dict: '来る', reading: 'くる', romaji: 'kuru', group: 3, meaning: 'datang' }),
    );
    expect(kuru.masu.kana).toBe('きます');
    expect(kuru.nai.kana).toBe('こない');
    expect(kuru.te.kana).toBe('きて');
    expect(kuru.potential.kana).toBe('こられる');
    expect(kuru.volitional.kana).toBe('こよう');
  });

  it('conjugates i-adjectives, ii exception, and na-adjectives', () => {
    const takai = mapById(
      conjugateAdjective({ dict: '高い', reading: 'たかい', romaji: 'takai', type: 'i', meaning: 'mahal' }),
    );
    expect(takai.neg.kana).toBe('たかくない');
    expect(takai.past.kana).toBe('たかかった');
    expect(takai.te.kana).toBe('たかくて');

    const ii = mapById(
      conjugateAdjective({ dict: 'いい', reading: 'いい', romaji: 'ii', type: 'i', meaning: 'bagus' }),
    );
    expect(ii.neg.kana).toBe('よくない');
    expect(ii.past.kana).toBe('よかった');
    expect(ii.te.kana).toBe('よくて');
    expect(ii.adverb.kana).toBe('よく');

    const shizuka = mapById(
      conjugateAdjective({ dict: '静か', reading: 'しずか', romaji: 'shizuka', type: 'na', meaning: 'tenang' }),
    );
    expect(shizuka.neg.kana).toBe('しずかじゃありません');
    expect(shizuka.te.kana).toBe('しずかで');
    expect(shizuka.noun.kana).toBe('しずかな');
  });
});
