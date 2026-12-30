// View controller: routing (hash-based), rendering and interactions.
// Rendering is explicit: store mutations followed by renderExam()/renderRoute().

import { loadExam, loadKey } from './data.js';
import {
  createStore, scoreOf, submittedCount, resultKind, nextUnanswered, rankFor,
  tierBreakdown, elapsedMs, formatDuration, optionOrder,
  hasLegacyAttempt, clearLegacyAttempt,
} from './store.js';
import { createAtlas } from './atlas.js';
import { createEvidence, mediaGalleryHtml } from './evidence.js';

const LETTERS = ['A', 'B', 'C', 'D'];
const ROUTES = new Set(['#/sinav', '#/sonuc']);

const ICONS = {
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  unlock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.4-2"/>',
  check: '<path d="M5 12.6l4.3 4.3L19 6.9"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  minus: '<path d="M5 12h14"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  arrowLeft: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
  reset: '<path d="M4 4v6h6"/><path d="M4.6 15a8 8 0 1 0 2.2-8.2L4 10"/>',
  share: '<path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 15.5l-4.5-4.5L8 19.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
};
function icon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC_MAP[c]);
const pad2 = (n) => String(n).padStart(2, '0');
const prefersReduced = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

function safeStorage() {
  try {
    const k = '__feriha_test__';
    window.localStorage.setItem(k, '1');
    window.localStorage.removeItem(k);
    return window.localStorage;
  } catch {
    return null;
  }
}

const storage = safeStorage();
const store = createStore({ storage, total: 50 });
const pendingLegacyNotice = (() => {
  if (!hasLegacyAttempt(storage)) return false;
  const s = store.get();
  const fresh = !s.startedAt && !s.finishedAt && Object.keys(s.responses).length === 0;
  clearLegacyAttempt(storage);
  return fresh;
})();

const dom = {
  main: document.getElementById('main'),
  topbarActions: document.getElementById('topbar-actions'),
  atlas: document.getElementById('atlas-dialog'),
  evidence: document.getElementById('evidence-dialog'),
  map: document.getElementById('map-dialog'),
  confirm: document.getElementById('confirm-dialog'),
  toast: document.getElementById('toast'),
};

let exam = null;
let key = null;
let atlas = null;
let evidence = null;
let submitting = false;
let routeSeq = 0;
let toastTimer = null;
let draftChoice = null;
let confirmMode = 'reset';
let reviewFilter = { kind: 'all', tier: 'all' };

/* ------------------------------- helpers ------------------------------ */

function currentRoute() {
  const h = location.hash;
  if (h === '#/sinav') return 'exam';
  if (h === '#/sonuc') return 'results';
  return 'landing';
}

function navigate(hash) {
  if (location.hash === hash) renderRoute();
  else location.hash = hash;
}

function replaceHash(hash) {
  try {
    history.replaceState(null, '', hash);
  } catch {
    /* ignore */
  }
}

function scrollToSection(id) {
  const target = document.getElementById(id);
  if (target) target.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'start' });
}

function showToast(message, duration = 3400) {
  if (!dom.toast) return;
  dom.toast.textContent = message;
  dom.toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => dom.toast.classList.remove('is-visible'), duration);
}

function bootLoaderHtml(message = 'Dosya açılıyor…') {
  return `<div class="boot" role="status" aria-live="polite"><span class="boot__seal" aria-hidden="true">F</span><p>${esc(message)}</p></div>`;
}

function renderFatal(message) {
  dom.main.innerHTML = `
    <div class="wrap">
      <div class="fatal card">
        <p class="eyebrow">Bir sorun oluştu</p>
        <h1 class="fatal__title">Dosya açılamadı.</h1>
        <p class="fatal__text">${esc(message)}</p>
        <button type="button" class="btn btn--primary" data-retry>Tekrar Dene</button>
      </div>
    </div>`;
}

/* --------------------------- question helpers ------------------------- */

function optionCellsHtml(q, option) {
  const cells = option.cells && option.cells.length ? option.cells : [''];
  const hasLabels = q.parts && q.parts.length > 1;
  // Two-column grids are great for short values (flat, country). Long sentences
  // get one column per part on phones so they don't wrap into tiny strips.
  const longCells = hasLabels && q.options.some((o) => o.cells.some((cell) => cell.length > 28));
  if (hasLabels) {
    return `<span class="option__cells option__cells--${cells.length}${longCells ? ' option__cells--long' : ''}">${cells.map((cell, i) => `
      <span class="option__cell">
        <span class="option__cell-label">${esc(q.parts[i].label)}</span>
        <span class="option__cell-value">${esc(cell)}</span>
      </span>`).join('')}</span>`;
  }
  if (cells.length > 1) {
    return `<span class="option__cells option__cells--${cells.length}">${cells.map((cell) => `<span class="option__cell"><span class="option__cell-value">${esc(cell)}</span></span>`).join('')}</span>`;
  }
  return `<span class="option__text">${esc(cells[0])}</span>`;
}

function optionPlain(q, option) {
  return (option.cells || []).join(' — ');
}

function partsHtml(q) {
  if (!q.parts || !q.parts.some((p) => p.text)) return '';
  return `<ol class="qparts">${q.parts.map((p, i) => p.text ? `
    <li class="qparts__item">
      <span class="qparts__label">${esc(p.label || `${i + 1}. madde`)}</span>
      <span class="qparts__text">${esc(p.text)}</span>
    </li>` : '').join('')}</ol>`;
}

function qleadHtml(q) {
  return q.lead ? `<p class="qlead" id="q-lead">${esc(q.lead)}</p>` : '';
}

/* ------------------------------- topbar ------------------------------- */

function renderTopbar(view) {
  const s = store.get();
  const atlasIcon = s.atlasUnlocked ? 'unlock' : 'lock';
  let html = '';
  if (view === 'landing') {
    const cta = s.finishedAt ? 'Sonucunu Gör' : s.startedAt ? 'Devam Et' : 'Sınava Başla';
    const attr = s.finishedAt ? 'data-go-results' : 'data-start';
    html = `
      <button type="button" class="navlink navlink--hide-sm" data-scroll="nasil">Nasıl işler?</button>
      <button type="button" class="navlink navlink--hide-sm" data-scroll="seviyeler">Seviyeler</button>
      <button type="button" class="navlink navlink--atlas navlink--hide-sm" data-open-atlas aria-label="Rehber Atlası">${icon(atlasIcon)}<span>Rehber Atlası</span></button>
      <button type="button" class="btn btn--primary btn--sm" ${attr}>${cta}</button>`;
  } else if (view === 'exam') {
    html = `
      <button type="button" class="navlink navlink--atlas" data-open-atlas aria-label="Rehber Atlası">${icon(atlasIcon)}<span>Atlas</span></button>
      <button type="button" class="navlink" data-open-map aria-label="Soruları göster">${icon('grid')}<span>Sorular</span></button>`;
  } else {
    html = `
      <button type="button" class="navlink navlink--atlas" data-open-atlas aria-label="Rehber Atlası">${icon('unlock')}<span>Atlas</span></button>
      <button type="button" class="navlink" data-reset aria-label="Sınavı sıfırla">${icon('reset')}<span>Sıfırla</span></button>`;
  }
  dom.topbarActions.innerHTML = html;
}

