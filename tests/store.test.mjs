import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createStore, emptyState, normalizeState, STORAGE_KEY, LEGACY_STORAGE_KEY, SCHEMA_VERSION,
  scoreOf, resultKind, nextUnanswered, rankFor, tierBreakdown, elapsedMs,
  formatDuration, optionOrder, submittedCount, hasLegacyAttempt, clearLegacyAttempt,
} from '../assets/js/store.js';

function fakeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    dump: () => map,
  };
}

const KEY = {
  answers: {
    1: { correctId: 'a' }, 2: { correctId: 'b' }, 3: { correctId: 'c' },
  },
};
const EXAM = {
  tiers: [
    { id: 1, name: 'A' }, { id: 2, name: 'B' },
  ],
  questions: [
    { id: 1, tier: 1 }, { id: 2, tier: 1 }, { id: 3, tier: 2 },
  ],
};

test('new store starts empty and does not touch storage until a mutation', () => {
  const storage = fakeStorage();
  const store = createStore({ storage, total: 3, now: () => 1000 });
  assert.equal(store.get().version, SCHEMA_VERSION);
  assert.equal(store.get().startedAt, null);
  assert.equal(storage.dump().size, 0);
});

test('start, submit, finish and reset round-trip through storage', () => {
  const storage = fakeStorage();
  let clock = 5000;
  const store = createStore({ storage, total: 3, now: () => clock });

  store.start();
  assert.equal(store.get().startedAt, 5000);
  assert.ok(storage.getItem(STORAGE_KEY));

  store.submit(1, 'a');
  store.submit(2, null);
  assert.equal(submittedCount(store.get()), 2);
  assert.equal(scoreOf(store.get(), KEY), 1);
  assert.equal(resultKind(store.get(), KEY, 1), 'correct');
  assert.equal(resultKind(store.get(), KEY, 2), 'blank');
  assert.equal(resultKind(store.get(), KEY, 3), 'unanswered');

  // Responses are locked: a second submit for the same question is ignored.
  store.submit(1, 'd');
  assert.equal(store.get().responses[1].selectedId, 'a');

  clock = 9500;
  store.finish();
  assert.equal(store.get().finishedAt, 9500);
  assert.equal(store.get().atlasUnlocked, true);
  assert.equal(elapsedMs(store.get(), 99999), 4500);
  assert.equal(formatDuration(elapsedMs(store.get())), '00:04');

  // Finished responses cannot change; going to results and finishing again is a no-op.
  store.submit(3, 'c');
  assert.equal(store.get().responses[3], undefined);
  store.finish();
  assert.equal(store.get().finishedAt, 9500);

  // Reload from storage restores everything.
  const restored = createStore({ storage, total: 3, now: () => 20000 });
  assert.equal(restored.get().finishedAt, 9500);
  assert.equal(restored.get().responses[1].selectedId, 'a');
  assert.equal(restored.get().atlasUnlocked, true);

  // Reset clears progress and issues a fresh attempt seed.
  const oldSeed = store.get().seed;
  restored.reset();
  assert.equal(restored.get().startedAt, null);
  assert.equal(submittedCount(restored.get()), 0);
  assert.equal(restored.get().atlasUnlocked, false);
  assert.equal(typeof restored.get().seed, 'number');
  // Seeded with crypto randomness; a collision across two resets is astronomically unlikely.
  assert.notEqual(restored.get().seed, oldSeed);
});

test('corrupted or old storage falls back to a clean state', () => {
  const storage = fakeStorage();
  storage.setItem(STORAGE_KEY, '{not json');
  assert.equal(createStore({ storage, total: 5 }).get().startedAt, null);

  storage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, startedAt: 1, index: 4, responses: { 1: { selected: 0 } } }));
  const fromV2 = createStore({ storage, total: 5 }).get();
  assert.equal(fromV2.version, SCHEMA_VERSION);
  assert.equal(fromV2.startedAt, null);
  assert.deepEqual(fromV2.responses, {});

  storage.setItem(STORAGE_KEY, JSON.stringify({
    version: SCHEMA_VERSION, seed: 7, index: 2, startedAt: 10, finishedAt: null, atlasUnlocked: 'yes',
    responses: {
      1: { selectedId: 'z' },
      2: { selectedId: 'b' },
      3: { selectedId: null },
      4: { selectedId: 'not valid!' },
      99: { selectedId: 'a' },
      foo: { selectedId: 'a' },
    },
  }));
  const s = normalizeState(JSON.parse(storage.getItem(STORAGE_KEY)), 50);
  assert.equal(s.index, 2);
  assert.equal(s.atlasUnlocked, false);
  assert.equal(s.responses[1].selectedId, null); // unknown option id is corrupt, not a wrong answer
  assert.equal(s.responses[2].selectedId, 'b');
  assert.equal(s.responses[3].selectedId, null); // deliberate blank is preserved
  assert.equal(s.responses[4].selectedId, null); // malformed id also becomes a blank
  assert.equal(s.responses[99], undefined);
  assert.equal(s.responses.foo, undefined);
});

