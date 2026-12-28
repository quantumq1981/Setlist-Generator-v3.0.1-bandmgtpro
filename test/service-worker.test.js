/*
 * The service worker shares its origin (and so its Cache Storage) with the rest of the app
 * family. Runs the real sw.js against fake caches: a release may clear Band Maverick Pro's own
 * old caches and nobody else's.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SOURCE = fs.readFileSync(path.join(__dirname, '..', 'sw.js'), 'utf8');

/** Loads sw.js as a worker whose origin already holds `names`; returns activate() and the store. */
function worker(names) {
  const store = new Set(names);
  const handlers = {};
  let claimed = false;
  const self = {
    addEventListener: (type, fn) => { handlers[type] = fn; },
    clients: { claim: async () => { claimed = true; } },
    skipWaiting: async () => {},
    location: { origin: 'https://example.test' },
  };
  const caches = {
    keys: async () => [...store],
    delete: async (k) => store.delete(k),
    open: async (k) => { store.add(k); return { match: async () => undefined, put: async () => {}, add: async () => {} }; },
  };
  const ctx = vm.createContext({ self, caches, fetch: async () => ({ ok: false }), Request, URL, setTimeout, Set, Promise });
  vm.runInContext(`${SOURCE}\nthis.names = { shell: SHELL_CACHE, cdn: CDN_CACHE };`, ctx);
  return {
    current: ctx.names,
    store,
    activate: async () => {
      let done;
      handlers.activate({ waitUntil: (p) => { done = p; } });
      await done;
      return claimed;
    },
  };
}

// Caches the other apps on this origin own today, plus one from an app that doesn't exist yet.
const OTHERS = ['csmp-v1', 'ttp-models', 'audio-neural', 'some-future-app-v3'];

test('a new release leaves every other app\'s caches alone', async () => {
  const w = worker(OTHERS);
  assert.equal(await w.activate(), true, 'still takes control of open pages');
  assert.deepEqual([...w.store].sort(), [...OTHERS].sort());
});

test('a new release clears Band Maverick Pro\'s own old shells, under every name it has used', async () => {
  const old = ['bandleaderhq-shell-2026-11-22.1', 'bandleaderhq-shell-v1', 'setlist-generator-shell-v1', 'bandleaderhq-cdn-v0'];
  const w = worker([...old, ...OTHERS]);
  w.store.add(w.current.shell).add(w.current.cdn);
  await w.activate();
  for (const k of old) assert.ok(!w.store.has(k), `${k} should be gone`);
  assert.ok(w.store.has(w.current.shell) && w.store.has(w.current.cdn), 'the current two stay');
  for (const k of OTHERS) assert.ok(w.store.has(k), `${k} belongs to another app`);
});

test('every file the worker stores for offline use exists, the header logo among them', () => {
  const fs = require('node:fs'), path = require('node:path'), root = path.join(__dirname, '..');
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const list = [...sw.match(/const SHELL_ASSETS = \[([\s\S]*?)\]/)[1].matchAll(/'\.\/([^']*)'/g)].map((m) => m[1]).filter(Boolean);
  assert.ok(list.length > 4);
  for (const f of list) assert.ok(fs.existsSync(path.join(root, f)), `${f} is listed in sw.js but missing`); // the install skips a missing file without a word
  const logo = fs.readFileSync(path.join(root, 'index.src.html'), 'utf8').match(/className="brand-logo" src="([^"]+)" alt="([^"]+)"/);
  assert.ok(list.includes(logo[1]), `${logo[1]} is not stored for offline use`);
  assert.equal(logo[2], 'Band Maverick Pro');
});
