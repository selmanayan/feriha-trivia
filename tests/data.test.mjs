import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const exam = JSON.parse(read('data/exam.json'));
const key = JSON.parse(read('data/key.json'));
const legacyCorrect = JSON.parse(read('tests/fixtures/legacy-correct-ids.json'));
const legacyOptions = JSON.parse(read('tests/fixtures/legacy-correct-options.json'));
const LETTERS = ['a', 'b', 'c', 'd'];
const STOP_WORDS = new Set('ve ile bir bu da de ki mi mı mu mü için olan olarak kadar sonra önce gibi daha çok en her neyi nedir hangi hangisi aynı'.split(' '));
const words = (s) => s.toLocaleLowerCase('tr-TR')
  .replace(/[’'“”".,;:!?()\-–—/]/g, ' ')
  .split(/\s+/)
  .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
const questions = exam.questions;

function optionText(option) {
  return option.cells.join(' | ');
}

test('exam has 50 questions across 5 tiers of 10 with readable tier metadata', () => {
  assert.equal(questions.length, 50);
  assert.equal(exam.tiers.length, 5);
  assert.deepEqual(questions.map((q) => q.id), Array.from({ length: 50 }, (_, i) => i + 1));
  for (const tier of exam.tiers) {
    assert.equal(questions.filter((q) => q.tier === tier.id).length, 10);
    assert.ok(tier.name.length > 3);
    assert.ok(tier.shortName.length >= 4 && tier.shortName.length <= 24, `tier ${tier.id} shortName`);
    assert.ok(tier.blurb.length > 40);
  }
  for (const q of questions) assert.equal(q.tier, Math.ceil(q.id / 10));
  assert.ok(exam.ranks.every((r) => r.profile.length > 20));
});

test('every question follows the structured, readable schema', () => {
  const allowed = new Set(['id', 'tier', 'lead', 'prompt', 'parts', 'options']);
  for (const q of questions) {
    for (const k of Object.keys(q)) assert.ok(allowed.has(k), `Q${q.id} unexpected field ${k}`);
    assert.equal(q.lead, q.lead?.trim());
    assert.ok(q.prompt.length >= 20 && q.prompt.length <= 230, `Q${q.id} prompt length ${q.prompt.length}`);
    assert.ok(!/\s{2,}/.test(q.prompt), `Q${q.id} prompt whitespace noise`);
    assert.ok(!/undefined|NaN|\u00c3|\u00e2\u20ac/.test(q.prompt), `Q${q.id} garbled prompt`);
    if (q.lead !== undefined) {
      assert.ok(q.lead.length >= 20 && q.lead.length <= 240, `Q${q.id} lead length ${q.lead.length}`);
      assert.ok(!/\s{2,}/.test(q.lead), `Q${q.id} lead whitespace noise`);
    }
    const parts = q.parts || [];
    if (parts.length) {
      assert.ok(parts.length >= 2 && parts.length <= 4, `Q${q.id} parts count ${parts.length}`);
      const labels = parts.map((p) => p.label);
      assert.ok(labels.every((l) => typeof l === 'string' && l.length >= 2 && l.length <= 60), `Q${q.id} part labels`);
      assert.equal(new Set(labels).size, parts.length, `Q${q.id} duplicate part labels`);
      for (const p of parts) {
        assert.deepEqual(Object.keys(p).filter((k) => !['label', 'text'].includes(k)), [], `Q${q.id} part keys`);
        if (p.text !== undefined) assert.ok(p.text.length > 3 && p.text.length <= 190, `Q${q.id} part text`);
      }
    }
  }
});

test('every question has four distinct, well-formed options aligned to its parts', () => {
  for (const q of questions) {
    const width = q.parts ? q.parts.length : 1;
    assert.equal(q.options.length, 4, `Q${q.id}`);
    assert.ok(q.options.every((o) => Object.keys(o).sort().join(',') === 'cells,id'), `Q${q.id} option shape`);
    assert.deepEqual(q.options.map((o) => o.id), LETTERS, `Q${q.id} option ids`);
    const rendered = q.options.map(optionText);
    assert.equal(new Set(rendered).size, 4, `Q${q.id} duplicate options`);
    for (const o of q.options) {
      assert.equal(o.cells.length, width, `Q${q.id} option ${o.id} cell count`);
      for (const cell of o.cells) {
        assert.equal(cell, cell.trim(), `Q${q.id} option cell has surrounding whitespace`);
        assert.ok(cell.length >= 1 && cell.length <= 100, `Q${q.id} option cell length ${cell.length}: ${cell}`);
        assert.ok(!/undefined|NaN|\u00c3|\u00e2\u20ac|\s{2,}/.test(cell), `Q${q.id} bad cell: ${cell}`);
        assert.ok(!/[.!?]$/.test(cell) || cell.length > 20, `Q${q.id} option fragment punctuation: ${cell}`);
      }
    }
  }
});

test('answer key covers every question, references option ids and mirrors option cells', () => {
  const ids = Object.keys(key.answers).map(Number).sort((a, b) => a - b);
  assert.deepEqual(ids, Array.from({ length: 50 }, (_, i) => i + 1));
  for (const id of ids) {
    const a = key.answers[String(id)];
    const q = questions[id - 1];
    const width = q.parts ? q.parts.length : 1;
    assert.ok(LETTERS.includes(a.correctId), `Q${id} correctId`);
    assert.ok(q.options.some((o) => o.id === a.correctId), `Q${id} unknown option id`);
    assert.ok(Array.isArray(a.answer) && a.answer.length === width, `Q${id} answer count ${a.answer.length}/${width}`);
    assert.ok(a.answer.every((p) => typeof p === 'string' && p.length > 1));
    const correct = q.options.find((o) => o.id === a.correctId);
    for (const cell of correct.cells) {
      assert.ok(a.answer.some((line) => line.includes(cell)), `Q${id} answer misses cell "${cell}"`);
    }
    assert.ok(Array.isArray(a.evidence) && a.evidence.length >= 1);
    assert.ok(a.evidence.every((p) => typeof p === 'string' && p.length > 10));
    if (a.plate) assert.ok(key.plates.some((p) => p.id === a.plate), `Q${id} unknown plate`);
  }
});

test('question rewrites preserve the intended option for every question', () => {
  assert.deepEqual(Object.keys(legacyCorrect).sort((a, b) => Number(a) - Number(b)), Object.keys(key.answers).sort((a, b) => Number(a) - Number(b)));
  assert.deepEqual(Object.keys(legacyOptions).sort((a, b) => Number(a) - Number(b)), Object.keys(key.answers).sort((a, b) => Number(a) - Number(b)));
  for (const id of Object.keys(legacyCorrect)) {
    assert.equal(key.answers[id].correctId, legacyCorrect[id], `Q${id} drifted from legacy correct option`);
    // Besides keeping the option id, the rewritten correct cell must still carry
    // the meaning of the original correct option (word overlap after suffix noise).
    const q = questions[Number(id) - 1];
    const correct = q.options.find((o) => o.id === key.answers[id].correctId);
    const oldTokens = new Set(words(legacyOptions[id]));
    const newTokens = new Set(words(correct.cells.join(' ')));
    const shared = [...oldTokens].filter((t) => newTokens.has(t));
    const overlap = shared.length / Math.max(1, Math.min(oldTokens.size, newTokens.size));
    assert.ok(overlap >= 0.5, `Q${id} correct option lost its legacy meaning (overlap ${overlap.toFixed(2)}): ${correct.cells.join(' | ')}`);
  }
});

test('leads and prompts do not leak the correct option text', () => {
  const norm = (s) => s.toLocaleLowerCase('tr-TR');
  for (const q of questions) {
    const ans = key.answers[String(q.id)];
    const correct = q.options.find((o) => o.id === ans.correctId);
    const prose = norm([q.lead || '', q.prompt, ...(q.parts || []).map((p) => p.label)].join(' '));
    for (const cell of correct.cells) {
      if (cell.length < 2) continue;
      assert.ok(!prose.includes(norm(cell)), `Q${q.id} reveals correct cell "${cell}" in lead, prompt or part label`);
    }
  }
});

test('question language stays direct and free of filler emphasis', () => {
  const filler = /\b(sinsi|şaşırtıcı|efsanevi|aşırı özgül|tam olarak|kesinlikle|korkunç|mükemmel|inanılmaz)\b/i;
  for (const q of questions) {
    const prose = [q.lead || '', q.prompt, ...(q.parts || []).flatMap((p) => [p.label, p.text || '']), ...q.options.flatMap((o) => o.cells)].join(' ');
    assert.ok(!filler.test(prose), `Q${q.id} contains filler emphasis: ${prose.match(filler)?.[0]}`);
    assert.ok((q.prompt.match(/\?/g) || []).length <= 2, `Q${q.id} asks too many direct questions in prompt`);
    assert.ok(!/\bve\b.*\bve\b.*\bve\b/i.test(q.prompt), `Q${q.id} prompt chains too many clauses`);
  }
  const promptLens = questions.map((q) => q.prompt.length).sort((a, b) => a - b);
  const median = promptLens[Math.floor(promptLens.length / 2)];
  const p90 = promptLens[Math.floor(promptLens.length * 0.9)];
  assert.ok(median <= 120, `prompt median too long: ${median}`);
  assert.ok(p90 <= 180, `prompt p90 too long: ${p90}`);
  assert.ok(Math.max(...promptLens) <= 230, 'prompt max too long');
});

test('the correct option does not stand out by length', () => {
  for (const q of questions) {
    const correct = key.answers[String(q.id)].correctId;
    const lens = q.options.map((o) => o.cells.join(' ').length);
    const max = Math.max(...lens);
    const min = Math.min(...lens);
    const ci = q.options.findIndex((o) => o.id === correct);
    const uniqueLongest = lens[ci] === max && lens.filter((n) => n === max).length === 1;
    if (uniqueLongest) {
      assert.ok(max / min <= 1.35, `Q${q.id}: correct option is clearly longest (${lens.join(', ')})`);
    }
  }
});

test('exam.json (eagerly loaded) carries no answer-key fields', () => {
  const raw = read('data/exam.json');
  for (const needle of ['"correctId"', '"correct"', '"evidence"', '"answer"', '"atlas"', 'assets/atlas/']) {
    assert.ok(!raw.includes(needle), `exam.json must not contain ${needle}`);
  }
  // The atlas metadata (file paths, spoiler titles/descriptions) lives only in key.json.
  for (const p of key.plates) {
    assert.ok(!raw.includes(p.file), `exam.json must not reference ${p.file}`);
    assert.ok(!raw.includes(p.title), `exam.json must not contain plate title "${p.title}"`);
  }
  // No option is annotated as correct in the eager payload.
  assert.ok(!/doğru cevap|correctId|isCorrect/i.test(raw));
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
  assert.equal(Object.keys(key.answers).length, Object.keys(questions).length);
  assert.ok(exam.meta.total === 50 && exam.meta.tiers === 5 && exam.meta.perTier === 10);
});
