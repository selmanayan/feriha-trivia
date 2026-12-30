// Reference Atlas dialog: spoiler gate + full-screen plate viewer.
// Original plate images are never referenced until the atlas is unlocked (or the
// player explicitly accepts the spoiler warning), so the landing/exam UI stays clean.

import { loadKey } from './data.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const SVG = {
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};

export function createAtlas({ dialog, store, onUnlock }) {
  let plates = null;
  let current = null;
  let pending = null;
  const loaded = new Set();

  function renderGate(errorMessage = '') {
    current = null;
    const unlocked = store.get().atlasUnlocked;
    dialog.innerHTML = `
      <div class="modal__card atlas-gate">
        <button type="button" class="modal__close" data-atlas-close aria-label="Kapat">${SVG.x}</button>
        <div class="atlas-gate__seal" aria-hidden="true">${SVG.lock}</div>
        <p class="eyebrow">Rehber Atlası${unlocked ? '' : ' · Kilitli'}</p>
        <h2 class="modal__title" id="atlas-title">${unlocked ? 'Atlas şu anda yüklenemedi.' : 'Bu üç pafta soruların cevaplarını gösterir.'}</h2>
        <p class="modal__text">${unlocked
          ? 'Paftalar getirilemedi. Bağlantını kontrol edip yeniden dene.'
          : 'Paftalarda mimari kesit, bölüm kronolojisi ve yayın haritası yer alır. Sınav sırasında açarsan bazı soruların cevaplarını önceden görmüş olursun.'}</p>
        ${unlocked ? '' : '<p class="modal__hint">Sınavı bitirdiğinde atlasın kilidi kendiliğinden açılır.</p>'}
        ${errorMessage ? `<p class="modal__error" role="alert">${esc(errorMessage)}</p>` : ''}
        <div class="modal__actions">
          <button type="button" class="btn btn--ghost" data-atlas-close>${unlocked ? 'Kapat' : 'Vazgeç'}</button>
          ${unlocked || errorMessage ? '<button type="button" class="btn btn--primary" data-atlas-confirm>Tekrar Dene</button>' : ''}
          ${!unlocked && !errorMessage ? '<button type="button" class="btn btn--primary" data-atlas-confirm>Spoiler’ı kabul et, atlası aç</button>' : ''}
        </div>
      </div>`;
  }

  function renderLoading() {
    dialog.innerHTML = `
      <div class="modal__card atlas-gate">
        <button type="button" class="modal__close" data-atlas-close aria-label="Kapat">${SVG.x}</button>
        <p class="eyebrow">Rehber Atlası</p>
        <p class="modal__text">Atlas hazırlanıyor…</p>
      </div>`;
  }

  function renderViewer(plateId) {
    const plate = plates.find((p) => p.id === plateId) || plates[0];
    if (!plate) return;
    current = plate.id;
    const index = plates.indexOf(plate);
    const isLoaded = loaded.has(plate.id);
    dialog.innerHTML = `
      <div class="atlas-viewer">
        <header class="atlas-viewer__bar">
          <div class="atlas-viewer__brand">
            <p class="eyebrow">Rehber Atlası</p>
            <h2 class="atlas-viewer__title" id="atlas-title">Sınavın görsel atlası</h2>
          </div>
          <button type="button" class="modal__close" data-atlas-close aria-label="Atlası kapat">${SVG.x}</button>
        </header>
        <nav class="atlas-tabs" aria-label="Rehber paftaları">
          ${plates.map((p) => `
            <button type="button" class="atlas-tab${p.id === plate.id ? ' is-active' : ''}" data-atlas-tab="${esc(p.id)}" ${p.id === plate.id ? 'aria-current="true"' : ''}>
              <span class="atlas-tab__no">${esc(p.no)}</span>
              <span class="atlas-tab__name">${esc(p.title)}</span>
            </button>`).join('')}
        </nav>
        <div class="atlas-viewer__body" id="atlas-scroll" tabindex="0">
          <figure class="atlas-figure">
            <div class="atlas-figure__frame${isLoaded ? ' is-loaded' : ''}">
              ${isLoaded ? '' : '<div class="atlas-figure__loading" role="status"><span></span>Pafta yükleniyor…</div>'}
              <img src="${esc(plate.file)}" width="${plate.width}" height="${plate.height}" alt="${esc(plate.alt)}" decoding="async" data-atlas-img="${esc(plate.id)}">
            </div>
            <figcaption class="atlas-figure__caption">
              <p class="eyebrow">Pafta ${esc(plate.no)} · ${esc(plate.kind)}</p>
              <h3>${esc(plate.title)}</h3>
              <p>${esc(plate.description)}</p>
            </figcaption>
          </figure>
        </div>
        <footer class="atlas-viewer__foot">
          <button type="button" class="btn btn--ghost btn--sm" data-atlas-step="-1" ${index === 0 ? 'disabled' : ''}>← Önceki pafta</button>
          <span class="atlas-viewer__count">${index + 1} / ${plates.length}</span>
          <button type="button" class="btn btn--ghost btn--sm" data-atlas-step="1" ${index === plates.length - 1 ? 'disabled' : ''}>Sonraki pafta →</button>
        </footer>
      </div>`;

    const img = dialog.querySelector('[data-atlas-img]');
    if (img) {
      const frame = img.closest('.atlas-figure__frame');
      const done = () => {
        loaded.add(plate.id);
        if (frame) {
          frame.classList.add('is-loaded');
          frame.querySelector('.atlas-figure__loading')?.remove();
        }
      };
      const fail = () => {
        const note = frame?.querySelector('.atlas-figure__loading');
        if (note) note.textContent = 'Pafta yüklenemedi. Bağlantını kontrol edip tekrar dene.';
      };
      if (img.complete && img.naturalWidth > 0) done();
      else {
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', fail, { once: true });
      }
    }
    const body = dialog.querySelector('#atlas-scroll');
    if (body) body.scrollTop = 0;
    dialog.querySelector('.atlas-tab.is-active')?.focus({ preventScroll: true });
  }

  async function open(plateId) {
    pending = plateId || null;
    if (!dialog.open) dialog.showModal();
    if (!store.get().atlasUnlocked) {
      renderGate();
      return;
    }
    renderLoading();
    try {
      await fetchPlates();
      renderViewer(pending || plates[0].id);
      // Keep the page behind the dialog in sync if an earlier open() failed
      // after the unlock had already been saved.
      onUnlock?.();
    } catch {
      renderGate('Paftalar yüklenemedi. Bağlantını kontrol edip tekrar dene.');
    }
  }

  async function fetchPlates() {
    if (plates) return plates;
    const key = await loadKey();
    plates = Array.isArray(key.plates) ? key.plates : [];
    return plates;
  }

  dialog.addEventListener('click', async (e) => {
    if (e.target === dialog) {
      dialog.close();
      return;
    }
    if (e.target.closest('[data-atlas-close]')) {
      dialog.close();
      return;
    }
    const confirmBtn = e.target.closest('[data-atlas-confirm]');
    if (confirmBtn) {
      confirmBtn.disabled = true;
      confirmBtn.textContent = store.get().atlasUnlocked ? 'Atlas yükleniyor…' : 'Atlas açılıyor…';
      try {
        await fetchPlates();
        store.unlockAtlas();
        renderViewer(pending || plates[0].id);
        onUnlock?.();
      } catch {
        // Only persist the unlock after the key (and therefore the gate) actually loads.
        renderGate('Paftalar yüklenemedi. Bağlantını kontrol edip tekrar dene.');
      }
      return;
    }
    const tab = e.target.closest('[data-atlas-tab]');
    if (tab && plates) {
      renderViewer(tab.dataset.atlasTab);
      return;
    }
    const step = e.target.closest('[data-atlas-step]');
    if (step && plates && current) {
      const index = plates.findIndex((p) => p.id === current);
      const next = plates[index + Number(step.dataset.atlasStep)];
      if (next) renderViewer(next.id);
    }
  });

  dialog.addEventListener('keydown', (e) => {
    if (!dialog.open || !plates || !current) return;
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const index = plates.findIndex((p) => p.id === current);
    const next = plates[index + (e.key === 'ArrowRight' ? 1 : -1)];
    if (next) {
      e.preventDefault();
      renderViewer(next.id);
    }
  });

  return {
    open,
    close() {
      if (dialog.open) dialog.close();
    },
    isOpen: () => dialog.open,
  };
}