/* ------------------------------- landing ------------------------------ */

function landingHtml() {
  const s = store.get();
  const finished = !!s.finishedAt;
  const inProgress = !!s.startedAt && !s.finishedAt;
  const submitted = submittedCount(s);
  const unlocked = s.atlasUnlocked;

  const ctaAttr = finished ? 'data-go-results' : 'data-start';
  const ctaLabel = finished ? 'Sonucunu Gör' : inProgress ? 'Sınava Devam Et' : 'Sınava Başla';

  let status;
  if (finished) status = `${icon('check')}<span>Sınav tamamlandı · Sonucunu görüntüle</span>`;
  else if (inProgress) status = `${icon('clock')}<span>Kaldığın yer: Soru ${pad2(s.index)} / ${exam.questions.length} · ${submitted} soru cevaplandı</span>`;
  else status = '<span>50 soru · 5 seviye · Süre sınırı yok · İlerleme tarayıcında saklanır</span>';
  const statusClass = finished || inProgress ? 'hero__status is-active' : 'hero__status';

  const teaserState = unlocked ? 'Açık' : 'Kilitli';
  const teaserIcon = unlocked ? 'unlock' : 'lock';

  return `
  <div class="page page--landing">
    <section class="hero">
      <div class="wrap hero__grid">
        <div class="hero__copy">
          <p class="eyebrow">Derin Trivia Dosyası · 2011–2012</p>
          <h1 class="hero__title">
            <span class="hero__line">Adını <em>Feriha</em></span>
            <span class="hero__line">Koydum</span>
          </h1>
          <p class="hero__subtitle">50 soruluk bilgi sınavı: beş seviye, tek doğru cevap.</p>
          <p class="hero__lead">Adını Feriha Koydum ve Emir’in Yolu üzerine 50 soru. Soruyu oku, seçeneğini işaretle ve cevabını kilitle. Doğru cevabı bölüm kanıtıyla, fotoğraf ve video kanıtlarıyla birlikte hemen gör.</p>
          <div class="hero__actions">
            <button type="button" class="btn btn--primary btn--lg" ${ctaAttr}>${ctaLabel} ${icon('arrowRight')}</button>
            <button type="button" class="btn btn--ghost btn--lg" data-scroll="nasil">Nasıl işler?</button>
          </div>
          <p class="${statusClass}">${status}</p>
        </div>

        <aside class="dossier" aria-label="Sınav dosyası özeti">
          <div class="dossier__inner">
            <div class="dossier__top"><span>Dosya No. 01</span><span>İstanbul · 2011</span></div>
            <div class="dossier__hero">
              <span class="dossier__num">50</span>
              <div class="dossier__hero-side">
                <span class="dossier__unit">Soru</span>
                <span class="dossier__tag">Derin Trivia</span>
              </div>
            </div>
            <ul class="dossier__list">
              <li><span>5</span> zorluk seviyesi</li>
              <li><span>80</span> bölüm (67 + 13)</li>
              <li><span>4</span> seçenek, tek doğru</li>
              <li><span>3</span> rehber paftası</li>
            </ul>
            <p class="dossier__note">Sorular kısa, cevaplar bölüm kanıtlı.</p>
            <div class="dossier__seal" aria-hidden="true">
              <span class="dossier__seal-top">Cevap Anahtarı</span>
              <strong>Kilitli</strong>
              <span class="dossier__seal-bottom">Cevap verince açılır</span>
            </div>
          </div>
        </aside>
      </div>
    </section>

    <section class="section how" id="nasil" aria-labelledby="nasil-title">
      <div class="wrap">
        <header class="section__head">
          <p class="eyebrow">Nasıl işler?</p>
          <h2 class="section__title" id="nasil-title">Üç adımda tamamla.</h2>
        </header>
        <ol class="steps">
          <li class="step">
            <span class="step__num">01</span>
            <h3 class="step__title">Oku ve seç</h3>
            <p class="step__text">Her soruda dört seçenek var. Bir seçeneği işaretle; henüz cevabın kilitlenmez. İstersen seçimini değiştirebilirsin.</p>
          </li>
          <li class="step">
            <span class="step__num">02</span>
            <h3 class="step__title">Cevabını kilitle</h3>
            <p class="step__text">“Cevabı kilitle”ye bastığında cevabın kesinleşir. Doğru cevabı, bölüm kanıtını ve varsa fotoğraf/video kanıtlarını hemen görürsün. Kilitledikten sonra cevabını değiştiremezsin.</p>
          </li>
          <li class="step">
            <span class="step__num">03</span>
            <h3 class="step__title">Sonucunu al</h3>
            <p class="step__text">50 soru bitince puanın hesaplanır. Doğru, yanlış ve boş cevaplarını seviyelere göre inceleyebilir, yanlışlarını tekrar okuyabilirsin.</p>
          </li>
        </ol>
      </div>
    </section>

    <section class="section ladder" id="seviyeler" aria-labelledby="seviyeler-title">
      <div class="wrap">
        <header class="section__head">
          <p class="eyebrow">Unvan skalası</p>
          <h2 class="section__title" id="seviyeler-title">Hangi unvanı alacaksın?</h2>
          <p class="section__lead">Puanın 50 soru üzerinden otomatik hesaplanır. Beş unvandan biri senin olur.</p>
        </header>
        <ol class="ranks">
          ${exam.ranks.map((r) => `
            <li class="rank">
              <div class="rank__score">
                <span class="rank__range">${pad2(r.min)}–${pad2(r.max)}</span>
                <span class="rank__of">50 üzerinden</span>
              </div>
              <div class="rank__main">
                <span class="rank__level">${esc(r.level)}</span>
                <h3 class="rank__title">${esc(r.title)}</h3>
                <p class="rank__profile">${esc(r.profile)}</p>
              </div>
            </li>`).join('')}
        </ol>
      </div>
    </section>

    <section class="atlas-band" id="atlas" aria-labelledby="atlas-band-title">
      <div class="wrap atlas-band__inner">
        <div class="atlas-band__head">
          <div>
            <p class="eyebrow eyebrow--light">Rehber Atlası · 3 Pafta</p>
            <h2 class="section__title section__title--light" id="atlas-band-title">Sınav sırasında kilitli.</h2>
          </div>
          <p class="atlas-band__lead">Üç görsel pafta soruların cevaplarını gösterir. Bu yüzden sınav bitene kadar kilitli kalır. Sınavdan önce açmak istersen spoiler uyarısını kabul etmen gerekir.</p>
        </div>
        <div class="atlas-teasers">
          ${['01', '02', '03'].map((no) => `
            <button type="button" class="atlas-tease" data-open-atlas aria-label="Pafta ${no} — ${teaserState.toLowerCase()}; açmak için tıkla">
              <span class="atlas-tease__img">
                <img src="assets/img/sealed-${no}.webp" alt="" aria-hidden="true" draggable="false">
              </span>
              <span class="atlas-tease__overlay">
                <span class="atlas-tease__no">Pafta ${no}</span>
                <span class="atlas-tease__state">${icon(teaserIcon)} ${teaserState}</span>
              </span>
            </button>`).join('')}
        </div>
        <p class="atlas-band__note">${unlocked ? 'Atlas açık: paftaları görüntüleyebilirsin.' : 'Paftalardan birine dokunursan spoiler uyarısı açılır.'}</p>
      </div>
    </section>

    <section class="cta-final">
      <div class="wrap cta-final__inner">
        <p class="eyebrow">Hazırsan</p>
        <h2 class="cta-final__title">Soru 01 seni bekliyor.</h2>
        <p class="cta-final__text">Süre sınırı yok. Acele etmeden oku, cevabını seç ve kilitle.</p>
        <button type="button" class="btn btn--primary btn--lg" ${ctaAttr}>${ctaLabel} ${icon('arrowRight')}</button>
      </div>
    </section>
  </div>`;
}

