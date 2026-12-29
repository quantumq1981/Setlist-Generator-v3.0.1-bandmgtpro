'use strict';
// "Move my songs" (move.js): what is moved, what isn't, all-or-nothing stores, and who each side listens to.
// The whole trip between two real addresses, with files, is tools/ui-audit/move-e2e.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const M = require('../move.js');

function store(init = {}, limit = Infinity) {
  const m = new Map(Object.entries(init));
  return { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => (m.has(k) ? m.get(k) : null), removeItem: (k) => { m.delete(k); },
    setItem: (k, v) => { let n = String(v).length; for (const [a, b] of m) if (a !== k) n += b.length; if (n > limit) throw Object.assign(new Error('full'), { name: 'QuotaExceededError' }); m.set(k, String(v)); }, dump: () => Object.fromEntries(m) };
}

test('each app’s own stores move; hand-offs, crash marks, retired history and the Claude key do not', () => {
  for (const k of ['setlist_bands_v3', 'setlist_band_songs_v3_b1', 'csmpn_library', 'csmp_setlist_v1', 'csml_editor_settings', 'csm:write:v1', 'ttp:session:v1', 'ttp:session:bin:v1', 'ttp:scanFix:v1']) assert.ok(M.appOf(k), k);
  for (const k of ['setlist_band_history_v3_b1', 'csm:handoff:v1', 'csm:edit:v1', 'csm:lyrics:v1', 'csm:ai:v1', 'ttp:decode:v1', 'ttp:stems:inflight', 'ttp:restore:inflight', 'ttp:fresh:pending', 'ttp:appStems', 'csmpn_powerPin', 'someone-else']) assert.equal(M.appOf(k), null, k);
});

test('stores replace only the apps that are arriving', () => {
  const s = store({ setlist_bands_v3: '[1,2]', setlist_only_here: 'x', csmpn_library: '{"mine":1}', 'csm:ai:v1': 'secret', other: 'y' });
  assert.deepEqual(M.replaceStores(s, { setlist_bands_v3: '[3]', 'csm:ai:v1': 'nope', evil: 'z' }), ['Band Maverick Pro']);
  assert.deepEqual(s.dump(), { setlist_bands_v3: '[3]', csmpn_library: '{"mine":1}', 'csm:ai:v1': 'secret', other: 'y' });
});

test('no room: everything here is exactly as it was', () => {
  const before = { setlist_bands_v3: '[1]', setlist_band_songs_v3_b1: '[1,2,3]', csmpn_library: '{}' };
  const s = store(before, 60);
  assert.throws(() => M.replaceStores(s, { setlist_bands_v3: '[9]', setlist_band_songs_v3_b1: 'x'.repeat(100) }), /enough room/);
  assert.deepEqual(s.dump(), before);
});

test('counts for the question, and an unreadable store counts as none', () => {
  assert.deepEqual(M.countStores({ setlist_bands_v3: '[1,2]', setlist_band_songs_v3_a: '[1,2,3]', setlist_band_songs_v3_b: '[1]', csmpn_library: '[{},{}]' }), { songs: 4, bands: 2, sheets: 2 });
  assert.deepEqual(M.countStores({ setlist_band_songs_v3_a: '{broken', csmpn_library: 'nope' }), { songs: 0, bands: 0, sheets: 0 });
});

test('each address knows its side and the one origin it may talk to', () => {
  const at = (u) => M.sides(new URL(u));
  assert.deepEqual(at('https://quantumq1981.github.io/x/move.html'), { role: 'send', peer: 'https://bandmaverickpro.com', peerPage: 'https://bandmaverickpro.com/app/move.html' });
  assert.equal(at('https://bandmaverickpro.com/app/move.html').peer, 'https://quantumq1981.github.io');
  assert.equal(at('https://www.bandmaverickpro.com/app/move.html').role, 'receive');
  for (const u of ['https://bandmaverickpro.com.evil.example/', 'https://evil.example/', 'http://127.0.0.1:80/']) assert.equal(at(u).role, 'none');
  assert.equal(at('https://quantumq1981.github.io:8443/').peer, 'https://bandmaverickpro.com', 'https never uses a test port');
});

