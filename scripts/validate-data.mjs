import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const dataDir = path.join(root, 'public', 'data');

const errors = [];
const warnings = [];
const seenQuestionIds = new Set();

const PLACEHOLDER_RE = /\b(TODO|TBD|coming soon|placeholder|lorem ipsum)\b/i;

function err(msg) {
  errors.push(msg);
}

function readJson(filePath) {
  if (!fs.existsSync(filePath)) {
    err(`File tidak ditemukan: ${path.relative(root, filePath)}`);
    return null;
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    if (PLACEHOLDER_RE.test(raw)) {
      err(`Teks placeholder terdeteksi di ${path.relative(root, filePath)}`);
    }
    return JSON.parse(raw);
  } catch (e) {
    err(`JSON rusak di ${path.relative(root, filePath)}: ${e.message}`);
    return null;
  }
}

function nonEmptyStr(val, ctx) {
  if (typeof val !== 'string' || !val.trim()) {
    err(`String kosong/tidak valid pada ${ctx}`);
    return false;
  }
  return true;
}

function validateQuestion(q, ctx, expectedLevel) {
  if (!q || typeof q !== 'object') {
    err(`Soal tidak valid pada ${ctx}`);
    return;
  }
  if (!nonEmptyStr(q.id, `${ctx}.id`)) return;
  if (seenQuestionIds.has(q.id)) {
    err(`ID soal duplikat "${q.id}" pada ${ctx}`);
  }
  seenQuestionIds.add(q.id);

  if (expectedLevel && q.level !== expectedLevel) {
    err(`Level soal tidak cocok (${q.level} != ${expectedLevel}) pada ${ctx}`);
  }
  nonEmptyStr(q.prompt, `${ctx}.prompt`);
  nonEmptyStr(q.explanation, `${ctx}.explanation`);

  if (q.type === 'mcq') {
    if (!['kosakata', 'kanji', 'tata-bahasa', 'bacaan'].includes(q.category)) {
      err(`Kategori MCQ tidak valid (${q.category}) pada ${ctx}`);
    }
    if (!Array.isArray(q.options) || q.options.length !== 4) {
      err(`MCQ options harus 4 item pada ${ctx}`);
    } else {
      q.options.forEach((opt, i) => nonEmptyStr(opt, `${ctx}.options[${i}]`));
    }
    if (![0, 1, 2, 3].includes(q.answerIndex)) {
      err(`MCQ answerIndex harus 0..3 pada ${ctx}`);
    }
    if (q.category === 'bacaan') {
      if (!q.passage || typeof q.passage !== 'object') {
        err(`Soal bacaan wajib memiliki passage pada ${ctx}`);
      } else {
        nonEmptyStr(q.passage.jp, `${ctx}.passage.jp`);
        nonEmptyStr(q.passage.translation, `${ctx}.passage.translation`);
      }
    }
  } else if (q.type === 'order') {
    if (!Array.isArray(q.tokens) || q.tokens.length < 3) {
      err(`Soal order wajib memiliki >= 3 tokens pada ${ctx}`);
    } else {
      q.tokens.forEach((t, i) => nonEmptyStr(t, `${ctx}.tokens[${i}]`));
    }
    nonEmptyStr(q.meaningHint, `${ctx}.meaningHint`);
    nonEmptyStr(q.answerJp, `${ctx}.answerJp`);
    nonEmptyStr(q.answerRomaji, `${ctx}.answerRomaji`);
  } else {
    err(`Tipe soal tidak dikenal (${q.type}) pada ${ctx}`);
  }
}

// 1. Validate 50 lessons
let validLessons = 0;
let totalVocab = 0;
let totalGrammar = 0;
let totalLessonQuiz = 0;
const expectedLessonIds = [];