function renderLanding() {
  dom.main.innerHTML = landingHtml();
  document.title = `${exam.meta.title} — Bilgi Sınavı`;
}

/* -------------------------------- exam -------------------------------- */

function optionHtml(q, option, orig, pos, resp, ans) {
  const letter = LETTERS[pos];
  const locked = !!(resp && ans);
  const isCorrect = locked && option.id === ans.correctId;
  const isPicked = locked && resp.selectedId === option.id;
  const isDraft = !locked && draftChoice === option.id;
  let cls = 'option';
  if (locked) {
    cls += ' is-locked';
    if (isCorrect) cls += ' is-correct';
    else if (isPicked) cls += ' is-wrong';
    else cls += ' is-dim';
  } else if (isDraft) {
    cls += ' is-selected';
  }
  let side = '';
  if (locked) {
    if (isCorrect && isPicked) side = `<span class="option__badge option__badge--ok">Senin cevabın · doğru</span>${icon('check')}`;
    else if (isCorrect) side = `<span class="option__badge option__badge--ok">Doğru cevap</span>${icon('check')}`;
    else if (isPicked) side = `<span class="option__badge option__badge--no">Senin cevabın</span>${icon('x')}`;
  }
  return `<label class="${cls}">
    <input class="option__input" type="radio" name="answer" value="${esc(option.id)}" ${isDraft || isPicked ? 'checked' : ''} ${locked ? 'disabled' : ''}>
    <span class="option__key" aria-hidden="true">${letter}</span>
    <span class="option__body">${optionCellsHtml(q, option)}</span>
    ${side ? `<span class="option__side">${side}</span>` : ''}
  </label>`;
}

function plateCardHtml(plate) {
  return `<button type="button" class="plate-card" data-atlas-card="${esc(plate.id)}">
    <span class="plate-card__thumb"><img src="${esc(plate.blur)}" alt="" aria-hidden="true"></span>
    <span class="plate-card__body">
      <span class="mono-label">Rehber Paftası ${esc(plate.no)}</span>
      <span class="plate-card__title">${esc(plate.title)}</span>
    </span>
    <span class="plate-card__cta">Paftayı aç ${icon('arrowRight')}</span>
  </button>`;
}

