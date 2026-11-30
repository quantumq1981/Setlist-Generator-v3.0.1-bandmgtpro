// Time-to-first-render (load-time) for one or more builds of the app.
// Usage: node loadtime.js '{"current":"../.."}' '[1,4]' 5   (builds JSON, CPU throttle rates, runs)
// Fresh browser context per run (cold cache, no service worker). CDN libs answered from local npm copies (zero network time),
// so the numbers isolate CPU work: parsing, Babel compile, React mount.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const NM = path.join(__dirname, 'node_modules');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.jsx': 'application/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const serve = root => new Promise(res => { const s = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(root, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }); s.listen(0, () => res({ s, url: `http://localhost:${s.address().port}/` })); });
const median = a => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
(async () => {
  const builds = JSON.parse(process.argv[2]); const rates = JSON.parse(process.argv[3]); const runs = +process.argv[4] || 5;
  const browser = await chromium.launch();
  const rows = [];
  for (const [name, root] of Object.entries(builds)) {
    const { s, url } = await serve(root);
    for (const rate of rates) {
      const ready = [], dcl = [], script = [], longest = [];
      for (let i = 0; i < runs; i++) {
        const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1024, height: 768 } });
        await ctx.route('https://cdn.jsdelivr.net/npm/**', async route => { const u = new URL(route.request().url()); const m = u.pathname.match(/^\/npm\/(@[^/]+\/[^@/]+|[^@/]+)@[^/]+\/(.*)$/); const f = m && path.join(NM, m[1], m[2]); if (f && fs.existsSync(f)) return route.fulfill({ path: f, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/javascript' } }); return route.abort(); });
        await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
        const page = await ctx.newPage();
        const errs = []; page.on('pageerror', e => errs.push(String(e)));
        await page.addInitScript(() => {
          window.__lt = []; try { new PerformanceObserver(l => l.getEntries().forEach(e => window.__lt.push(e.duration))).observe({ type: 'longtask', buffered: true }); } catch {}
          new MutationObserver((_, o) => { if (document.querySelector('.app-container .panel')) { window.__ready = performance.now(); o.disconnect(); } }).observe(document, { childList: true, subtree: true });
        });
        const cdp = await ctx.newCDPSession(page);
        await cdp.send('Performance.enable');
        if (rate > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate });
        await page.goto(url, { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => window.__ready, null, { timeout: 120000, polling: 50 });
        const m = await page.evaluate(() => ({ ready: window.__ready, dcl: performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd, lt: Math.max(0, ...window.__lt) }));
        const pm = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
        ready.push(m.ready); dcl.push(m.dcl); script.push(pm.ScriptDuration * 1000); longest.push(m.lt);
        if (errs.length) console.log('  page errors', name, errs.slice(0, 2));
        await ctx.close();
      }
      const row = { build: name, cpu: rate + 'x', firstRenderMs: Math.round(median(ready)), minMs: Math.round(Math.min(...ready)), maxMs: Math.round(Math.max(...ready)), scriptMs: Math.round(median(script)), longestTaskMs: Math.round(median(longest)) };
      rows.push(row); console.log(JSON.stringify(row));
    }
    s.close();
  }
  
  await browser.close();
})();
