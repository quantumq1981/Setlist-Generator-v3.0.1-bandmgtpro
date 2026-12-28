'use strict';
// The iPhone check passes the live sites through a server on GitHub's Mac, whose network drops a request now and then.
const test = require('node:test');
const assert = require('node:assert/strict');
const bridge = () => import('../tools/iphone-check/bridge.mjs');

test('a dropped request is asked again, and the answer that comes back is the live one', async () => {
  const { fetchLive } = await bridge();
  let n = 0;
  const flaky = async (url) => { if (++n < 3) throw new TypeError('fetch failed'); return new Response('ok ' + url, { status: 200 }); };
  const f = await fetchLive('https://x/app.js', { get: flaky, waitMs: 1 });
  assert.equal(f.body.toString(), 'ok https://x/app.js');
  assert.equal(n, 3);
});

test('a page that is missing is reported as missing, not asked for again', async () => {
  const { fetchLive } = await bridge();
  let n = 0;
  const f = await fetchLive('https://x/none', { get: async () => { n++; return new Response('no', { status: 404 }); }, waitMs: 1 });
  assert.equal(f.status, 404);
  assert.equal(n, 1);
});

test('a network that stays down says so', async () => {
  const { fetchLive } = await bridge();
  await assert.rejects(fetchLive('https://x/a', { get: async () => { throw new TypeError('fetch failed'); }, tries: 3, waitMs: 1 }), /https:\/\/x\/a.*3 tries.*fetch failed/);
});