function renderExam() {
  const s = store.get();
  const total = exam.questions.length;
  const q = exam.questions[s.index - 1];
  const tier = exam.tiers[q.tier - 1];
  const resp = s.responses[q.id];
  const ans = key ? key.answers[String(q.id)] : null;
  const lockedResp = resp && ans ? resp : null;
  const order = optionOrder(s.seed, q.id, q.options.length);
  const count = submittedCount(s);
  const score = key ? scoreOf(s, key) : 0;
  const verdict = lockedResp ? (lockedResp.selectedId === null ? 'blank' : lockedResp.selectedId === ans.correctId ? 'correct' : 'wrong') : null;
  const correctIndex = ans ? q.options.findIndex((o) => o.id === ans.correctId) : -1;
  const correctPos = correctIndex >= 0 ? order.indexOf(correctIndex) : -1;
  const isLast = s.index === total;
  const remaining = total - count;
  const unansweredId = nextUnanswered(s, total, 0);
  const prevDisabled = s.index === 1;

  const verdictChip = verdict === 'correct'
    ? `<span class="verdict verdict--ok">${icon('check')} Doğru · +1</span>`
    : verdict === 'wrong'
      ? `<span class="verdict verdict--no">${icon('x')} Yanlış · 0</span>`
      : verdict === 'blank'
        ? `<span class="verdict verdict--no">${icon('minus')} Boş · 0</span>`
        : '';

  let revealHtml = '';
  if (lockedResp) {
    const plate = ans.plate ? key.plates.find((p) => p.id === ans.plate) : null;
    const correctOption = q.options[correctIndex];
    const verdictText = verdict === 'correct' ? 'Doğru cevap!' : verdict === 'wrong' ? 'Yanlış cevap' : 'Boş bıraktın';
    const verdictSub = verdict === 'correct'
      ? 'Bu sorudan 1 puan kazandın.'
      : verdict === 'wrong'
        ? 'Doğru cevabı aşağıda görebilirsin.'
        : 'Bu soruda puan kazanmadın.';
    revealHtml = `
      <section class="reveal" aria-labelledby="verdict-title">
        <div class="reveal__banner reveal__banner--${verdict}">
          <div class="reveal__banner-main">
            <span class="reveal__icon" aria-hidden="true">${verdict === 'correct' ? icon('check') : verdict === 'wrong' ? icon('x') : icon('minus')}</span>
            <div>
              <h2 class="reveal__verdict" id="verdict-title" tabindex="-1">${verdictText}</h2>
              <p class="reveal__sub">${verdictSub}</p>
            </div>
          </div>
          <span class="reveal__score" aria-hidden="true">${verdict === 'correct' ? '+1' : '0'}</span>
        </div>
        <div class="reveal__correct">
          <p class="mono-label">Doğru cevap</p>
          <div class="reveal__correct-row">
            <span class="reveal__letter" aria-hidden="true">${LETTERS[correctPos]}</span>
            <div class="reveal__correct-text">${optionCellsHtml(q, correctOption)}</div>
          </div>
        </div>
        <div class="reveal__block">
          <p class="mono-label">Kanıt</p>
          ${mediaGalleryHtml(ans.media, { questionId: q.id })}
          ${ans.evidence.map((p) => `<p class="evidence">${esc(p)}</p>`).join('')}
        </div>
        ${plate ? plateCardHtml(plate) : ''}
        ${isLast && remaining > 0 ? `<p class="reveal__finish"><button type="button" class="linkbtn" data-finish>Kalan ${remaining} soruyu boş say ve sınavı bitir</button></p>` : ''}
      </section>`;
  }

  let nextLabel = 'Sonraki soru';
  let nextIcon = icon('arrowRight');
  if (lockedResp) {
    if (isLast) {
      if (remaining === 0) nextLabel = 'Sonuçları Gör';
      else nextLabel = `Kalan ${remaining} soruya git`;
    }
  }

  const actionBar = lockedResp
    ? `<nav class="exam__actions" aria-label="Soru gezinme">
        <button type="button" class="btn btn--ghost" data-prev ${prevDisabled ? 'disabled' : ''}>${icon('arrowLeft')} Önceki soru</button>
        <button type="button" class="btn btn--primary" data-next>${nextLabel} ${nextIcon}</button>
      </nav>`
    : `<nav class="exam__actions" aria-label="Soru eylemleri">
        <button type="button" class="btn btn--ghost" data-prev ${prevDisabled ? 'disabled' : ''}>${icon('arrowLeft')} Önceki soru</button>
        <button type="button" class="btn btn--primary" data-lock ${draftChoice === null ? 'disabled' : ''}>${icon('lock')} Cevabı kilitle</button>
      </nav>`;

  const preActions = lockedResp ? '' : `
    <div class="qactions">
      <p class="qactions__note">Bir seçenek işaretle, sonra “Cevabı kilitle”ye bas. Kilitleyince cevabını değiştiremezsin.</p>
      <button type="button" class="linkbtn" data-skip>Bu soruyu boş bırak ve geç</button>
    </div>`;

  dom.main.innerHTML = `
    <div class="page page--exam">
      <section class="exam" aria-labelledby="q-title">
        <div class="exam__progress" aria-hidden="true"><span style="width:${(s.index / total) * 100}%"></span></div>
        <div class="exam__strip">
          <div class="wrap exam__strip-inner">
            <div class="exam__tier">
              <span class="mono-label">Seviye ${tier.id} / ${exam.tiers.length}</span>
              <span class="exam__tier-name">${esc(tier.shortName || tier.name)}</span>
            </div>
            <div class="exam__hud" aria-label="Sınav durumu">
              <span class="hud hud--count"><strong>Soru ${pad2(s.index)}</strong><span class="hud__muted"> / ${total}</span></span>
              <span class="hud hud--answered">${count} cevaplandı</span>
            </div>
          </div>
        </div>
        <div class="wrap">
          <article class="exam__card card" id="question-card">
            <header class="qhead">
              <div class="qhead__left">
                <span class="qhead__num">Soru ${pad2(q.id)}</span>
                <span class="qhead__dot" aria-hidden="true">·</span>
                <span class="qhead__meta">${lockedResp ? 'Cevaplandı' : 'Tek doğru cevap'}</span>
              </div>
              ${verdictChip}
            </header>
            ${qleadHtml(q)}
            <h1 class="qtext" id="q-title" tabindex="-1" ${q.lead ? 'aria-describedby="q-lead"' : ''}>${esc(q.prompt)}</h1>
            ${partsHtml(q)}
            <div class="options" role="radiogroup" aria-labelledby="q-title">
              ${order.map((orig, pos) => optionHtml(q, q.options[orig], orig, pos, lockedResp, ans)).join('')}
            </div>
            ${preActions}
            ${revealHtml}
            ${actionBar}
          </article>
        </div>
      </section>
    </div>`;
  document.title = `Soru ${pad2(s.index)} / ${total} · ${exam.meta.title}`;
}

function selectOption(optionId) {
  const s = store.get();
  const q = exam.questions[s.index - 1];
  if (s.finishedAt || s.responses[q.id] || submitting) return;
  draftChoice = optionId;
  document.querySelectorAll('.option').forEach((label) => {
    const input = label.querySelector('.option__input');
    label.classList.toggle('is-selected', !!input && input.value === optionId);
  });
  const lock = document.querySelector('[data-lock]');
  if (lock) lock.disabled = false;
}

function scrollToVerdict() {
  window.requestAnimationFrame(() => {
    const el = document.getElementById('verdict-title');
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'center' });
  });
}

async function submitCurrent(selectedId) {
  if (submitting) return;
  const s = store.get();
  const id = s.index;
  if (s.finishedAt || s.responses[id]) return;
  submitting = true;
  document.querySelectorAll('#main .option__input').forEach((input) => { input.disabled = true; });
  const lock = document.querySelector('[data-lock]');
  if (lock) lock.disabled = true;

  try {
    key = await loadKey();
  } catch {
    submitting = false;
    showToast('Cevap anahtarı yüklenemedi. Bağlantını kontrol edip tekrar dene.');
    renderExam();
    return;
  }
  const current = store.get();
  // A reset while the key was loading changes the seed; ignore that stale submit.
  if (current.seed !== s.seed || current.finishedAt || current.responses[id]) {
    submitting = false;
    return;
  }
  store.submit(id, selectedId);
  draftChoice = null;
  submitting = false;
  // If the player navigated away while the key loaded, land them on the current view
  // rather than re-rendering a different question under them.
  if (currentRoute() === 'exam' && store.get().index === id) {
    renderExam();
    scrollToVerdict();
  } else {
    renderRoute();
  }
}

function goQuestion(id) {
  draftChoice = null;
  store.goTo(id);
  renderExam();
  window.scrollTo({ top: 0, behavior: 'auto' });
  document.getElementById('q-title')?.focus({ preventScroll: true });
}

function prevStep() {
  const s = store.get();
  if (s.index > 1) goQuestion(s.index - 1);
}

function nextStep() {
  const s = store.get();
  const total = exam.questions.length;
  if (s.index < total) {
    goQuestion(s.index + 1);
    return;
  }
  const unanswered = nextUnanswered(s, total, 0);
  if (unanswered === null) actuallyFinish();
  else goQuestion(unanswered);
}

