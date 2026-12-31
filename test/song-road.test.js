'use strict';
// A song's notes (written here) and its form (written by Chord Sheet Maker Pro's Road Map) shown as one thing.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const A = require('./extract-algorithm.js');
const FC = require('../vendor/family-contract.js');

const NOTES = JSON.stringify({
  intro_cue: 'Drums alone, two bars.', form_harmony: 'Hits on the chorus.\nWatch the singer for the second verse.', transition_outro: 'End cold.',
  drums: 'Cross-stick in the verse.', general_notes: 'Keep it relaxed.',
});
const SONG = { id: 's1', title: 'Blue Monday Stomp', artist: 'The Examples', key: 'A', bpm: '112', style: 'shuffle', duration: 4, arrangement: NOTES };
const sec = (id, name, type, bars, more) => ({ id, name, type, bars, ...more });
const MASTER = [sec('a', 'Intro', 'INTRO', 4), sec('b', 'Verse 1', 'VERSE', 12), sec('c', 'Chorus', 'CHORUS', 8), sec('d', 'Verse 2', 'VERSE', 12), sec('e', 'Outro', 'OUTRO', 4)];
const FORM = {
  title: SONG.title, updated: '', sections: MASTER, bpm: 112, key: 'A', seconds: 86,
  versions: [{ id: 'v1', label: 'Harbor Wedding', sections: [MASTER[0], { ...MASTER[2], badge: 'SHORT FORM' }, { ...MASTER[4], cues: [{ bar: 3, text: 'Stop' }] }], bpm: 112, key: 'G', seconds: 34 }],
};
const forms = FC.readSongForms(FC.putSongForm(null, { bandId: 'b1', songId: 's1' }, FORM));
const road = (song, o) => A.buildSongRoad(song, { forms, bandId: 'b1', ...o });

test('the notes sit on the sections they speak of, and none is lost', () => {
  const r = road(SONG);
  assert.equal(r.source, 'roadmap');
  assert.deepEqual(r.sections.map(x => x.ideas), [
    ['Drums alone, two bars.'], ['Drums: Cross-stick in the verse.'], ['Hits on the chorus.'],
    ['Watch the singer for the second verse.', 'Drums: Cross-stick in the verse.'], ['End cold.'],
  ]);
  assert.deepEqual(r.whole, ['Keep it relaxed.']);
  assert.equal(r.bars, 40);
  assert.equal(r.seconds, 86);
});

test('an instrument that is switched off is left out; the rest stays', () => {
  const r = road(SONG, { roles: new Set(['bass']) });
  assert.ok(!JSON.stringify(r).includes('Cross-stick'));
  assert.deepEqual(r.sections[0].ideas, ['Drums alone, two bars.']);
});

test('which version a gig plays: the one picked, else the one named after the gig, else the band\u2019s own', () => {
  assert.equal(road(SONG).version, null);
  assert.equal(road(SONG, { gigLabel: ' harbor wedding ' }).version.id, 'v1');
  assert.equal(road({ ...SONG, roadVersion: A.ROAD_MASTER }, { gigLabel: 'Harbor Wedding' }).version, null);
  assert.equal(road({ ...SONG, roadVersion: 'v1' }).version.id, 'v1');
  assert.equal(road({ ...SONG, roadVersion: 'deleted' }).version, null);
  const v = road(SONG, { gigLabel: 'Harbor Wedding' });
  assert.equal(v.sections.length, 3);
  assert.equal(v.sections[1].badge, 'SHORT FORM');
  assert.deepEqual(v.sections[2].cues, [{ bar: 3, text: 'Stop' }]);
  assert.deepEqual(v.whole, ['Keep it relaxed.', 'Not in this version: Watch the singer for the second verse.', 'Not in this version: Drums: Cross-stick in the verse.'].sort((a, b) => v.whole.indexOf(a) - v.whole.indexOf(b)), 'notes for the verses it no longer has stay, and say so');
});

test('what disagrees is said, never settled', () => {
  const song = { ...SONG, arrangement: JSON.stringify({ general_notes: 'Straight 8ths. 119 BPM.' }) };
  assert.deepEqual(road(song, { gigLabel: 'Harbor Wedding' }).warnings, [
    'The notes say 119 BPM; the song is set to 112.', 'The chart is in G; the song is in A.', 'The notes say straight; the song\'s style is shuffle.']);
  assert.equal(song.bpm, '112');
});

test('a segue is checked against the running order', () => {
  const song = { ...SONG, arrangement: JSON.stringify({ transition_outro: 'Segue straight into Red Barn.' }) };
  const titles = [SONG.title, 'Red Barn', 'Green Door'];
  const warn = (next) => road(song, { titles, next }).warnings;
  assert.deepEqual(warn('Red Barn'), []);
  assert.deepEqual(warn('RED BARN / Green Door'), []);
  assert.deepEqual(warn('Green Door'), ['The notes go straight into Red Barn; the next song is Green Door.']);
  assert.deepEqual(warn(null), ['The notes go straight into Red Barn, but this is the last song of the set.']);
  assert.deepEqual(warn(undefined), [], 'not in a set: nothing to check');
});

test('without a Road Map the form comes from the notes, or there is none', () => {
  const spelled = { ...SONG, id: 's2', arrangement: JSON.stringify({ form_harmony: 'Intro: 4 bars\nVerse: 16 bars\nChorus: 8 bars' }) };
  const r = road(spelled);
  assert.equal(r.source, 'notes');
  assert.deepEqual(r.sections.map(x => [x.name, x.bars]), [['Intro', 4], ['Verse', 16], ['Chorus', 8]]);
  assert.equal(A.roadMinutes(spelled, r), null, 'notes give no running time');
  const none = road({ id: 's3', title: 'X', arrangement: 'Just groove.' });
  assert.equal(none.source, null);
  assert.deepEqual(none.whole, ['Just groove.']);
  for (const bad of [null, {}, { id: 's9', arrangement: '{broken' }]) assert.doesNotThrow(() => A.buildSongRoad(bad, null));
});

