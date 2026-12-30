import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

import {
  formatTimecode,
  embedUrl,
  mediaGalleryHtml,
  createEvidence,
} from '../assets/js/evidence.js';

const YT_URL = 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0&playsinline=1';
const DM_URL = 'https://www.dailymotion.com/embed/video/x7abc12?autoplay=1';

const photo = (overrides = {}) => ({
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
  ...overrides,
});

const video = (overrides = {}) => ({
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
  embed: false,
  ...overrides,
});

/* --------------------------- formatTimecode --------------------------- */

test('formatTimecode renders m:ss and h:mm:ss for valid integer seconds', () => {
  assert.equal(formatTimecode(0), '0:00');
  assert.equal(formatTimecode(5), '0:05');
  assert.equal(formatTimecode(59), '0:59');
  assert.equal(formatTimecode(60), '1:00');
  assert.equal(formatTimecode(65), '1:05');
  assert.equal(formatTimecode(605), '10:05');
  assert.equal(formatTimecode(3599), '59:59');
  assert.equal(formatTimecode(3600), '1:00:00');
  assert.equal(formatTimecode(3661), '1:01:01');
  assert.equal(formatTimecode(7325), '2:02:05');
});

test('formatTimecode rejects non-integer, negative and non-numeric input', () => {
  for (const bad of [-1, 1.5, NaN, Infinity, -Infinity, '65', null, undefined, {}, [], true]) {
    assert.equal(formatTimecode(bad), '', `expected empty for ${String(bad)}`);
  }
});

/* ------------------------------ embedUrl ------------------------------ */

test('embedUrl builds a privacy-friendly YouTube nocookie URL with start and valid end', () => {
  assert.equal(
    embedUrl(video({ embed: true, start: 95, end: 155 })),
    `${YT_URL}&start=95&end=155`,
  );
  assert.equal(
    embedUrl(video({ embed: true, start: 95, end: undefined })),
    `${YT_URL}&start=95`,
  );
  assert.equal(
    embedUrl(video({ embed: true, start: 0, end: undefined })),
    `${YT_URL}&start=0`,
  );
});

test('embedUrl builds a Dailymotion embed URL and omits an unsupported end parameter', () => {
  const dm = video({
    provider: 'dailymotion',
    videoId: 'x7abc12',
    embed: true,
    start: 42,
    end: 90,
    sourceUrl: 'https://www.dailymotion.com/video/x7abc12?start=42',
  });
  assert.equal(embedUrl(dm), `${DM_URL}&start=42`);
  assert.equal(embedUrl({ ...dm, start: 0 }), `${DM_URL}&start=0`);
  // Dailymotion IDs are 6–10 alphanumerics.
  assert.equal(embedUrl({ ...dm, videoId: 'abc1234567' }), DM_URL.replace('x7abc12', 'abc1234567') + '&start=42');
});

test('embedUrl ignores invalid end values and sanitises invalid start values to zero', () => {
  assert.equal(embedUrl(video({ embed: true, start: 95, end: 95 })), `${YT_URL}&start=95`);
  assert.equal(embedUrl(video({ embed: true, start: 95, end: 94 })), `${YT_URL}&start=95`);
  assert.equal(embedUrl(video({ embed: true, start: 95, end: 10.5 })), `${YT_URL}&start=95`);
  assert.equal(embedUrl(video({ embed: true, start: 95, end: '155' })), `${YT_URL}&start=95`);
  assert.equal(embedUrl(video({ embed: true, start: 95, end: -3 })), `${YT_URL}&start=95`);
  assert.equal(embedUrl(video({ embed: true, start: -5, end: undefined })), `${YT_URL}&start=0`);
  assert.equal(embedUrl(video({ embed: true, start: '95&evil=1', end: undefined })), `${YT_URL}&start=0`);
  assert.equal(embedUrl(video({ embed: true, start: 1.5, end: undefined })), `${YT_URL}&start=0`);
});

test('embedUrl refuses link-out videos, photos and invalid provider or video IDs', () => {
  assert.equal(embedUrl(video({ embed: false })), '');
  assert.equal(embedUrl(video({ embed: 'true' })), '');
  assert.equal(embedUrl(video({ embed: true, type: 'photo' })), '');
  assert.equal(embedUrl(photo({ embed: true })), '');
  assert.equal(embedUrl(video({ embed: true, provider: 'vimeo' })), '');
  assert.equal(embedUrl(video({ embed: true, provider: 'YouTube' })), '');
  assert.equal(embedUrl(video({ embed: true, provider: '' })), '');
  assert.equal(embedUrl(video({ embed: true, videoId: 'short' })), '');
  assert.equal(embedUrl(video({ embed: true, videoId: 'dQw4w9WgXcQx' })), '');
  assert.equal(embedUrl(video({ embed: true, videoId: 'dQw4w9WgXc!' })), '');
  assert.equal(embedUrl(video({ embed: true, videoId: 'dQw4w9W gXcQ' })), '');
  assert.equal(embedUrl(video({ embed: true, videoId: 'dQw4w9WgXcQ\n' })), '');
  assert.equal(embedUrl(video({ embed: true, videoId: 'dQw" onload=x' })), '');
  assert.equal(embedUrl(video({ embed: true, provider: 'dailymotion', videoId: 'abc12' })), '');
  assert.equal(embedUrl(video({ embed: true, provider: 'dailymotion', videoId: 'abc-123456' })), '');
  assert.equal(embedUrl(video({ embed: true, provider: 'dailymotion', videoId: 'abc_123' })), '');
  assert.equal(embedUrl(video({ embed: true, provider: 'dailymotion', videoId: 'x7abc12\n' })), '');
  assert.equal(embedUrl(null), '');
  assert.equal(embedUrl(undefined), '');
  assert.equal(embedUrl({}), '');
});

