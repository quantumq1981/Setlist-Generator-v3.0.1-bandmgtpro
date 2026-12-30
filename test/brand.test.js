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
  for (const f of ['index.src.html', 'manifest.webmanifest', '404.html', 'about.html', 'sw.js', 'featureHelp.js', 'InfoModal.jsx', 'InfoTrigger.jsx'])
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

test('the introduction opens the app, brings its own files and is there offline', () => {
  const page = read('about.html'), sw = read('sw.js');
  const files = [...page.matchAll(/(?:src|href)="\.\/([^"]*)"|url\(\.\/([^)]+)\)/g)].map((m) => m[1] !== undefined ? m[1] : m[2]);
  assert.ok(files.includes(''), 'a button opens the app');
  for (const f of files.filter(Boolean)) {
    assert.ok(fs.existsSync(path.join(root, f)), `${f} is missing`);
    assert.ok(sw.includes(`'./${f}'`), `${f} is not kept offline`);
  }
  assert.ok(sw.includes("'./about.html'"));
  assert.doesNotMatch(page, /<script|https?:\/\/(?!quantumq1981\.github\.io\/)/, 'no script and nothing from another address');
  assert.match(page, new RegExp('og:image" content="https://[^"]+/assets/og-image\\.jpg"'));
  assert.ok(fs.existsSync(path.join(root, 'assets/fonts/OFL.txt')), 'the fonts travel with their licence');
});

test('the app links to its introduction only while no setlist would be lost', () => {
  assert.match(read('index.src.html'), /\{setlists\.length === 0 && <a className="about-link" href="about\.html">/);
});

test('the ids that saved data hangs on did not follow the rename', () => {
  const src = read('index.src.html');
  assert.match(src, /const ATT_DB = 'bandleaderhq'/, 'the attachments database: a new name = every chart gone');
  assert.match(src, /app: 'bandleaderhq', kind: 'full-backup'/, 'old and new backups name the same app');
  assert.match(read('sw.js'), /OWN_CACHE_PREFIXES = \['bandleaderhq-', 'setlist-generator-shell-'/);
});

/* The family's one orange (docs/FAMILY-DESIGN.md §2 in the chart apps' repos). The press kit and the PDFs keep their own colours. */
test('the app wears the family orange, with dark text on it', () => {
  const src = read('index.src.html');
  const css = src.slice(src.indexOf('<style>'), src.indexOf('</style>'));
  const token = (n) => css.match(new RegExp(`--${n}: *(#[0-9a-f]{6})`))[1];
  for (const n of ['accent', 'accent-text', 'accent-strong', 'energy']) assert.equal(token(n), '#ff6f1a', n);
  assert.equal(token('on-accent'), '#0b0b0f');
  assert.equal(token('info'), '#57d1d6');
  assert.doesNotMatch(css, /#3d7bff|#6b9bff|#2f63e0|61, ?123, ?255|#ff6b35|255, ?107, ?53/, 'the earlier blue and orange');
  for (const rule of css.match(/[^{}]*\{[^{}]*\}/g)) {
    if (/background: var\(--(accent-strong|energy)\)/.test(rule)) assert.doesNotMatch(rule, /color: #fff/, rule.trim());
    if (/:focus/.test(rule)) assert.doesNotMatch(rule, /var\(--accent\)/, `the focus ring is cyan: ${rule.trim()}`);
  }
});

test("Stage Mode's cards take their colours from its contrast setting, so notes can be read on the light one", () => {
  const src = read('index.src.html');
  assert.match(src, /\.stage-cue-card, \.stage-cp \{ --text: var\(--sc-fg\); \}/);
  const light = src.match(/\[data-contrast="light"\] :is\(\.stage-cue-card, \.stage-cp, \.stage-chart-sub\) \{([^}]*)\}/)[1];
  for (const n of ['text-muted', 'chord', 'info']) assert.match(light, new RegExp(`--${n}: #`), n);
});