test('legacy v2 attempts are detected and cleared explicitly', () => {
  const storage = fakeStorage();
  assert.equal(hasLegacyAttempt(storage), false);

  storage.setItem(LEGACY_STORAGE_KEY, '{broken');
  assert.equal(hasLegacyAttempt(storage), false);

  storage.setItem(LEGACY_STORAGE_KEY, JSON.stringify({ version: 2, responses: { 1: { selected: 2 } } }));
  assert.equal(hasLegacyAttempt(storage), true);
  clearLegacyAttempt(storage);
  assert.equal(storage.getItem(LEGACY_STORAGE_KEY), null);
  assert.equal(hasLegacyAttempt(storage), false);
});

test('finish without start is not allowed by selectors', () => {
  const s = emptyState(42);
  assert.equal(elapsedMs(s), 0);
  assert.equal(scoreOf(s, KEY), 0);
  assert.equal(nextUnanswered(s, 50, 0), 1);
  assert.equal(nextUnanswered(s, 50, 50), 1);
});

test('nextUnanswered cycles through gaps and returns null when complete', () => {
  const storage = fakeStorage();
  const store = createStore({ storage, total: 3, now: () => 1 });
  store.start();
  store.submit(2, 'a');
  assert.equal(nextUnanswered(store.get(), 3, 0), 1);
  assert.equal(nextUnanswered(store.get(), 3, 1), 3);
  assert.equal(nextUnanswered(store.get(), 3, 2), 3);
  assert.equal(nextUnanswered(store.get(), 3, 3), 1);
  store.submit(1, 'a');
  store.submit(3, 'a');
  assert.equal(nextUnanswered(store.get(), 3, 0), null);
  assert.equal(nextUnanswered(store.get(), 3, 2), null);
});

test('rankFor maps every score 0..50 to exactly one rank', () => {
  const ranks = [
    { min: 0, max: 9, title: 'a' }, { min: 10, max: 21, title: 'b' },
    { min: 22, max: 34, title: 'c' }, { min: 35, max: 44, title: 'd' },
    { min: 45, max: 50, title: 'e' },
  ];
  const seen = new Set();
  for (let s = 0; s <= 50; s++) seen.add(rankFor(s, ranks).title);
  assert.equal(seen.size, 5);
  assert.equal(rankFor(0, ranks).title, 'a');
  assert.equal(rankFor(9, ranks).title, 'a');
  assert.equal(rankFor(10, ranks).title, 'b');
  assert.equal(rankFor(21, ranks).title, 'b');
  assert.equal(rankFor(22, ranks).title, 'c');
  assert.equal(rankFor(34, ranks).title, 'c');
  assert.equal(rankFor(35, ranks).title, 'd');
  assert.equal(rankFor(44, ranks).title, 'd');
  assert.equal(rankFor(45, ranks).title, 'e');
  assert.equal(rankFor(50, ranks).title, 'e');
});

test('tierBreakdown aggregates correct answers per tier', () => {
  const storage = fakeStorage();
  const store = createStore({ storage, total: 3, now: () => 1 });
  store.start();
  store.submit(1, 'a'); // correct
  store.submit(2, 'a'); // wrong (key is b)
  store.submit(3, 'c'); // correct
  const b = tierBreakdown(store.get(), KEY, EXAM);
  assert.deepEqual(b.map((x) => [x.tier.id, x.correct, x.total]), [[1, 1, 2], [2, 1, 1]]);
});

test('optionOrder is a deterministic permutation for each question and attempt', () => {
  for (const seed of [1, 42, 987654321, 0xffffffff]) {
    for (let id = 1; id <= 50; id++) {
      const a = optionOrder(seed, id, 4);
      const b = optionOrder(seed, id, 4);
      assert.deepEqual(a, b);
      assert.deepEqual([...a].sort(), [0, 1, 2, 3]);
    }
  }
  // Different attempts reshuffle: across ids or seeds the correct option is not pinned.
  const positions = new Set();
  for (let id = 1; id <= 50; id++) positions.add(optionOrder(2026, id, 4)[0]);
  assert.ok(positions.size >= 3);
  const a = optionOrder(1, 7, 4).join('');
  const differs = [2, 3, 4, 5].some((seed) => optionOrder(seed, 7, 4).join('') !== a);
  assert.ok(differs);
});

test('formatDuration handles minutes, hours and rounding', () => {
  assert.equal(formatDuration(0), '00:00');
  assert.equal(formatDuration(999), '00:00');
  assert.equal(formatDuration(61_000), '01:01');
  assert.equal(formatDuration(3_600_000), '1:00:00');
  assert.equal(formatDuration(3_661_000), '1:01:01');
  assert.equal(formatDuration(-50), '00:00');
});
