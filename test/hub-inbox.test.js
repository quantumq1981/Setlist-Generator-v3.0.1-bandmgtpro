'use strict';
// Apps → hub (CLAUDE.md §9bn): what a chart that comes back does to the library. All of it pure.
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('./extract-algorithm.js');
const FC = require('../vendor/family-contract.js');

const PRO = 'chord-sheet-maker-pro';
const PDF = new Uint8Array([37, 80, 68, 70, 45]);
const song = (id, title, extra = {}) => ({ id, status: 'active', title, artist: '', duration: 4, style: 'rock', key: '', bpm: '', ...extra });
const LIB = {
  b1: [song('s1', 'Mustang Sally', { artist: 'Wilson Pickett' }), song('s2', 'Hurt', { artist: 'Nine Inch Nails' }), song('s3', '!!!')],
  b2: [song('s9', 'Cissy Strut', { artist: 'The Meters' })],
};
const lib = (over = {}) => ({ bands: [{ id: 'b1', name: 'Zemba Trio' }, { id: 'b2', name: 'Late Shift' }], activeBandId: 'b1', songsOf: (id) => LIB[id] || [], ...over });
const item = (over = {}) => ({
  id: over.id || 'i1', createdAt: '2026-12-28T10:00:00.000Z',
  envelope: {
    v: 1, source: PRO, createdAt: '2026-12-28T10:00:00.000Z',
    ...('hub' in over ? (over.hub ? { hub: over.hub } : {}) : { hub: { app: 'bandleaderhq', bandId: 'b1', songId: 's1' } }),
    song: { title: 'Mustang Sally', artist: 'Wilson Pickett', key: 'C', bpm: 104, ...(over.song || {}) },
    artifacts: over.artifacts || [
      { kind: 'chart', format: 'csmpn', name: 'Mustang Sally.csmpn', text: 'Title: Mustang Sally\n| C7 |\n' },
      { kind: 'chart', format: 'pdf', name: 'Mustang Sally.pdf', file: 'f1', role: 'stage' },
    ],
  },
  files: over.files || { f1: { name: 'Mustang Sally.pdf', type: 'application/pdf', bytes: PDF.buffer } },
});

test('the song reference wins, even when another song has the title', () => {
  const p = A.planHubInbox(item({ song: { title: 'Hurt' } }), lib());
  assert.equal(p.bandId, 'b1');
  assert.equal(p.songId, 's1');
  assert.equal(p.how, 'ref');
  assert.equal(p.appName, 'Chord Sheet Maker Pro');
});

test('a deleted song or band falls back to the title, and says the song is gone', () => {
  const p = A.planHubInbox(item({ hub: { app: 'bandleaderhq', bandId: 'b1', songId: 'gone' } }), lib());
  assert.deepEqual([p.songId, p.how, p.refLost], ['s1', 'title', true]);
  const q = A.planHubInbox(item({ hub: { app: 'bandleaderhq', bandId: 'gone', songId: 's1' } }), lib());
  assert.deepEqual([q.bandId, q.songId, q.how, q.refLost], ['b1', 's1', 'title', true]);
});

test('no reference: exact title in this band, then in another band, then a guess in this band', () => {
  const by = (title, artist) => { const p = A.planHubInbox(item({ hub: null, song: { title, artist } }), lib()); return [p.bandId, p.songId, p.how]; };
  assert.deepEqual(by('mustang sally!', ''), ['b1', 's1', 'title']);
  assert.deepEqual(by('Cissy Strut', 'The Meters'), ['b2', 's9', 'title']);
  assert.deepEqual(by('Mustang Sally (live)', ''), ['b1', 's1', 'guess']);
  assert.deepEqual(by('Peg', 'Steely Dan'), ['b1', null, 'none']);
});

test('the same title by another artist is only a guess', () => {
  const p = A.planHubInbox(item({ hub: null, song: { title: 'Hurt', artist: 'Johnny Cash' } }), lib());
  assert.deepEqual([p.songId, p.how], ['s2', 'guess']);
});

test('titles without letters or digits never match each other', () => {
  const p = A.planHubInbox(item({ hub: null, song: { title: '???', artist: '' } }), lib());
  assert.equal(p.songId, null);
  assert.equal(A.planHubInbox(item({ hub: null, song: { title: '!!!', artist: '' } }), lib()).songId, 's3');
});

test('no bands and no songs: nothing throws, a new song is the only way', () => {
  const p = A.planHubInbox(item(), { bands: [], activeBandId: null, songsOf: () => [] });
  assert.deepEqual([p.bandId, p.songId, p.how], [null, null, 'none']);
});

