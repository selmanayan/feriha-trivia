// Photo/video evidence gallery, lightbox viewer and click-to-load video players.
// Everything here is data-driven from key.json answers[].media items; initial markup
// only ever references local posters/thumbnails so no third-party request fires
// until the reader explicitly plays a video.

// (?![\s\S]) anchors at the true end of input; "$" alone would accept a trailing newline.
const VIDEO_ID_RE = {
  youtube: /^[A-Za-z0-9_-]{11}(?![\s\S])/,
  dailymotion: /^[A-Za-z0-9]{6,10}(?![\s\S])/,
};

const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC_MAP[c]);
const str = (v) => (v == null ? '' : String(v)).trim();

const KIND_LABELS = {
  frame: 'Sahne karesi',
  document: 'Belge',
  location: 'Mekân',
  portrait: 'Portre',
  comparison: 'Karşılaştırma',
};

const PROVIDER_LABELS = { youtube: 'YouTube', dailymotion: 'Dailymotion' };

// Only local, relative evidence assets are allowed; never remote or active URLs.
const LOCAL_ASSET_RE = /^assets\/evidence\/(?:[A-Za-z0-9][A-Za-z0-9._-]*\/)*[A-Za-z0-9][A-Za-z0-9._-]*\.(?:webp|png|jpe?g|avif)(?![\s\S])/i;

const ICON_ATTRS = 'class="evidence-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
const SVG = {
  zoom: `<svg ${ICON_ATTRS}><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/><path d="M8 11h6M11 8v6"/></svg>`,
  play: `<svg ${ICON_ATTRS}><path d="M8 5.2v13.6L19 12 8 5.2z" fill="currentColor" stroke="none"/></svg>`,
  external: `<svg ${ICON_ATTRS}><path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5"/></svg>`,
  x: `<svg ${ICON_ATTRS}><path d="M6 6l12 12M18 6L6 18"/></svg>`,
  arrowLeft: `<svg ${ICON_ATTRS}><path d="M19 12H5M11 6l-6 6 6 6"/></svg>`,
  arrowRight: `<svg ${ICON_ATTRS}><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
};

function validInteger(v, min = 0) {
  return Number.isInteger(v) && v >= min;
}

const positiveInt = (v) => (validInteger(v, 1) ? v : 0);

function safeHttpsUrl(value) {
  if (typeof value !== 'string') return '';
  const s = value.trim();
  if (!s) return '';
  try {
    const url = new URL(s);
    return url.protocol === 'https:' && url.hostname ? s : '';
  } catch {
    return '';
  }
}

function localAsset(value) {
  if (typeof value !== 'string') return '';
  const s = value.trim();
  return LOCAL_ASSET_RE.test(s) ? s : '';
}

// Evidence timecodes differ from store.js formatDuration on purpose: seconds-based
// (not ms), elapsed-timer style (0:05, 1:35, 1:02:05) with unpadded minutes.
export function formatTimecode(seconds) {
  if (!validInteger(seconds, 0)) return '';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

export function embedUrl(item) {
  if (!item || typeof item !== 'object') return '';
  if (item.type !== 'video' || item.embed !== true) return '';
  const re = VIDEO_ID_RE[item.provider];
  if (!re || typeof item.videoId !== 'string' || !re.test(item.videoId)) return '';
  const start = validInteger(item.start, 0) ? item.start : 0;
  if (item.provider === 'youtube') {
    let url = `https://www.youtube-nocookie.com/embed/${item.videoId}?autoplay=1&rel=0&playsinline=1&start=${start}`;
    if (validInteger(item.end, 0) && item.end > start) url += `&end=${item.end}`;
    return url;
  }
  // Dailymotion has no verified end-time embed parameter; only start is appended.
  return `https://www.dailymotion.com/embed/video/${item.videoId}?autoplay=1&start=${start}`;
}

/* --------------------------- item normalisation ------------------------- */

