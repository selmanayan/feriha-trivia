import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const exam = JSON.parse(read('data/exam.json'));
const key = JSON.parse(read('data/key.json'));

test('exam has 50 questions across 5 tiers of 10', () => {
  assert.equal(exam.questions.length, 50);
  assert.equal(exam.tiers.length, 5);
  assert.deepEqual(exam.questions.map((q) => q.id), Array.from({ length: 50 }, (_, i) => i + 1));
  for (const tier of exam.tiers) {
    assert.equal(exam.questions.filter((q) => q.tier === tier.id).length, 10);
    assert.ok(tier.name.length > 3);
    assert.ok(tier.blurb.length > 40);
  }
  // Question ids 1-10 are tier 1, 11-20 tier 2, ...
  for (const q of exam.questions) assert.equal(q.tier, Math.ceil(q.id / 10));
});

test('every question has four distinct, non-trivial options with no whitespace noise', () => {
  for (const q of exam.questions) {
    assert.equal(q.options.length, 4, `Q${q.id}`);
    assert.equal(new Set(q.options).size, 4, `Q${q.id} duplicate options`);
    assert.ok(q.text.length >= 30, `Q${q.id} text too short`);
    for (const o of q.options) {
      assert.equal(o, o.trim(), `Q${q.id} option has surrounding whitespace`);
      assert.ok(o.length >= 3, `Q${q.id} option too short`);
      assert.ok(!/undefined|NaN|\u00c3|\u00e2\u20ac/.test(o), `Q${q.id} has garbled text`);
    }
  }
});

test('answer key covers every question with answer, evidence and a valid correct index', () => {
  const ids = Object.keys(key.answers).map(Number).sort((a, b) => a - b);
  assert.deepEqual(ids, Array.from({ length: 50 }, (_, i) => i + 1));
  for (const id of ids) {
    const a = key.answers[String(id)];
    assert.ok(Number.isInteger(a.correct) && a.correct >= 0 && a.correct <= 3, `Q${id} correct index`);
    assert.ok(Array.isArray(a.answer) && a.answer.length >= 1, `Q${id} answer`);
    assert.ok(Array.isArray(a.evidence) && a.evidence.length >= 1, `Q${id} evidence`);
    assert.ok(a.answer.every((p) => typeof p === 'string' && p.length > 1));
    assert.ok(a.evidence.every((p) => typeof p === 'string' && p.length > 10));
    if (a.plate) assert.ok(key.plates.some((p) => p.id === a.plate), `Q${id} unknown plate`);
  }
});

test('exam.json (eagerly loaded) carries no answer-key fields', () => {
  const raw = read('data/exam.json');
  for (const needle of ['"correct"', '"evidence"', '"answer"', '"atlas"', 'assets/atlas/']) {
    assert.ok(!raw.includes(needle), `exam.json must not contain ${needle}`);
  }
  for (const q of exam.questions) {
    assert.deepEqual(Object.keys(q).sort(), ['id', 'options', 'text', 'tier']);
  }
  // The atlas metadata (file paths, spoiler titles/descriptions) lives only in key.json.
  for (const p of key.plates) {
    assert.ok(!raw.includes(p.file), `exam.json must not reference ${p.file}`);
    assert.ok(!raw.includes(p.title), `exam.json must not contain plate title "${p.title}"`);
  }
});

test('correct answers are spread across all four positions and hidden in key.json', () => {
  const dist = [0, 0, 0, 0];
  for (let id = 1; id <= 50; id++) dist[key.answers[String(id)].correct]++;
  assert.equal(dist.reduce((a, b) => a + b, 0), 50);
  for (const n of dist) assert.ok(n >= 8 && n <= 18, `unbalanced correct distribution: ${dist}`);
  // No option in exam.json is annotated as correct in any way.
  const listRaw = read('data/exam.json');
  assert.ok(!/\[correct\]|doğru cevap|isim: correct|correct:/i.test(listRaw));
});

test('option lengths are balanced so the correct answer does not stand out', () => {
  for (let id = 1; id <= 50; id++) {
    const q = exam.questions[id - 1];
    const correct = key.answers[String(id)].correct;
    const lens = q.options.map((o) => o.length);
    const max = Math.max(...lens);
    const min = Math.min(...lens);
    assert.ok(max / min <= 1.45, `Q${id}: option length ratio ${(max / min).toFixed(2)}`);
    const uniqueLongest = lens[correct] === max && lens.filter((n) => n === max).length === 1;
    if (uniqueLongest) assert.ok(max / min <= 1.2, `Q${id}: correct option is clearly the longest`);
  }
});

test('atlas plates exist, are real files, and are only referenced from key.json', () => {
  assert.equal(key.plates.length, 3);
  for (const p of key.plates) {
    const full = join(root, p.file);
    assert.ok(existsSync(full), `missing ${p.file}`);
    assert.ok(statSync(full).size > 50_000, `${p.file} suspiciously small`);
    assert.ok(existsSync(join(root, p.blur)), `missing blur placeholder ${p.blur}`);
    assert.ok(/^assets\/img\/sealed-0[1-3]\.webp$/.test(p.blur), 'blur placeholder should have a neutral filename');
    assert.ok(p.alt.length > 30 && p.description.length > 30);
    assert.ok(/^assets\/atlas\//.test(p.file));
  }
  for (const file of ['index.html', 'assets/js/app.js', 'assets/js/atlas.js', 'assets/js/data.js', 'assets/js/store.js', 'assets/css/styles.css']) {
    const body = read(file);
    assert.ok(!body.includes('assets/atlas/'), `${file} must not hard-reference original atlas files`);
    assert.ok(!body.includes('plate-01-aksoy-kesiti'), `${file} must not leak the atlas filename`);
  }
  // Landing HTML shell must not inline the answer key path in markup.
  assert.ok(!read('index.html').includes('data/key.json'));
});

test('tier answer counts in the key match the tiers', () => {
  assert.equal(Object.keys(key.answers).length, Object.keys(exam.questions).length);
  assert.ok(exam.meta.total === 50 && exam.meta.tiers === 5 && exam.meta.perTier === 10);
});