test('files: bytes from text, base64 or the inbox, with a name and type Stage Mode understands', () => {
  const files = A.hubInboxFiles(item({
    artifacts: [
      { kind: 'chart', format: 'csmpn', name: 'Sally', text: '| Bb |' },
      { kind: 'chart', format: 'pdf', name: 'Sally', file: 'f1' },
      { kind: 'score', format: 'gp', name: 'Sally.gp5', b64: Buffer.from('gp').toString('base64') },
      { kind: 'chart', format: 'chordpro', name: 'No. 5', text: '[C]la' },
      { kind: 'audio', format: 'mp3', name: '../../x/Take 1.mp3', b64: 'AAAA' },
      { kind: 'chart', format: 'svg', name: 'Sally.svg', text: '<svg/>' },
    ],
  }));
  assert.deepEqual(files.map(f => f.name), ['Sally.csmpn', 'Sally.pdf', 'Sally.gp5', 'No. 5.cho', 'Take 1.mp3', 'Sally.svg']);
  assert.deepEqual(files.map(f => A.resolveChartFormat(f)), ['csmpn', 'pdf', 'guitarpro', 'chordpro', 'audio', 'image']);
  assert.deepEqual(files.map(f => f.kind), ['other', 'leadsheet', 'leadsheet', 'leadsheet', 'audio', 'leadsheet']);
  assert.equal(new TextDecoder().decode(files[0].bytes), '| Bb |');
  assert.deepEqual([...files[1].bytes], [...PDF]);
  assert.equal(files[1].size, PDF.length);
  assert.deepEqual(files.map(f => f.use), ['source', 'stage', 'stage', 'stage', 'audio', 'stage']);
});

test('every format the contract allows can be stored', () => {
  for (const format of FC.HUB_ARTIFACT_FORMATS) {
    const [f] = A.hubInboxFiles(item({ artifacts: [{ kind: 'chart', format, name: 'x', b64: 'AAAA' }] }));
    assert.ok(/^x\.\w+$/.test(f.name) && f.mime.includes('/') && ['stage', 'source', 'audio'].includes(f.use), format);
    const fmt = A.resolveChartFormat(f);
    assert.equal(A.isRenderableChart(fmt), f.use === 'stage', `${format} → ${fmt}: what the sheet says and what Stage Mode does must agree`);
    assert.equal(fmt === 'audio', f.use === 'audio', `${format}: the backing-track player`);
  }
});

test('an editable CSMPN chart is kept but never put on the music stand', () => {
  assert.equal(A.isRenderableChart('csmpn'), false);
  const q = A.buildChartQueue([{ id: 'x', name: 'Set 1', songs: [{ ...song('s1', 'Sally'), attachments: [{ id: 'a', name: 'Sally.csmpn' }, { id: 'b', name: 'Sally.pdf' }] }] }]);
  assert.deepEqual(q.map(e => e.att && e.att.id), ['b']);
});

test('CSMPN opens back in Pro as CSMPN', () => {
  const att = { name: 'Sally.csmpn', mime: 'text/plain' };
  const targets = A.hubOpenTargets(att);
  assert.deepEqual(targets.map(t => t.id), ['pro']);
  const r = A.buildHubHandoff(targets[0], song('s1', 'Mustang Sally'), att, { bytes: new TextEncoder().encode('| C7 |') }, {});
  assert.deepEqual(JSON.parse(r.json).formats, { csmpn: '| C7 |' });
  assert.equal(FC.readChartEnvelope(r.json).ok, true);
});

test('blank key and tempo are filled; different ones are shown, not applied', () => {
  const blank = A.hubSongChange(item(), song('s1', 'Mustang Sally'), new Set());
  assert.deepEqual(blank.fill, { key: 'C', bpm: '104' });
  assert.deepEqual(blank.differs, []);
  const set = A.hubSongChange(item(), song('s1', 'Mustang Sally', { key: 'G', bpm: '112' }), new Set());
  assert.deepEqual(set.fill, {});
  assert.deepEqual(set.differs, [{ field: 'key', yours: 'G', chart: 'C' }, { field: 'bpm', yours: '112', chart: '104' }]);
  const same = A.hubSongChange(item({ song: { key: 'B♭', bpm: 104 } }), song('s1', 'Mustang Sally', { key: 'Bb', bpm: 104 }), new Set());
  assert.deepEqual([same.fill, same.differs], [{}, []]);
});

const saved = (over = {}) => ({ id: 'a1', name: 'Mustang Sally.pdf', mime: 'application/pdf', size: 9, kind: 'chart', marks: [{ id: 'm', label: 'Solo', page: 2 }], from: { app: PRO, name: 'Mustang Sally.pdf' }, ...over });

test('saving again replaces the copy from the same app; your own file or one with ink is kept', () => {
  const at = (atts, ink = []) => A.hubSongChange(item(), song('s1', 'Mustang Sally', { attachments: atts }), new Set(ink)).files[1];
  assert.deepEqual([at([saved()]).earlier.id, at([saved()]).choice], ['a1', 'replace']);
  assert.deepEqual([at([saved()], ['a1']).hasInk, at([saved()], ['a1']).choice], [true, 'both']);
  assert.deepEqual([at([saved({ from: undefined })]).earlier.id, at([saved({ from: undefined })]).choice], ['a1', 'both']);
  assert.equal(at([saved({ from: { app: 'tab-translator-pro', name: 'Mustang Sally.pdf' } })]).choice, 'both');
  assert.equal(at([]).earlier, null);
  // The app's own earlier copy is found even when it had to be renamed beside your file.
  const mine = saved({ id: 'mine', from: undefined }), theirs = saved({ id: 'theirs', name: 'Mustang Sally (2).pdf' });
  assert.equal(at([mine, theirs]).earlier.id, 'theirs');
});