function requestFinish() {
  const s = store.get();
  const remaining = exam.questions.length - submittedCount(s);
  if (remaining > 0) openConfirm('finish');
  else actuallyFinish();
}

function actuallyFinish() {
  draftChoice = null;
  store.finish();
  if (location.hash === '#/sonuc') renderRoute();
  else location.hash = '#/sonuc';
}

/* ------------------------------- dialogs ------------------------------ */

function openMap() {
  const s = store.get();
  const total = exam.questions.length;
  const count = submittedCount(s);
  const allDone = count >= total;
  const score = key ? scoreOf(s, key) : 0;

  dom.map.innerHTML = `
    <div class="modal__card modal__card--wide map">
      <button type="button" class="modal__close" data-map-close aria-label="Kapat">${icon('x')}</button>
      <p class="eyebrow">Soru haritası</p>
      <h2 class="modal__title" id="map-title">Sorular</h2>
      <p class="modal__text">Bir soruya gitmek için numarasına bas. Cevaplanan soruların cevabı kilitlidir; kalan soruları istediğin sırayla çözebilirsin.</p>
      <div class="map-summary" aria-label="Sınav özeti">
        <div class="map-summary__item"><strong>${count} / ${total}</strong><span>cevaplandı</span></div>
        <div class="map-summary__item"><strong>${score}</strong><span>doğru</span></div>
        <div class="map-summary__item"><strong data-map-time>${formatDuration(elapsedMs(s))}</strong><span>geçen süre</span></div>
      </div>
      <div class="map-legend" aria-hidden="true">
        <span class="map-legend__item"><i class="map-dot is-unanswered"></i> Cevaplanmadı</span>
        <span class="map-legend__item"><i class="map-dot is-correct"></i> Doğru</span>
        <span class="map-legend__item"><i class="map-dot is-wrong"></i> Yanlış</span>
        <span class="map-legend__item"><i class="map-dot is-blank"></i> Boş</span>
        <span class="map-legend__item"><i class="map-ring"></i> Şu anki soru</span>
      </div>
      <div class="map-grid">
        ${exam.tiers.map((t) => {
          const qs = exam.questions.filter((q) => q.tier === t.id);
          return `<div class="map-tier">
            <p class="mono-label map-tier__label">Seviye ${t.id} · ${esc(t.shortName || t.name)}</p>
            <div class="map-cells">
              ${qs.map((q) => {
                const kind = s.responses[q.id] && key ? resultKind(s, key, q.id) : 'unanswered';
                const isCurrent = q.id === s.index;
                const statusText = kind === 'correct' ? 'doğru' : kind === 'wrong' ? 'yanlış' : kind === 'blank' ? 'boş' : 'cevaplanmadı';
                return `<button type="button" class="map-cell is-${kind}${isCurrent ? ' is-current' : ''}" data-map-go="${q.id}" aria-label="Soru ${q.id}, ${statusText}${isCurrent ? ', şu anki soru' : ''}" ${isCurrent ? 'aria-current="true"' : ''}>${q.id}</button>`;
              }).join('')}
            </div>
          </div>`;
        }).join('')}
      </div>
      <div class="modal__actions map__actions">
        <button type="button" class="btn btn--quiet map__reset" data-map-reset>${icon('reset')} Sınavı sıfırla</button>
        <div class="map__actions-right">
          <button type="button" class="btn btn--ghost" data-map-close>Kapat</button>
          ${!allDone ? `<button type="button" class="btn btn--ghost" data-map-finish>Sınavı şimdi bitir</button>` : ''}
          ${allDone ? `<button type="button" class="btn btn--primary" data-map-results>Sonuçları Gör ${icon('arrowRight')}</button>` : ''}
        </div>
      </div>
    </div>`;
  dom.map.showModal();
}

function confirmCopy(mode) {
  const s = store.get();
  if (mode === 'skip') {
    const q = exam.questions[s.index - 1];
    return {
      eyebrow: 'Boş cevap',
      title: 'Bu soru boş kalsın mı?',
      text: `Soru ${pad2(q.id)} boş sayılacak ve 0 puan alacak. Boş bıraktığın soruyu sonradan cevaplayamazsın.`,
      cancel: 'Vazgeç',
      confirm: 'Evet, boş bırak',
    };
  }
  if (mode === 'finish') {
    const remaining = exam.questions.length - submittedCount(s);
    return {
      eyebrow: 'Sınavı bitir',
      title: 'Sınav şimdi bitsin mi?',
      text: `${remaining} soru boş kalacak ve 0 puan sayılacak. Sınavı bitirdikten sonra bu soruları cevaplayamazsın.`,
      cancel: 'Vazgeç',
      confirm: 'Evet, sınavı bitir',
    };
  }
  return {
    eyebrow: 'Sıfırlama',
    title: 'Sınav baştan başlasın mı?',
    text: 'Tüm cevapların, puanın ve süren silinecek. Rehber Atlası yeniden kilitlenecek; sorular ve seçenekler yeni bir sırayla gelecek.',
    cancel: 'Vazgeç',
    confirm: 'Evet, sıfırla',
  };
}

function openConfirm(mode = 'reset') {
  confirmMode = mode;
  const c = confirmCopy(mode);
  dom.confirm.innerHTML = `
    <div class="modal__card modal__card--sm">
      <p class="eyebrow">${esc(c.eyebrow)}</p>
      <h2 class="modal__title" id="confirm-title">${esc(c.title)}</h2>
      <p class="modal__text">${esc(c.text)}</p>
      <div class="modal__actions">
        <button type="button" class="btn btn--ghost" data-confirm-no>${esc(c.cancel)}</button>
        <button type="button" class="btn ${mode === 'reset' ? 'btn--danger' : 'btn--primary'}" data-confirm-yes>${esc(c.confirm)}</button>
      </div>
    </div>`;
  dom.confirm.showModal();
}

/* ------------------------------- results ------------------------------ */

