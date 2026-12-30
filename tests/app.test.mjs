import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Window } from 'happy-dom';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const EXAM_TEXT = read('data/exam.json');
const KEY_TEXT = read('data/key.json');
const BODY_HTML = read('index.html')
  .match(/<body>([\s\S]*)<\/body>/i)[1]
  .replace(/<script[\s\S]*?<\/script>/gi, '')
  .replace(/<noscript>[\s\S]*?<\/noscript>/gi, '');
const APP_URL = new URL('../assets/js/app.js', import.meta.url).href;

let appSeq = 0;
const wait = (ms = 30) => new Promise((resolve) => setTimeout(resolve, ms));

async function createApp({ legacy = false, state = null, hash = '#/' } = {}) {
  const window = new Window({ url: `http://127.0.0.1:4173/${hash}` });
  window.document.body.innerHTML = BODY_HTML;
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  window.scrollTo = () => {};
  window.HTMLElement.prototype.scrollIntoView = () => {};
  window.setInterval = () => 0;
  window.clearInterval = () => {};
  window.requestAnimationFrame = (cb) => { cb(0); return 0; };
  window.cancelAnimationFrame = () => {};
  window.localStorage.clear();
  if (legacy) {
    window.localStorage.setItem('feriha-trivia-v2', JSON.stringify({
      version: 2, startedAt: 1, index: 3, responses: { 1: { selected: 0, submitted: true } },
    }));
  }
  if (state) window.localStorage.setItem('feriha-trivia-v3', JSON.stringify(state));

  const globals = ['document', 'location', 'history', 'localStorage', 'HTMLElement', 'HTMLDialogElement',
    'Event', 'CustomEvent', 'HashChangeEvent', 'MouseEvent', 'KeyboardEvent',
    'requestAnimationFrame', 'cancelAnimationFrame'];
  Object.defineProperty(globalThis, 'window', { value: window, configurable: true, writable: true });
  for (const key of globals) {
    Object.defineProperty(globalThis, key, { value: window[key], configurable: true, writable: true });
  }
  Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true });

  // data.js caches successful loads for the whole test process; serve both files by name.
  globalThis.fetch = async (input) => {
    const path = String(input);
    if (path.includes('exam.json')) return { ok: true, json: async () => JSON.parse(EXAM_TEXT) };
    if (path.includes('key.json')) return { ok: true, json: async () => JSON.parse(KEY_TEXT) };
    throw new Error(`unexpected fetch: ${path}`);
  };

  await import(`${APP_URL}?app-test=${++appSeq}`);
  await wait(50);

  const q = (sel) => window.document.querySelector(sel);
  const click = (sel) => {
    const el = q(sel);
    assert.ok(el, `missing element: ${sel}`);
    el.click();
  };
  return { window, document: window.document, q, click, close: () => window.happyDOM.close() };
}

test('landing starts the exam and the question heading describes its lead context', async () => {
  const app = await createApp();
  try {
    assert.match(app.q('.hero__title').textContent, /Adını/);
    assert.equal(app.q('[data-start]').textContent.trim(), 'Sınava Başla');

    app.click('.hero__actions [data-start]');
    await wait();
    assert.equal(app.window.location.hash, '#/sinav');
    assert.match(app.q('#q-title').textContent, /apartmanın ve tam karşısındaki parkın adı/);
    assert.equal(app.q('#q-title').getAttribute('aria-describedby'), 'q-lead');
    assert.match(app.q('#q-lead').textContent, /Rıza Yılmaz/);
    assert.ok(app.q('[data-prev]').disabled);
    assert.equal(app.q('[data-lock]').disabled, true, 'lock is disabled until a choice is made');
  } finally {
    await app.close();
  }
});

