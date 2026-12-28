'use strict';
/*
 * The per-band history store (§9bm): every Generate wrote up to 50 whole setlists per band and
 * nothing ever read them back. The app no longer writes it, clears what is there, and leaves it
 * out of backups, old ones included. Also: a change to a song reaches generated setlists through
 * one helper, so charts added with Match Charts are in Stage Mode at once.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { algorithm } = require('./helpers.js');
const { isRetiredStoreKey, clearRetiredStores, crossTabChangeMakesStale, planBackupRestore, replaceStoresAtomically,
  mapSetlistSongs, addAttachmentsToSong } = algorithm;

const memStorage = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null, getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, dump: () => Object.fromEntries(m) };
};

test('only the history store is retired', () => {
  assert.equal(isRetiredStoreKey('setlist_band_history_v3_default'), true);
  for (const k of ['setlist_band_songs_v3_a', 'setlist_band_snapshots_v3_a', 'setlist_band_gigs_v3_a', 'setlist_bands_v3', 'csmpn_library', '', null, undefined])
    assert.equal(isRetiredStoreKey(k), false, String(k));
});

test('clearRetiredStores removes every band\'s history and nothing else', () => {
  const s = memStorage({ setlist_band_history_v3_a: '[1]', setlist_bands_v3: '[]', setlist_band_history_v3_b: '[2]', setlist_band_songs_v3_a: '[]', 'csm:write:v1': 'x', setlist_band_history_v3_c: '[3]' });
  assert.equal(clearRetiredStores(s), 3);
  assert.deepEqual(s.dump(), { setlist_bands_v3: '[]', setlist_band_songs_v3_a: '[]', 'csm:write:v1': 'x' });
  assert.equal(clearRetiredStores(s), 0);
});

test('clearRetiredStores never throws (storage blocked)', () => {
  assert.equal(clearRetiredStores({ get length() { throw new Error('SecurityError'); } }), 0);
  assert.equal(clearRetiredStores(null), 0);
});

test('clearing the history in one tab does not lock another', () => {
  assert.equal(crossTabChangeMakesStale('setlist_band_history_v3_a'), false);
  assert.equal(crossTabChangeMakesStale('setlist_band_songs_v3_a'), true);
});

test('an old backup restores without its history', () => {
  const stores = { setlist_bands_v3: '[]', setlist_band_songs_v3_a: '[]', setlist_band_history_v3_a: '[1]' };
  const plan = planBackupRestore({ kind: 'full-backup', stores });
  assert.equal(plan.ok, true);
  assert.deepEqual([...plan.storeKeys].sort(), ['setlist_band_songs_v3_a', 'setlist_bands_v3']);
  const s = memStorage({ setlist_band_songs_v3_old: '[]' });
  assert.equal(replaceStoresAtomically(s, stores).ok, true);
  assert.deepEqual(s.dump(), { setlist_bands_v3: '[]', setlist_band_songs_v3_a: '[]' });
});

const sets = () => { const a = [{ songs: [{ id: 'x', duration: 4 }, { id: 'y', duration: 5 }], totalTime: 9 }, { songs: [{ id: 'z', duration: 3 }], totalTime: 3 }]; a.anchorKey = 'C'; a.qualityScores = [{ overall: 70 }]; return a; };

test('mapSetlistSongs changes the songs it is asked to, everywhere, and keeps the readouts', () => {
  const before = sets(), snap = JSON.stringify(before);
  const after = mapSetlistSongs(before, (s) => (s.id === 'y' ? { ...s, duration: 7 } : s));
  assert.equal(after[0].songs[1].duration, 7);
  assert.equal(after[0].totalTime, 11);
  assert.equal(after[1], before[1], 'an untouched set is the same object');
  assert.equal(after.anchorKey, 'C');
  assert.deepEqual(after.qualityScores, before.qualityScores);
  assert.equal(JSON.stringify(before), snap, 'the input is not changed');
});

test('mapSetlistSongs returns the same array when nothing changes', () => {
  const before = sets();
  assert.equal(mapSetlistSongs(before, (s) => s), before);
  assert.equal(mapSetlistSongs(null, (s) => s), null);
  const empty = [];
  assert.equal(mapSetlistSongs(empty, (s) => ({ ...s })), empty);
  const odd = [null, { totalTime: 0 }];
  assert.equal(mapSetlistSongs(odd, (s) => ({ ...s })), odd);
});

test('addAttachmentsToSong adds new charts once', () => {
  const song = { id: 'x', attachments: [{ id: 'a1' }] };
  const next = addAttachmentsToSong(song, [{ id: 'a1' }, { id: 'a2' }]);
  assert.deepEqual(next.attachments, [{ id: 'a1' }, { id: 'a2' }]);
  assert.deepEqual(song.attachments, [{ id: 'a1' }]);
  assert.equal(addAttachmentsToSong(song, [{ id: 'a1' }]), song);
  assert.equal(addAttachmentsToSong(song, undefined), song);
  assert.deepEqual(addAttachmentsToSong({ id: 'n' }, [{ id: 'b' }]).attachments, [{ id: 'b' }]);
});

test('the app neither writes nor names the history store, and charts go through the helper', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'index.src.html'), 'utf8');
  assert.ok(!/bandHistory/.test(src));
  assert.match(src, /clearRetiredStores\(localStorage\)/);
  const attach = src.slice(src.indexOf('const attachChartsToSongs'), src.indexOf('const deleteSong'));
  assert.match(attach, /setSetlists\(prev => mapSetlistSongs\(prev,/);
  const update = src.slice(src.indexOf('const updateSong ='), src.indexOf('const attachChartsToSongs'));
  assert.match(update, /mapSetlistSongs\(prev,/);
});

test('404.html goes to the app, not to the bare address (which is not the app)', () => {
  const page = fs.readFileSync(path.join(__dirname, '..', '404.html'), 'utf8');
  assert.ok(!/url=\/"/.test(page) && !/href="\/"/.test(page));
  const code = page.match(/<script>(.*?)<\/script>/)[1];
  const go = (pathname) => { let to = null; new Function('location', code)({ pathname, replace: (u) => { to = u; } }); return to; };
  assert.equal(go('/Setlist-Generator-v3.0.1-bandmgtpro/nope/x'), '/Setlist-Generator-v3.0.1-bandmgtpro/');
});
