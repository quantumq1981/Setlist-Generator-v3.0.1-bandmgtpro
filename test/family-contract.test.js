'use strict';
/*
 * The vendored family contract (vendor/family-contract.js) is a byte-for-byte copy of the file
 * chord-sheet-maker generates from src/family/familyContract.ts. Never edit it here: regenerate it
 * there (node scripts/build-family-contract.mjs) and copy it, with the golden fixtures, into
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

test('vendored contract is unedited (its body matches its own stamp)', () => {
  const m = text.match(/family-contract-stamp: version=([^;]+); src-sha256=([0-9a-f]{64}); body-sha256=([0-9a-f]{64})/);
  assert.ok(m, 'stamp missing');
  const body = text.slice(text.indexOf("'use strict';\n") + "'use strict';\n".length);
  assert.equal(crypto.createHash('sha256').update(body).digest('hex'), m[3], 'vendor/family-contract.js was edited by hand — regenerate it in chord-sheet-maker');
  assert.equal(m[1], FC.FAMILY_CONTRACT_VERSION);
});

test('vendored contract loads as a browser script and sets window.FamilyContract', () => {
  const win = {};
  new Function('module', 'self', text)(undefined, win);
  assert.equal(win.FamilyContract.FAMILY_CONTRACT_VERSION, FC.FAMILY_CONTRACT_VERSION);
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

test('the build inlines the contract verbatim', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(html.includes(text), 'index.html does not carry vendor/family-contract.js byte-for-byte — run `npm run build`');
  const src = fs.readFileSync(path.join(__dirname, '..', 'index.src.html'), 'utf8');
  const tag = src.indexOf('<script src="./vendor/family-contract.js"></script>');
  assert.ok(tag > 0 && tag < src.indexOf('<script type="text/babel">'), 'the contract must load before the app script');
});