for (let n = 1; n <= 50; n += 1) {
  const level = n <= 25 ? 'N5' : 'N4';
  const levelDir = level.toLowerCase();
  const id = `bab-${String(n).padStart(2, '0')}`;
  expectedLessonIds.push(id);
  const filePath = path.join(dataDir, 'lessons', levelDir, `${id}.json`);
  const lesson = readJson(filePath);
  if (!lesson) continue;

  if (lesson.id !== id) err(`${id}: field id="${lesson.id}" tidak sesuai nama file`);
  if (lesson.number !== n) err(`${id}: field number=${lesson.number} != ${n}`);
  if (lesson.level !== level) err(`${id}: field level="${lesson.level}" != "${level}"`);
  nonEmptyStr(lesson.title, `${id}.title`);
  nonEmptyStr(lesson.titleJp, `${id}.titleJp`);
  nonEmptyStr(lesson.summary, `${id}.summary`);

  if (!Array.isArray(lesson.vocab) || lesson.vocab.length < 15 || lesson.vocab.length > 22) {
    err(`${id}: vocab harus 15-20 item (ditemukan ${lesson.vocab?.length ?? 0})`);
  } else {
    totalVocab += lesson.vocab.length;
    const seenVocab = new Set();
    lesson.vocab.forEach((v, i) => {
      nonEmptyStr(v.id, `${id}.vocab[${i}].id`);
      if (seenVocab.has(v.id)) err(`${id}: duplikat vocab id ${v.id}`);
      seenVocab.add(v.id);
      nonEmptyStr(v.jp, `${id}.vocab[${i}].jp`);
      nonEmptyStr(v.reading, `${id}.vocab[${i}].reading`);
      nonEmptyStr(v.romaji, `${id}.vocab[${i}].romaji`);
      nonEmptyStr(v.meaning, `${id}.vocab[${i}].meaning`);
      nonEmptyStr(v.pos, `${id}.vocab[${i}].pos`);
    });
  }

  if (!Array.isArray(lesson.grammar) || lesson.grammar.length < 3 || lesson.grammar.length > 6) {
    err(`${id}: grammar harus 3-5 poin (ditemukan ${lesson.grammar?.length ?? 0})`);
  } else {
    totalGrammar += lesson.grammar.length;
    lesson.grammar.forEach((g, i) => {
      nonEmptyStr(g.id, `${id}.grammar[${i}].id`);
      nonEmptyStr(g.title, `${id}.grammar[${i}].title`);
      nonEmptyStr(g.formula, `${id}.grammar[${i}].formula`);
      nonEmptyStr(g.explanation, `${id}.grammar[${i}].explanation`);
      if (!Array.isArray(g.examples) || g.examples.length < 2) {
        err(`${id}.grammar[${i}]: wajib >= 2 contoh kalimat`);
      } else {
        g.examples.forEach((ex, j) => {
          nonEmptyStr(ex.jp, `${id}.grammar[${i}].examples[${j}].jp`);
          nonEmptyStr(ex.romaji, `${id}.grammar[${i}].examples[${j}].romaji`);
          nonEmptyStr(ex.meaning, `${id}.grammar[${i}].examples[${j}].meaning`);
        });
      }
    });
  }

  if (!lesson.dialogue || !Array.isArray(lesson.dialogue.lines) || lesson.dialogue.lines.length < 4) {
    err(`${id}: dialogue wajib memiliki >= 4 baris`);
  } else {
    nonEmptyStr(lesson.dialogue.title, `${id}.dialogue.title`);
    nonEmptyStr(lesson.dialogue.context, `${id}.dialogue.context`);
    lesson.dialogue.lines.forEach((line, i) => {
      nonEmptyStr(line.speaker, `${id}.dialogue.lines[${i}].speaker`);
      nonEmptyStr(line.jp, `${id}.dialogue.lines[${i}].jp`);
      nonEmptyStr(line.romaji, `${id}.dialogue.lines[${i}].romaji`);
      nonEmptyStr(line.meaning, `${id}.dialogue.lines[${i}].meaning`);
    });
  }

  if (!Array.isArray(lesson.miniChecks) || lesson.miniChecks.length < 2) {
    err(`${id}: miniChecks wajib >= 2 item`);
  } else {
    lesson.miniChecks.forEach((mc, i) => {
      nonEmptyStr(mc.id, `${id}.miniChecks[${i}].id`);
      nonEmptyStr(mc.question, `${id}.miniChecks[${i}].question`);
      if (!Array.isArray(mc.options) || mc.options.length !== 4) {
        err(`${id}.miniChecks[${i}].options harus 4 item`);
      }
      if (![0, 1, 2, 3].includes(mc.answerIndex)) {
        err(`${id}.miniChecks[${i}].answerIndex harus 0..3`);
      }
      nonEmptyStr(mc.explanation, `${id}.miniChecks[${i}].explanation`);
    });
  }

  if (!Array.isArray(lesson.quiz) || lesson.quiz.length < 6 || lesson.quiz.length > 10) {
    err(`${id}: quiz harus 6-8 soal (ditemukan ${lesson.quiz?.length ?? 0})`);
  } else {
    totalLessonQuiz += lesson.quiz.length;
    const orderCount = lesson.quiz.filter((q) => q.type === 'order').length;
    const mcqCount = lesson.quiz.filter((q) => q.type === 'mcq').length;
    if (orderCount < 2) err(`${id}: quiz wajib >= 2 soal order (ditemukan ${orderCount})`);
    if (mcqCount < 4) err(`${id}: quiz wajib >= 4 soal mcq (ditemukan ${mcqCount})`);
    lesson.quiz.forEach((q, i) => validateQuestion(q, `${id}.quiz[${i}]`, level));
  }

  validLessons += 1;
}