function normalizeItem(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const id = str(raw.id);
  if (!id) return null;
  const caption = str(raw.caption);
  const credit = str(raw.credit);
  const sourceLabel = str(raw.sourceLabel);
  const sourceUrl = safeHttpsUrl(raw.sourceUrl);

  if (raw.type === 'photo') {
    const thumb = localAsset(raw.thumb);
    const src = localAsset(raw.src);
    const width = positiveInt(raw.width);
    const height = positiveInt(raw.height);
    if (!thumb || !src || !width || !height) return null;
    const visualKind = typeof raw.visualKind === 'string' ? raw.visualKind : '';
    return {
      type: 'photo',
      id,
      caption,
      credit,
      sourceLabel,
      sourceUrl,
      thumb,
      src,
      width,
      height,
      alt: str(raw.alt) || caption,
      visualKind,
      badge: KIND_LABELS[visualKind] || 'Görsel',
    };
  }

  if (raw.type === 'video') {
    const provider = raw.provider === 'youtube' || raw.provider === 'dailymotion' ? raw.provider : '';
    if (!provider) return null;
    const poster = localAsset(raw.poster);
    if (!poster) return null;
    const embed = embedUrl(raw) !== '';
    // A non-embeddable (or misconfigured) video needs a safe external source page.
    if (!embed && !sourceUrl) return null;
    const start = validInteger(raw.start, 0) ? raw.start : 0;
    const end = validInteger(raw.end, 0) && raw.end > start ? raw.end : 0;
    return {
      type: 'video',
      id,
      caption,
      credit,
      sourceLabel,
      sourceUrl,
      provider,
      providerLabel: PROVIDER_LABELS[provider],
      title: str(raw.title),
      channel: str(raw.channel),
      start,
      end,
      poster,
      posterWidth: positiveInt(raw.posterWidth) || 640,
      posterHeight: positiveInt(raw.posterHeight) || 360,
      embed,
      badge: `Video · ${PROVIDER_LABELS[provider]}`,
    };
  }

  return null;
}

function normalizeMedia(media) {
  if (!Array.isArray(media)) return [];
  const items = [];
  for (const raw of media) {
    const item = normalizeItem(raw);
    if (item) items.push(item);
  }
  return items;
}

/* ------------------------------ card markup ----------------------------- */

function sourceLinkHtml(item) {
  if (!item.sourceUrl) return '';
  const label = item.sourceLabel || 'Kaynağı aç';
  return `<a class="evidence-card__source" href="${esc(item.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(label)}${SVG.external}</a>`;
}

function rangeHtml(item) {
  if (!(item.start > 0) && !(item.end > 0)) return '';
  const start = formatTimecode(item.start);
  const text = item.end > 0
    ? `Doğrulanan aralık · ${start}–${formatTimecode(item.end)}`
    : `Doğrulanan an · ${start}`;
  return `<span class="evidence-card__range">${esc(text)}</span>`;
}

function photoCardHtml(item) {
  return `<figure class="evidence-card evidence-card--photo" data-evidence-card data-evidence-type="photo" data-evidence-id="${esc(item.id)}">
    <button type="button" class="evidence-card__media" data-evidence-open data-evidence-id="${esc(item.id)}" aria-label="Büyüt: ${esc(item.badge)} — ${esc(item.caption)}" style="aspect-ratio:${item.width} / ${item.height}">
      <img class="evidence-card__img" src="${esc(item.thumb)}" width="${item.width}" height="${item.height}" alt="${esc(item.alt)}" loading="lazy" decoding="async" data-evidence-thumb>
      <span class="evidence-card__fallback">Görsel önizlemesi yüklenemedi</span>
      <span class="evidence-card__zoom" aria-hidden="true">${SVG.zoom}<span>Büyüt</span></span>
    </button>
    <figcaption class="evidence-card__body">
      <p class="evidence-card__meta"><span class="evidence-card__badge">${esc(item.badge)}</span></p>
      <p class="evidence-card__caption">${esc(item.caption)}</p>
      ${item.credit ? `<p class="evidence-card__credit">${esc(item.credit)}</p>` : ''}
      ${sourceLinkHtml(item)}
    </figcaption>
  </figure>`;
}