/* --------------------------- mediaGalleryHtml -------------------------- */

async function withDoc(html, fn) {
  const window = new Window({ url: 'http://127.0.0.1:4173/' });
  window.document.body.innerHTML = html;
  try {
    return await fn(window.document, window);
  } finally {
    await window.happyDOM.close();
  }
}

test('mediaGalleryHtml returns an empty string when there is no valid media', () => {
  assert.equal(mediaGalleryHtml(undefined, { questionId: 1 }), '');
  assert.equal(mediaGalleryHtml(null, { questionId: 1 }), '');
  assert.equal(mediaGalleryHtml([], { questionId: 1 }), '');
  assert.equal(mediaGalleryHtml('nope', { questionId: 1 }), '');
  assert.equal(mediaGalleryHtml([null, {}, { type: 'audio' }], { questionId: 1 }), '');
  // Unsafe or incomplete entries are dropped rather than rendered half-broken.
  assert.equal(mediaGalleryHtml([photo({ thumb: 'https://evil.example/x.webp' })], { questionId: 1 }), '');
  assert.equal(mediaGalleryHtml([photo({ src: 'javascript:alert(1)' })], { questionId: 1 }), '');
  assert.equal(mediaGalleryHtml([photo({ width: 0 })], { questionId: 1 }), '');
  assert.equal(mediaGalleryHtml([photo({ thumb: 'assets/evidence/q01/x-480.webp\n<script>' })], { questionId: 1 }), '');
  // Surrounding whitespace on an otherwise valid local path is trimmed, not executed.
  assert.match(mediaGalleryHtml([photo({ thumb: '  assets/evidence/q01/x-480.webp  ' })], { questionId: 1 }), /src="assets\/evidence\/q01\/x-480\.webp"/);
  assert.equal(mediaGalleryHtml([video({ poster: 'https://i.ytimg.com/vi/x/hq.jpg' })], { questionId: 1 }), '');
  assert.equal(mediaGalleryHtml([video({ embed: true, videoId: 'bad', sourceUrl: 'javascript:alert(1)' })], { questionId: 1 }), '');
});

test('photo card uses the local thumbnail, lazy loading, accessible zoom button and badge', async () => {
  const html = mediaGalleryHtml([photo()], { questionId: 7 });
  assert.doesNotMatch(html, /<iframe/i);
  assert.doesNotMatch(html, /q01-aksoy-apartmani-1400\.webp/, 'full-size src is only resolved at click time');
  assert.match(html, /Fotoğraf ve video kanıtı/);
  assert.match(html, /1 öğe/);

  await withDoc(html, (doc) => {
    const gallery = doc.querySelector('[data-evidence-gallery]');
    assert.equal(gallery.dataset.questionId, '7');
    assert.equal(gallery.querySelector('.evidence-grid--single') !== null, true);
    const card = doc.querySelector('[data-evidence-card]');
    assert.equal(card.dataset.evidenceType, 'photo');
    const img = card.querySelector('img');
    assert.equal(img.getAttribute('src'), 'assets/evidence/q01/q01-aksoy-apartmani-480.webp');
    assert.equal(img.getAttribute('loading'), 'lazy');
    assert.equal(img.getAttribute('decoding'), 'async');
    assert.equal(img.getAttribute('width'), '1400');
    assert.equal(img.getAttribute('height'), '900');
    assert.equal(img.getAttribute('alt'), 'Aksoy Apartmanı’nın giriş kapısı ve karşısındaki park');
    const btn = card.querySelector('[data-evidence-open]');
    assert.ok(btn, 'thumbnail button opens the lightbox');
    assert.equal(btn.tagName, 'BUTTON');
    assert.equal(btn.type, 'button');
    assert.equal(btn.dataset.evidenceId, 'q01-aksoy-apartmani');
    assert.match(btn.getAttribute('aria-label'), /Büyüt/);
    assert.match(btn.getAttribute('aria-label'), /Sahne karesi/);
    assert.match(btn.textContent, /Büyüt/);
    assert.equal(card.querySelector('.evidence-card__badge').textContent.trim(), 'Sahne karesi');
    assert.match(card.textContent, /Aksoy Apartmanı’nın Etiler’deki girişi/);
    assert.match(card.textContent, /Resmî tanıtım karesi/);
    const link = card.querySelector('a');
    assert.equal(link.getAttribute('href'), 'https://example.com/aksoy');
    assert.equal(link.getAttribute('target'), '_blank');
    assert.equal(link.getAttribute('rel'), 'noopener noreferrer');
    assert.match(link.textContent, /Resmî kaynak · 2011/);
  });
});