test('the length is offered only when every bar is known and it is really different', () => {
  assert.equal(A.roadMinutes(SONG, road(SONG)), 1.4);
  assert.equal(A.roadMinutes({ ...SONG, duration: 1.5 }, road(SONG)), null);
  const guessed = FC.readSongForms(FC.putSongForm(null, { bandId: 'b1', songId: 's1' }, { ...FORM, sections: [{ ...MASTER[0], guess: true }, MASTER[1]] }));
  const r = road(SONG, { forms: guessed });
  assert.equal(r.bars, null);
  assert.equal(A.roadMinutes(SONG, r), null);
  assert.equal(A.roadFormLine(r), 'Intro (~4) - Verse 1 (12)');
});

test('the guide prints the form, and reading the guide back does not take it for a note', () => {
  const line = A.roadFormLine(road(SONG, { gigLabel: 'Harbor Wedding' }));
  assert.equal(line, 'Harbor Wedding: Intro (4) - Chorus (8) - Outro (4) = 16 bars, 0:34');
  const [entry] = A.buildArrangementGuideModel([{ name: 'Set 1', songs: [SONG] }], { formOf: () => line });
  assert.equal(entry.form, line);
  assert.ok(!JSON.stringify(entry.arr).includes('16 bars'), 'not in the data a re-import reads');
  assert.equal(A.buildArrangementGuideModel([{ songs: [SONG] }], {})[0].form, '');
  const bare = { id: 's5', title: 'No Notes', arrangement: '' };
  const only = A.buildArrangementGuideModel([{ songs: [bare] }], { formOf: () => 'Intro (4)' });
  assert.deepEqual(only.map(e => [e.title, e.form, e.sections, e.roles]), [['NO NOTES', 'Intro (4)', [], []]], 'a Road Map alone is worth printing');
  assert.deepEqual(A.buildArrangementGuideModel([{ songs: [bare] }], { formOf: () => '' }), []);
  const row = (y, ...items) => ({ y, items: items.map(([x, str, font]) => ({ x, str, font: font || 'n' })) });
  const notes = A.pdfParseArrangementGuideVisible([{ rows: [
    row(1, [20, 'MASTER ARRANGEMENT GUIDE']), row(2, [20, 'SONG # & TITLE'], [180, 'KEY / BPM / STYLE'], [260, 'ARRANGEMENT & HARMONIC DIRECTIVES']),
    row(3, [22, '1'], [50, 'BLUE MONDAY STOMP', 'b'], [262, 'ROAD MAP']), row(4, [262, line]), row(5, [262, 'INTRO / CUE']), row(6, [262, 'Drums alone.']),
  ] }]);
  assert.deepEqual(notes.map(n => n.arr), [{ intro_cue: 'Drums alone.' }]);
});

test('opening a Road Map: the song, its place in the set, and a chart when there is one', () => {
  const hub = A.hubRefFor('b1', 's1');
  const gig = { label: 'Harbor Wedding', set: 1, position: 2, previous: 'Opener', next: 'Closer', version: 'v1' };
  const r = A.buildRoadMapHandoff(SONG, null, null, { hub, gig, origin: 'https://bandmaverickpro.com' });
  assert.equal(r.url, 'https://bandmaverickpro.com/charts/?import=handoff');
  const env = FC.readChartEnvelope(r.json).value;
  assert.equal(env.view, 'roadmap');
  assert.deepEqual(env.gig, gig);
  assert.deepEqual(env.hub, hub);
  assert.match(env.formats.csmpn, /^Title: Blue Monday Stomp/);
  assert.ok(!r.json.includes('Cross-stick'), 'notes are read from their own store, not sent');
  const song = { ...SONG, attachments: [{ name: 'a.pdf', mime: 'application/pdf' }, { name: 'a.mxl' }, { name: 'a.cho' }, { name: 'a.csmpn' }] };
  const att = A.roadChartAttachment(song);
  assert.equal(att.name, 'a.csmpn');
  const text = 'Title: X\n- Verse\n| A | D |';
  assert.equal(FC.readChartEnvelope(A.buildRoadMapHandoff(song, att, new TextEncoder().encode(text), { hub }).json).value.formats.csmpn, text);
  // a chart too big to hand over is left behind, not a dead end
  assert.match(FC.readChartEnvelope(A.buildRoadMapHandoff(song, att, new TextEncoder().encode('x'.repeat(5e6)), { hub }).json).value.formats.csmpn, /^Title: Blue/);
  assert.equal(A.buildRoadMapHandoff(SONG, null, null, {}).ok, false, 'a song with no id has nowhere to come back to');
});

test('the contract reads the store this app writes', () => {
  const src = fs.readFileSync(path.join(__dirname, '../index.src.html'), 'utf8');
  const key = /bandSongs: \(id\) => `([^`$]+)\$\{id\}`/.exec(src);
  assert.ok(key);
  assert.equal(FC.hubSongsKey('b1'), key[1] + 'b1');
  assert.deepEqual([...FC.NOTE_FIELDS].sort(), [...A.ARR_FIELDS].sort());
  assert.ok(!new RegExp('(LS\\.set|setItem)\\(FamilyContract\\.FORMS_KEY').test(src), 'forms are written by Chord Sheet Maker Pro only');
});