function reviewItemHtml(q, s, kind) {
  const ans = key.answers[String(q.id)];
  const resp = s.responses[q.id];
  const order = optionOrder(s.seed, q.id, q.options.length);
  const correctIndex = q.options.findIndex((o) => o.id === ans.correctId);
  const correctPos = order.indexOf(correctIndex);
  const pickedIndex = resp && resp.selectedId ? q.options.findIndex((o) => o.id === resp.selectedId) : -1;
  const pickedPos = pickedIndex >= 0 ? order.indexOf(pickedIndex) : -1;
  const tier = exam.tiers[q.tier - 1];
  const plate = ans.plate ? key.plates.find((p) => p.id === ans.plate) : null;
  const label = kind === 'correct' ? 'Doğru · +1' : kind === 'wrong' ? 'Yanlış · 0' : 'Boş · 0';
  const badgeIcon = kind === 'correct' ? 'check' : kind === 'wrong' ? 'x' : 'minus';
  const pickedHtml = pickedIndex >= 0
    ? `<p class="ritem__picked ritem__picked--${kind}"><span class="ritem__letter">${LETTERS[pickedPos]}</span><span class="ritem__picked-text">${optionCellsHtml(q, q.options[pickedIndex])}</span></p>`
    : '<p class="ritem__picked ritem__picked--blank">Bu soruyu boş bıraktın.</p>';
  return `<details class="ritem ritem--${kind}" data-kind="${kind}" data-tier="${q.tier}" id="review-q-${q.id}">
    <summary class="ritem__summary">
      <span class="ritem__no">${pad2(q.id)}</span>
      <span class="ritem__q">${esc(q.prompt)}</span>
      <span class="ritem__badge ritem__badge--${kind}">${icon(badgeIcon)} ${label}</span>
    </summary>
    <div class="ritem__body">
      <div class="ritem__question">
        ${q.lead ? `<p class="ritem__lead">${esc(q.lead)}</p>` : ''}
        <p class="ritem__prompt">${esc(q.prompt)}</p>
        ${partsHtml(q)}
      </div>
      <div class="ritem__grid">
        <div class="ritem__col">
          <p class="mono-label">Senin cevabın</p>
          ${pickedHtml}
        </div>
        <div class="ritem__col">
          <p class="mono-label">Doğru cevap</p>
          <div class="ritem__answer">
            <span class="ritem__letter ritem__letter--ok">${LETTERS[correctPos]}</span>
            <div class="ritem__ans-text">${optionCellsHtml(q, q.options[correctIndex])}</div>
          </div>
        </div>
      </div>
      <div class="ritem__evidence">
        <p class="mono-label">Kanıt · Seviye ${tier.id} · ${esc(tier.shortName || tier.name)}</p>
        ${mediaGalleryHtml(ans.media, { questionId: q.id })}
        ${ans.evidence.map((p) => `<p>${esc(p)}</p>`).join('')}
      </div>
      ${plate ? `<button type="button" class="ritem__plate" data-atlas-card="${esc(plate.id)}">${icon('image')}<span>Rehber Paftası ${esc(plate.no)} · ${esc(plate.title)} — aç</span></button>` : ''}
    </div>
  </details>`;
}

function renderResults() {
  const s = store.get();
  const total = exam.questions.length;
  const score = scoreOf(s, key);
  const rank = rankFor(score, exam.ranks);
  const breakdown = tierBreakdown(s, key, exam);
  // In a finished attempt every question without a correct/wrong answer counts as blank,
  // including questions left unanswered by "Sınavı şimdi bitir".
  const kinds = Object.fromEntries(exam.questions.map((q) => {
    const kind = resultKind(s, key, q.id);
    return [q.id, kind === 'unanswered' ? 'blank' : kind];
  }));
  const counts = { correct: 0, wrong: 0, blank: 0 };
  Object.values(kinds).forEach((k) => { if (k in counts) counts[k] += 1; });
  const dateLabel = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(s.finishedAt));
  const pct = (score / total) * 100;
  reviewFilter = { kind: 'all', tier: 'all' };

  const primaryReviewKind = counts.wrong > 0 ? 'wrong' : counts.blank > 0 ? 'blank' : 'all';
  const primaryReviewLabel = counts.wrong > 0
    ? `Yanlışları incele (${counts.wrong})`
    : counts.blank > 0
      ? `Boşları incele (${counts.blank})`
      : 'Cevapları incele';

  dom.main.innerHTML = `
    <div class="page page--results">
      <section class="results wrap" aria-labelledby="result-title">
        <p class="eyebrow">Sınav tamamlandı · ${esc(dateLabel)}</p>
        <div class="result-card card">
          <div class="result-card__score" aria-label="${score} / ${total} doğru">
            <span class="result-card__num">${score}</span>
            <span class="result-card__den">/ ${total}</span>
          </div>
          <div class="result-card__rank">
            <p class="mono-label">${esc(rank.level)} · ${rank.min}–${rank.max} arası</p>
            <h1 class="result-card__title" id="result-title">${esc(rank.title)}</h1>
            <p class="result-card__profile">${esc(rank.profile)}</p>
          </div>
        </div>

        <div class="scale" role="img" aria-label="Puan skalası: ${score} / ${total}. ${exam.ranks.map((r) => `${r.min}–${r.max} ${r.title}`).join('; ')}.">
          <div class="scale__bar">
            ${exam.ranks.map((r) => `<span class="scale__seg${r === rank ? ' is-active' : ''}" style="flex:${r.max - r.min + 1}"></span>`).join('')}
            <span class="scale__marker" style="left:${pct}%"><span class="scale__pill">${score}</span></span>
          </div>
          <div class="scale__ticks" aria-hidden="true">
            ${exam.ranks.map((r) => `<span style="left:${(r.min / total) * 100}%">${r.min}</span>`).join('')}
            <span class="scale__tick-end" style="left:100%">${total}</span>
          </div>
        </div>

        <div class="result-stats">
          <div class="rstat"><span class="rstat__v">${counts.correct}</span><span class="rstat__l">Doğru</span></div>
          <div class="rstat"><span class="rstat__v">${counts.wrong}</span><span class="rstat__l">Yanlış</span></div>
          <div class="rstat"><span class="rstat__v">${counts.blank}</span><span class="rstat__l">Boş</span></div>
          <div class="rstat"><span class="rstat__v">${formatDuration(elapsedMs(s))}</span><span class="rstat__l">Süre</span></div>
        </div>

        <div class="results__actions">
          <button type="button" class="btn btn--primary" data-filter-jump="${primaryReviewKind}">${esc(primaryReviewLabel)} ${icon('arrowRight')}</button>
          <button type="button" class="btn btn--ghost" data-share>${icon('share')} Sonucu Paylaş</button>
          <button type="button" class="btn btn--ghost" data-reset>${icon('reset')} Yeniden Başla</button>
        </div>

        <section class="breakdown card" aria-labelledby="breakdown-title">
          <h2 class="breakdown__title" id="breakdown-title">Seviye kırılımı</h2>
          <p class="breakdown__hint">Bir seviyeye basıp o seviyedeki soruların cevaplarını inceleyebilirsin.</p>
          ${breakdown.map((b) => `
            <button type="button" class="brow brow--button" data-tier-review="${b.tier.id}" aria-label="Seviye ${b.tier.id}, ${esc(b.tier.shortName || b.tier.name)}: ${b.correct} doğru, ${b.total} soru. Cevapları incele.">
              <span class="brow__head">
                <span class="brow__name"><b>Seviye ${b.tier.id}</b> ${esc(b.tier.shortName || b.tier.name)}</span>
                <span class="brow__val">${b.correct}/${b.total} ${icon('arrowRight')}</span>
              </span>
              <span class="brow__track" aria-hidden="true"><span style="width:${(b.correct / b.total) * 100}%"></span></span>
            </button>`).join('')}
        </section>
      </section>

      <section class="section atlas-results" aria-labelledby="atlas-res-title">
        <div class="wrap">
          <header class="section__head section__head--row">
            <div>
              <p class="eyebrow">Atlas açıldı</p>
              <h2 class="section__title" id="atlas-res-title">Rehber Atlası</h2>
            </div>
            <p class="section__lead">Sınav bitti; üç görsel paftanın kilidi açıldı. Büyütmek için bir paftaya bas.</p>
          </header>
          <div class="atlas-cards">
            ${key.plates.map((p) => `
              <button type="button" class="atlas-card" data-atlas-card="${esc(p.id)}">
                <span class="atlas-card__img"><img src="${esc(p.file)}" alt="${esc(p.alt)}" loading="lazy" width="${p.width}" height="${p.height}"></span>
                <span class="atlas-card__body">
                  <span class="mono-label">Pafta ${esc(p.no)} · ${esc(p.kind)}</span>
                  <span class="atlas-card__title">${esc(p.title)}</span>
                  <span class="atlas-card__desc">${esc(p.description)}</span>
                  <span class="atlas-card__cta">Paftayı büyüt ${icon('arrowRight')}</span>
                </span>
              </button>`).join('')}
          </div>
        </div>
      </section>

      <section class="section review" id="dokum" aria-labelledby="review-title">
        <div class="wrap">
          <div class="review__head">
            <div>
              <p class="eyebrow">Cevap dökümü</p>
              <h2 class="section__title" id="review-title">50 sorunun tamamı</h2>
            </div>
            <button type="button" class="btn btn--ghost btn--sm" data-toggle-all>Hepsini Aç</button>
          </div>
          <div class="review__tools">
            <div class="filters" role="group" aria-label="Cevapları duruma göre filtrele">
              <button type="button" class="filter is-active" data-filter="all" aria-pressed="true">Tümü <span>${total}</span></button>
              <button type="button" class="filter" data-filter="correct" aria-pressed="false">Doğru <span>${counts.correct}</span></button>
              <button type="button" class="filter" data-filter="wrong" aria-pressed="false">Yanlış <span>${counts.wrong}</span></button>
              <button type="button" class="filter" data-filter="blank" aria-pressed="false">Boş <span>${counts.blank}</span></button>
            </div>
            <label class="tier-filter" for="review-tier">
              <span>Seviye</span>
              <select id="review-tier" data-tier-filter>
                <option value="all">Tümü</option>
                ${exam.tiers.map((t) => `<option value="${t.id}">${t.id} · ${esc(t.shortName || t.name)}</option>`).join('')}
              </select>
            </label>
          </div>
          <p class="review__empty" data-review-empty hidden>Bu filtrede gösterilecek soru yok.</p>
          <div class="review__list">
            ${exam.questions.map((q) => reviewItemHtml(q, s, kinds[q.id])).join('')}
          </div>
        </div>
      </section>
    </div>`;
  document.title = `${score}/${total} · ${rank.title} · ${exam.meta.title}`;
}

