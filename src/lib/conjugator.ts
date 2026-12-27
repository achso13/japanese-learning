import type { Level } from '../types/content';

export interface VerbInput {
  dict: string;
  reading: string;
  romaji: string;
  group: 1 | 2 | 3;
  meaning: string;
}

export interface AdjectiveInput {
  dict: string;
  reading: string;
  romaji: string;
  type: 'i' | 'na';
  meaning: string;
}

export interface ConjugatedForm {
  id: string;
  label: string;
  shortHint: string;
  kanji: string;
  kana: string;
  romaji: string;
  stem: string;
  ending: string;
  levelTag: Level;
}

const GODAN_ROWS: Record<
  string,
  {
    a: string;
    i: string;
    u: string;
    e: string;
    o: string;
    te: string;
    ta: string;
    rA: string;
    rI: string;
    rU: string;
    rE: string;
    rO: string;
    rTe: string;
    rTa: string;
  }
> = {
  う: { a: 'わ', i: 'い', u: 'う', e: 'え', o: 'お', te: 'って', ta: 'った', rA: 'wa', rI: 'i', rU: 'u', rE: 'e', rO: 'o', rTe: 'tte', rTa: 'tta' },
  つ: { a: 'た', i: 'ち', u: 'つ', e: 'て', o: 'と', te: 'って', ta: 'った', rA: 'ta', rI: 'chi', rU: 'tsu', rE: 'te', rO: 'to', rTe: 'tte', rTa: 'tta' },
  る: { a: 'ら', i: 'り', u: 'る', e: 'れ', o: 'ろ', te: 'って', ta: 'った', rA: 'ra', rI: 'ri', rU: 'ru', rE: 're', rO: 'ro', rTe: 'tte', rTa: 'tta' },
  む: { a: 'ま', i: 'み', u: 'む', e: 'め', o: 'も', te: 'んで', ta: 'んだ', rA: 'ma', rI: 'mi', rU: 'mu', rE: 'me', rO: 'mo', rTe: 'nde', rTa: 'nda' },
  ぶ: { a: 'ば', i: 'び', u: 'ぶ', e: 'べ', o: 'ぼ', te: 'んで', ta: 'んだ', rA: 'ba', rI: 'bi', rU: 'bu', rE: 'be', rO: 'bo', rTe: 'nde', rTa: 'nda' },
  ぬ: { a: 'な', i: 'に', u: 'ぬ', e: 'ね', o: 'の', te: 'んで', ta: 'んだ', rA: 'na', rI: 'ni', rU: 'nu', rE: 'ne', rO: 'no', rTe: 'nde', rTa: 'nda' },
  く: { a: 'か', i: 'き', u: 'く', e: 'け', o: 'こ', te: 'いて', ta: 'いた', rA: 'ka', rI: 'ki', rU: 'ku', rE: 'ke', rO: 'ko', rTe: 'ite', rTa: 'ita' },
  ぐ: { a: 'が', i: 'ぎ', u: 'ぐ', e: 'げ', o: 'ご', te: 'いで', ta: 'いだ', rA: 'ga', rI: 'gi', rU: 'gu', rE: 'ge', rO: 'go', rTe: 'ide', rTa: 'ida' },
  す: { a: 'さ', i: 'し', u: 'す', e: 'せ', o: 'そ', te: 'して', ta: 'した', rA: 'sa', rI: 'shi', rU: 'su', rE: 'se', rO: 'so', rTe: 'shite', rTa: 'shita' },
};

const GODAN_ROMAJI_ENDINGS: Record<string, string> = {
  う: 'u',
  つ: 'tsu',
  る: 'ru',
  む: 'mu',
  ぶ: 'bu',
  ぬ: 'nu',
  く: 'ku',
  ぐ: 'gu',
  す: 'su',
};

function stripRomajiSuffix(romaji: string, suffix: string): string {
  const lower = romaji.trim();
  if (lower.toLowerCase().endsWith(suffix)) {
    return lower.slice(0, lower.length - suffix.length);
  }
  return lower;
}

