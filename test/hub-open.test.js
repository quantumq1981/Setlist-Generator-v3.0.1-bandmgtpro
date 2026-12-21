'use strict';
// Hub → apps (CLAUDE.md §9bk): which family app takes a song's attachment, and the envelope it gets.
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('./extract-algorithm.js');
const FC = require('../vendor/family-contract.js');

const NOW = new Date('2026-12-21T12:00:00.000Z');
const SONG = { id: 's1', title: 'Mustang Sally', artist: 'Wilson Pickett', key: 'C', bpm: '104', style: 'soul' };
const HUB = { app: 'bandleaderhq', bandId: 'b1', songId: 's1' };
const ids = (att) => A.hubOpenTargets(att).map(t => t.id);
const bytes = (s) => new TextEncoder().encode(s);

test('targets by file type', () => {
  assert.deepEqual(ids({ name: 'a.cho' }), ['pro']);
  assert.deepEqual(ids({ name: 'a.txt', mime: 'text/plain' }), ['pro']);
  assert.deepEqual(ids({ name: 'a.musicxml' }), ['pro', 'edit', 'decode']);
  assert.deepEqual(ids({ name: 'a.xml' }), ['pro', 'edit', 'decode']);
  assert.deepEqual(ids({ name: 'a.mxl' }), ['edit', 'decode']);
  assert.deepEqual(ids({ name: 'a.gp5' }), ['edit', 'decode']);
  assert.deepEqual(ids({ name: 'a.ptb' }), ['decode']);
  assert.deepEqual(ids({ name: 'a.MID' }), ['edit']);
  assert.deepEqual(ids({ name: 'a.pdf', mime: 'application/pdf' }), ['decode', 'scan']);
  assert.deepEqual(ids({ name: 'photo', mime: 'image/jpeg' }), ['scan']);
  assert.deepEqual(ids({ name: 'a.abc' }), []);
  assert.deepEqual(ids({ name: 'a.mp3' }), []);
  assert.deepEqual(ids({ name: 'weird.bin', mime: 'application/octet-stream' }), []);
  assert.deepEqual(ids(null), []);
});

test('every target names a real channel and app', () => {
  for (const name of ['a.cho', 'a.xml', 'a.gp', 'a.ptb', 'a.mid', 'a.pdf', 'a.png']) {
    for (const t of A.hubOpenTargets({ name })) {
      assert.ok(FC.CHANNELS[t.channel], `${name} → ${t.channel}`);
      assert.equal(FC.CHANNELS[t.channel].app, t.app, `${name} → ${t.id}`);
      assert.ok(t.label.length > 0);
    }
  }
});

test('hubRefFor needs both ids', () => {
  assert.deepEqual(A.hubRefFor('b1', 's1'), HUB);
  assert.equal(A.hubRefFor('', 's1'), null);
  assert.equal(A.hubRefFor('b1', undefined), null);
});

test('a ChordPro attachment goes to Pro as chordpro text, with the song reference', () => {
  const att = { name: 'Sally.cho' };
  const [pro] = A.hubOpenTargets(att);
  const r = A.buildHubHandoff(pro, SONG, att, { bytes: bytes('{title: Mustang Sally}\n[C7]Mustang') }, { now: NOW, hub: HUB, origin: 'https://quantumq1981.github.io' });
  assert.equal(r.ok, true);
  assert.equal(r.key, 'csm:handoff:v1');
  assert.equal(r.url, 'https://quantumq1981.github.io/chord-sheet-maker-pro/?import=handoff');
  const env = JSON.parse(r.json);
  assert.deepEqual(env.formats, { chordpro: '{title: Mustang Sally}\n[C7]Mustang' });
  assert.equal(env.title, 'Mustang Sally');
  assert.equal(env.source, 'bandleaderhq');
  assert.deepEqual(env.hub, HUB);
  assert.equal(FC.readChartEnvelope(r.json).ok, true);
});

test('MusicXML text goes to Pro as musicxml', () => {
  const att = { name: 'a.musicxml' };
  const r = A.buildHubHandoff(A.hubOpenTargets(att)[0], SONG, att, { bytes: bytes('<score-partwise/>') }, { now: NOW });
  assert.deepEqual(JSON.parse(r.json).formats, { musicxml: '<score-partwise/>' });
  assert.equal(JSON.parse(r.json).hub, undefined, 'no hub ref when none was given');
});

test('Guitar Pro goes to Write as a file, and to Tab Translator to decode', () => {
  const att = { name: 'riff.gp5' };
  const [edit, decode] = A.hubOpenTargets(att);
  const gp = new Uint8Array([0x18, 0x46, 0x49, 0x43, 0x48, 0x54]);
  const e = A.buildHubHandoff(edit, SONG, att, { bytes: gp }, { now: NOW, hub: HUB, origin: '' });
  assert.equal(e.key, 'csm:edit:v1');
  assert.equal(e.url, '/chord-sheet-maker/?import=edit');
  assert.deepEqual(JSON.parse(e.json), { v: 1, source: 'bandleaderhq', createdAt: NOW.toISOString(), hub: HUB, open: 'write', b64: Buffer.from(gp).toString('base64'), title: 'Mustang Sally', filename: 'riff.gp5' });
  const d = A.buildHubHandoff(decode, SONG, att, { bytes: gp }, { now: NOW, origin: '' });
  assert.equal(d.key, 'ttp:decode:v1');
  assert.equal(d.url, '/Tab-Translator-Pro/?import=decode');
  assert.equal(JSON.parse(d.json).intent, undefined);
});

test('a photo of a chart goes to Scan', () => {
  const att = { name: 'chart.jpg', mime: 'image/jpeg' };
  const r = A.buildHubHandoff(A.hubOpenTargets(att)[0], SONG, att, { bytes: new Uint8Array([0xff, 0xd8, 0xff]) }, { now: NOW });
  assert.equal(JSON.parse(r.json).intent, 'scan');
});

test('missing bytes and oversized files are refused with a sentence', () => {
  const att = { name: 'a.gp' };
  const [edit] = A.hubOpenTargets(att);
  const miss = A.buildHubHandoff(edit, SONG, att, { bytes: null }, { now: NOW });
  assert.equal(miss.ok, false);
  assert.match(miss.reason, /isn't stored on this device/);
  const big = A.buildHubHandoff(edit, SONG, att, { bytes: new Uint8Array(3_400_000) }, { now: NOW });
  assert.equal(big.ok, false);
  assert.match(big.reason, /too large/);
});

test('start a chart in Pro from the song details', () => {
  assert.equal(A.hubStartChartCsmpn(SONG), 'Title: Mustang Sally\nComposer: Wilson Pickett\nKey: C\nTempo: 104\nStyle: Soul\n\n- Chart\n');
  assert.equal(A.hubStartChartCsmpn({}), 'Title: Untitled\n\n- Chart\n');
  const r = A.buildHubHandoff({ channel: 'chart' }, SONG, null, { start: true }, { now: NOW, hub: HUB });
  assert.equal(r.ok, true);
  const env = JSON.parse(r.json);
  assert.match(env.formats.csmpn, /^Title: Mustang Sally\n/);
  assert.deepEqual(env.hub, HUB);
});

test('song metadata cannot inject chart lines', () => {
  const csmpn = A.hubStartChartCsmpn({ title: 'A\n- Verse\n| C |', key: 'G\nTempo: 999' });
  assert.equal(csmpn.split('\n').filter(l => /^- /.test(l)).length, 1, 'only the one - Chart section');
  assert.ok(!/^Tempo:/m.test(csmpn));
});
