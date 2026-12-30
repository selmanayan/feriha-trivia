import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { Window } from 'happy-dom';

import { createAtlas } from '../assets/js/atlas.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const KEY_TEXT = readFileSync(join(root, 'data/key.json'), 'utf8');
const wait = (ms = 30) => new Promise((resolve) => setTimeout(resolve, ms));

test('atlas unlock is only persisted after the key loads, errors stay retryable, and reopening syncs the page', async () => {
  const window = new Window({ url: 'http://127.0.0.1:4173/' });
  const dialog = window.document.createElement('dialog');
  dialog.id = 'atlas-dialog';
  window.document.body.appendChild(dialog);

  let keyCalls = 0;
  globalThis.fetch = async (input) => {
    const path = String(input);
    if (path.includes('key.json')) {
      keyCalls += 1;
      if (keyCalls === 1) throw new Error('offline');
      return { ok: true, status: 200, json: async () => JSON.parse(KEY_TEXT) };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };

  let state = { atlasUnlocked: false };
  let unlockCalls = 0;
  const store = {
    get: () => state,
    unlockAtlas() {
      if (!state.atlasUnlocked) state = { ...state, atlasUnlocked: true };
    },
  };
  const atlas = createAtlas({ dialog, store, onUnlock: () => { unlockCalls += 1; } });

  try {
    // 1. Locked gate: the copy no longer promises the dialog opens by itself.
    await atlas.open();
    assert.equal(dialog.open, true);
    assert.match(dialog.querySelector('#atlas-title').textContent, /Bu üç pafta soruların cevaplarını gösterir/);
    assert.match(dialog.querySelector('.modal__hint').textContent, /atlasın kilidi kendiliğinden açılır/);
    assert.match(dialog.querySelector('[data-atlas-confirm]').textContent, /Spoiler’ı kabul et, atlası aç/);

    // 2. First confirm fails while loading the key: the unlock must NOT be persisted.
    dialog.querySelector('[data-atlas-confirm]').click();
    await wait(60);
    assert.equal(state.atlasUnlocked, false, 'failed load must leave the atlas locked');
    assert.equal(unlockCalls, 0);
    assert.match(dialog.querySelector('[role="alert"]').textContent, /Paftalar yüklenemedi/);
    assert.equal(dialog.querySelector('[data-atlas-confirm]').textContent.trim(), 'Tekrar Dene');
    assert.ok(dialog.querySelector('[data-atlas-close]'), 'cancel/kapat remains available');

    // 3. Retry succeeds: now the unlock persists, the viewer opens and the page callback fires.
    dialog.querySelector('[data-atlas-confirm]').click();
    await wait(80);
    assert.equal(state.atlasUnlocked, true);
    assert.equal(unlockCalls, 1);
    assert.ok(dialog.querySelector('[data-atlas-img]'), 'viewer image is rendered after key loads');
    assert.match(dialog.querySelector('.atlas-viewer__title').textContent, /Sınavın görsel atlası/);

    // 4. Reopening an unlocked atlas calls onUnlock after a successful load, so a page
    //    that showed a stale "Kilitli" label recovers without another manual refresh.
    dialog.close();
    await atlas.open();
    await wait(60);
    assert.equal(unlockCalls, 2);
    assert.ok(dialog.querySelector('[data-atlas-img]'));

    dialog.close();
  } finally {
    await window.happyDOM.close();
  }
});
