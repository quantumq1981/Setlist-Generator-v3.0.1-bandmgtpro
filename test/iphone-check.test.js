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

test('a page that leaves before it could say so has still been sent on', async () => {
  const { startBridge, openPage } = await bridge();
  const b = await startBridge({ origin: 'https://x', dirs: {}, port: 0 });
  try {
    const post = (what, body) => fetch(`${b.url}/__iphone-check/${what}`, { method: 'POST', body: JSON.stringify(body) }).then((r) => r.json());
    const who = (page) => ({ page, href: 'http://x/', ua: 'test' });
    const answer = async (page) => { const job = await post('next', who(page)); if (job.code) await post('done', { id: job.id, v: true }); return job; };
    const page = openPage({ open() {}, shot() {} }, b);
    b.state.page = 'first'; b.state.pages = 1; // Safari is on a page already
    const went = page.goto(`${b.url}/next/`);
    const job = await post('next', who('first')); // the old page takes the order to leave…
    assert.match(job.code, /location\.href/);
    await answer('second');                       // …and is gone before it answers: the new page is the next to ask
    await went;                                   // that is what was asked for, not a crash

    const lost = assert.rejects(page.run(() => 1), /the page went away/); // any other step the page dies in is one
    await post('next', who('second'));
    await answer('third').catch(() => {});
    await lost;
  } finally { b.close(); }
});

test('an answer that gets lost on the way is sent again', async () => {
  const { AGENT } = await bridge();
  const answers = [];
  let asked = 0, drops = 2;
  const done = new Promise((resolve) => {
    const window = { fetch: async (url, { body }) => {
      if (/next$/.test(url)) return asked++ ? new Promise(() => {}) : { json: async () => ({ id: 7, code: '40 + 2' }) };
      if (drops-- > 0) throw new TypeError('Load failed');
      answers.push(JSON.parse(body)); resolve();
      return {};
    } };
    new Function('window', 'location', 'navigator', 'setTimeout', AGENT)(window, { href: 'x' }, { userAgent: 'y' }, (f) => setImmediate(f));
  });
  await Promise.race([done, new Promise((r) => setTimeout(r, 1000))]);
  assert.deepEqual(answers, [{ id: 7, v: 42 }]);
});

test('a button is tapped once it can be, not while it is still switched off', async () => {
  const { openPage } = await bridge();
  const button = { disabled: true, taps: 0, click() { if (!this.disabled) this.taps++; } };
  let looks = 0;
  const ask = async (code) => { if (++looks === 3) button.disabled = false; return new Function('document', `return ${code}`)({ querySelector: () => button }); };
  await openPage({}, { ask, state: { pages: 1 } }).tap('button');
  assert.equal(button.taps, 1);
});
