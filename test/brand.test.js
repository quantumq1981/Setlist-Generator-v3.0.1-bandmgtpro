'use strict';
/* The app is Band Maverick Pro wherever people read a name; the lower-case id `bandleaderhq` is where their data lives
 * (IndexedDB, caches, backups, hand-offs from the other apps) and must never follow a rename. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');

test('no page or offline file still shows an earlier name', () => {
  for (const f of ['index.src.html', 'manifest.webmanifest', '404.html', 'sw.js', 'featureHelp.js', 'InfoModal.jsx', 'InfoTrigger.jsx'])
    assert.doesNotMatch(read(f), /BandLeader ?HQ|Setlist Generator Pro/, f);
  assert.match(read('index.src.html'), /<title>Band Maverick Pro — /);
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.name, 'Band Maverick Pro');
  assert.ok(m.short_name.length <= 13, 'the label under a home-screen icon is cut after about 13 characters');
});

test('every picture the page head, the manifest and the 404 page name is in the repo', () => {
  const src = read('index.src.html');
  const head = src.slice(0, src.indexOf('</head>'));
  const refs = [...head.matchAll(/assets\/[\w.-]+/g), ...read('404.html').matchAll(/assets\/[\w.-]+/g)].map((x) => x[0]);
  refs.push(...JSON.parse(read('manifest.webmanifest')).icons.map((i) => i.src.replace('./', '')));
  assert.ok(refs.length >= 6);
  for (const r of refs) assert.ok(fs.existsSync(path.join(root, r)), `${r} is missing`);
});

test('the ids that saved data hangs on did not follow the rename', () => {
  const src = read('index.src.html');
  assert.match(src, /const ATT_DB = 'bandleaderhq'/, 'the attachments database: a new name = every chart gone');
  assert.match(src, /app: 'bandleaderhq', kind: 'full-backup'/, 'old and new backups name the same app');
  assert.match(read('sw.js'), /OWN_CACHE_PREFIXES = \['bandleaderhq-', 'setlist-generator-shell-'/);
});
