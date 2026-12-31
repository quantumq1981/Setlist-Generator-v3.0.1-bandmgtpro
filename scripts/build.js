#!/usr/bin/env node
'use strict';
/*
 * Build: index.src.html (+ featureHelp.js, InfoModal.jsx, InfoTrigger.jsx, vendor/*.js) -> index.html.
 *
 * The source runs Babel Standalone in the browser on every page load (~6.8 s to first render,
 * measured in CLAUDE.md §12 #9). This script performs the SAME transform once, ahead of time:
 * identical presets/plugins/targets to Babel Standalone's default for `text/babel` scripts
 * (see buildBabelOptions in @babel/standalone), minus the inline source maps. So the shipped
 * code is what the browser used to compile, and behaviour is unchanged.
 *
 * Output is still ONE self-contained index.html: the companions are inlined in their original
 * order, the Babel Standalone <script> tag is dropped, and a stamp records sha256 hashes of the
 * sources and of the output so `npm test` (test/build-fresh.test.js, zero dependencies) fails
 * when the sources change without a rebuild or the generated file is edited by hand.
 *
 * Usage: npm install && npm run build      (needs the @babel/standalone devDependency only)
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const SRC = 'index.src.html';
const OUT = 'index.html';
const COMPANIONS = ['featureHelp.js', 'InfoModal.jsx', 'InfoTrigger.jsx'];
// Plain-JS companions inlined VERBATIM (no Babel): vendored files whose bytes are pinned by their own
// stamp (test/family-contract.test.js re-hashes each file).
const PLAIN_COMPANIONS = ['vendor/family-contract.js', 'vendor/family-inbox.js', 'vendor/band-notes.js'];
const STAMP_RE = /<meta name="bandleaderhq-build" content="src-sha256=([0-9a-f]{64}); out-sha256=([0-9a-f]{64}|PENDING)">/;
const BANNER = '<!-- GENERATED FILE: built by scripts/build.js from index.src.html (+ featureHelp.js, InfoModal.jsx, InfoTrigger.jsx).\n     Do not edit. Change the sources and run `npm run build`. -->';

// Babel Standalone's runtime options for a non-module `text/babel` script, minus source maps.
const BABEL_OPTS = {
  presets: ['react', 'env'],
  plugins: ['transform-class-properties', 'transform-object-rest-spread', 'transform-flow-strip-types'],
  targets: { browsers: undefined },
  sourceMaps: false,
};

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');

/** Hash of every input, in a fixed order. Shared with test/build-fresh.test.js. */
function sourceHash(root = ROOT) {
  return sha256([SRC, ...COMPANIONS, ...PLAIN_COMPANIONS].map(f => `\0${f}\n` + fs.readFileSync(path.join(root, f), 'utf8')).join(''));
}
/** Hash of the generated page with its own out-hash blanked. Shared with the test. */
function outputHash(html) {
  return sha256(html.replace(STAMP_RE, (m, src) => m.replace(/out-sha256=[0-9a-f]{64}|out-sha256=PENDING/, 'out-sha256=PENDING')));
}

function compile(code, filename) {
  const Babel = require('@babel/standalone');
  const out = Babel.transform(code, { ...BABEL_OPTS, filename }).code;
  // Inline-script safety: "</script" would end the element early; "<!--" switches the HTML
  // parser into its escaped state. Neither may appear in the inlined code.
  if (out.includes('<!--')) throw new Error(`${filename}: compiled code contains "<!--"`);
  return out.replace(/<\/script/gi, '<\\/script');
}

function build() {
  let html = fs.readFileSync(path.join(ROOT, SRC), 'utf8');
  for (const f of COMPANIONS) {
    const tag = `<script type="text/babel" src="./${f}"></script>`;
    if (!html.includes(tag)) throw new Error(`${SRC}: missing ${tag}`);
    const code = compile(fs.readFileSync(path.join(ROOT, f), 'utf8'), f);
    html = html.replace(tag, () => `<script>/* ${f} — compiled */\n${code}\n</script>`);
  }
  for (const f of PLAIN_COMPANIONS) {
    const tag = `<script src="./${f}"></script>`;
    if (!html.includes(tag)) throw new Error(`${SRC}: missing ${tag}`);
    const code = fs.readFileSync(path.join(ROOT, f), 'utf8');
    if (code.includes('<!--') || /<\/script/i.test(code)) throw new Error(`${f}: contains "<!--" or "</script"`);
    html = html.replace(tag, () => `<script>/* ${f} — vendored, verbatim */\n${code}\n</script>`);
  }
  const blocks = html.match(/<script type="text\/babel">[\s\S]*?<\/script>/g) || [];
  if (blocks.length !== 1) throw new Error(`${SRC}: expected exactly one inline text/babel block, found ${blocks.length}`);
  html = html.replace(/<script type="text\/babel">([\s\S]*?)<\/script>/, (m, code) => `<script>\n${compile(code, SRC)}\n</script>`);
  const babelTag = /\n[ \t]*<script[^>]*src="https:\/\/cdn\.jsdelivr\.net\/npm\/@babel\/standalone@[^"]+"[^>]*><\/script>/;
  if (!babelTag.test(html)) throw new Error(`${SRC}: Babel Standalone <script> tag not found`);
  html = html.replace(babelTag, '');
  if (/text\/babel/.test(html)) throw new Error('a text/babel script survived the build');

  // Banner after the doctype; stamp as the first <head> child.
  html = html.replace(/^(<!doctype html>\n?)/i, `$1${BANNER}\n`);
  html = html.replace(/<head>\n/i, `<head>\n  <meta name="bandleaderhq-build" content="src-sha256=${sourceHash()}; out-sha256=PENDING">\n`);
  if (!STAMP_RE.test(html)) throw new Error('stamp was not written');
  html = html.replace('out-sha256=PENDING', `out-sha256=${outputHash(html)}`);
  fs.writeFileSync(path.join(ROOT, OUT), html);
  return html;
}

module.exports = { sourceHash, outputHash, STAMP_RE, SRC, OUT, COMPANIONS, PLAIN_COMPANIONS };

if (require.main === module) {
  const t0 = Date.now();
  const html = build();
  console.log(`built ${OUT}: ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