test('replacing keeps the attachment’s id, kind and page marks, so saved gigs and ink follow it', () => {
  const s = song('s1', 'Mustang Sally', { key: 'G', attachments: [{ id: 'x', name: 'other.png' }, saved()] });
  const change = A.hubSongChange(item(), s, new Set());
  const plan = A.hubWritePlan(change, s, change.files.map(f => f.choice), PRO, () => 'new1');
  assert.deepEqual(plan.writes.map(w => [w.id, w.file.name, w.isNew]), [['new1', 'Mustang Sally.csmpn', true], ['a1', 'Mustang Sally.pdf', false]]);
  const after = A.applyHubChange(s, plan.edit);
  assert.deepEqual(after.attachments.map(a => a.id), ['x', 'a1', 'new1']);
  assert.deepEqual(after.attachments[1], { ...saved(), size: PDF.length, rev: 1 });
  assert.deepEqual(after.attachments[2].from, { app: PRO, name: 'Mustang Sally.csmpn' });
  assert.equal(after.key, 'G');
  assert.equal(after.bpm, '104');
  assert.equal(s.attachments.length, 2, 'the song passed in is not changed');
  // Applying it twice (an open edit form and the library) adds nothing twice.
  assert.deepEqual(A.applyHubChange(after, plan.edit).attachments.map(a => a.id), ['x', 'a1', 'new1']);
});

test('keeping both gives the new copy its own name', () => {
  const s = song('s1', 'Mustang Sally', { attachments: [saved(), saved({ id: 'a2', name: 'Mustang Sally (2).pdf' })] });
  const change = A.hubSongChange(item(), s, new Set(['a1', 'a2']));
  let n = 0;
  const plan = A.hubWritePlan(change, s, change.files.map(() => 'both'), PRO, () => `n${++n}`);
  assert.deepEqual(plan.writes.map(w => w.file.name), ['Mustang Sally.csmpn', 'Mustang Sally (3).pdf']);
  assert.equal(plan.edit.add[1].from.name, 'Mustang Sally.pdf', 'the next save still finds it');
});

test('a filled field is filled only while it is still blank', () => {
  const edit = { add: [], replace: [], fill: { key: 'C', bpm: '104' } };
  assert.deepEqual(A.applyHubChange({ key: ' ', bpm: '' }, edit), { key: 'C', bpm: '104', attachments: [] });
  assert.equal(A.applyHubChange({ key: 'E', bpm: '90' }, edit).key, 'E');
});

test('a new song from a chart has what the library needs', () => {
  const s = A.hubNewSong(item(), { title: ' Mustang Sally ', artist: '' }, () => 'n1');
  assert.deepEqual([s.id, s.status, s.title, s.artist, s.duration, s.style], ['n1', 'active', 'Mustang Sally', '', 4, 'midtempo']);
  assert.deepEqual([s.key, s.bpm, s.attachments], ['', '', []]);
});

test('two saves of the same chart waiting: the newest is offered, the older goes with it', () => {
  const a = item({ id: 'old' }), b = item({ id: 'new' });
  const other = item({ id: 'bass', artifacts: [{ kind: 'chart', format: 'pdf', name: 'Mustang Sally — Bass.pdf', file: 'f1' }] });
  const r = A.latestHubItems([a, other, b]);
  assert.deepEqual(r.map(x => [x.item.id, x.older]), [['bass', []], ['new', ['old']]]);
  const elsewhere = item({ id: 'z', hub: { app: 'bandleaderhq', bandId: 'b2', songId: 's9' } });
  assert.equal(A.latestHubItems([a, elsewhere]).length, 2);
});

test('loading a saved gig brings the charts its songs have now', () => {
  const now = [{ ...song('s1', 'Mustang Sally'), attachments: [saved(), { id: 'n', name: 'new.pdf' }] }, song('s2', 'Hurt')];
  const sets = [{ id: 'x', name: 'Set 1', songs: [{ ...song('s1', 'Mustang Sally'), arrangement: 'kept', attachments: [saved()] }, { title: 'From a CSV' }, song('gone', 'Old')] }];
  sets.anchorKey = 'C';
  const out = A.setlistsWithLibraryCharts(sets, now);
  assert.deepEqual(out[0].songs[0].attachments.map(a => a.id), ['a1', 'n']);
  assert.equal(out[0].songs[0].arrangement, 'kept');
  assert.equal(out[0].songs[1], sets[0].songs[1]);
  assert.equal(out[0].songs[2], sets[0].songs[2]);
  assert.equal(out.anchorKey, 'C');
  assert.equal(A.setlistsWithLibraryCharts(sets, [{ ...now[0], attachments: [saved()] }]), sets, 'nothing new: the same sets');
});