/* --------------------------- review controls -------------------------- */

function syncToggleLabel() {
  const btn = document.querySelector('[data-toggle-all]');
  if (!btn) return;
  const items = Array.from(document.querySelectorAll('.ritem')).filter((i) => !i.hidden);
  const allOpen = items.length > 0 && items.every((i) => i.open);
  btn.textContent = allOpen ? 'Hepsini Kapat' : 'Hepsini Aç';
  btn.disabled = items.length === 0;
}

function applyReviewFilters(kind = reviewFilter.kind, tier = reviewFilter.tier) {
  reviewFilter = { kind, tier: String(tier) };
  document.querySelectorAll('.filter').forEach((b) => {
    const on = b.dataset.filter === kind;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  const tierSelect = document.querySelector('[data-tier-filter]');
  if (tierSelect) tierSelect.value = reviewFilter.tier;
  let visible = 0;
  document.querySelectorAll('.ritem').forEach((item) => {
    const on = (kind === 'all' || item.dataset.kind === kind)
      && (reviewFilter.tier === 'all' || item.dataset.tier === reviewFilter.tier);
    item.hidden = !on;
    if (!on) item.open = false;
    if (on) visible += 1;
  });
  const empty = document.querySelector('[data-review-empty]');
  if (empty) empty.hidden = visible > 0;
  syncToggleLabel();
}

function jumpToReview(kind = 'all', tier = 'all') {
  if (!document.querySelector('.review')) return;
  applyReviewFilters(kind, tier);
  scrollToSection('dokum');
}

function toggleAllDetails() {
  const items = Array.from(document.querySelectorAll('.ritem')).filter((i) => !i.hidden);
  const anyClosed = items.some((i) => !i.open);
  items.forEach((i) => { i.open = anyClosed; });
  syncToggleLabel();
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    /* fall through to legacy path */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

async function shareResult() {
  const s = store.get();
  if (!s.finishedAt || !key || !exam) return;
  const total = exam.questions.length;
  const score = scoreOf(s, key);
  const rank = rankFor(score, exam.ranks);
  const url = location.origin + location.pathname;
  const text = `Adını Feriha Koydum Derin Trivia’da ${total} soruda ${score} doğru yaptım: “${rank.title}” (${rank.level}). Sen kaç yaparsın?`;
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Adını Feriha Koydum · Derin Trivia', text, url });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  const ok = await copyText(`${text} ${url}`);
  showToast(ok ? 'Sonuç panoya kopyalandı.' : 'Kopyalanamadı; adres çubuğundaki bağlantıyı paylaşabilirsin.');
}

/* ------------------------------- routing ------------------------------ */

async function renderRoute() {
  const seq = ++routeSeq;
  let route = currentRoute();
  const s = store.get();

  if (route === 'exam' && s.finishedAt) {
    replaceHash('#/sonuc');
    route = 'results';
  }
  if (route === 'results' && !s.finishedAt) {
    route = s.startedAt ? 'exam' : 'landing';
    replaceHash(route === 'exam' ? '#/sinav' : '#/');
  }

  if (route === 'exam') {
    // Returning to an in-progress exam: restore the key only if some answers were already revealed.
    if (submittedCount(s) > 0 && !key) {
      dom.main.innerHTML = bootLoaderHtml('Cevaplar hazırlanıyor…');
      try {
        key = await loadKey();
      } catch {
        if (seq === routeSeq) renderFatal('Cevaplar yüklenemedi. Bağlantını kontrol edip yeniden dene.');
        return;
      }
      if (seq !== routeSeq) return;
    }
    store.start();
    renderTopbar('exam');
    renderExam();
    return;
  }

  if (route === 'results') {
    if (!key) {
      dom.main.innerHTML = bootLoaderHtml('Sonuçlar hazırlanıyor…');
      try {
        key = await loadKey();
      } catch {
        if (seq === routeSeq) renderFatal('Sonuçlar yüklenemedi. Bağlantını kontrol edip yeniden dene.');
        return;
      }
      if (seq !== routeSeq) return;
    }
    renderTopbar('results');
    renderResults();
    return;
  }

  renderTopbar('landing');
  renderLanding();
}

function tickTimer() {
  if (currentRoute() !== 'exam') return;
  // The exam header no longer shows a live clock; the map dialog reads elapsed time on open.
  if (dom.map && dom.map.open) {
    const el = dom.map.querySelector('[data-map-time]');
    if (el) el.textContent = formatDuration(elapsedMs(store.get()));
  }
}

/* ------------------------------- events ------------------------------- */

function bindEvents() {
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-scroll],[data-start],[data-go-results],[data-open-atlas],[data-atlas-card],[data-open-map],[data-reset],[data-lock],[data-skip],[data-next],[data-prev],[data-finish],[data-share],[data-toggle-all],[data-filter],[data-filter-jump],[data-tier-review],[data-retry]');
    if (!el) return;
    if (el.matches('[data-scroll]')) { scrollToSection(el.dataset.scroll); return; }
    if (el.matches('[data-start]')) { navigate('#/sinav'); return; }
    if (el.matches('[data-go-results]')) { navigate('#/sonuc'); return; }
    if (el.matches('[data-open-atlas]')) { atlas.open(); return; }
    if (el.matches('[data-atlas-card]')) { atlas.open(el.dataset.atlasCard); return; }
    if (el.matches('[data-open-map]')) { openMap(); return; }
    if (el.matches('[data-reset]')) { openConfirm('reset'); return; }
    if (el.matches('[data-lock]')) {
      if (draftChoice !== null && !el.disabled) submitCurrent(draftChoice);
      return;
    }
    if (el.matches('[data-skip]')) { openConfirm('skip'); return; }
    if (el.matches('[data-next]')) { nextStep(); return; }
    if (el.matches('[data-prev]')) { prevStep(); return; }
    if (el.matches('[data-finish]')) { requestFinish(); return; }
    if (el.matches('[data-share]')) { shareResult(); return; }
    if (el.matches('[data-toggle-all]')) { toggleAllDetails(); return; }
    if (el.matches('[data-filter]')) { applyReviewFilters(el.dataset.filter, reviewFilter.tier); return; }
    if (el.matches('[data-filter-jump]')) { jumpToReview(el.dataset.filterJump, 'all'); return; }
    if (el.matches('[data-tier-review]')) { jumpToReview('all', el.dataset.tierReview); return; }
    if (el.matches('[data-retry]')) { window.location.reload(); }
  });

  dom.main.addEventListener('change', (e) => {
    const input = e.target.closest('input[name="answer"]');
    if (input) selectOption(input.value);
    const tierSelect = e.target.closest('[data-tier-filter]');
    if (tierSelect) applyReviewFilters(reviewFilter.kind, tierSelect.value);
  });

  // <details> toggle events do not bubble, so listen in the capture phase.
  dom.main.addEventListener('toggle', (e) => {
    if (e.target?.classList?.contains('ritem')) syncToggleLabel();
  }, true);

  window.addEventListener('hashchange', () => {
    const h = location.hash;
    if (h && h !== '#/' && !ROUTES.has(h)) return;
    renderRoute();
    window.scrollTo({ top: 0, behavior: 'auto' });
  });

  dom.map.addEventListener('click', (e) => {
    if (e.target === dom.map) { dom.map.close(); return; }
    if (e.target.closest('[data-map-close]')) { dom.map.close(); return; }
    const cell = e.target.closest('[data-map-go]');
    if (cell) {
      dom.map.close();
      goQuestion(Number(cell.dataset.mapGo));
      return;
    }
    if (e.target.closest('[data-map-finish]')) {
      dom.map.close();
      requestFinish();
      return;
    }
    if (e.target.closest('[data-map-reset]')) {
      dom.map.close();
      openConfirm('reset');
      return;
    }
    if (e.target.closest('[data-map-results]')) {
      dom.map.close();
      actuallyFinish();
    }
  });

  dom.confirm.addEventListener('click', (e) => {
    if (e.target === dom.confirm) { dom.confirm.close(); return; }
    if (e.target.closest('[data-confirm-no]')) { dom.confirm.close(); return; }
    if (e.target.closest('[data-confirm-yes]')) {
      dom.confirm.close();
      if (confirmMode === 'skip') {
        submitCurrent(null);
      } else if (confirmMode === 'finish') {
        actuallyFinish();
      } else {
        atlas.close();
        store.reset();
        draftChoice = null;
        if (location.hash === '#/' || location.hash === '') renderRoute();
        else location.hash = '#/';
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    }
  });

  // Brands: if already home, avoid a redundant hash round-trip.
  document.querySelector('.brand')?.addEventListener('click', (e) => {
    if (location.hash === '#/' || location.hash === '') {
      e.preventDefault();
      if (currentRoute() === 'landing') window.scrollTo({ top: 0, behavior: prefersReduced() ? 'auto' : 'smooth' });
    }
  });
}

/* --------------------------------- boot ------------------------------- */

function handleAtlasUnlock() {
  const route = currentRoute();
  if (route === 'landing') {
    renderTopbar('landing');
    renderLanding();
  } else if (route === 'exam') {
    renderTopbar('exam');
  } else if (route === 'results') {
    renderTopbar('results');
  }
}

async function boot() {
  try {
    exam = await loadExam();
  } catch {
    renderFatal('Sınav dosyası yüklenemedi. Bağlantını kontrol edip yeniden dene.');
    return;
  }
  atlas = createAtlas({ dialog: dom.atlas, store, onUnlock: handleAtlasUnlock });
  evidence = createEvidence({
    dialog: dom.evidence,
    getMedia: (id) => key?.answers?.[String(id)]?.media || [],
  });
  bindEvents();
  renderRoute();
  window.setInterval(tickTimer, 1000);
  if (pendingLegacyNotice) {
    showToast('Sınav güncellendi. Önceki denemen yeni sürüme aktarılamadığı için sıfırlandı; baştan başlayabilirsin.', 9000);
  }
}

boot();
