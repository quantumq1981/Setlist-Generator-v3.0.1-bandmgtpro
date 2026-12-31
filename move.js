/**
 * Move my songs: carries everything the four family apps saved in this browser from the old address to bandmaverickpro.com.
 * move.html runs this at both. The old address sends; the new one receives, asks first, and writes.
 *
 * Rules (test/move.test.js):
 *  · Each side listens to one exact origin and one exact window. Nothing goes to "*".
 *  · The old address is only read. Nothing there is changed or deleted.
 *  · Nothing at the new address changes until everything has arrived: records wait in a database of their own (STAGING). Then new records are
 *    ADDED, identical ones skipped, and the few that differ replaced in one transaction per database, which the browser does whole or not at
 *    all. The localStorage stores go in last, all or nothing. A failure undoes the lot. A page closed half-way leaves at most extra records:
 *    no journal waits to be replayed later, because by then the user may have changed something.
 *  · An app's stores are replaced only if the old address has some for that app, and only after the user says so.
 *  · Left behind on purpose: hand-offs in flight, crash markers, running stem splits, and the Claude key (type it in again).
 */
(function (root) {
  'use strict';
  const OLD_HOST = 'quantumq1981.github.io', NEW_HOST = 'bandmaverickpro.com';
  const OLD_PATH = '/Setlist-Generator-v3.0.1-bandmgtpro/move.html', NEW_PATH = '/app/move.html';
  const TAG = 'band-maverick-move', VERSION = 1, WAIT_MS = 45000;

  /** localStorage, by app. A key no rule claims is not moved. */
  const STORES = {
    'Band Maverick Pro': (k) => /^setlist_/.test(k) && !/^setlist_band_history_v3_/.test(k),
    'Chord Sheet Maker Pro': (k) => /^(csmpn_|csmp_|csml_)/.test(k) && !/^csmpn_(powerPin|appMode|preRestore)/.test(k),
    'Chord Sheet Maker': (k) => /^csm:(write|chords-pattern):v1$/.test(k),
    'Tab Translator Pro': (k) => /^ttp:/.test(k) && !/^ttp:(decode:|fresh:|appStems$)|:inflight$/.test(k),
  };
  const appOf = (key) => Object.keys(STORES).find((app) => STORES[app](key)) || null;

  /** IndexedDB, exactly as each app creates it (name, version, stores and their key paths). */
  const DATABASES = [
    { name: 'bandleaderhq', version: 2, stores: { attachments: null, annotations: null } },
    { name: 'csm-library', version: 1, stores: { songs: 'id', setlists: 'id' } },
    { name: 'csmp-media', version: 1, stores: { files: null } },
    { name: 'ttp-projects', version: 1, stores: { projects: 'id', setlists: 'id', files: null } },
    { name: 'family-inbox', version: 1, stores: { items: 'id' } },
  ];

  /** Which side this page is, and the one origin it talks to. Plain http (a test machine) keeps its own port; https never does. */
  function sides(loc) {
    const port = loc.protocol === 'https:' || !loc.port ? '' : `:${loc.port}`, at = (host) => `${loc.protocol}//${host}${port}`;
    const host = loc.hostname.replace(/^www\./, '');
    if (host === OLD_HOST) return { role: 'send', peer: at(NEW_HOST), peerPage: at(NEW_HOST) + NEW_PATH };
    if (host === NEW_HOST) return { role: 'receive', peer: at(OLD_HOST), peerPage: at(OLD_HOST) + OLD_PATH };
    return { role: 'none' };
  }

  // ---------------------------------------------------------------- reading and writing this browser's storage
  function readStores(storage) {
    const out = {};
    for (let i = 0; i < storage.length; i++) { const k = storage.key(i); if (appOf(k)) out[k] = storage.getItem(k); }
    return out;
  }

  /** Replace the stores of every app that `incoming` has something for. All of it, or everything as it was. */
  function replaceStores(storage, incoming) {
    const data = {};
    for (const k of Object.keys(incoming)) if (appOf(k) && typeof incoming[k] === 'string') data[k] = incoming[k];
    const apps = new Set(Object.keys(data).map(appOf)), before = {};
    for (const [k, v] of Object.entries(readStores(storage))) if (apps.has(appOf(k))) before[k] = v;
    try {
      Object.keys(before).forEach((k) => storage.removeItem(k));
      Object.entries(data).forEach(([k, v]) => storage.setItem(k, v));
    } catch (e) {
      Object.keys(data).forEach((k) => { try { storage.removeItem(k); } catch (_) { /* blocked */ } });
      Object.entries(before).forEach(([k, v]) => storage.setItem(k, v));
      throw new Error('There isn’t enough room at the new address for your song list. Nothing here was changed.');
    }
    return [...apps];
  }

  const appsIn = (stores) => Object.keys(STORES).filter((app) => Object.keys(stores).some(STORES[app]));
  const list = (raw) => { try { const v = JSON.parse(raw); return Array.isArray(v) ? v : []; } catch (_) { return []; } };
  function countStores(stores) {
    let songs = 0, bands = 0;
    for (const [k, v] of Object.entries(stores)) {
      if (/^setlist_band_songs_v3_/.test(k)) songs += list(v).length;
      else if (k === 'setlist_bands_v3') bands = list(v).length;
    }
    let sheets = 0;
    try { const v = JSON.parse(stores.csmpn_library || 'null'); sheets = Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.keys(v).length : 0; } catch (_) { /* unreadable: moved as it is */ }
    return { songs, bands, sheets };
  }

  const done = (req) => new Promise((ok, no) => { req.onsuccess = () => ok(req.result); req.onerror = () => no(req.error); });
  /** Open a database. For reading, one that doesn't exist stays that way (null): an empty one would break the app that owns it. */
  function openDb(idb, db, create) {
    return new Promise((ok, no) => {
      const timer = setTimeout(() => no(new Error('This browser didn’t open its storage. Close the other tabs with these apps and try again.')), 10000);
      const req = idb.open(db.name, db.version); let absent = false;
      req.onupgradeneeded = (e) => {
        if (!create && e.oldVersion === 0) { absent = true; req.transaction.abort(); return; }
        for (const [s, keyPath] of Object.entries(db.stores))
          if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s, keyPath ? { keyPath } : undefined);
      };
      req.onsuccess = () => { clearTimeout(timer); req.result.onversionchange = () => req.result.close(); ok(req.result); };
      req.onerror = (e) => { clearTimeout(timer); if (absent) { e.preventDefault(); ok(null); } else no(req.error); };
    });
  }

  /** A file the way every app can read it, and Safari can store it: bytes, not a Blob. */
  async function plain(value) {
    if (typeof Blob !== 'undefined' && value instanceof Blob) return { __att: 1, type: value.type, bytes: await value.arrayBuffer() };
    return value;
  }

  /** Tab Translator keeps files in the private file system where it can. They travel as its IndexedDB fallback, which it also reads. */
  async function privateFiles(storageManager) {
    const out = [];
    let top; try { top = await storageManager.getDirectory(); } catch (_) { return out; }
    const add = async (dir, name, key) => { try { const f = await (await dir.getFileHandle(name)).getFile(); if (f.size) out.push({ key, read: async () => new Uint8Array(await f.arrayBuffer()) }); } catch (e) { if (!e || e.name !== 'NotFoundError') throw e; } };
    await add(top, 'session.bin', '__session__');
    let dir; try { dir = await top.getDirectoryHandle('projects'); } catch (_) { return out; }
    for await (const [name, h] of dir.entries()) if (h.kind === 'file' && /\.bin$/.test(name)) await add(dir, name, name.slice(0, -4));
    return out;
  }

  /** Everything to move except localStorage: [{ db, store, key, read() }]. Values are read one at a time, when sent. */
  async function listRecords(idb, storageManager) {
    const out = [], files = await privateFiles(storageManager), inFiles = new Set(files.map((f) => f.key));
    for (const db of DATABASES) {
      const conn = await openDb(idb, db, false); if (!conn) continue;
      for (const store of Object.keys(db.stores)) {
        if (!conn.objectStoreNames.contains(store)) continue;
        for (const key of await done(conn.transaction(store).objectStore(store).getAllKeys())) {
          if (store === 'files' && inFiles.has(key)) continue; // the private file system has the current copy
          out.push({ db: db.name, store, key, read: async () => plain(await done(conn.transaction(store).objectStore(store).get(key))) });
        }
      }
    }
    for (const f of files) out.push({ db: 'ttp-projects', store: 'files', key: f.key, read: f.read });
    return out;
  }

  const STAGING = { name: 'band-maverick-move', version: 1, stores: { staged: null } };
  const known = (item) => { const db = DATABASES.find((d) => d.name === item.db); return db && Object.hasOwn(db.stores, item.store) && item.key !== undefined && item.value !== undefined && item.value !== null ? db : null; };

  /** Equal as saved data: plain objects, arrays, bytes and dates. Anything else that isn't identical counts as different. */
  function same(a, b) {
    if (Object.is(a, b)) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
    if (a instanceof ArrayBuffer) return same(new Uint8Array(a), new Uint8Array(b));
    if (a instanceof Date) return a.getTime() === b.getTime();
    if (typeof Blob !== 'undefined' && a instanceof Blob) return false;
    if (ArrayBuffer.isView(a) && !(a instanceof DataView)) { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((k) => Object.hasOwn(b, k) && same(a[k], b[k]));
  }

  /** Everything the receiving side writes: stage() as records arrive, apply() once all are here, undo() if a later step fails. */
  function createWriter(idb) {
    const conns = new Map(), added = [], replaced = []; let staged = 0;
    const conn = (db) => { if (!conns.has(db.name)) conns.set(db.name, openDb(idb, db, true)); return conns.get(db.name); };
    const write = async (db, stores, act) => {
      const c = await conn(db);
      await new Promise((ok, no) => {
        const tx = c.transaction(stores, 'readwrite');
        tx.oncomplete = ok; tx.onabort = tx.onerror = () => no(tx.error && tx.error.name === 'QuotaExceededError' ? new Error('This device is out of room. Free some space and try again.') : tx.error || new Error('This browser wouldn’t save a file.'));
        try { act((name) => tx.objectStore(name)); } catch (e) { try { tx.abort(); } catch (_) { /* already over */ } no(e); }
      });
    };
    const read = async (db, store, key) => done((await conn(db)).transaction(store).objectStore(store).get(key));
    const put = (db, at, { store, key }, value) => (db.stores[store] ? at(store).put(value) : at(store).put(value, key));
    /** All of one database's changes in one transaction. */
    const together = async (rows, value) => {
      for (const db of DATABASES) {
        const mine = rows.filter((r) => r.db === db.name);
        if (mine.length) await write(db, [...new Set(mine.map((r) => r.store))], (at) => mine.forEach((r) => (value(r) === undefined ? at(r.store).delete(r.key) : put(db, at, r, value(r)))));
      }
    };
    const clear = () => write(STAGING, ['staged'], (at) => at('staged').clear());
    return {
      clear,
      used: () => conns.size > 0,
      async stage({ db, store, key, value }) {
        if (!known({ db, store, key, value })) throw new Error('Something arrived that this page doesn’t recognise.');
        await write(STAGING, ['staged'], (at) => at('staged').put({ db, store, key, value }, staged)); staged++;
      },
      async apply() {
        const differ = [];
        for (let i = 0; i < staged; i++) {
          const item = await read(STAGING, 'staged', i), db = known(item), was = await read(db, item.store, item.key);
          if (was === undefined) { added.push({ db: item.db, store: item.store, key: item.key }); await write(db, [item.store], (at) => put(db, at, item, item.value)); }
          else if (!same(was, item.value)) differ.push({ ...item, was }); // held in memory: charts keep their id for life, so these are small
        }
        replaced.push(...differ);
        await together(differ, (r) => r.value);
      },
      async undo() { await together(replaced, (r) => r.was); await together(added, () => undefined); await clear(); },
      close: async () => { for (const c of conns.values()) try { (await c).close(); } catch (_) { /* never opened */ } },
    };
  }

  // ---------------------------------------------------------------- the conversation between the two pages
  /** Messages to and from one window at one origin. next(types) waits for the next message of one of those types. */
  function channel({ self, peerWindow, peer, waitMs = WAIT_MS }) {
    const queue = []; let waiting = null;
    const onMessage = (e) => {
      if (e.origin !== peer || e.source !== peerWindow || !e.data || e.data.tag !== TAG || e.data.v !== VERSION) return;
      if (waiting) { const w = waiting; waiting = null; w(e.data); } else queue.push(e.data);
    };
    self.addEventListener('message', onMessage);
    return {
      send: (type, body) => peerWindow.postMessage({ ...body, tag: TAG, v: VERSION, type }, peer),
      async next(types, ms = waitMs) {
        for (;;) {
          const m = queue.length ? queue.shift() : await new Promise((ok, no) => {
            const t = ms ? setTimeout(() => { waiting = null; no(new Error('The other page stopped answering. Your songs are still at the old address; try again.')); }, ms) : 0;
            waiting = (d) => { clearTimeout(t); ok(d); };
          });
          if (m.type === 'stop') throw new Error(m.why || 'The other page stopped.');
          if (types.includes(m.type)) return m;
        }
      },
      close: () => self.removeEventListener('message', onMessage),
    };
  }

  async function sendAll({ ch, storage, idb, storageManager, onStep = () => {} }) {
    try {
      const stores = readStores(storage), records = await listRecords(idb, storageManager);
      const has = (db, store) => records.filter((r) => r.db === db && r.store === store).length;
      const summary = { ...countStores(stores), apps: appsIn(stores), charts: has('bandleaderhq', 'attachments'), scores: has('csm-library', 'songs'), tabs: has('ttp-projects', 'projects') };
      await ch.next(['hello'], 0);
      ch.send('offer', { summary, total: records.length });
      onStep({ step: 'offered', summary });
      await ch.next(['start'], 0); // the user decides over there, in their own time
      for (let i = 0; i < records.length; i++) {
        const { db, store, key, read } = records[i];
        ch.send('item', { n: i, db, store, key, value: await read() });
        const { n } = await ch.next(['ok']);
        if (n !== i) throw new Error('The two pages got out of step. Try again.');
        onStep({ step: 'moving', done: i + 1, total: records.length });
      }
      ch.send('stores', { stores, total: records.length });
      await ch.next(['saving']);
      await ch.next(['done'], 10 * 60000);
      onStep({ step: 'done', summary });
      return summary;
    } catch (e) { ch.send('stop', { why: e.message }); throw e; } finally { ch.close(); }
  }

  /** confirm(offer, here) resolves true to go ahead; here.replaced names the apps whose stores at this address would be replaced. */
  async function receiveAll({ ch, storage, idb, confirm, onStep = () => {} }) {
    const writer = createWriter(idb); let changing = false;
    try {
      ch.send('hello');
      const { summary, total } = await ch.next(['offer']), mine = readStores(storage), coming = Array.isArray(summary.apps) ? summary.apps : [];
      if (!(await confirm(summary, { ...countStores(mine), replaced: appsIn(mine).filter((app) => coming.includes(app)) }))) throw new Error('Nothing was moved.');
      await writer.clear(); // what a move that was cut short left waiting
      ch.send('start');
      let got = 0, m;
      while ((m = await ch.next(['item', 'stores'])).type === 'item') { await writer.stage(m); got++; ch.send('ok', { n: m.n }); onStep({ step: 'moving', done: got, total }); }
      if (m.total !== got) throw new Error('Some files didn’t arrive. Try again.');
      ch.send('saving'); // it is all here; putting it in place can take longer than the other page would wait
      changing = true;
      await writer.apply();
      replaceStores(storage, m.stores || {});
      changing = false;
      ch.send('done');
      onStep({ step: 'done', summary });
      await writer.clear().catch(() => {}); // the move has happened; the next one clears this too
      return summary;
    } catch (e) {
      try { if (changing) await writer.undo(); else if (writer.used()) await writer.clear(); } catch (_) { /* the storage itself is failing: extra records at most */ }
      ch.send('stop', { why: e.message }); throw e;
    } finally { ch.close(); await writer.close(); }
  }

  const api = { STORES, DATABASES, appOf, sides, readStores, replaceStores, countStores, listRecords, createWriter, same, STAGING, channel, sendAll, receiveAll, plain };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.MoveSongs = api;
})(typeof window !== 'undefined' ? window : globalThis);
