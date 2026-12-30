import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Window } from 'happy-dom';

import { resetDataCache } from '../assets/js/data.js';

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

async function createApp({ legacy = false, state = null, hash = '#/', keyOverride = null } = {}) {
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

  // data.js caches successful loads for the whole test process; reset it per app so
  // each test can serve an independent key (including keyOverride) through fetch.
  resetDataCache();
  // Serve both files by name; the fetch mock rejects anything unexpected (no network).
  globalThis.fetch = async (input) => {
    const path = String(input);
    if (path.includes('exam.json')) return { ok: true, json: async () => JSON.parse(EXAM_TEXT) };
    if (path.includes('key.json')) {
      return { ok: true, json: async () => (keyOverride ? JSON.parse(JSON.stringify(keyOverride)) : JSON.parse(KEY_TEXT)) };
    }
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

test('photo and embeddable video evidence render in the exam reveal and results review, opening the lightbox and swapping to an iframe', async () => {
  const keyOverride = JSON.parse(KEY_TEXT);
  const media = [
    {
      type: 'photo',
      id: 'q01-aksoy-apartmani',
      caption: 'Aksoy Apartmanı’nın Etiler’deki girişi; karşısında Çamlık Parkı görünür.',
      credit: 'Resmî tanıtım karesi',
      sourceLabel: 'Resmî kaynak · 2011',
      sourceUrl: 'https://example.com/aksoy',
      src: 'assets/evidence/q01/q01-aksoy-apartmani-1400.webp',
      thumb: 'assets/evidence/q01/q01-aksoy-apartmani-480.webp',
      width: 1400,
      height: 900,
      visualKind: 'frame',
      alt: 'Aksoy Apartmanı’nın giriş kapısı ve karşısındaki park',
    },
    {
      type: 'video',
      id: 'q01-sahne-video',
      caption: '(a) Rıza, apartmanın önünde parkı işaret ediyor.',
      credit: 'Resmî YouTube kanalı',
      sourceLabel: 'YouTube · 1. bölüm',
      sourceUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=95s',
      provider: 'youtube',
      videoId: 'dQw4w9WgXcQ',
      title: 'Rıza apartmanın önünde parkı gösteriyor',
      channel: 'Resmî Kanal',
      start: 95,
      end: 155,
      poster: 'assets/evidence/q01/q01-sahne-video-poster-640.webp',
      posterWidth: 640,
      posterHeight: 360,
      embed: true,
    },
  ];
  keyOverride.answers['1'].media = media;
  const app = await createApp({ keyOverride });
  try {
    app.click('.hero__actions [data-start]');
    await wait();
    app.q('input[name="answer"][value="d"]').click();
    await wait(10);
    app.click('[data-lock]');
    await wait(50);

    const revealBlock = app.q('.reveal__block');
    const revealGallery = revealBlock.querySelector('[data-evidence-gallery]');
    assert.ok(revealGallery, 'gallery renders inside the reveal evidence block');
    assert.match(revealGallery.querySelector('.evidence-gallery__title').textContent, /Fotoğraf ve video kanıtı/);
    assert.match(revealGallery.querySelector('.evidence-gallery__count').textContent, /2 öğe/);
    assert.ok(revealGallery.querySelector('[data-evidence-open]'));
    assert.ok(revealGallery.querySelector('[data-evidence-play]'));
    assert.equal(revealBlock.querySelectorAll('.evidence').length, 1, 'existing evidence paragraphs stay');
    assert.match(revealBlock.querySelector('.evidence').textContent, /Aksoy Apartmanı/);
    assert.ok(app.q('.reveal .plate-card'), 'existing atlas plate card stays');
    assert.ok(revealBlock.innerHTML.indexOf('data-evidence-gallery') < revealBlock.innerHTML.indexOf('class="evidence"'), 'gallery sits above evidence paragraphs');
    assert.equal(revealGallery.querySelectorAll('iframe').length, 0, 'no iframe before click');
    assert.ok([...revealGallery.querySelectorAll('img')].every((img) => !/^https?:/i.test(img.getAttribute('src') || '')), 'initial images are local only');

    // Photo lightbox from the exam reveal.
    const photoTrigger = revealGallery.querySelector('[data-evidence-open]');
    photoTrigger.click();
    await wait(10);
    assert.equal(app.q('#evidence-dialog').open, true);
    assert.equal(app.q('#evidence-dialog #evidence-title').textContent.trim(), 'Görsel kanıt · Soru 1');
    assert.equal(app.q('#evidence-dialog .evidence-viewer__count').textContent.trim(), '1 / 1');
    assert.equal(app.q('#evidence-dialog [data-evidence-viewer-img]').getAttribute('src'), media[0].src);
    app.click('#evidence-dialog [data-evidence-close]');
    await wait(10);
    assert.equal(app.q('#evidence-dialog').open, false);
    assert.equal(app.document.activeElement, photoTrigger, 'focus returns to the reveal trigger');

    // Click-to-play swaps the video card's poster for the nocookie iframe.
    const play = revealGallery.querySelector('[data-evidence-play]');
    play.click();
    await wait(10);
    const iframe = revealGallery.querySelector('iframe');
    assert.ok(iframe);
    assert.equal(iframe.getAttribute('src'), 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0&playsinline=1&start=95&end=155');
    assert.equal(app.document.activeElement, revealGallery.querySelector('.evidence-card__player'));

    // Finish early via the map and confirm the same gallery appears in the results review.
    app.click('[data-open-map]');
    await wait(10);
    app.click('[data-map-finish]');
    await wait(10);
    app.click('[data-confirm-yes]');
    await wait(80);
    assert.equal(app.window.location.hash, '#/sonuc');

    const reviewItem = app.q('#review-q-1');
    const reviewEvidence = reviewItem.querySelector('.ritem__evidence');
    const reviewGallery = reviewEvidence.querySelector('[data-evidence-gallery]');
    assert.ok(reviewGallery, 'gallery renders inside the review evidence block');
    assert.match(reviewGallery.querySelector('.evidence-gallery__count').textContent, /2 öğe/);
    const reviewParas = [...reviewEvidence.children].filter((el) => el.tagName === 'P' && !el.classList.contains('mono-label'));
    assert.equal(reviewParas.length, 1, 'existing review evidence paragraph stays');
    assert.match(reviewParas[0].textContent, /Yılmaz ailesinin bodrum/);
    assert.ok(reviewEvidence.innerHTML.indexOf('data-evidence-gallery') < reviewEvidence.innerHTML.indexOf('Yılmaz ailesinin bodrum'), 'review gallery sits above evidence paragraphs');
    assert.ok(reviewItem.querySelector('.ritem__plate'), 'existing review atlas button stays');
    assert.equal(reviewGallery.querySelectorAll('iframe').length, 0, 'review starts with no iframe');

    const reviewPhoto = reviewGallery.querySelector('[data-evidence-open]');
    reviewPhoto.click();
    await wait(10);
    assert.equal(app.q('#evidence-dialog').open, true);
    assert.equal(app.q('#evidence-dialog #evidence-title').textContent.trim(), 'Görsel kanıt · Soru 1');
    app.click('#evidence-dialog [data-evidence-close]');
    await wait(10);
    assert.equal(app.q('#evidence-dialog').open, false);
    assert.equal(app.document.activeElement, reviewPhoto);

    reviewGallery.querySelector('[data-evidence-play]').click();
    await wait(10);
    const reviewIframe = reviewGallery.querySelector('iframe');
    assert.ok(reviewIframe, 'review video clicks swap to an iframe');
    assert.equal(reviewIframe.getAttribute('src'), 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0&playsinline=1&start=95&end=155');
    assert.equal(reviewGallery.querySelectorAll('iframe').length, 1);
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
