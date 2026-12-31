// "Move my songs" between two real host names in one browser: saved work from all four apps goes in at the old address, the user taps, and
// it must be at the new one, byte for byte, with the old copy untouched.   node move-e2e.js [--site <folder built by bandmaverickpro.com>]
// With --site the real apps are opened there afterwards and must show the work.
const fs = require('fs'), os = require('os'), path = require('path');
const { chromium } = require('playwright');
const { newContext, serve } = require('./harness');
const site = process.argv[2] === '--site' ? path.resolve(process.argv[3]) : null;
const HERE = path.join(__dirname, '..', '..'), OLD = 'quantumq1981.github.io', NEW = 'bandmaverickpro.com', SHOTS = process.env.SHOTS;
let failed = 0; const ok = (what, good, note) => { if (!good) failed++; console.log(`${good ? 'PASS' : 'FAIL'} ${what}${good || note === undefined ? '' : ' | ' + JSON.stringify(note).slice(0, 600)}`); };

const DBS = [['bandleaderhq', 2, { attachments: null, annotations: null }], ['csm-library', 1, { songs: 'id', setlists: 'id' }], ['ttp-projects', 1, { projects: 'id', setlists: 'id', files: null }], ['family-inbox', 1, { items: 'id' }], ['csmp-media', 1, { files: null }]];
// Runs in the page: everything stored there, with bytes as text so two addresses can be compared.
async function snapshot(dbs) {
  const plain = (v) => JSON.stringify(v, (_, x) => (x instanceof ArrayBuffer ? 'ab:' + [...new Uint8Array(x)] : ArrayBuffer.isView(x) ? 'u8:' + [...x] : x));
  const out = { ls: { ...localStorage }, idb: {}, names: (await indexedDB.databases()).map((d) => d.name).sort() };
  for (const [name, , stores] of dbs) {
    if (!out.names.includes(name)) continue;
    const db = await new Promise((r, j) => { const q = indexedDB.open(name); q.onsuccess = () => r(q.result); q.onerror = () => j(q.error); });
    for (const s of Object.keys(stores)) await new Promise((r) => { const c = db.transaction(s).objectStore(s).openCursor(); c.onsuccess = () => { const x = c.result; if (!x) return r(); out.idb[`${name}/${s}/${x.key}`] = plain(x.value); x.continue(); }; });
    db.close();
  }
  return out;
}
async function seed({ dbs, big }) {
  const put = async ([name, version, stores], rows) => { const db = await new Promise((r) => { const q = indexedDB.open(name, version); q.onupgradeneeded = () => Object.entries(stores).forEach(([s, k]) => q.result.createObjectStore(s, k ? { keyPath: k } : undefined)); q.onsuccess = () => r(q.result); });
    for (const [s, v, k] of rows) await new Promise((r) => { const t = db.transaction(s, 'readwrite'); t.objectStore(s).put(v, k); t.oncomplete = r; }); db.close(); };
  const bytes = (n, a = 7) => Uint8Array.from({ length: n }, (_, i) => (i * a) % 251), J = JSON.stringify, day = '2026-12-20T00:00:00.000Z';
  // Complete records: each app leaves out what it doesn't recognise as its own.
  const rest = { dur: 4, dots: 0, tuplet: 0, rest: true, notes: [] };
  const tune = { v: 1, id: 'c1', createdAt: day, updatedAt: day, cursor: { track: 0, bar: 0, beat: 0, string: 0 }, score: { title: 'My Tune', artist: '', tempo: 100, tracks: [{ name: 'Guitar', tuning: [40, 45, 50, 55, 59, 64], capo: 0, bars: [{ timeSig: { num: 4, den: 4 }, beats: [rest, rest, rest, rest] }] }] } };
  const project = (id, title) => ({ v: 1, id, title, artist: '', filename: title + '.gp', kind: 'xml', createdAt: 1, updatedAt: 1, bytes: 0, duration: 0, bars: 0, key: '', bpm: 0, tags: [], meta: {} });
  const ls = { setlist_bands_v3: J([{ id: 'b1', name: 'Trio' }]), setlist_activeBandId_v3: J('b1'), setlist_band_songs_v3_b1: J([{ id: 's1', status: 'active', title: 'Mustang Sally', artist: 'Wilson Pickett', duration: 4, style: 'rock', key: 'G', bpm: '104', attachments: [{ id: 'a1', name: 'chart.pdf', mime: 'application/pdf', size: big }] }, { id: 's2', status: 'active', title: 'Peg', artist: 'Steely Dan', duration: 4 }]),
    setlist_band_history_v3_b1: '[]', csmpn_library: J([{ title: 'Blue Bossa', content: 'Title: Blue Bossa\nKey: Cm\n\n- A\n| Cm7 | % |', savedAt: '2026-12-20T00:00:00.000Z' }]), 'csm:ai:v1': J({ apiKey: 'sk-ant-secret' }), 'csm:handoff:v1': '{}', 'ttp:scanFix:v1': '{}', 'ttp:stems:inflight': '1' };
  Object.entries(ls).forEach(([k, v]) => localStorage.setItem(k, v));
  await put(dbs[0], [['attachments', { __att: 1, type: 'application/pdf', bytes: bytes(big).buffer }, 'a1'], ['attachments', new Blob([bytes(50, 3)], { type: 'image/png' }), 'old-blob'], ['annotations', { strokes: [[0.1, 0.2]] }, 'a1:1']]);
  await put(dbs[1], [['songs', tune], ['setlists', { v: 1, id: 'l1', name: 'Friday', songIds: ['c1'], createdAt: day, updatedAt: day }]]);
  await put(dbs[2], [['projects', project('p1', 'Blue Sky')], ['projects', project('p2', 'Fallback')], ['files', bytes(40, 5), 'p2'], ['files', bytes(9, 9), 'p1']]);
  await put(dbs.find((d) => d[0] === 'csmp-media'), [['files', { type: 'audio/mpeg', bytes: bytes(5000, 17).buffer }, 'm1']]);
  const top = await navigator.storage.getDirectory(), dir = await top.getDirectoryHandle('projects', { create: true });
  const save = async (d, name, b) => { const w = await (await d.getFileHandle(name, { create: true })).createWritable(); await w.write(b); await w.close(); };
  await save(dir, 'p1.bin', bytes(3000, 11)); await save(top, 'session.bin', bytes(20, 13));
}

