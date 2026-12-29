// Runs code in Safari on the iPhone simulator, without a browser driver. No dependencies.
//
// A small server on this Mac passes the live sites through under http://localhost (the simulator shares the Mac's
// network) and adds one script to each page. That script asks for the next piece of code, runs it and sends the
// answer back. `simctl openurl` is all it needs from the simulator, so it does not depend on safaridriver, which times out on
// GitHub's Intel Macs. The pages are the live bytes; the one thing changed is the page's own CSP tag, which would
// stop the script.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';

const sh = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 26, ...opts });
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CALL = '/__iphone-check/';
const LOAD_MS = 240000; // GitHub's Macs are sometimes this slow; a page that is broken still never loads

/** The newest iPhone simulator on this Mac, booted. */
export function bootPhone() {
  const { devices } = JSON.parse(sh('xcrun', ['simctl', 'list', 'devices', 'available', '--json']));
  const version = (runtime) => (runtime.match(/iOS-(\d+)-(\d+)/) || []).slice(1).map(Number);
  const phones = Object.entries(devices)
    .filter(([runtime]) => /iOS-/.test(runtime))
    .sort(([a], [b]) => version(b)[0] - version(a)[0] || version(b)[1] - version(a)[1])
    .flatMap(([runtime, list]) => list.filter((d) => /^iPhone/.test(d.name)).map((d) => ({ ...d, ios: version(runtime).join('.') })));
  const phone = phones.find((d) => /^iPhone \d+$/.test(d.name)) || phones[0];
  if (!phone) throw new Error('No iPhone simulator on this machine');
  if (phone.state !== 'Booted') sh('xcrun', ['simctl', 'boot', phone.udid]);
  sh('xcrun', ['simctl', 'bootstatus', phone.udid, '-b'], { stdio: 'ignore', timeout: 900000 });
  return {
    ...phone,
    open: (url) => sh('xcrun', ['simctl', 'openurl', phone.udid, url], { timeout: 120000 }),
    shot: (file) => sh('xcrun', ['simctl', 'io', phone.udid, 'screenshot', '--type=png', file], { stdio: 'ignore', timeout: 60000 }),
  };
}

// In every page: ask, run, answer. POST only, so the apps' service workers leave the calls alone. An answer that
// gets lost on the way is sent again: the code has run by then, and must not run twice.
export const AGENT = `(function () {
  var me = Date.now().toString(36) + Math.random().toString(36).slice(2), send = window.fetch.bind(window);
  function post(what, body) { return send('${CALL}' + what, { method: 'POST', body: JSON.stringify(body) }); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function answer(body, tries) { return post('done', body).catch(function (e) { if (!tries) throw e; return wait(500).then(function () { return answer(body, tries - 1); }); }); }
  function next() {
    post('next', { page: me, href: location.href, ua: navigator.userAgent }).then(function (r) { return r.json(); }).then(function (job) {
      if (!job.code) return;
      Promise.resolve().then(function () { return (0, eval)(job.code); }).then(
        function (v) { return answer({ id: job.id, v: v === undefined ? null : v }, 20); },
        function (e) { return answer({ id: job.id, e: String((e && e.message) || e) }, 20); });
    }).catch(function () { return wait(500); }).then(next);
  }
  next();
})();`;

const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', webmanifest: 'application/manifest+json', wasm: 'application/wasm', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg' };

/** One file from the live site. GitHub's Macs drop a request now and then; that must not read as a broken app. */
export async function fetchLive(url, { get = fetch, tries = 5, waitMs = 1000 } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    if (i) await sleep(waitMs * i);
    try {
      const res = await get(url, { redirect: 'manual', signal: AbortSignal.timeout(20000) });
      return { status: res.status, type: res.headers.get('content-type') || 'application/octet-stream', location: res.headers.get('location'), body: Buffer.from(await res.arrayBuffer()) };
    } catch (e) { last = e; }
  }
  throw new Error(`${url} could not be fetched in ${tries} tries: ${last.message}`);
}

