'use strict';
/*
 * index.html is GENERATED from index.src.html (+ the three companions) by `npm run build`
 * (scripts/build.js). These checks need no dependencies: they compare the sha256 stamp the
 * build wrote into index.html against the current sources and against index.html itself, so
 * a source edit without a rebuild, or a hand edit of the generated file, fails `npm test`.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { sourceHash, outputHash, STAMP_RE } = require('../scripts/build.js');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const stamp = html.match(STAMP_RE);

test('index.html carries a build stamp', () => {
  assert.ok(stamp, 'index.html has no build stamp — run `npm run build`');
  assert.match(html, /GENERATED FILE: built by scripts\/build\.js/);
});

test('index.html was built from the current sources (run `npm run build` after editing them)', () => {
  assert.equal(stamp[1], sourceHash(), 'index.src.html or a companion changed since the last build — run `npm run build`');
});

test('index.html has not been edited by hand (edit index.src.html and rebuild instead)', () => {
  assert.equal(stamp[2], outputHash(html), 'index.html differs from what the build wrote — edit index.src.html and run `npm run build`');
});

test('the shipped page compiles nothing at runtime', () => {
  assert.doesNotMatch(html, /type="text\/babel"/);
  assert.doesNotMatch(html, /@babel\/standalone/);
  assert.ok(html.includes('<div id="root">'), 'app root element present');
});