export function conjugateVerb(entry: VerbInput): ConjugatedForm[] {
  const { dict, reading, romaji, group } = entry;

  // Group 3: Irregular (する, compound ～する, 来る/くる)
  if (group === 3) {
    const isKuru = dict.endsWith('来る') || dict === 'くる' || reading === 'くる' || reading.endsWith('くる') && !reading.endsWith('する');
    if (isKuru) {
      const kStem = dict.endsWith('来る') ? dict.slice(0, -2) : dict.slice(0, -2);
      const rStem = reading.slice(0, -2);
      const roStem = stripRomajiSuffix(romaji, 'kuru');
      const kBase = dict.endsWith('来る') ? `${kStem}来` : `${kStem}く`;
      const kKo = dict.endsWith('来る') ? `${kStem}来` : `${kStem}こ`;
      const kKi = dict.endsWith('来る') ? `${kStem}来` : `${kStem}き`;
      return [
        { id: 'dict', label: 'Kamus (辞書形)', shortHint: 'Bentuk dasar', kanji: dict, kana: reading, romaji, stem: kBase, ending: 'る', levelTag: 'N5' },
        { id: 'masu', label: 'Sopan (ます形)', shortHint: 'Kalimat sopan', kanji: `${kKi}ます`, kana: `${rStem}きます`, romaji: `${roStem}kimasu`, stem: kKi, ending: 'ます', levelTag: 'N5' },
        { id: 'nai', label: 'Negatif Biasa (ない形)', shortHint: 'Tidak melakukan', kanji: `${kKo}ない`, kana: `${rStem}こない`, romaji: `${roStem}konai`, stem: kKo, ending: 'ない', levelTag: 'N5' },
        { id: 'ta', label: 'Lampau Biasa (た形)', shortHint: 'Sudah terjadi', kanji: `${kKi}た`, kana: `${rStem}きた`, romaji: `${roStem}kita`, stem: kKi, ending: 'た', levelTag: 'N5' },
        { id: 'te', label: 'Bentuk て (て形)', shortHint: 'Sambung / mohon', kanji: `${kKi}て`, kana: `${rStem}きて`, romaji: `${roStem}kite`, stem: kKi, ending: 'て', levelTag: 'N5' },
        { id: 'potential', label: 'Potensial (可能形)', shortHint: 'Bisa datang', kanji: `${kKo}られる`, kana: `${rStem}こられる`, romaji: `${roStem}korareru`, stem: kKo, ending: 'られる', levelTag: 'N4' },
        { id: 'volitional', label: 'Maksud (意向形)', shortHint: 'Ayo / berniat', kanji: `${kKo}よう`, kana: `${rStem}こよう`, romaji: `${roStem}koyou`, stem: kKo, ending: 'よう', levelTag: 'N4' },
        { id: 'conditional', label: 'Syarat (ば形)', shortHint: 'Jika / kalau', kanji: `${kBase}れば`, kana: `${rStem}くれば`, romaji: `${roStem}kureba`, stem: kBase, ending: 'れば', levelTag: 'N4' },
        { id: 'imperative', label: 'Perintah (命令形)', shortHint: 'Suruhan tegas', kanji: `${kKo}い`, kana: `${rStem}こい`, romaji: `${roStem}koi`, stem: kKo, ending: 'い', levelTag: 'N4' },
        { id: 'passive', label: 'Pasif (受身形)', shortHint: 'Kedatangan', kanji: `${kKo}られる`, kana: `${rStem}こられる`, romaji: `${roStem}korareru`, stem: kKo, ending: 'られる', levelTag: 'N4' },
        { id: 'causative', label: 'Kausatif (使役形)', shortHint: 'Menyuruh / izin', kanji: `${kKo}させる`, kana: `${rStem}こさせる`, romaji: `${roStem}kosaseru`, stem: kKo, ending: 'させる', levelTag: 'N4' },
      ];
    }

    // する & compound ～する
    const kStem = dict.slice(0, -2);
    const rStem = reading.slice(0, -2);
    const roStem = stripRomajiSuffix(romaji, 'suru');
    return [
      { id: 'dict', label: 'Kamus (辞書形)', shortHint: 'Bentuk dasar', kanji: dict, kana: reading, romaji, stem: kStem, ending: 'する', levelTag: 'N5' },
      { id: 'masu', label: 'Sopan (ます形)', shortHint: 'Kalimat sopan', kanji: `${kStem}します`, kana: `${rStem}します`, romaji: `${roStem}shimasu`, stem: kStem, ending: 'します', levelTag: 'N5' },
      { id: 'nai', label: 'Negatif Biasa (ない形)', shortHint: 'Tidak melakukan', kanji: `${kStem}しない`, kana: `${rStem}しない`, romaji: `${roStem}shinai`, stem: kStem, ending: 'しない', levelTag: 'N5' },
      { id: 'ta', label: 'Lampau Biasa (た形)', shortHint: 'Sudah terjadi', kanji: `${kStem}した`, kana: `${rStem}した`, romaji: `${roStem}shita`, stem: kStem, ending: 'した', levelTag: 'N5' },
      { id: 'te', label: 'Bentuk て (て形)', shortHint: 'Sambung / mohon', kanji: `${kStem}して`, kana: `${rStem}して`, romaji: `${roStem}shite`, stem: kStem, ending: 'して', levelTag: 'N5' },
      { id: 'potential', label: 'Potensial (可能形)', shortHint: 'Bisa dilakukan', kanji: `${kStem}できる`, kana: `${rStem}できる`, romaji: `${roStem}dekiru`, stem: kStem, ending: 'できる', levelTag: 'N4' },
      { id: 'volitional', label: 'Maksud (意向形)', shortHint: 'Ayo / berniat', kanji: `${kStem}しよう`, kana: `${rStem}しよう`, romaji: `${roStem}shiyou`, stem: kStem, ending: 'しよう', levelTag: 'N4' },
      { id: 'conditional', label: 'Syarat (ば形)', shortHint: 'Jika / kalau', kanji: `${kStem}すれば`, kana: `${rStem}すれば`, romaji: `${roStem}sureba`, stem: kStem, ending: 'すれば', levelTag: 'N4' },
      { id: 'imperative', label: 'Perintah (命令形)', shortHint: 'Suruhan tegas', kanji: `${kStem}しろ`, kana: `${rStem}しろ`, romaji: `${roStem}shiro`, stem: kStem, ending: 'しろ', levelTag: 'N4' },
      { id: 'passive', label: 'Pasif (受身形)', shortHint: 'Di- / kena', kanji: `${kStem}される`, kana: `${rStem}される`, romaji: `${roStem}sareru`, stem: kStem, ending: 'される', levelTag: 'N4' },
      { id: 'causative', label: 'Kausatif (使役形)', shortHint: 'Menyuruh / izin', kanji: `${kStem}させる`, kana: `${rStem}させる`, romaji: `${roStem}saseru`, stem: kStem, ending: 'させる', levelTag: 'N4' },
    ];
  }

  // Group 2: Ichidan (drop final る)
  if (group === 2) {
    const kStem = dict.slice(0, -1);
    const rStem = reading.slice(0, -1);
    const roStem = stripRomajiSuffix(romaji, 'ru');
    return [
      { id: 'dict', label: 'Kamus (辞書形)', shortHint: 'Bentuk dasar', kanji: dict, kana: reading, romaji, stem: kStem, ending: 'る', levelTag: 'N5' },
      { id: 'masu', label: 'Sopan (ます形)', shortHint: 'Kalimat sopan', kanji: `${kStem}ます`, kana: `${rStem}ます`, romaji: `${roStem}masu`, stem: kStem, ending: 'ます', levelTag: 'N5' },
      { id: 'nai', label: 'Negatif Biasa (ない形)', shortHint: 'Tidak melakukan', kanji: `${kStem}ない`, kana: `${rStem}ない`, romaji: `${roStem}nai`, stem: kStem, ending: 'ない', levelTag: 'N5' },
      { id: 'ta', label: 'Lampau Biasa (た形)', shortHint: 'Sudah terjadi', kanji: `${kStem}た`, kana: `${rStem}た`, romaji: `${roStem}ta`, stem: kStem, ending: 'た', levelTag: 'N5' },
      { id: 'te', label: 'Bentuk て (て形)', shortHint: 'Sambung / mohon', kanji: `${kStem}て`, kana: `${rStem}て`, romaji: `${roStem}te`, stem: kStem, ending: 'て', levelTag: 'N5' },
      { id: 'potential', label: 'Potensial (可能形)', shortHint: 'Bisa dilakukan', kanji: `${kStem}られる`, kana: `${rStem}られる`, romaji: `${roStem}rareru`, stem: kStem, ending: 'られる', levelTag: 'N4' },
      { id: 'volitional', label: 'Maksud (意向形)', shortHint: 'Ayo / berniat', kanji: `${kStem}よう`, kana: `${rStem}よう`, romaji: `${roStem}you`, stem: kStem, ending: 'よう', levelTag: 'N4' },
      { id: 'conditional', label: 'Syarat (ば形)', shortHint: 'Jika / kalau', kanji: `${kStem}れば`, kana: `${rStem}れば`, romaji: `${roStem}reba`, stem: kStem, ending: 'れば', levelTag: 'N4' },
      { id: 'imperative', label: 'Perintah (命令形)', shortHint: 'Suruhan tegas', kanji: `${kStem}ろ`, kana: `${rStem}ろ`, romaji: `${roStem}ro`, stem: kStem, ending: 'ろ', levelTag: 'N4' },
      { id: 'passive', label: 'Pasif (受身形)', shortHint: 'Di- / kena', kanji: `${kStem}られる`, kana: `${rStem}られる`, romaji: `${roStem}rareru`, stem: kStem, ending: 'られる', levelTag: 'N4' },
      { id: 'causative', label: 'Kausatif (使役形)', shortHint: 'Menyuruh / izin', kanji: `${kStem}させる`, kana: `${rStem}させる`, romaji: `${roStem}saseru`, stem: kStem, ending: 'させる', levelTag: 'N4' },
    ];
  }

  // Group 1: Godan
  const lastChar = reading.slice(-1);
  const row = GODAN_ROWS[lastChar] ?? GODAN_ROWS['う'];
  const kStem = dict.slice(0, -1);
  const rStem = reading.slice(0, -1);
  const roSuffix = GODAN_ROMAJI_ENDINGS[lastChar] ?? 'u';
  const roStem = stripRomajiSuffix(romaji, roSuffix);

  const isIku = dict === '行く' || (dict.endsWith('行く') && reading.endsWith('いく'));
  const isAru = dict === 'ある' && reading === 'ある';

  const teEnding = isIku ? 'って' : row.te;
  const taEnding = isIku ? 'った' : row.ta;
  const rTeEnding = isIku ? 'tte' : row.rTe;
  const rTaEnding = isIku ? 'tta' : row.rTa;

  const naiKanji = isAru ? 'ない' : `${kStem}${row.a}ない`;
  const naiKana = isAru ? 'ない' : `${rStem}${row.a}ない`;
  const naiRomaji = isAru ? 'nai' : `${roStem}${row.rA}nai`;

  return [
    { id: 'dict', label: 'Kamus (辞書形)', shortHint: 'Bentuk dasar', kanji: dict, kana: reading, romaji, stem: kStem, ending: row.u, levelTag: 'N5' },
    { id: 'masu', label: 'Sopan (ます形)', shortHint: 'Kalimat sopan', kanji: `${kStem}${row.i}ます`, kana: `${rStem}${row.i}ます`, romaji: `${roStem}${row.rI}masu`, stem: kStem, ending: `${row.i}ます`, levelTag: 'N5' },
    { id: 'nai', label: 'Negatif Biasa (ない形)', shortHint: isAru ? 'Pengecualian!' : 'Tidak melakukan', kanji: naiKanji, kana: naiKana, romaji: naiRomaji, stem: isAru ? '' : kStem, ending: isAru ? 'ない' : `${row.a}ない`, levelTag: 'N5' },
    { id: 'ta', label: 'Lampau Biasa (た形)', shortHint: isIku ? 'Pengecualian 行く' : 'Sudah terjadi', kanji: `${kStem}${taEnding}`, kana: `${rStem}${taEnding}`, romaji: `${roStem}${rTaEnding}`, stem: kStem, ending: taEnding, levelTag: 'N5' },
    { id: 'te', label: 'Bentuk て (て形)', shortHint: isIku ? 'Pengecualian 行く' : 'Sambung / mohon', kanji: `${kStem}${teEnding}`, kana: `${rStem}${teEnding}`, romaji: `${roStem}${rTeEnding}`, stem: kStem, ending: teEnding, levelTag: 'N5' },
    { id: 'potential', label: 'Potensial (可能形)', shortHint: 'Bisa dilakukan', kanji: `${kStem}${row.e}る`, kana: `${rStem}${row.e}る`, romaji: `${roStem}${row.rE}ru`, stem: kStem, ending: `${row.e}る`, levelTag: 'N4' },
    { id: 'volitional', label: 'Maksud (意向形)', shortHint: 'Ayo / berniat', kanji: `${kStem}${row.o}う`, kana: `${rStem}${row.o}う`, romaji: `${roStem}${row.rO}u`, stem: kStem, ending: `${row.o}う`, levelTag: 'N4' },
    { id: 'conditional', label: 'Syarat (ば形)', shortHint: 'Jika / kalau', kanji: `${kStem}${row.e}ば`, kana: `${rStem}${row.e}ば`, romaji: `${roStem}${row.rE}ba`, stem: kStem, ending: `${row.e}ば`, levelTag: 'N4' },
    { id: 'imperative', label: 'Perintah (命令形)', shortHint: 'Suruhan tegas', kanji: `${kStem}${row.e}`, kana: `${rStem}${row.e}`, romaji: `${roStem}${row.rE}`, stem: kStem, ending: row.e, levelTag: 'N4' },
    { id: 'passive', label: 'Pasif (受身形)', shortHint: 'Di- / kena', kanji: `${kStem}${row.a}れる`, kana: `${rStem}${row.a}れる`, romaji: `${roStem}${row.rA}reru`, stem: kStem, ending: `${row.a}れる`, levelTag: 'N4' },
    { id: 'causative', label: 'Kausatif (使役形)', shortHint: 'Menyuruh / izin', kanji: `${kStem}${row.a}せる`, kana: `${rStem}${row.a}せる`, romaji: `${roStem}${row.rA}seru`, stem: kStem, ending: `${row.a}せる`, levelTag: 'N4' },
  ];
}