test('two-step answer locking, verdict focus, sequential navigation and reload state stay consistent', async () => {
  const app = await createApp();
  try {
    app.click('.hero__actions [data-start]');
    await wait();

    const wrong = app.q('input[name="answer"][value="a"]');
    wrong.click();
    await wait(10);
    assert.equal(app.q('[data-lock]').disabled, false);
    assert.equal(app.q('.option.is-selected input').value, 'a');

    app.q('input[name="answer"][value="d"]').click();
    await wait(10);
    assert.equal(app.q('.option.is-selected input').value, 'd', 'choice can change before locking');

    app.click('[data-lock]');
    await wait(50);
    assert.match(app.q('.reveal__verdict').textContent, /Doğru cevap!/);
    assert.match(app.q('.reveal__correct').textContent, /Aksoy Apartmanı/);
    assert.match(app.q('.reveal__correct').textContent, /Etiler Çamlık Parkı/);
    assert.equal(app.document.activeElement.id, 'verdict-title');
    assert.equal(app.q('.exam__actions').getBoundingClientRect !== undefined, true);
    const saved = JSON.parse(app.window.localStorage.getItem('feriha-trivia-v3'));
    assert.equal(saved.responses['1'].selectedId, 'd');
    assert.equal(app.q('[data-next]').textContent.trim(), 'Sonraki soru');

    app.click('[data-next]');
    await wait();
    assert.match(app.q('#q-title').textContent, /kıyafetin rengi/);
    assert.equal(app.q('[data-lock]').disabled, true);

    app.click('[data-prev]');
    await wait();
    assert.match(app.q('.reveal__verdict').textContent, /Doğru cevap!/);
    assert.equal(app.q('.option.is-correct input').checked, true);
    assert.equal(app.q('.option.is-correct input').disabled, true);
  } finally {
    await app.close();
  }
});

test('skip and early finish require confirmation, and unanswered questions count as blank', async () => {
  const app = await createApp();
  try {
    app.click('.hero__actions [data-start]');
    await wait();

    app.click('[data-skip]');
    await wait(10);
    assert.equal(app.q('#confirm-dialog').open, true);
    assert.match(app.q('#confirm-title').textContent, /boş kalsın mı/);
    app.click('[data-confirm-no]');
    await wait(10);
    assert.equal(app.q('#confirm-dialog').open, false);
    assert.equal(JSON.parse(app.window.localStorage.getItem('feriha-trivia-v3')).responses['1'], undefined);

    app.click('[data-skip]');
    await wait(10);
    app.click('[data-confirm-yes]');
    await wait(50);
    assert.match(app.q('.reveal__verdict').textContent, /Boş bıraktın/);
    assert.equal(JSON.parse(app.window.localStorage.getItem('feriha-trivia-v3')).responses['1'].selectedId, null);
    assert.match(app.q('#q-title').textContent, /apartmanın ve tam karşısındaki parkın adı/);

    app.click('[data-next]');
    await wait();
    assert.match(app.q('#q-title').textContent, /kıyafetin rengi/, 'next goes to the following numbered question');

    // Jump to the last question, answer it, then use the "remaining" action.
    app.click('[data-open-map]');
    await wait(10);
    assert.match(app.q('.map-summary').textContent.replace(/\s+/g, ' '), /1 \/ 50\s*cevaplandı/);
    app.click('[data-map-go="50"]');
    await wait(30);
    app.q('input[name="answer"][value="b"]').click();
    await wait(10);
    app.click('[data-lock]');
    await wait(50);
    assert.match(app.q('[data-next]').textContent, /Kalan 48 soruya git/);
    app.click('[data-next]');
    await wait(30);
    assert.match(app.q('#q-title').textContent, /kıyafetin rengi/, 'returns to the earliest unanswered question (Q2)');

    // Finish early via the map with 48 unanswered questions.
    app.click('[data-open-map]');
    await wait(10);
    app.click('[data-map-finish]');
    await wait(10);
    assert.match(app.q('#confirm-title').textContent, /Sınav şimdi bitsin mi/);
    app.click('[data-confirm-yes]');
    await wait(80);
    assert.equal(app.window.location.hash, '#/sonuc');
    assert.match(app.q('.result-card__score').textContent.replace(/\s+/g, ' ').trim(), /^1 \/ 50$/);
    const stats = [...app.document.querySelectorAll('.rstat')].map((el) => el.textContent.replace(/\s+/g, ' ').trim());
    assert.match(stats[0], /^1\s*Doğru/);
    assert.match(stats[1], /^0\s*Yanlış/);
    assert.match(stats[2], /^49\s*Boş/);
    assert.match(app.q('.results__actions .btn--primary').textContent, /Boşları incele \(49\)/);
    assert.match(app.q('#review-q-1 .ritem__badge').textContent, /Boş · 0/);
  } finally {
    await app.close();
  }
});