test('photo badges map every visualKind to its Turkish label', () => {
  const cases = {
    frame: 'Sahne karesi',
    document: 'Belge',
    location: 'Mekân',
    portrait: 'Portre',
    comparison: 'Karşılaştırma',
  };
  for (const [kind, label] of Object.entries(cases)) {
    const html = mediaGalleryHtml([photo({ visualKind: kind })], { questionId: 1 });
    assert.match(html, new RegExp(`>${label}<`), `badge for ${kind}`);
  }
});

test('mediaGalleryHtml escapes every text and attribute value', async () => {
  const evil = '<script>alert("x")</script>';
  const html = mediaGalleryHtml([
    photo({
      id: 'q1"><img src=x onerror=alert(1)>',
      caption: `Açıklama ${evil}`,
      credit: `Kredi "çift" 'tek' & <b>kalın</b>`,
      sourceLabel: `Kaynak ${evil}`,
      alt: `Alt "değer" <img src=x onerror=1>`,
      sourceUrl: 'https://example.com/?a=1&b="x"',
    }),
  ], { questionId: '1"><script>' });
  assert.doesNotMatch(html, /<script>/i);
  assert.doesNotMatch(html, /<img src=x/i);
  assert.doesNotMatch(html, /<b>kalın<\/b>/);
  assert.match(html, /&lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt;/);

  await withDoc(html, (doc) => {
    const gallery = doc.querySelector('[data-evidence-gallery]');
    assert.equal(gallery.dataset.questionId, '1"><script>');
    const card = doc.querySelector('[data-evidence-card]');
    assert.equal(card.querySelector('[data-evidence-open]').dataset.evidenceId, 'q1"><img src=x onerror=alert(1)>');
    assert.equal(card.querySelectorAll('script').length, 0);
    assert.equal(card.querySelectorAll('img').length, 1, 'no injected img element');
    assert.match(card.querySelector('.evidence-card__caption').textContent, /<script>alert\("x"\)<\/script>/);
  });
});

