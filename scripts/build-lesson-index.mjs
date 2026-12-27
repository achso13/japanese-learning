import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const lessonsDir = path.join(root, 'public', 'data', 'lessons');
const outPath = path.join(lessonsDir, 'index.json');

const entries = [];
for (const levelDir of ['n5', 'n4']) {
  const dir = path.join(lessonsDir, levelDir);
  if (!fs.existsSync(dir)) continue;
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
  for (const file of files) {
    const raw = fs.readFileSync(path.join(dir, file), 'utf8');
    const lesson = JSON.parse(raw);
    entries.push({
      id: lesson.id,
      number: lesson.number,
      level: lesson.level,
      title: lesson.title,
      titleJp: lesson.titleJp,
      summary: lesson.summary,
      grammarPoints: (lesson.grammar || []).map((g) => g.title),
      vocabCount: (lesson.vocab || []).length,
      quizCount: (lesson.quiz || []).length,
      estimatedMinutes: lesson.estimatedMinutes ?? 20,
      path: `/data/lessons/${levelDir}/${file}`,
    });
  }
}

entries.sort((a, b) => a.number - b.number);
fs.mkdirSync(lessonsDir, { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(entries, null, 2) + '\n', 'utf8');
console.log(`Generated ${outPath} with ${entries.length} lessons.`);