test('a message counts only from the right origin AND the right window, and never goes to "*"', async () => {
  let hear; const sent = [], peerWindow = { postMessage: (m, origin) => sent.push([m.type, origin]) };
  const ch = M.channel({ self: { addEventListener: (_, f) => (hear = f), removeEventListener() {} }, peerWindow, peer: 'https://good', waitMs: 200 });
  const msg = (type, x = {}) => ({ tag: 'band-maverick-move', v: 1, type, ...x });
  hear({ origin: 'https://evil', source: peerWindow, data: msg('start') });
  hear({ origin: 'https://good', source: {}, data: msg('start') });
  hear({ origin: 'https://good', source: peerWindow, data: { type: 'start' } });
  await assert.rejects(ch.next(['start'], 20), /stopped answering/);
  hear({ origin: 'https://good', source: peerWindow, data: msg('start') });
  assert.equal((await ch.next(['start'], 20)).type, 'start');
  hear({ origin: 'https://good', source: peerWindow, data: msg('stop', { why: 'No room' }) });
  await assert.rejects(ch.next(['ok'], 20), /No room/);
  ch.send('hello'); assert.deepEqual(sent, [['hello', 'https://good']]);
});

test('same: identical saved data is skipped, anything different is not', () => {
  const rec = (n) => ({ __att: 1, type: 'application/pdf', bytes: Uint8Array.from([1, 2, n]).buffer, list: [{ a: null }], at: new Date(5) });
  assert.ok(M.same(rec(3), rec(3)));
  for (const other of [rec(4), { ...rec(3), extra: undefined }, { ...rec(3), list: { 0: { a: null } } }, { ...rec(3), at: new Date(6) }, { ...rec(3), bytes: new Uint8Array([1, 2, 3]) }, null, 'x']) assert.ok(!M.same(rec(3), other));
  assert.ok(M.same(Uint8Array.from([1, 2]), Uint8Array.from([1, 2])) && !M.same(Uint8Array.from([1, 2]), Uint8Array.from([1])));
});

test('the writer refuses a database or store it doesn’t know', async () => {
  const { stage } = M.createWriter({ open() { throw new Error('must not open'); } });
  await assert.rejects(stage({ db: 'other', store: 'x', key: 1, value: 1 }), /recognise/);
  await assert.rejects(stage({ db: 'bandleaderhq', store: 'constructor', key: 1, value: 1 }), /recognise/);
  await assert.rejects(stage({ db: 'bandleaderhq', store: 'attachments', key: 1, value: null }), /recognise/);
});

test('the page ships with its script, offline too', () => {
  const root = path.join(__dirname, '..'), sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), html = fs.readFileSync(path.join(root, 'move.html'), 'utf8');
  assert.ok(sw.includes("'./move.html'") && sw.includes("'./move.js'") && html.includes('src="./move.js"'));
  assert.ok(!/innerHTML|insertAdjacentHTML|document\.write/.test(html), 'text from the other page never becomes HTML');
});

test('only the old address offers the move, and "Later" holds for a week', () => {
  const { moveNoticeDue, MOVE_LATER_MS } = require('./extract-algorithm.js');
  const OLD = 'quantumq1981.github.io', now = 1798500000000;
  assert.equal(moveNoticeDue(OLD, null, now), true);
  for (const host of ['bandmaverickpro.com', 'www.bandmaverickpro.com', 'localhost', '']) assert.equal(moveNoticeDue(host, null, now), false, host);
  assert.equal(moveNoticeDue(OLD, String(now - 1000), now), false);
  assert.equal(moveNoticeDue(OLD, String(now - MOVE_LATER_MS), now), true);
  for (const odd of ['junk', String(now + 1e9)]) assert.equal(moveNoticeDue(OLD, odd, now), true, odd); // damaged, or a clock that was wrong
  assert.ok(!/MOVE_LATER_KEY = 'setlist_/.test(fs.readFileSync(path.join(__dirname, '../index.src.html'), 'utf8')), 'a setlist_ key would lock a second tab');
});