/** One file of a site: from the live origin, or from a folder on this machine (`dirs`: first path part → folder). */
async function read(url, origin, dirs) {
  const [, first, rest] = url.pathname.match(/^\/([^/]*)\/?(.*)$/);
  const dir = dirs[decodeURIComponent(first)];
  if (!dir) {
    return fetchLive(origin + url.pathname + url.search);
  }
  const file = path.resolve(dir, decodeURIComponent(rest) || 'index.html');
  if (!file.startsWith(path.resolve(dir) + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return { status: 404, type: 'text/plain', body: Buffer.from('not found') };
  return { status: 200, type: TYPES[path.extname(file).slice(1)] || 'application/octet-stream', body: fs.readFileSync(file) };
}

/** Serves the sites and hands code to whichever page is open. */
export async function startBridge({ origin, dirs = {}, port = 8173 }) {
  const jobs = []; // waiting to be fetched by the page
  const sent = new Map(); // fetched, not answered: id → { page, settle }
  const state = { page: null, href: '', ua: '', pages: 0 };
  let waiting = null, count = 0;

  const give = () => { if (waiting && jobs.length) { const job = jobs.shift(), w = waiting; waiting = null; sent.set(job.id, { page: state.page, settle: job.settle }); w({ id: job.id, code: job.code }); } };
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    try {
      if (url.pathname.startsWith(CALL)) {
        const chunks = []; for await (const c of req) chunks.push(c);
        const body = JSON.parse(Buffer.concat(chunks).toString() || '{}');
        const answer = (o) => { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
        if (url.pathname === CALL + 'done') { const j = sent.get(body.id); sent.delete(body.id); if (j) j.settle(body); return answer({}); }
        if (body.page !== state.page) {
          state.page = body.page; state.pages++; state.ua = body.ua;
          for (const [id, j] of sent) { sent.delete(id); j.settle({ e: 'the page went away' }); }
        }
        state.href = body.href;
        const timer = setTimeout(() => { if (waiting === hand) { waiting = null; answer({}); } }, 10000);
        const hand = (o) => { clearTimeout(timer); answer(o); };
        res.on('close', () => { if (waiting === hand) { clearTimeout(timer); waiting = null; } });
        waiting = hand; give();
        return;
      }
      const f = await read(url, origin, dirs);
      const headers = { 'content-type': f.type, 'cache-control': 'no-cache' };
      if (f.location) headers.location = f.location.replace(origin, '');
      if (/text\/html/.test(f.type)) {
        const html = f.body.toString().replace(/<meta[^>]+http-equiv=["']?Content-Security-Policy[^>]*>/i, '');
        f.body = Buffer.from(/<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (h) => `${h}<script>${AGENT}</script>`) : `<script>${AGENT}</script>${html}`);
      }
      // Compressed as GitHub Pages does, so a check of the download size means something.
      if (/text|javascript|json|svg/.test(f.type) && /gzip/.test(req.headers['accept-encoding'] || '')) { f.body = zlib.gzipSync(f.body); headers['content-encoding'] = 'gzip'; }
      headers['content-length'] = f.body.length;
      res.writeHead(f.status, headers); res.end(req.method === 'HEAD' ? undefined : f.body);
    } catch (e) { if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain' }); res.end(String(e.message)); }
  });
  await new Promise((r, no) => { server.on('error', no); server.listen(port, '127.0.0.1', r); });

  const ask = (code, ms) => new Promise((resolve, reject) => {
    const id = ++count;
    const timer = setTimeout(() => { sent.delete(id); const i = jobs.findIndex((j) => j.id === id); if (i >= 0) jobs.splice(i, 1); reject(new Error(`no answer from the page in ${ms / 1000} s`)); }, ms);
    jobs.push({ id, code, settle: ({ v, e }) => { clearTimeout(timer); if (e !== undefined) reject(new Error('in the page: ' + e)); else resolve(v); } });
    give();
  });
  return { url: `http://localhost:${server.address().port}`, state, ask, close: () => { server.closeAllConnections(); server.close(); } };
}

/** What the checks use. `phone` = { open(url), shot(file) }. */
export function openPage(phone, bridge) {
  const run = (fn, ...args) => bridge.ask(`(${fn}).apply(null, ${JSON.stringify(args)})`, 70000);
  const page = {
    run,
    async goto(url) {
      const before = bridge.state.pages, loaded = () => bridge.state.pages > before;
      if (!before) {
        // Straight after its first start the simulator refuses or drops links for a while.
        for (let end = Date.now() + 480000; !loaded(); ) {
          let why = 'nothing loaded';
          try { phone.open(url); } catch (e) { why = String(e.stderr || e.message).trim().slice(0, 200); }
          for (let i = 0; i < 90 && !loaded(); i++) await sleep(500);
          if (!loaded()) { console.log(`RESULT note Safari has not opened the page yet (${why})`); if (Date.now() > end) throw new Error('Safari never opened the page: ' + why); }
        }
      } else {
        // On a slow Mac the page is gone before its answer gets out. It went where it was sent; that is no crash.
        await bridge.ask(`void setTimeout(function () { location.href = ${JSON.stringify(url)}; }, 50)`, 30000).catch((e) => { if (!/the page went away/.test(e.message)) throw e; });
        for (const end = Date.now() + LOAD_MS; !loaded(); await sleep(100)) if (Date.now() > end) throw new Error(`${url} did not load`);
      }
      await page.until('the page to load', () => document.readyState === 'complete', LOAD_MS);
    },
    async until(what, fn, ms = 30000, ...args) {
      const end = Date.now() + ms;
      let last;
      for (;;) {
        try { last = await run(fn, ...args); if (last) return last; } catch (e) { last = e.message; }
        if (Date.now() > end) throw new Error(`waited ${ms / 1000} s for ${what} (last: ${JSON.stringify(last)})`);
        await sleep(300);
      }
    },
    // A person waits for a button to light up; tapping it before that does nothing.
    tap: (css) => page.until(`${css} to be ready to tap`, (c) => { const e = document.querySelector(c); if (!e || e.disabled) return false; e.click(); return true; }, 30000, css),
    async shot(name) { fs.mkdirSync('iphone-shots', { recursive: true }); phone.shot(`iphone-shots/${name}.png`); },
  };
  return page;
}