(async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'move-')), link = (from, to) => fs.symlinkSync(from, path.join(root, to));
  link(HERE, 'Setlist-Generator-v3.0.1-bandmgtpro'); link(HERE, 'app'); if (site) for (const d of ['tabs', 'write', 'charts']) link(path.join(site, d), d);
  const { srv, url } = await serve(root), port = new URL(url).port, at = (h) => `http://${h}:${port}`, oldPage = `${at(OLD)}/Setlist-Generator-v3.0.1-bandmgtpro/move.html`;
  const browser = await chromium.launch({ channel: 'chromium', /* the slim headless one ignores the trust flag below */ args: [`--host-resolver-rules=MAP ${OLD} 127.0.0.1,MAP ${NEW} 127.0.0.1`, `--unsafely-treat-insecure-origin-as-secure=${at(OLD)},${at(NEW)}`, `--proxy-bypass-list=${OLD};${NEW}`], ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  const fresh = async () => { const c = await newContext(browser, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const p = await c.newPage(); p.setDefaultTimeout(15000); await p.goto(oldPage); return { c, p }; };
  const open = async (c, p) => { const [n] = await Promise.all([c.waitForEvent('page'), p.click('text=Move my songs >> nth=-1')]); n.setDefaultTimeout(15000); return n; };
  const shot = (p, name) => (SHOTS ? p.screenshot({ path: path.join(SHOTS, `move-${name}.png`) }) : null);

  try {
    { // 1. the whole move, onto an empty address
      const { c, p } = await fresh(); await p.evaluate(seed, { dbs: DBS, big: 2_000_000 }); const before = await p.evaluate(snapshot, DBS); await shot(p, 'start');
      const n = await open(c, p); await n.waitForSelector('text=Copy them here'); const asks = await n.innerText('main'); await shot(n, 'ask');
      ok('it says what will come', /2 songs in 1 band/.test(asks) && /2 attached charts/.test(asks) && /1 score/.test(asks) && /2 songs in Tab Translator/.test(asks), asks);
      ok('nothing is written before the tap', !(await n.evaluate(() => localStorage.length)));
      await n.click('text=Copy them here'); await n.waitForSelector('text=Your songs are here'); await p.waitForSelector('text=Your songs have moved'); await shot(n, 'done'); await shot(p, 'sent');
      const got = await n.evaluate(snapshot, DBS), kept = await p.evaluate(snapshot, DBS);
      ok('the old address is untouched', JSON.stringify(kept) === JSON.stringify(before));
      const want = Object.fromEntries(Object.entries(before.ls).filter(([k]) => !['csm:ai:v1', 'csm:handoff:v1', 'ttp:stems:inflight', 'setlist_band_history_v3_b1'].includes(k)));
      ok('songs, set lists and settings arrive; the key, hand-offs and crash marks do not', JSON.stringify(Object.entries(got.ls).sort()) === JSON.stringify(Object.entries(want).sort()), got.ls);
      const skip = ['bandleaderhq/attachments/old-blob', 'ttp-projects/files/p1'], same = Object.keys(before.idb).filter((k) => !skip.includes(k));
      ok('every record arrives byte for byte', same.every((k) => got.idb[k] === before.idb[k]), same.filter((k) => got.idb[k] !== before.idb[k]));
      ok('an old-style file arrives as bytes', /"__att":1,"type":"image\/png","bytes":"ab:0,3,6/.test(got.idb['bandleaderhq/attachments/old-blob'] || ''), got.idb['bandleaderhq/attachments/old-blob']);
      ok('files from the private file system win over a stale copy, and the open session comes too', (got.idb['ttp-projects/files/p1'] || '').startsWith('"u8:0,11,22') && (got.idb['ttp-projects/files/__session__'] || '').startsWith('"u8:0,13,26'));
      ok('an app never used does not get an empty database', !before.names.includes('family-inbox') && !kept.names.includes('family-inbox'));
      if (site) for (const [dir, text] of [['app', 'Mustang Sally'], ['charts', 'Blue Bossa'], ['write', 'My Tune'], ['tabs', 'Blue Sky']]) {
        const a = await c.newPage(); await a.goto(`${at(NEW)}/${dir}/`); await a.waitForLoadState('load');
        const lib = a.locator('button', { hasText: /^\s*Library\s*$/ }).first(); if (dir !== 'app') await lib.click({ timeout: 8000 }).catch(() => {});
        ok(`${dir} shows the moved work`, await a.locator(`text=${text}`).first().waitFor({ timeout: 12000, state: 'attached' }).then(() => true, () => false), (await a.innerText('body')).slice(0, 300)); await a.close();
      }
      await c.close();
    }
    { // 2. work already at the new address: asked first, "Not now" changes nothing, "Replace" keeps the library records there
      const { c, p } = await fresh(); await p.evaluate(seed, { dbs: DBS, big: 1000 });
      const n0 = await c.newPage(); await n0.goto(`${at(NEW)}/app/move.html`); ok('opened on its own, it points to the old address', /start from the old address/.test(await n0.innerText('main')));
      await n0.evaluate(() => { localStorage.setItem('setlist_band_songs_v3_z', '[{"id":"z"}]'); localStorage.setItem('unrelated', '1'); }); const before = await n0.evaluate(snapshot, DBS);
      let n = await open(c, p); await n.waitForSelector('text=Replace and copy'); await shot(n, 'replace'); await n.click('text=Not now'); await p.waitForSelector('text=Nothing was moved');
      ok('Not now changes nothing', JSON.stringify(await n0.evaluate(snapshot, DBS)) === JSON.stringify(before));
      const [again] = await Promise.all([c.waitForEvent('page'), p.click('text=Try again')]); n = again; await n.click('text=Replace and copy'); await n.waitForSelector('text=Your songs are here');
      const ls = await n0.evaluate(() => ({ ...localStorage })); ok('Replace swaps the song list and leaves other keys', !ls.setlist_band_songs_v3_z && !!ls.setlist_band_songs_v3_b1 && ls.unrelated === '1', Object.keys(ls)); await c.close();
    }
    { // 3. a second move that fails, at every stage: charts and songs already there must come back exactly
      const { c, p } = await fresh(); await p.evaluate(seed, { dbs: DBS, big: 1000 });
      const n0 = await c.newPage(); await n0.goto(`${at(NEW)}/app/move.html`); await n0.evaluate(seed, { dbs: DBS, big: 60 });
      await n0.evaluate(async () => { const db = await new Promise((r) => { const q = indexedDB.open('bandleaderhq'); q.onsuccess = () => r(q.result); }); await new Promise((r) => { const t = db.transaction(['attachments', 'annotations'], 'readwrite'); t.objectStore('annotations').put({ strokes: 'mine' }, 'a1:1'); t.objectStore('attachments').delete('old-blob'); t.oncomplete = r; }); db.close(); });
      await n0.evaluate(() => { for (const k of Object.keys(localStorage)) if (!/^csm:write|venues/.test(k)) localStorage.removeItem(k); localStorage.setItem('setlist_venues_v3', '[{"name":"The Dispensary"}]'); });
      const look = async () => { const x = await n0.evaluate(snapshot, DBS); return JSON.stringify([x.ls, x.idb]); }, before = await look();
      const breaks = {
        'while files are arriving': () => { const put = IDBObjectStore.prototype.put; let k = 0; IDBObjectStore.prototype.put = function (...a) { if (this.name === 'staged' && ++k === 3) throw new Error('stop here'); return put.apply(this, a); }; },
        'while they are being put in place': () => { const put = IDBObjectStore.prototype.put; let k = 0; IDBObjectStore.prototype.put = function (...a) { if (!/staged/.test(this.name) && ++k === 3) throw new Error('stop here'); return put.apply(this, a); }; },
        'at the song lists, with no room left': () => { const set = Storage.prototype.setItem; let k = 0; Storage.prototype.setItem = function (...a) { if (++k === 2) throw new DOMException('full', 'QuotaExceededError'); return set.apply(this, a); }; },
      };
      let n = await open(c, p); await n.waitForSelector('text=Replace and copy');
      ok('venues with no songs still get the warning', /already has work saved in Band Maverick Pro/.test(await n.innerText('main')), await n.innerText('main')); await shot(n, 'warn');
      for (const [when, how] of Object.entries(breaks)) {
        await n.evaluate(`(${how})()`); await n.click('text=Replace and copy'); await n.waitForSelector('text=That didn’t finish'); await p.waitForSelector('text=That didn’t finish');
        ok(`fails ${when}: the new address is exactly as it was`, (await look()) === before); await n.close();
        [n] = await Promise.all([c.waitForEvent('page'), p.click('text=Try again')]); n.setDefaultTimeout(15000); await n.waitForSelector('text=Replace and copy');
      }
      // The page dies with new records in but nothing replaced. What was there is untouched, and what the user changes next is never undone later.
      await n.evaluate(() => { const t = IDBDatabase.prototype.transaction; IDBDatabase.prototype.transaction = function (s, m) { if (m === 'readwrite' && Array.isArray(s) && s.length > 1) return new Proxy({}, { get: () => () => ({ put() {}, delete() {} }), set: () => true }); return t.call(this, s, m); }; });
      await n.click('text=Replace and copy'); await n.waitForTimeout(1200); const had = JSON.parse(before), now = JSON.parse(await look());
      ok('closed half-way: everything that was there is as it was', JSON.stringify(now[0]) === JSON.stringify(had[0]) && Object.keys(had[1]).every((k) => now[1][k] === had[1][k]));
      await n.close(); await n0.evaluate(() => localStorage.setItem('setlist_venues_v3', '[{"name":"Changed since"}]')); await p.waitForSelector('text=The new page was closed');
      [n] = await Promise.all([c.waitForEvent('page'), p.click('text=Start again')]); n.setDefaultTimeout(15000); await n.waitForSelector('text=Replace and copy');
      ok('a later visit undoes nothing', (await n0.evaluate(() => localStorage.getItem('setlist_venues_v3'))).includes('Changed since'));
      await n.click('text=Replace and copy'); await n.waitForSelector('text=Your songs are here'); const end = await n0.evaluate(snapshot, DBS);
      ok('and then the move works, leaving nothing in the holding area', !end.ls.setlist_venues_v3 && !!end.ls.setlist_band_songs_v3_b1 && end.idb['bandleaderhq/attachments/a1'].length > 1000
        && (await n0.evaluate(() => new Promise((r) => { const q = indexedDB.open('band-maverick-move'); q.onsuccess = () => { const c2 = q.result.transaction('staged').objectStore('staged').count(); c2.onsuccess = () => r(c2.result); }; }))) === 0);
      await c.close();
    }
    { // 4. the app at the old address offers the move once the new address answers
      const app = oldPage.replace('move.html', ''), seen = (p) => p.waitForSelector('[data-testid="move-notice"]', { timeout: 6000 }).then(() => true, () => false);
      const visit = async (width, up, url = app) => {
        const c = await newContext(browser, { viewport: { width, height: 844 } }); let asked = 0;
        await c.route('https://bandmaverickpro.com/versions.json', (r) => { asked++; return up ? r.fulfill({ status: 200, body: '{}', headers: { 'access-control-allow-origin': '*' } }) : r.abort(); });
        const p = await c.newPage(); p.setDefaultTimeout(15000); const errors = []; p.on('pageerror', (e) => errors.push(e.message));
        await p.goto(url); await p.waitForSelector('.app-container'); return { c, p, errors, asked: () => asked };
      };
      await Promise.all([390, 820, 1366].map(async (w) => {
        const { c, p, errors } = await visit(w, true);
        ok(`${w} px: the notice shows and fits`, (await seen(p)) && (await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)) && !errors.length, errors); await shot(p, `notice-${w}`);
        if (w === 390) {
          ok('its link is the move page', (await p.getAttribute('[data-testid="move-notice"] a', 'href')) === 'move.html');
          await p.click('[data-testid="move-notice"] >> text=Later'); await p.reload(); await p.waitForSelector('.app-container'); ok('"Later" holds after a reload', !(await seen(p)));
        }
        await c.close();
      }));
      const down = await visit(390, false); ok('nothing while the new address doesn’t answer', !(await seen(down.p)) && down.asked() === 1); await down.c.close();
      const there = await visit(390, true, `${at(NEW)}/app/`); ok('nothing at the new address, and nothing is asked', !(await seen(there.p)) && there.asked() === 0); await there.c.close();
    }
  } catch (e) { ok('ran to the end', false, e.message); }
  await browser.close(); srv.close(); fs.rmSync(root, { recursive: true, force: true });
  console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
})();