export function conjugateAdjective(entry: AdjectiveInput): ConjugatedForm[] {
  const { dict, reading, romaji, type } = entry;

  if (type === 'na') {
    const cleanDict = dict.endsWith('な') ? dict.slice(0, -1) : dict;
    const cleanReading = reading.endsWith('な') ? reading.slice(0, -1) : reading;
    const cleanRomaji = romaji.endsWith(' na')
      ? romaji.slice(0, -3)
      : romaji.endsWith('(na)')
        ? romaji.slice(0, -4).trim()
        : romaji;
    return [
      { id: 'pos', label: 'Positif (Sopan)', shortHint: 'Sekarang / fakta', kanji: `${cleanDict}です`, kana: `${cleanReading}です`, romaji: `${cleanRomaji} desu`, stem: cleanDict, ending: 'です', levelTag: 'N5' },
      { id: 'neg', label: 'Negatif', shortHint: 'Tidak ...', kanji: `${cleanDict}じゃありません`, kana: `${cleanReading}じゃありません`, romaji: `${cleanRomaji} ja arimasen`, stem: cleanDict, ending: 'じゃありません', levelTag: 'N5' },
      { id: 'past', label: 'Lampau Positif', shortHint: 'Tadi / dulu ...', kanji: `${cleanDict}でした`, kana: `${cleanReading}でした`, romaji: `${cleanRomaji} deshita`, stem: cleanDict, ending: 'でした', levelTag: 'N5' },
      { id: 'pastNeg', label: 'Lampau Negatif', shortHint: 'Tadi tidak ...', kanji: `${cleanDict}じゃありませんでした`, kana: `${cleanReading}じゃありませんでした`, romaji: `${cleanRomaji} ja arimasen deshita`, stem: cleanDict, ending: 'じゃありませんでした', levelTag: 'N5' },
      { id: 'te', label: 'Bentuk て (Sambung)', shortHint: 'Menghubungkan sifat', kanji: `${cleanDict}で`, kana: `${cleanReading}で`, romaji: `${cleanRomaji} de`, stem: cleanDict, ending: 'で', levelTag: 'N5' },
      { id: 'adverb', label: 'Kata Keterangan (に)', shortHint: 'Dengan ... / menjadi', kanji: `${cleanDict}に`, kana: `${cleanReading}に`, romaji: `${cleanRomaji} ni`, stem: cleanDict, ending: 'に', levelTag: 'N5' },
      { id: 'noun', label: 'Modifikasi Benda', shortHint: 'Di depan kata benda', kanji: `${cleanDict}な`, kana: `${cleanReading}な`, romaji: `${cleanRomaji} na`, stem: cleanDict, ending: 'な', levelTag: 'N5' },
    ];
  }

  // い-adjective (with special handling for いい / よい)
  const isIi = dict === 'いい' && reading === 'いい';
  const kStem = isIi ? 'よ' : dict.slice(0, -1);
  const rStem = isIi ? 'よ' : reading.slice(0, -1);
  const roStem = isIi ? 'yo' : stripRomajiSuffix(romaji, 'i');

  return [
    { id: 'pos', label: 'Positif (Sopan)', shortHint: isIi ? 'Pengecualian いい/よい' : 'Sekarang / fakta', kanji: `${dict}です`, kana: `${reading}です`, romaji: `${romaji} desu`, stem: isIi ? 'い' : kStem, ending: isIi ? 'いです' : 'いです', levelTag: 'N5' },
    { id: 'neg', label: 'Negatif', shortHint: 'Tidak ...', kanji: `${kStem}くない`, kana: `${rStem}くない`, romaji: `${roStem}kunai`, stem: kStem, ending: 'くない', levelTag: 'N5' },
    { id: 'past', label: 'Lampau Positif', shortHint: 'Tadi / dulu ...', kanji: `${kStem}かった`, kana: `${rStem}かった`, romaji: `${roStem}katta`, stem: kStem, ending: 'かった', levelTag: 'N5' },
    { id: 'pastNeg', label: 'Lampau Negatif', shortHint: 'Tadi tidak ...', kanji: `${kStem}くなかった`, kana: `${rStem}くなかった`, romaji: `${roStem}kunakatta`, stem: kStem, ending: 'くなかった', levelTag: 'N5' },
    { id: 'te', label: 'Bentuk て (Sambung)', shortHint: 'Menghubungkan sifat', kanji: `${kStem}くて`, kana: `${rStem}くて`, romaji: `${roStem}kute`, stem: kStem, ending: 'くて', levelTag: 'N5' },
    { id: 'adverb', label: 'Kata Keterangan (く)', shortHint: 'Dengan ... / menjadi', kanji: `${kStem}く`, kana: `${rStem}く`, romaji: `${roStem}ku`, stem: kStem, ending: 'く', levelTag: 'N5' },
    { id: 'conditional', label: 'Syarat (ければ)', shortHint: 'Jika ...', kanji: `${kStem}ければ`, kana: `${rStem}ければ`, romaji: `${roStem}kereba`, stem: kStem, ending: 'ければ', levelTag: 'N4' },
  ];
}