test('non-https sourceUrl values are dropped instead of rendered as links', async () => {
  for (const bad of ['javascript:alert(1)', 'http://example.com/x', 'data:text/html,hi', '//evil.example/x', ' JaVaScRiPt:alert(1)']) {
    const html = mediaGalleryHtml([photo({ sourceUrl: bad })], { questionId: 1 });
    await withDoc(html, (doc) => {
      assert.equal(doc.querySelector('a'), null, `no anchor for ${bad}`);
      assert.equal(doc.querySelector('[data-evidence-card]') !== null, true, 'card still renders');
    });
    assert.doesNotMatch(html, /javascript:/i);
    assert.doesNotMatch(html, /href="http:/i);
  }
});

test('embeddable video card renders a local poster button and no third-party request markup', async () => {
  const item = video({ embed: true });
  const html = mediaGalleryHtml([item], { questionId: 3 });
  assert.doesNotMatch(html, /<iframe/i);
  assert.doesNotMatch(html, /youtube-nocookie\.com/);
  assert.doesNotMatch(html, /youtube\.com\/embed/);
  assert.doesNotMatch(html, /dailymotion\.com\/embed/);
  assert.doesNotMatch(html, /i\.ytimg\.com|static\.dmcdn\.net/);

  await withDoc(html, (doc) => {
    const card = doc.querySelector('[data-evidence-card]');
    assert.equal(card.dataset.evidenceType, 'video');
    const play = card.querySelector('[data-evidence-play]');
    assert.ok(play, 'poster is a play button');
    assert.equal(play.tagName, 'BUTTON');
    assert.equal(play.type, 'button');
    assert.equal(play.dataset.evidenceId, item.id);
    assert.match(play.getAttribute('aria-label'), /oynat/i);
    const img = card.querySelector('img');
    assert.equal(img.getAttribute('src'), item.poster);
    assert.equal(img.getAttribute('loading'), 'lazy');
    assert.equal(img.getAttribute('decoding'), 'async');
    assert.equal(img.getAttribute('width'), '640');
    assert.equal(img.getAttribute('height'), '360');
    assert.equal(card.querySelector('.evidence-card__badge').textContent.trim(), 'Video · YouTube');
    assert.match(card.textContent, /1:35–2:35/);
    assert.match(card.querySelector('.evidence-card__title').textContent, /Rıza apartmanın önünde/);
    assert.match(card.textContent, /Rıza, apartmanın önünde parkı işaret ediyor/);
    assert.match(card.textContent, /Resmî YouTube kanalı/);
    const link = card.querySelector('a');
    assert.equal(link.getAttribute('href'), item.sourceUrl);
    assert.equal(link.getAttribute('target'), '_blank');
    assert.equal(link.getAttribute('rel'), 'noopener noreferrer');
  });
});

test('link-out video card uses a normal external anchor and never a play button', async () => {
  for (const [provider, badge, cta] of [
    ['youtube', 'Video · YouTube', 'YouTube’da izle'],
    ['dailymotion', 'Video · Dailymotion', 'Dailymotion’da izle'],
  ]) {
    const item = video({
      provider,
      videoId: provider === 'youtube' ? 'dQw4w9WgXcQ' : 'x7abc12',
      embed: false,
      start: 0,
      end: undefined,
      sourceUrl: provider === 'youtube'
        ? 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
        : 'https://www.dailymotion.com/video/x7abc12',
    });
    const html = mediaGalleryHtml([item], { questionId: 4 });
    assert.doesNotMatch(html, /<iframe/i);
    await withDoc(html, (doc) => {
      const card = doc.querySelector('[data-evidence-card]');
      assert.equal(card.querySelector('[data-evidence-play]'), null);
      assert.equal(card.querySelector('button'), null, 'link-out card has no JS play control');
      assert.equal(card.querySelector('.evidence-card__badge').textContent.trim(), badge);
      assert.equal(card.querySelector('.evidence-card__range'), null, 'no time range when start is 0');
      const links = [...card.querySelectorAll(`a[href="${item.sourceUrl}"]`)];
      assert.ok(links.length >= 1);
      for (const a of links) {
        assert.equal(a.getAttribute('target'), '_blank');
        assert.equal(a.getAttribute('rel'), 'noopener noreferrer');
      }
      const anchor = card.querySelector('.evidence-card__media');
      assert.equal(anchor.tagName, 'A');
      assert.equal(anchor.getAttribute('href'), item.sourceUrl);
      assert.match(anchor.textContent, new RegExp(cta));
      assert.ok(anchor.querySelector('svg'), 'external-link icon is present');
      const img = anchor.querySelector('img');
      assert.equal(img.getAttribute('src'), item.poster);
      assert.equal(img.getAttribute('loading'), 'lazy');
      assert.equal(img.getAttribute('decoding'), 'async');
    });
  }
});

test('video time range renders for positive starts and for ranges that start at 0:00', () => {
  const withEnd = mediaGalleryHtml([video({ embed: false, start: 95, end: 155 })], { questionId: 1 });
  assert.match(withEnd, /Doğrulanan aralık · 1:35–2:35/);
  const openEnded = mediaGalleryHtml([video({ embed: false, start: 95, end: undefined })], { questionId: 1 });
  assert.match(openEnded, /Doğrulanan an · 1:35/);
  assert.doesNotMatch(openEnded, /1:35–/);
  const fromZero = mediaGalleryHtml([video({ embed: false, start: 0, end: undefined })], { questionId: 1 });
  assert.doesNotMatch(fromZero, /evidence-card__range/);
  const zeroToEnd = mediaGalleryHtml([video({ embed: false, start: 0, end: 270 })], { questionId: 1 });
  assert.match(zeroToEnd, /Doğrulanan aralık · 0:00–4:30/);
  const zeroToEndShort = mediaGalleryHtml([video({ embed: false, start: 0, end: 98 })], { questionId: 1 });
  assert.match(zeroToEndShort, /Doğrulanan aralık · 0:00–1:38/);
});

test('embed-flagged video with an invalid id degrades to a link-out card or is dropped', async () => {
  const fallback = mediaGalleryHtml([video({ embed: true, videoId: 'invalid' })], { questionId: 1 });
  assert.doesNotMatch(fallback, /<iframe/i);
  await withDoc(fallback, (doc) => {
    assert.equal(doc.querySelector('[data-evidence-play]'), null);
    assert.ok(doc.querySelector('a[href="https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=95s"]'));
  });
  assert.equal(mediaGalleryHtml([video({ embed: true, videoId: 'invalid', sourceUrl: 'javascript:alert(1)' })], { questionId: 1 }), '');
});

test('gallery count and grid variant follow the number of valid items', async () => {
  const two = mediaGalleryHtml([photo(), video({ embed: false })], { questionId: 2 });
  await withDoc(two, (doc) => {
    assert.match(doc.querySelector('.evidence-gallery__count').textContent, /2 öğe/);
    assert.ok(doc.querySelector('.evidence-grid--multi'));
    assert.equal(doc.querySelectorAll('[data-evidence-card]').length, 2);
    assert.equal(doc.querySelectorAll('[data-evidence-card]')[0].dataset.evidenceType, 'photo');
    assert.equal(doc.querySelectorAll('[data-evidence-card]')[1].dataset.evidenceType, 'video');
  });
  const invalidMixed = mediaGalleryHtml([photo(), photo({ thumb: 'https://evil.example/a.webp' }), video({ embed: false })], { questionId: 2 });
  await withDoc(invalidMixed, (doc) => {
    assert.match(doc.querySelector('.evidence-gallery__count').textContent, /2 öğe/, 'count only valid items');
  });
});

/* ------------------------------ controller ------------------------------ */

function createEvidenceHarness(media, { questionId = 1, imageComplete = false, imageNaturalWidth = 0 } = {}) {
  const window = new Window({ url: 'http://127.0.0.1:4173/' });
  // happy-dom never fetches images and reports `complete === true, naturalWidth === 0`
  // for every <img>. Model a browser instead: a freshly rendered lightbox image is
  // incomplete until its load/error event, unless a test opts into a cached state.
  Object.defineProperty(window.HTMLImageElement.prototype, 'complete', {
    configurable: true,
    get() { return imageComplete; },
  });
  Object.defineProperty(window.HTMLImageElement.prototype, 'naturalWidth', {
    configurable: true,
    get() { return imageNaturalWidth; },
  });
  const document = window.document;
  document.body.innerHTML = `<main>${mediaGalleryHtml(media, { questionId })}</main>
    <dialog id="evidence-dialog" class="modal modal--evidence" aria-labelledby="evidence-title"></dialog>`;
  const dialog = document.getElementById('evidence-dialog');
  let current = media;
  const calls = [];
  const evidence = createEvidence({
    dialog,
    getMedia: (id) => {
      calls.push(String(id));
      return String(id) === String(questionId) ? current : [];
    },
  });
  return {
    window,
    document,
    dialog,
    evidence,
    calls,
    setMedia: (next) => { current = next; },
    close: () => window.happyDOM.close(),
  };
}

const secondPhoto = photo({
  id: 'q01-tanitim-belgesi',
  visualKind: 'document',
  src: 'assets/evidence/q01/q01-tanitim-belgesi-1400.webp',
  thumb: 'assets/evidence/q01/q01-tanitim-belgesi-480.webp',
  caption: '(b) Tanıtım afişindeki apartman adı okunur.',
  credit: 'Basın arşivi',
  sourceLabel: 'Hürriyet · 15.03.2012',
  sourceUrl: 'https://example.com/belge',
});

test('clicking a photo opens the lightbox with full src, metadata, loading state and restores focus on close', async () => {
  const h = createEvidenceHarness([photo(), video({ embed: true }), secondPhoto], { questionId: 12 });
  try {
    const trigger = h.document.querySelector('[data-evidence-open]');
    assert.ok(trigger);
    trigger.focus();
    trigger.click();

    assert.equal(h.dialog.open, true);
    assert.equal(h.evidence.isOpen(), true);
    assert.ok(h.calls.includes('12'));
    assert.equal(h.dialog.getAttribute('aria-labelledby'), 'evidence-title');
    assert.equal(h.dialog.querySelector('#evidence-title').textContent.trim(), 'Görsel kanıt · Soru 12');
    assert.equal(h.dialog.querySelector('.evidence-viewer__count').textContent.trim(), '1 / 2');

    const img = h.dialog.querySelector('[data-evidence-viewer-img]');
    assert.equal(img.getAttribute('src'), 'assets/evidence/q01/q01-aksoy-apartmani-1400.webp');
    assert.equal(img.getAttribute('alt'), 'Aksoy Apartmanı’nın giriş kapısı ve karşısındaki park');
    assert.equal(img.getAttribute('width'), '1400');
    assert.equal(img.getAttribute('height'), '900');

    const frame = h.dialog.querySelector('[data-evidence-viewer-frame]');
    assert.ok(h.dialog.querySelector('.evidence-viewer__loading'), 'loading indicator starts visible');
    assert.equal(frame.classList.contains('is-loaded'), false);
    img.dispatchEvent(new h.window.Event('load'));
    assert.equal(frame.classList.contains('is-loaded'), true);
    assert.equal(h.dialog.querySelector('.evidence-viewer__loading'), null, 'loading indicator clears after load');

    assert.equal(h.dialog.querySelector('.evidence-card__badge, .evidence-viewer__badge, .evidence-badge').textContent.trim(), 'Sahne karesi');
    assert.match(h.dialog.querySelector('.evidence-viewer__caption').textContent, /Aksoy Apartmanı’nın Etiler’deki girişi/);
    assert.match(h.dialog.querySelector('.evidence-viewer__credit').textContent, /Resmî tanıtım karesi/);
    const source = h.dialog.querySelector('.evidence-viewer__source');
    assert.equal(source.getAttribute('href'), 'https://example.com/aksoy');
    assert.equal(source.getAttribute('target'), '_blank');
    assert.equal(source.getAttribute('rel'), 'noopener noreferrer');

    const closeBtn = h.dialog.querySelector('[data-evidence-close]');
    assert.ok(closeBtn);
    assert.match(closeBtn.getAttribute('aria-label'), /kapat/i);
    assert.ok(h.dialog.contains(h.document.activeElement), 'focus moves into the dialog');

    closeBtn.click();
    assert.equal(h.dialog.open, false);
    assert.equal(h.evidence.isOpen(), false);
    assert.equal(h.document.activeElement, trigger, 'focus returns to the triggering card button');
  } finally {
    await h.close();
  }
});

test('lightbox navigation uses photos only, disables at the ends, and responds to arrow keys', async () => {
  const h = createEvidenceHarness([photo(), video({ embed: true }), secondPhoto], { questionId: 12 });
  try {
    const trigger = h.document.querySelector('[data-evidence-open]');
    trigger.click();
    const prev = () => h.dialog.querySelector('[data-evidence-prev]');
    const next = () => h.dialog.querySelector('[data-evidence-next]');
    assert.equal(prev().disabled, true);
    assert.equal(next().disabled, false);

    const live = () => h.document.querySelector('[data-evidence-live], .evidence-live');

    next().click();
    assert.equal(h.dialog.querySelector('.evidence-viewer__count').textContent.trim(), '2 / 2');
    assert.equal(h.dialog.querySelector('[data-evidence-viewer-img]').getAttribute('src'), secondPhoto.src);
    assert.match(h.dialog.querySelector('.evidence-viewer__caption').textContent, /Tanıtım afişindeki apartman adı/);
    assert.equal(h.dialog.querySelector('.evidence-viewer__badge, .evidence-badge').textContent.trim(), 'Belge');
    assert.equal(prev().disabled, false);
    assert.equal(next().disabled, true);
    assert.equal(live().textContent, `Görsel 2 / 2: Belge — ${secondPhoto.caption}`);

    // At the last photo ArrowRight does not wrap or close.
    h.dialog.dispatchEvent(new h.window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    assert.equal(h.dialog.querySelector('.evidence-viewer__count').textContent.trim(), '2 / 2');
    assert.equal(h.dialog.open, true);

    h.dialog.dispatchEvent(new h.window.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
    assert.equal(h.dialog.querySelector('.evidence-viewer__count').textContent.trim(), '1 / 2');
    assert.equal(h.dialog.querySelector('[data-evidence-viewer-img]').getAttribute('src'), photo().src);
    assert.equal(live().textContent, `Görsel 1 / 2: Sahne karesi — ${photo().caption}`);

    // ArrowLeft at the first photo stays put too.
    h.dialog.dispatchEvent(new h.window.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
    assert.equal(h.dialog.querySelector('.evidence-viewer__count').textContent.trim(), '1 / 2');
  } finally {
    await h.close();
  }
});

test('lightbox hides prev/next for a single photo and ignores arrow keys', async () => {
  const h = createEvidenceHarness([photo()], { questionId: 2 });
  try {
    h.document.querySelector('[data-evidence-open]').click();
    assert.equal(h.dialog.querySelector('.evidence-viewer__count').textContent.trim(), '1 / 1');
    assert.equal(h.dialog.querySelector('[data-evidence-prev]'), null);
    assert.equal(h.dialog.querySelector('[data-evidence-next]'), null);
    h.dialog.dispatchEvent(new h.window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    assert.equal(h.dialog.querySelector('.evidence-viewer__count').textContent.trim(), '1 / 1');
    assert.equal(h.dialog.open, true);
  } finally {
    await h.close();
  }
});

test('Escape and backdrop clicks close the lightbox, interior clicks do not, and focus returns to the trigger', async () => {
  const h = createEvidenceHarness([photo(), secondPhoto], { questionId: 5 });
  try {
    const trigger = h.document.querySelector('[data-evidence-open]');

    trigger.click();
    h.dialog.querySelector('.evidence-viewer__caption').click();
    assert.equal(h.dialog.open, true, 'clicks inside the viewer keep it open');
    h.dialog.dispatchEvent(new h.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    assert.equal(h.dialog.open, false);
    assert.equal(h.document.activeElement, trigger);

    trigger.click();
    assert.equal(h.dialog.open, true);
    h.dialog.dispatchEvent(new h.window.MouseEvent('click', { bubbles: true, cancelable: true }));
    assert.equal(h.dialog.open, false, 'backdrop click closes the modal');
    assert.equal(h.document.activeElement, trigger);

    trigger.click();
    h.evidence.close();
    assert.equal(h.dialog.open, false);
    assert.equal(h.document.activeElement, trigger);
  } finally {
    await h.close();
  }
});

test('lightbox image errors show a fallback while caption, credit and source remain reachable', async () => {
  const h = createEvidenceHarness([photo()], { questionId: 3 });
  try {
    h.document.querySelector('[data-evidence-open]').click();
    const img = h.dialog.querySelector('[data-evidence-viewer-img]');
    img.dispatchEvent(new h.window.Event('error'));

    const frame = h.dialog.querySelector('[data-evidence-viewer-frame]');
    assert.equal(frame.classList.contains('is-error'), true);
    assert.equal(h.dialog.querySelector('.evidence-viewer__loading'), null);
    const fallback = h.dialog.querySelector('[data-evidence-viewer-error]');
    assert.ok(fallback);
    assert.equal(fallback.hidden, false);
    assert.match(fallback.textContent, /yüklenemedi/i);
    assert.equal(img.hidden, true);
    assert.match(h.dialog.querySelector('.evidence-viewer__caption').textContent, /Aksoy Apartmanı’nın Etiler’deki girişi/);
    assert.equal(h.dialog.querySelector('.evidence-viewer__source').getAttribute('href'), 'https://example.com/aksoy');
  } finally {
    await h.close();
  }
});

test('lightbox image that is already complete with naturalWidth 0 fails at bind time without waiting for an error event', async () => {
  const h = createEvidenceHarness([photo()], { questionId: 3, imageComplete: true, imageNaturalWidth: 0 });
  try {
    h.document.querySelector('[data-evidence-open]').click();
    const frame = h.dialog.querySelector('[data-evidence-viewer-frame]');
    assert.equal(frame.classList.contains('is-error'), true);
    assert.equal(h.dialog.querySelector('.evidence-viewer__loading'), null);
    const fallback = h.dialog.querySelector('[data-evidence-viewer-error]');
    assert.ok(fallback);
    assert.equal(fallback.hidden, false);
    assert.equal(h.dialog.querySelector('[data-evidence-viewer-img]').hidden, true);
    assert.match(h.dialog.querySelector('.evidence-viewer__caption').textContent, /Aksoy Apartmanı’nın Etiler’deki girişi/);
    assert.equal(h.dialog.querySelector('.evidence-viewer__source').getAttribute('href'), 'https://example.com/aksoy');
  } finally {
    await h.close();
  }
});

test('lightbox image that is already complete with naturalWidth > 0 settles as loaded at bind time', async () => {
  const h = createEvidenceHarness([photo()], { questionId: 3, imageComplete: true, imageNaturalWidth: 1400 });
  try {
    h.document.querySelector('[data-evidence-open]').click();
    const frame = h.dialog.querySelector('[data-evidence-viewer-frame]');
    assert.equal(frame.classList.contains('is-loaded'), true);
    assert.equal(frame.classList.contains('is-error'), false);
    assert.equal(h.dialog.querySelector('.evidence-viewer__loading'), null);
    assert.equal(h.dialog.querySelector('[data-evidence-viewer-error]').hidden, true);
    assert.equal(h.dialog.querySelector('[data-evidence-viewer-img]').hidden, false);
  } finally {
    await h.close();
  }
});

test('broken gallery thumbnails mark only their card, and a broken poster keeps video play usable', async () => {
  const h = createEvidenceHarness([photo(), video({ embed: true }), secondPhoto], { questionId: 4 });
  try {
    const cards = [...h.document.querySelectorAll('[data-evidence-card]')];
    assert.equal(cards.length, 3);
    const [photoCard, videoCard] = cards;

    photoCard.querySelector('[data-evidence-thumb]').dispatchEvent(new h.window.Event('error'));
    assert.equal(photoCard.classList.contains('is-broken'), true);
    assert.equal(videoCard.classList.contains('is-broken'), false);
    assert.equal(cards[2].classList.contains('is-broken'), false);
    const photoFallback = photoCard.querySelector('.evidence-card__fallback');
    assert.ok(photoFallback);
    assert.equal(photoFallback.hasAttribute('aria-hidden'), false);
    assert.match(photoFallback.textContent, /Görsel önizlemesi yüklenemedi/);

    videoCard.querySelector('[data-evidence-poster]').dispatchEvent(new h.window.Event('error'));
    assert.equal(videoCard.classList.contains('is-broken'), true);
    const videoFallback = videoCard.querySelector('.evidence-card__fallback');
    assert.ok(videoFallback);
    assert.equal(videoFallback.hasAttribute('aria-hidden'), false);
    assert.match(videoFallback.textContent, /Video önizlemesi yüklenemedi/);
    const play = videoCard.querySelector('[data-evidence-play]');
    assert.ok(play, 'play affordance survives a broken poster');
    play.click();
    const iframe = videoCard.querySelector('iframe');
    assert.ok(iframe, 'play still swaps in the player after a poster error');
    assert.equal(iframe.getAttribute('src'), `${YT_URL}&start=95&end=155`);
  } finally {
    await h.close();
  }
});

test('clicking play swaps only that card to a YouTube nocookie iframe, focuses the wrapper and announces it', async () => {
  const h = createEvidenceHarness([photo(), video({ embed: true })], { questionId: 8 });
  try {
    assert.equal(h.document.querySelectorAll('iframe').length, 0, 'no iframe before the click');
    const play = h.document.querySelector('[data-evidence-play]');
    assert.ok(play);
    play.click();

    const iframes = h.document.querySelectorAll('iframe');
    assert.equal(iframes.length, 1);
    const iframe = iframes[0];
    assert.equal(iframe.getAttribute('src'), `${YT_URL}&start=95&end=155`);
    assert.equal(iframe.getAttribute('title'), 'Rıza apartmanın önünde parkı gösteriyor');
    assert.equal(iframe.hasAttribute('allowfullscreen'), true);
    assert.equal(iframe.getAttribute('allow'), 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
    assert.equal(iframe.getAttribute('referrerpolicy'), 'strict-origin-when-cross-origin');

    const cards = [...h.document.querySelectorAll('[data-evidence-card]')];
    assert.equal(cards[0].querySelector('[data-evidence-open]') !== null, true, 'photo card is untouched');
    assert.equal(cards[0].querySelector('.evidence-card__player'), null);
    assert.equal(cards[1].classList.contains('is-playing'), true);
    assert.equal(cards[1].querySelector('[data-evidence-play]'), null, 'play button is replaced');
    const wrapper = cards[1].querySelector('.evidence-card__player');
    assert.ok(wrapper);
    assert.equal(wrapper.getAttribute('tabindex'), '-1');
    assert.equal(wrapper.querySelector('iframe'), iframe);
    assert.equal(h.document.activeElement, wrapper, 'focus moves to the player wrapper');

    const live = h.document.querySelector('[data-evidence-live], .evidence-live');
    assert.ok(live, 'visually hidden live region exists');
    assert.equal(live.getAttribute('aria-live'), 'polite');
    assert.equal(live.classList.contains('sr-only'), true);
    assert.match(live.textContent, /Rıza apartmanın önünde parkı gösteriyor/);
    assert.match(live.textContent, /oynat/i);
  } finally {
    await h.close();
  }
});

test('Dailymotion embed swaps to the Dailymotion player URL without an end parameter', async () => {
  const dm = video({
    id: 'q02-dailymotion-video',
    provider: 'dailymotion',
    videoId: 'x7abc12',
    embed: true,
    start: 42,
    end: 90,
    sourceUrl: 'https://www.dailymotion.com/video/x7abc12?start=42',
  });
  const h = createEvidenceHarness([dm], { questionId: 2 });
  try {
    h.document.querySelector('[data-evidence-play]').click();
    const iframe = h.document.querySelector('iframe');
    assert.ok(iframe);
    assert.equal(iframe.getAttribute('src'), `${DM_URL}&start=42`);
    assert.doesNotMatch(iframe.getAttribute('src'), /[?&]end=/);
    assert.equal(iframe.getAttribute('title'), dm.title);
  } finally {
    await h.close();
  }
});

test('link-out video cards are never swapped to an iframe by the controller', async () => {
  const h = createEvidenceHarness([video({ embed: false })], { questionId: 6 });
  try {
    assert.equal(h.document.querySelector('[data-evidence-play]'), null);
    const anchor = h.document.querySelector('a.evidence-card__media');
    assert.ok(anchor);
    anchor.addEventListener('click', (e) => e.preventDefault(), { once: true });
    anchor.dispatchEvent(new h.window.MouseEvent('click', { bubbles: true, cancelable: true }));
    assert.equal(h.document.querySelectorAll('iframe').length, 0);
    assert.equal(h.document.querySelector('[data-evidence-card]').classList.contains('is-playing'), false);
    assert.equal(h.dialog.open, false);
  } finally {
    await h.close();
  }
});

test('the controller resolves media and validates embed config at click time', async () => {
  const h = createEvidenceHarness([photo(), video({ embed: true })], { questionId: 9 });
  try {
    // Media mutates after render (e.g. a fresh key load): lightbox uses the fresh photo.
    const fresh = photo({
      id: photo().id,
      src: 'assets/evidence/q01/q01-aksoy-apartmani-1400.webp',
      caption: 'Güncel açıklama metni burada yer alır.',
      width: 1000,
      height: 600,
    });
    // Embed config becomes invalid at click time: no iframe may be created.
    const brokenVideo = video({ embed: true, videoId: 'bad-id' });
    h.setMedia([fresh, brokenVideo]);
    h.document.querySelector('[data-evidence-open]').click();
    assert.equal(h.dialog.open, true);
    assert.equal(h.dialog.querySelector('[data-evidence-viewer-img]').getAttribute('width'), '1000');
    assert.match(h.dialog.querySelector('.evidence-viewer__caption').textContent, /Güncel açıklama/);
    h.dialog.querySelector('[data-evidence-close]').click();

    const play = h.document.querySelector('[data-evidence-play]');
    play.click();
    assert.equal(h.document.querySelectorAll('iframe').length, 0);
    assert.equal(h.document.querySelector('[data-evidence-card][data-evidence-type="video"]').classList.contains('is-playing'), false);
    assert.ok(h.document.querySelector('[data-evidence-play]'), 'unplayable setup leaves the card unchanged');

    // Unknown ids are ignored rather than guessing.
    h.evidence.open('9', 'missing-id');
    assert.equal(h.dialog.open, false);
  } finally {
    await h.close();
  }
});