function videoCardHtml(item) {
  const posterImg = `<img class="evidence-card__img" src="${esc(item.poster)}" width="${item.posterWidth}" height="${item.posterHeight}" alt="" loading="lazy" decoding="async" data-evidence-poster>`;
  const fallback = '<span class="evidence-card__fallback">Video önizlemesi yüklenemedi</span>';
  const ratio = `style="aspect-ratio:${item.posterWidth} / ${item.posterHeight}"`;

  let frame;
  if (item.embed) {
    frame = `<button type="button" class="evidence-card__media evidence-card__media--video" data-evidence-play data-evidence-id="${esc(item.id)}" aria-label="Videoyu burada oynat: ${esc(item.title || item.caption)}" ${ratio}>
      ${posterImg}
      ${fallback}
      <span class="evidence-card__play" aria-hidden="true">${SVG.play}</span>
    </button>`;
  } else {
    const cta = `${item.providerLabel}’da izle`;
    frame = `<a class="evidence-card__media evidence-card__media--video evidence-card__media--link" href="${esc(item.sourceUrl)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(cta)}: ${esc(item.title || item.caption)} (yeni sekmede)" ${ratio}>
      ${posterImg}
      ${fallback}
      <span class="evidence-card__play" aria-hidden="true">${SVG.play}</span>
      <span class="evidence-card__cta" aria-hidden="true">${esc(cta)}${SVG.external}</span>
    </a>`;
  }

  return `<figure class="evidence-card evidence-card--video" data-evidence-card data-evidence-type="video" data-evidence-id="${esc(item.id)}">
    ${frame}
    <figcaption class="evidence-card__body">
      <p class="evidence-card__meta"><span class="evidence-card__badge">${esc(item.badge)}</span>${rangeHtml(item)}</p>
      ${item.title ? `<p class="evidence-card__title">${esc(item.title)}</p>` : ''}
      <p class="evidence-card__caption">${esc(item.caption)}</p>
      ${item.credit ? `<p class="evidence-card__credit">${esc(item.credit)}</p>` : ''}
      ${sourceLinkHtml(item)}
    </figcaption>
  </figure>`;
}

export function mediaGalleryHtml(media, { questionId } = {}) {
  const items = normalizeMedia(media);
  if (!items.length) return '';
  const qid = String(questionId ?? '');
  const headingId = `evidence-gallery-title-${qid.replace(/[^A-Za-z0-9_-]/g, '') || 'x'}`;
  const gridClass = items.length === 1 ? 'evidence-grid--single' : 'evidence-grid--multi';
  const cards = items.map((item) => (item.type === 'photo' ? photoCardHtml(item) : videoCardHtml(item))).join('');
  return `<section class="evidence-gallery" aria-labelledby="${headingId}" data-evidence-gallery data-question-id="${esc(qid)}">
    <header class="evidence-gallery__head">
      <h3 class="evidence-gallery__title" id="${headingId}">Fotoğraf ve video kanıtı</h3>
      <span class="evidence-gallery__count">${items.length} öğe</span>
    </header>
    <div class="evidence-grid ${gridClass}">
      ${cards}
    </div>
  </section>`;
}

/* ------------------------------- controller ----------------------------- */

