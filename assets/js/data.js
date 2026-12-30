// Lazy data loading.
// exam.json (questions + options) loads at boot. key.json (correct answers, evidence, atlas)
// is fetched only when the player reveals an answer, opens the atlas, or finishes the exam.

const cache = new Map();

// Drop memoised payloads so the next load fetches fresh JSON (used between test app boots).
export function resetDataCache() {
  cache.clear();
}

async function fetchJson(path) {
  const res = await fetch(path, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${path} → HTTP ${res.status}`);
  return res.json();
}

function lazy(name, path) {
  return () => {
    if (!cache.has(name)) {
      const promise = fetchJson(path).catch((err) => {
        cache.delete(name);
        throw err;
      });
      cache.set(name, promise);
    }
    return cache.get(name);
  };
}

export const loadExam = lazy('exam', 'data/exam.json');
export const loadKey = lazy('key', 'data/key.json');
