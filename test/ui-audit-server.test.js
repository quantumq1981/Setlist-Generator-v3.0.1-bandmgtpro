'use strict';
/*
 * tools/ui-audit/static-server.js serves the repo to the headless drives. It must never hand
 * out a file outside the served folder (encoded "..", or a sibling folder whose name starts
 * with the root's) and must only listen on the loopback interface.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { serve, resolveInRoot } = require('../tools/ui-audit/static-server.js');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'uiaudit-'));
const root = path.join(tmp, 'site');
fs.mkdirSync(root); fs.mkdirSync(path.join(tmp, 'site-evil'));
fs.writeFileSync(path.join(root, 'index.html'), 'ok');
fs.writeFileSync(path.join(tmp, 'site-evil', 'secret.txt'), 'SECRET');
const ATTACKS = ['/../site-evil/secret.txt', '/%2e%2e/site-evil/secret.txt', '/..%2fsite-evil%2fsecret.txt', '/..%2f..%2f..%2f..%2fetc%2fpasswd', '/%00', '/%E0%A4%A'];

test('resolveInRoot keeps every path inside the root', () => {
  assert.equal(resolveInRoot(root, '/'), path.join(root, 'index.html'));
  assert.equal(resolveInRoot(root, '/index.html?x=1'), path.join(root, 'index.html'));
  assert.equal(resolveInRoot(root, '/assets/../index.html'), path.join(root, 'index.html'));
  // ".." is clamped at the root (so a sibling path lands inside it, where nothing exists) or
  // the request is refused outright; either way nothing outside the root is ever reachable.
  for (const a of ATTACKS) {
    const f = resolveInRoot(root, a);
    assert.ok(f === null || f.startsWith(root + path.sep), `${a} resolved outside the root: ${f}`);
  }
  assert.equal(resolveInRoot(root, '/%00'), null, 'NUL byte refused');
  assert.equal(resolveInRoot(root, '/%E0%A4%A'), null, 'malformed encoding refused');
});

test('the server binds to 127.0.0.1 and refuses traversal requests', async () => {
  const { srv } = await serve(root);
  try {
    assert.equal(srv.address().address, '127.0.0.1');
    const get = (p) => new Promise((res, rej) => {
      const req = http.request({ host: '127.0.0.1', port: srv.address().port, path: p }, r => {
        let b = ''; r.on('data', d => { b += d; }); r.on('end', () => res({ status: r.statusCode, body: b }));
      });
      req.on('error', rej); req.end();
    });
    assert.equal((await get('/index.html')).status, 200);
    for (const a of ATTACKS) {
      const r = await get(a);
      assert.equal(r.status, 404, a);
      assert.ok(!r.body.includes('SECRET'), a);
    }
  } finally { srv.close(); }
});