export function createEvidence({ dialog, getMedia } = {}) {
  const doc = dialog?.ownerDocument || (typeof document !== 'undefined' ? document : null);
  if (!dialog || !doc) {
    return { open: () => false, close() {}, isOpen: () => false, destroy() {} };
  }

  const resolveMedia = (questionId) => {
    try {
      const media = getMedia?.(questionId);
      return Array.isArray(media) ? media : [];
    } catch {
      return [];
    }
  };

  let photos = [];
  let index = 0;
  let questionId = '';
  let triggerEl = null;

  // Visually hidden polite live region for player announcements.
  let live = doc.querySelector('[data-evidence-live]');
  if (!live) {
    live = doc.createElement('div');
    live.className = 'evidence-live sr-only';
    live.setAttribute('data-evidence-live', '');
    live.setAttribute('role', 'status');
    live.setAttribute('aria-live', 'polite');
    live.setAttribute('aria-atomic', 'true');
    (doc.body || doc.documentElement).appendChild(live);
  }
  const announce = (message) => {
    live.textContent = '';
    live.textContent = message;
  };

  function focusEl(el) {
    if (!el || typeof el.focus !== 'function') return;
    try {
      el.focus({ preventScroll: true });
    } catch {
      el.focus();
    }
  }

  function restoreFocus() {
    const el = triggerEl;
    triggerEl = null;
    if (el && el.isConnected) focusEl(el);
  }

  function bindViewerImage() {
    const img = dialog.querySelector('[data-evidence-viewer-img]');
    const frame = dialog.querySelector('[data-evidence-viewer-frame]');
    if (!img || !frame) return;
    const loading = frame.querySelector('.evidence-viewer__loading');
    const errorEl = frame.querySelector('[data-evidence-viewer-error]');
    const done = () => {
      frame.classList.add('is-loaded');
      loading?.remove();
    };
    const fail = () => {
      frame.classList.add('is-error');
      loading?.remove();
      img.hidden = true;
      if (errorEl) errorEl.hidden = false;
    };
    if (img.complete) {
      // The image may have settled before the listener attaches (cache hit or cached
      // error); in that case load/error events will never fire, so settle immediately.
      if (img.naturalWidth > 0) done();
      else fail();
      return;
    }
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', fail, { once: true });
  }

  function viewerHtml(item) {
    const source = item.sourceUrl
      ? `<a class="evidence-viewer__source" href="${esc(item.sourceUrl)}" target="_blank" rel="noopener noreferrer">${esc(item.sourceLabel || 'Kaynağı aç')}${SVG.external}</a>`
      : '';
    const nav = photos.length > 1
      ? `<nav class="evidence-viewer__nav" aria-label="Görsel kanıtlar arasında gezin">
          <button type="button" class="btn btn--ghost btn--sm" data-evidence-prev ${index === 0 ? 'disabled' : ''}>${SVG.arrowLeft}<span>Önceki</span></button>
          <button type="button" class="btn btn--ghost btn--sm" data-evidence-next ${index === photos.length - 1 ? 'disabled' : ''}><span>Sonraki</span>${SVG.arrowRight}</button>
        </nav>`
      : '';
    return `<div class="evidence-viewer">
      <header class="evidence-viewer__bar">
        <h2 class="evidence-viewer__title" id="evidence-title">Görsel kanıt · Soru ${esc(questionId)}</h2>
        <div class="evidence-viewer__bar-end">
          <span class="evidence-viewer__count" data-evidence-count>${index + 1} / ${photos.length}</span>
          <button type="button" class="modal__close" data-evidence-close aria-label="Görsel kanıtı kapat">${SVG.x}</button>
        </div>
      </header>
      <div class="evidence-viewer__stage">
        <div class="evidence-viewer__frame" data-evidence-viewer-frame>
          <div class="evidence-viewer__loading" role="status">Görsel yükleniyor…</div>
          <img class="evidence-viewer__img" src="${esc(item.src)}" width="${item.width}" height="${item.height}" alt="${esc(item.alt)}" decoding="async" data-evidence-viewer-img>
          <p class="evidence-viewer__error" data-evidence-viewer-error role="alert" hidden>Görsel yüklenemedi. Bağlantını kontrol edip yeniden dene.</p>
        </div>
      </div>
      <footer class="evidence-viewer__foot">
        <div class="evidence-viewer__info">
          <p class="evidence-viewer__meta"><span class="evidence-badge evidence-viewer__badge">${esc(item.badge)}</span></p>
          <p class="evidence-viewer__caption">${esc(item.caption)}</p>
          ${item.credit ? `<p class="evidence-viewer__credit">${esc(item.credit)}</p>` : ''}
          ${source}
        </div>
        ${nav}
      </footer>
    </div>`;
  }

  function renderViewer(focusDirection = '') {
    const item = photos[index];
    if (!item) return;
    dialog.innerHTML = viewerHtml(item);
    bindViewerImage();
    if (!focusDirection) return;
    const preferred = focusDirection === 'prev' ? '[data-evidence-prev]' : '[data-evidence-next]';
    const fallback = focusDirection === 'prev' ? '[data-evidence-next]' : '[data-evidence-prev]';
    let target = dialog.querySelector(preferred);
    if (!target || target.disabled) target = dialog.querySelector(fallback);
    if (!target) target = dialog.querySelector('[data-evidence-close]');
    focusEl(target);
  }

  function step(delta) {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= photos.length) return;
    index = nextIndex;
    renderViewer(delta > 0 ? 'next' : 'prev');
    const item = photos[index];
    announce(`Görsel ${index + 1} / ${photos.length}: ${item.badge} — ${item.caption}`);
  }

  function open(qid, evidenceId, trigger) {
    const all = normalizeMedia(resolveMedia(qid));
    const list = all.filter((item) => item.type === 'photo');
    const startIndex = list.findIndex((item) => item.id === evidenceId);
    if (startIndex < 0) return false;
    photos = list;
    index = startIndex;
    questionId = String(qid ?? '');
    triggerEl = trigger || (doc.activeElement && doc.activeElement !== doc.body ? doc.activeElement : null);
    renderViewer();
    if (!dialog.getAttribute('aria-labelledby')) dialog.setAttribute('aria-labelledby', 'evidence-title');
    if (!dialog.open) {
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }
    focusEl(dialog.querySelector('[data-evidence-close]'));
    return true;
  }

  function close() {
    if (dialog.open) dialog.close();
    restoreFocus();
  }

  function onDialogClose() {
    restoreFocus();
    photos = [];
    index = 0;
    questionId = '';
  }

  function playVideo(button, qid) {
    if (!button || button.tagName !== 'BUTTON') return false;
    const id = (button.dataset.evidenceId || '').trim();
    if (!id) return false;
    const raw = resolveMedia(qid).find((entry) => entry && typeof entry === 'object' && str(entry.id) === id);
    const url = embedUrl(raw);
    if (!raw || !url) return false;
    const card = button.closest('[data-evidence-card]');
    if (!card) return false;
    const title = str(raw.title) || str(raw.caption) || 'Video kanıtı';

    const wrapper = doc.createElement('div');
    wrapper.className = 'evidence-card__player';
    wrapper.setAttribute('tabindex', '-1');
    wrapper.setAttribute('role', 'group');
    wrapper.setAttribute('aria-label', `Video oynatıcı: ${title}`);

    const iframe = doc.createElement('iframe');
    iframe.className = 'evidence-card__iframe';
    iframe.setAttribute('src', url);
    iframe.setAttribute('title', title);
    iframe.setAttribute('allowfullscreen', '');
    iframe.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
    iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    wrapper.appendChild(iframe);

    // Only this card's poster frame is replaced; sibling cards and the caption stay put.
    button.replaceWith(wrapper);
    card.classList.add('is-playing');
    announce(`Video oynatıcı açıldı: ${title}`);
    focusEl(wrapper);
    return true;
  }

  const questionIdFor = (el) => {
    const holder = el.closest('[data-question-id]');
    return holder?.dataset?.questionId ?? el.dataset.questionId ?? '';
  };

  function onClick(e) {
    const target = e.target;
    if (!target || typeof target.closest !== 'function') return;
    const photoBtn = target.closest('[data-evidence-open]');
    if (photoBtn) {
      open(questionIdFor(photoBtn), (photoBtn.dataset.evidenceId || '').trim(), photoBtn);
      return;
    }
    const playBtn = target.closest('[data-evidence-play]');
    if (playBtn) {
      playVideo(playBtn, questionIdFor(playBtn));
    }
  }

  function onError(e) {
    const target = e.target;
    if (!target || target.tagName !== 'IMG' || typeof target.closest !== 'function') return;
    const card = target.closest('[data-evidence-card]');
    if (card) card.classList.add('is-broken');
  }

  function onDialogClick(e) {
    if (e.target === dialog) {
      close();
      return;
    }
    const target = e.target;
    if (!target || typeof target.closest !== 'function') return;
    if (target.closest('[data-evidence-close]')) {
      close();
      return;
    }
    if (target.closest('[data-evidence-prev]')) {
      step(-1);
      return;
    }
    if (target.closest('[data-evidence-next]')) step(1);
  }

  function onDialogKeydown(e) {
    if (!dialog.open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      if (photos.length < 2) return;
      e.preventDefault();
      step(e.key === 'ArrowRight' ? 1 : -1);
    }
  }

  doc.addEventListener('click', onClick);
  doc.addEventListener('error', onError, true);
  dialog.addEventListener('click', onDialogClick);
  dialog.addEventListener('keydown', onDialogKeydown);
  dialog.addEventListener('close', onDialogClose);

  return {
    open,
    close,
    isOpen: () => !!dialog.open,
    destroy() {
      doc.removeEventListener('click', onClick);
      doc.removeEventListener('error', onError, true);
      dialog.removeEventListener('click', onDialogClick);
      dialog.removeEventListener('keydown', onDialogKeydown);
      dialog.removeEventListener('close', onDialogClose);
      live?.remove();
    },
  };
}
