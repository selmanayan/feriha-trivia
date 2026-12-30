// Persistent quiz state + pure scoring helpers.
// State lives in localStorage and is versioned so schema changes never crash old saves.

export const STORAGE_KEY = 'feriha-trivia-v3';
export const LEGACY_STORAGE_KEY = 'feriha-trivia-v2';
export const SCHEMA_VERSION = 3;

export function randomSeed() {
  if (globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') {
    const a = new Uint32Array(1);
    globalThis.crypto.getRandomValues(a);
    return a[0] || 1;
  }
  return (Math.floor(Math.random() * 0xffffffff) >>> 0) || 1;
}

export function clampInt(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(n)));
}

// The exam schema has exactly four options, identified a–d. Anything else in a
// saved response is treated as corrupt rather than as a wrong answer.
function validOptionId(value) {
  return typeof value === 'string' && /^[a-d]$/.test(value) ? value : null;
}

export function emptyState(seed = randomSeed()) {
  return {
    version: SCHEMA_VERSION,
    seed: seed >>> 0 || 1,
    index: 1,
    responses: {},
    startedAt: null,
    finishedAt: null,
    atlasUnlocked: false,
  };
}

export function normalizeState(raw, total = 50) {
  if (!raw || typeof raw !== 'object' || raw.version !== SCHEMA_VERSION) return null;
  const state = emptyState(Number.isFinite(raw.seed) ? raw.seed >>> 0 : randomSeed());
  state.index = clampInt(raw.index, 1, total, 1);
  state.startedAt = Number.isFinite(raw.startedAt) ? raw.startedAt : null;
  state.finishedAt = Number.isFinite(raw.finishedAt) ? raw.finishedAt : null;
  state.atlasUnlocked = raw.atlasUnlocked === true;
  if (!state.startedAt) state.finishedAt = null;
  if (raw.responses && typeof raw.responses === 'object') {
    for (const [key, r] of Object.entries(raw.responses)) {
      const id = Number(key);
      if (!Number.isInteger(id) || id < 1 || id > total || !r || typeof r !== 'object') continue;
      // A stored null means the question was deliberately submitted blank.
      // An invalid/missing id also degrades to blank so corrupted saves never crash.
      const selectedId = validOptionId(r.selectedId);
      state.responses[id] = { selectedId, submitted: true, at: Number.isFinite(r.at) ? r.at : null };
    }
  }
  return state;
}

// Returns true when an old v2 attempt exists that cannot be read by the v3 store.
// v2 saved option positions; rewriting option text under those positions would
// silently re-score old attempts, so the app resets them with an explicit notice.
export function hasLegacyAttempt(storage) {
  if (!storage) return false;
  try {
    const raw = storage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return !!(parsed && typeof parsed === 'object' && (parsed.startedAt || parsed.finishedAt || Object.keys(parsed.responses || {}).length));
  } catch {
    return false;
  }
}

export function clearLegacyAttempt(storage) {
  if (!storage) return;
  try {
    storage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    /* Storage can be blocked; the old key is simply ignored. */
  }
}

export function createStore({ storage, now = () => Date.now(), total = 50 } = {}) {
  let state = null;
  try {
    const txt = storage && storage.getItem(STORAGE_KEY);
    if (txt) state = normalizeState(JSON.parse(txt), total);
  } catch {
    state = null;
  }
  if (!state) state = emptyState();

  function persist() {
    try {
      if (storage) storage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* Storage can be full or blocked (private mode); the quiz still works in memory. */
    }
  }
  function mutate(fn) {
    const next = fn(state);
    if (next) {
      state = next;
      persist();
    }
    return state;
  }

  return {
    get: () => state,
    start() {
      if (!state.startedAt) mutate((s) => ({ ...s, startedAt: now() }));
      return state;
    },
    submit(id, selectedId) {
      return mutate((s) => {
        if (s.finishedAt || s.responses[id]) return null;
        const pick = selectedId === null || selectedId === undefined ? null : validOptionId(selectedId);
        return {
          ...s,
          responses: { ...s.responses, [id]: { selectedId: pick, submitted: true, at: now() } },
        };
      });
    },
    goTo(id) {
      return mutate((s) => ({ ...s, index: clampInt(id, 1, total, 1) }));
    },
    finish() {
      return mutate((s) => (s.finishedAt ? null : { ...s, finishedAt: now(), atlasUnlocked: true }));
    },
    unlockAtlas() {
      return mutate((s) => (s.atlasUnlocked ? null : { ...s, atlasUnlocked: true }));
    },
    reset() {
      state = emptyState();
      persist();
      return state;
    },
  };
}

/* ----------------------------- selectors ----------------------------- */

export function submittedCount(state) {
  return Object.keys(state.responses).length;
}

export function isCorrect(state, key, id) {
  const r = state.responses[id];
  const k = key && key.answers && key.answers[String(id)];
  return !!(r && k && r.selectedId !== null && r.selectedId === k.correctId);
}

export function resultKind(state, key, id) {
  const r = state.responses[id];
  if (!r) return 'unanswered';
  if (isCorrect(state, key, id)) return 'correct';
  return r.selectedId === null ? 'blank' : 'wrong';
}

export function scoreOf(state, key) {
  if (!key) return 0;
  return Object.keys(state.responses).reduce((n, id) => n + (isCorrect(state, key, Number(id)) ? 1 : 0), 0);
}

// Next unanswered question in cyclic order strictly after `after` (1-based).
// Used for "Kalan sorulara git"; sequential next/previous is handled by index.
export function nextUnanswered(state, total = 50, after = 0) {
  for (let step = 1; step <= total; step++) {
    const id = ((after - 1 + step) % total) + 1;
    if (!state.responses[id]) return id;
  }
  return null;
}

export function rankFor(score, ranks) {
  return ranks.find((r) => score >= r.min && score <= r.max) || ranks[ranks.length - 1];
}

export function tierBreakdown(state, key, exam) {
  return exam.tiers.map((tier) => {
    const questions = exam.questions.filter((q) => q.tier === tier.id);
    const correct = questions.filter((q) => isCorrect(state, key, q.id)).length;
    return { tier, correct, total: questions.length };
  });
}

export function elapsedMs(state, now = Date.now()) {
  if (!state.startedAt) return 0;
  return Math.max(0, (state.finishedAt ?? now) - state.startedAt);
}

export function formatDuration(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const p = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${p(m)}:${p(s)}` : `${p(m)}:${p(s)}`;
}

/* --------------------- deterministic option order -------------------- */

export function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Returns a permutation of [0..n-1] for a question within a given attempt.
// The order is stable across reloads (same seed + id) and reshuffles on every new attempt.
export function optionOrder(seed, id, n = 4) {
  const rng = mulberry32(((seed >>> 0) ^ Math.imul(id, 0x9e3779b1)) >>> 0);
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}
