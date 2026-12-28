'use strict';
// Static file server for the UI audit drives. No dependencies, so `npm test` covers it
// (test/ui-audit-server.test.js). Bound to 127.0.0.1 only, and every request is resolved
// strictly inside the served root.
const http = require('http');
const fs = require('fs');
const path = require('path');

const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.jsx': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.woff2': 'font/woff2', '.webp': 'image/webp' };

// Resolve a request path to a file strictly inside `root`, or null. Decoding happens first, so
// encoded traversal ("..%2f") is normalised by path.resolve and then rejected; the separator in
// the prefix check stops a sibling folder that merely starts with the same name
// ("/repo-evil" vs "/repo") from passing.
function resolveInRoot(root, urlPath) {
  let p;
  try { p = decodeURIComponent(String(urlPath).split('?')[0]); } catch { return null; }
  if (p.includes('\0')) return null;
  if (p === '/' || p === '') p = '/index.html';
  const base = path.resolve(root);
  const f = path.resolve(base, '.' + path.posix.normalize('/' + p));
  if (f !== base && !f.startsWith(base + path.sep)) return null;
  return f;
}

// Local static server for the drives. Bound to the loopback interface only, so nothing else on
// the network can reach it while a drive runs.
function serve(root) {
  return new Promise(res => {
    const srv = http.createServer((req, rsp) => {
      let f = resolveInRoot(root, req.url);
      if (f && fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); // several apps under one address
      if (!f || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rsp.writeHead(404); return rsp.end(); }
      rsp.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(rsp);
    });
    srv.listen(0, '127.0.0.1', () => res({ srv, url: `http://127.0.0.1:${srv.address().port}/` }));
  });
}

module.exports = { serve, resolveInRoot };