test('results review filters combine by status and tier, show an empty state, and keep the toggle label in sync', async () => {
  const seed = {
    version: 3, seed: 42, index: 1, startedAt: 1, finishedAt: 2, atlasUnlocked: true,
    responses: {
      1: { selectedId: 'a', submitted: true, at: 1 },
      2: { selectedId: 'a', submitted: true, at: 2 },
      3: { selectedId: null, submitted: true, at: 3 },
    },
  };
  const app = await createApp({ state: seed, hash: '#/sonuc' });
  try {
    assert.equal(app.window.location.hash, '#/sonuc');
    assert.match(app.q('.results__actions .btn--primary').textContent, /Yanlışları incele \(1\)/);

    app.click('.results__actions .btn--primary');
    await wait(20);
    let visible = [...app.document.querySelectorAll('.ritem')].filter((el) => !el.hidden).map((el) => el.id);
    assert.deepEqual(visible, ['review-q-1']);
    assert.equal(app.q('[data-filter="wrong"]').getAttribute('aria-pressed'), 'true');

    // A level breakdown row sets the all-status + that-tier filter.
    app.click('[data-tier-review="4"]');
    await wait(20);
    visible = [...app.document.querySelectorAll('.ritem')].filter((el) => !el.hidden).map((el) => el.id);
    assert.equal(visible.length, 10);
    assert.equal(visible[0], 'review-q-31');
    assert.equal(app.q('[data-tier-filter]').value, '4');
    assert.equal(app.q('[data-filter="all"]').getAttribute('aria-pressed'), 'true');

    // Wrong + tier 4 has no matches: empty message, disabled bulk toggle.
    app.click('[data-filter="wrong"]');
    await wait(20);
    assert.equal(app.q('[data-review-empty]').hidden, false);
    assert.equal(app.q('[data-toggle-all]').disabled, true);

    // Blank includes skipped and never-answered questions.
    const tierSelect = app.q('[data-tier-filter]');
    tierSelect.value = 'all';
    tierSelect.dispatchEvent(new app.window.Event('change', { bubbles: true }));
    await wait(10);
    app.click('[data-filter="blank"]');
    await wait(10);
    visible = [...app.document.querySelectorAll('.ritem')].filter((el) => !el.hidden).map((el) => el.id);
    assert.equal(visible.length, 48);
    assert.ok(visible.includes('review-q-3') && visible.includes('review-q-4') && !visible.includes('review-q-1'));

    // The bulk label must follow an individual <details> toggle.
    app.click('[data-filter="all"]');
    await wait(10);
    app.click('[data-toggle-all]');
    await wait(10);
    const first = app.q('#review-q-1');
    assert.equal(first.open, true);
    assert.equal(app.q('[data-toggle-all]').textContent, 'Hepsini Kapat');
    first.open = false;
    first.dispatchEvent(new app.window.Event('toggle'));
    await wait(10);
    assert.equal(app.q('[data-toggle-all]').textContent, 'Hepsini Aç');
  } finally {
    await app.close();
  }
});

test('a legacy v2 attempt resets once with a visible notice and a fresh landing CTA', async () => {
  const app = await createApp({ legacy: true });
  try {
    assert.equal(app.window.localStorage.getItem('feriha-trivia-v2'), null);
    assert.equal(app.window.localStorage.getItem('feriha-trivia-v3'), null);
    assert.match(app.q('#toast').textContent, /Sınav güncellendi/);
    assert.equal(app.q('.hero__actions .btn--primary').textContent.trim(), 'Sınava Başla');
    assert.equal(app.q('.hero__status').textContent.includes('Kaldığın yer'), false);
  } finally {
    await app.close();
  }
});