// 2. Validate lessons/index.json
const indexData = readJson(path.join(dataDir, 'lessons', 'index.json'));
if (!Array.isArray(indexData) || indexData.length !== 50) {
  err(`lessons/index.json harus berisi 50 bab (ditemukan ${indexData?.length ?? 0})`);
} else {
  const indexIds = indexData.map((x) => x.id);
  for (const id of expectedLessonIds) {
    if (!indexIds.includes(id)) {
      err(`lessons/index.json kehilangan ${id}`);
    }
  }
}

// 3. Validate Kanji N5 & N4 (no overlap)
const kanjiSets = { N5: new Set(), N4: new Set() };
for (const [level, minCount] of [
  ['N5', 100],
  ['N4', 180],
]) {
  const filePath = path.join(dataDir, 'kanji', `${level.toLowerCase()}.json`);
  const list = readJson(filePath);
  if (!Array.isArray(list)) {
    err(`kanji/${level.toLowerCase()}.json harus berupa array`);
    continue;
  }
  if (list.length < minCount) {
    err(`kanji/${level.toLowerCase()}.json wajib >= ${minCount} kanji (ditemukan ${list.length})`);
  }
  const seenId = new Set();
  list.forEach((k, i) => {
    const ctx = `kanji-${level}[${i}](${k?.kanji ?? '?'})`;
    if (!nonEmptyStr(k.id, `${ctx}.id`)) return;
    if (seenId.has(k.id)) err(`Duplikat kanji id ${k.id}`);
    seenId.add(k.id);
    if (!nonEmptyStr(k.kanji, `${ctx}.kanji`)) return;
    if (kanjiSets[level].has(k.kanji)) err(`Duplikat karakter kanji ${k.kanji} di ${level}`);
    kanjiSets[level].add(k.kanji);
    if (k.level !== level) err(`${ctx}: level tidak cocok`);
    nonEmptyStr(k.category, `${ctx}.category`);
    nonEmptyStr(k.meaning, `${ctx}.meaning`);
    nonEmptyStr(k.romaji, `${ctx}.romaji`);
    nonEmptyStr(k.mnemonic, `${ctx}.mnemonic`);
    if (typeof k.strokes !== 'number' || k.strokes <= 0) err(`${ctx}: strokes harus > 0`);
    if (!Array.isArray(k.onyomi) || !Array.isArray(k.kunyomi)) {
      err(`${ctx}: onyomi dan kunyomi harus array`);
    }
    if (!Array.isArray(k.jukugo) || k.jukugo.length < 2) {
      err(`${ctx}: wajib >= 2 jukugo`);
    }
    if (!k.example || typeof k.example !== 'object') {
      err(`${ctx}: wajib memiliki example`);
    } else {
      nonEmptyStr(k.example.jp, `${ctx}.example.jp`);
      nonEmptyStr(k.example.meaning, `${ctx}.example.meaning`);
    }
  });
}

for (const ch of kanjiSets.N5) {
  if (kanjiSets.N4.has(ch)) {
    err(`Overlap karakter kanji antara N5 dan N4: "${ch}"`);
  }
}

