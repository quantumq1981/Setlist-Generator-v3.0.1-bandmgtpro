// Shared headless harness for the UI audit scripts.
// Serves the repo over http, answers jsDelivr npm URLs from ./node_modules (identical bytes,
// so the SRI hashes in index.html still verify), and blocks the service worker so those
// routes apply. Uses the Chromium that ships with the installed `playwright` package.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(process.env.APP_ROOT || path.join(__dirname, '..', '..'));
const NM = path.join(__dirname, 'node_modules');
const { serve: serveDir, resolveInRoot } = require('./static-server'); // loopback-only, root-contained
const serve = (root = ROOT) => serveDir(root);

async function newContext(browser, opts = {}) {
  const context = await browser.newContext({ serviceWorkers: 'block', ...opts });
  await context.route('https://cdn.jsdelivr.net/npm/**', async route => {
    const u = new URL(route.request().url());
    const m = u.pathname.match(/^\/npm\/(@[^/]+\/[^@/]+|[^@/]+)@[^/]+\/(.*)$/);
    const f = m && path.join(NM, m[1], m[2]);
    if (f && fs.existsSync(f)) return route.fulfill({ path: f, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/javascript' } });
    return route.abort();
  });
  await context.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  return context;
}

async function launch(opts = {}) {
  const { srv, url } = await serve();
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const context = await newContext(browser, opts.context);
  return { browser, context, url, close: async () => { await browser.close(); srv.close(); } };
}

async function openApp(context, url, { seed } = {}) {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  if (seed) await page.addInitScript(seed);
  await page.goto(url);
  await page.waitForSelector('.app-container', { timeout: 30000 });
  await page.waitForTimeout(400);
  return { page, errors };
}

module.exports = { launch, newContext, openApp, serve, resolveInRoot };
