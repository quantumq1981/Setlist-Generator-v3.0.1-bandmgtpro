'use strict';
/*
 * The vendored family contract (vendor/family-contract.js) and inbox (vendor/family-inbox.js) are byte-for-byte copies of
 * the files chord-sheet-maker generates from src/family/. Never edit them here: regenerate them
 * there (node scripts/build-family-contract.mjs) and copy them, with the golden fixtures, into
 * test/fixtures/family-contract/.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'vendor', 'family-contract.js');
const FIXTURES = path.join(__dirname, 'fixtures', 'family-contract');
const text = fs.readFileSync(FILE, 'utf8');
const FC = require(FILE);

const VENDORED = ['family-contract.js', 'family-inbox.js', 'band-notes.js'];
const read = (name) => fs.readFileSync(path.join(__dirname, '..', 'vendor', name), 'utf8');

test('the vendored files are unedited (each body matches its own stamp) and of one version', () => {
  for (const name of VENDORED) {
    const src = read(name);
    const m = src.match(/family-contract-stamp: version=([^;]+); src-sha256=([0-9a-f]{64}); body-sha256=([0-9a-f]{64})/);
    assert.ok(m, `${name}: stamp missing`);
    const body = src.slice(src.indexOf("'use strict';\n") + "'use strict';\n".length);
    assert.equal(crypto.createHash('sha256').update(body).digest('hex'), m[3], `vendor/${name} was edited by hand — regenerate it in chord-sheet-maker`);
    assert.equal(m[1], FC.FAMILY_CONTRACT_VERSION, name);
  }
});

test('vendored contract loads as a browser script and sets window.FamilyContract', () => {
  const win = {};
  new Function('module', 'self', text)(undefined, win);
  assert.equal(win.FamilyContract.FAMILY_CONTRACT_VERSION, FC.FAMILY_CONTRACT_VERSION);
  new Function('module', 'self', read('family-inbox.js'))(undefined, win);
  assert.equal(typeof win.FamilyInbox.readInbox, 'function');
  new Function('module', 'self', read('band-notes.js'))(undefined, win);
  assert.equal(typeof win.BandNotes.readNotes, 'function');
});

test('golden fixtures read the same way here as in chord-sheet-maker', () => {
  const names = fs.readdirSync(FIXTURES).filter(f => f.endsWith('.json'));
  assert.ok(names.length >= 10);
  for (const name of names) {
    const r = FC.readEnvelope(name.split('.')[0], JSON.parse(fs.readFileSync(path.join(FIXTURES, name), 'utf8')));
    assert.equal(r.ok, name.includes('.valid'), name);
  }
});

test('the hub app path is this site', () => {
  assert.equal(FC.APP_PATHS.bandleaderhq, '/Setlist-Generator-v3.0.1-bandmgtpro/');
  assert.equal(FC.CHANNELS.hubInbox.app, 'bandleaderhq');
});

test('the build inlines both files verbatim, before the app script', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const src = fs.readFileSync(path.join(__dirname, '..', 'index.src.html'), 'utf8');
  let last = 0;
  for (const name of VENDORED) {
    assert.ok(html.includes(read(name)), `index.html does not carry vendor/${name} byte-for-byte — run \`npm run build\``);
    const tag = src.indexOf(`<script src="./vendor/${name}"></script>`);
    assert.ok(tag > last && tag < src.indexOf('<script type="text/babel">'), `${name} must load in order, before the app script`);
    last = tag;
  }
});