// 4. Validate Level Quiz Banks
const levelQuizCounts = {};
for (const level of ['N5', 'N4']) {
  const filePath = path.join(dataDir, 'quizzes', `level-${level.toLowerCase()}.json`);
  const bank = readJson(filePath);
  if (!bank || !Array.isArray(bank.questions)) {
    err(`quizzes/level-${level.toLowerCase()}.json tidak valid`);
    continue;
  }
  if (bank.questions.length < 55) {
    err(`level-${level.toLowerCase()}.json wajib >= 55 soal (ditemukan ${bank.questions.length})`);
  }
  const bacaanCount = bank.questions.filter((q) => q.category === 'bacaan').length;
  const kosakataCount = bank.questions.filter((q) => q.category === 'kosakata').length;
  const kanjiCount = bank.questions.filter((q) => q.category === 'kanji').length;
  const grammarCount = bank.questions.filter((q) => q.category === 'tata-bahasa').length;
  const orderCount = bank.questions.filter((q) => q.type === 'order').length;

  if (bacaanCount < 12) err(`level-${level.toLowerCase()}.json wajib >= 12 soal bacaan (Dokkai) (ditemukan ${bacaanCount})`);
  if (kosakataCount < 6) err(`level-${level.toLowerCase()}.json wajib >= 6 soal kosakata (ditemukan ${kosakataCount})`);
  if (kanjiCount < 6) err(`level-${level.toLowerCase()}.json wajib >= 6 soal kanji (ditemukan ${kanjiCount})`);
  if (grammarCount < 12) err(`level-${level.toLowerCase()}.json wajib >= 12 soal tata-bahasa (ditemukan ${grammarCount})`);
  if (orderCount < 3) warnings.push(`level-${level.toLowerCase()}.json hanya memiliki ${orderCount} soal order`);

  bank.questions.forEach((q, i) => validateQuestion(q, `level-${level}[${i}]`, level));
  levelQuizCounts[level] = {
    total: bank.questions.length,
    kosakata: kosakataCount,
    kanji: kanjiCount,
    grammar: grammarCount,
    bacaan: bacaanCount,
    order: orderCount,
  };
}

// 5. Validate reference files
const kanaData = readJson(path.join(dataDir, 'reference', 'kana.json'));
if (!kanaData || !kanaData.hiragana || !kanaData.katakana) {
  err('reference/kana.json tidak lengkap');
} else {
  for (const script of ['hiragana', 'katakana']) {
    for (const part of ['seion', 'dakuten', 'handakuten', 'yoon']) {
      if (!Array.isArray(kanaData[script][part]) || kanaData[script][part].length === 0) {
        err(`reference/kana.json.${script}.${part} kosong/tidak valid`);
      }
    }
  }
}

const conjData = readJson(path.join(dataDir, 'reference', 'conjugation.json'));
if (!conjData || !Array.isArray(conjData.verbs) || !Array.isArray(conjData.adjectives)) {
  err('reference/conjugation.json tidak lengkap');
} else {
  if (conjData.verbs.length < 25) err(`conjugation.json wajib >= 25 kata kerja (ditemukan ${conjData.verbs.length})`);
  if (conjData.adjectives.length < 10) err(`conjugation.json wajib >= 10 kata sifat (ditemukan ${conjData.adjectives.length})`);
}

// Report
console.log('=== NihonNote Data Validation Report ===');
console.log(`Lessons valid : ${validLessons}/50 (${totalVocab} vocab, ${totalGrammar} grammar, ${totalLessonQuiz} lesson quiz)`);
console.log(`Kanji N5      : ${kanjiSets.N5.size}`);
console.log(`Kanji N4      : ${kanjiSets.N4.size}`);
console.log(`Level Quiz N5 : ${JSON.stringify(levelQuizCounts.N5 ?? {})}`);
console.log(`Level Quiz N4 : ${JSON.stringify(levelQuizCounts.N4 ?? {})}`);
console.log(`Unique Q IDs  : ${seenQuestionIds.size}`);

if (warnings.length > 0) {
  console.log(`\nWarnings (${warnings.length}):`);
  warnings.forEach((w) => console.log(`  - ${w}`));
}

if (errors.length > 0) {
  console.error(`\nERRORS (${errors.length}):`);
  errors.slice(0, 60).forEach((e) => console.error(`  ✗ ${e}`));
  if (errors.length > 60) {
    console.error(`  ... dan ${errors.length - 60} error lainnya.`);
  }
  process.exit(1);
}

console.log('\n✓ Semua data JSON valid tanpa error!');
