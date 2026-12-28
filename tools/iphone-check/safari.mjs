// Drives Safari in the iPhone simulator through safaridriver (WebDriver). No dependencies.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';

const PORT = 4723;
const sh = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 26, ...opts });
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
  sh('xcrun', ['simctl', 'bootstatus', phone.udid, '-b'], { stdio: 'ignore', timeout: 300000 });
  return phone;
}

async function call(method, path, body, timeout = 60000) {
  const res = await fetch(`http://127.0.0.1:${PORT}${path}`, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(timeout),
  });
  const json = await res.json().catch(() => ({ value: { error: 'no answer', message: `HTTP ${res.status}` } }));
  if (!res.ok) throw new Error(`${json.value?.error}: ${json.value?.message || ''}`.slice(0, 400));
  return json.value;
}

export async function openSafari(phone) {
  const driver = spawn('safaridriver', ['-p', String(PORT)], { stdio: 'inherit' });
  let gone = null;
  driver.on('error', (e) => { gone = e.message; });
  driver.on('exit', (code) => { gone = `safaridriver ended with ${code}`; });
  // A busy Mac takes its time to start it; it is ready when it answers.
  for (let ready = false, end = Date.now() + 90000; !ready; ) {
    ready = await call('GET', '/status', undefined, 5000).then(() => true, () => false);
    if (ready) break;
    if (gone || Date.now() > end) throw new Error(gone || 'safaridriver did not answer within 90 s');
    await sleep(500);
  }
  const made = await call('POST', '/session', {
    capabilities: { alwaysMatch: { browserName: 'safari', platformName: 'iOS', 'safari:useSimulator': true, 'safari:deviceUDID': phone.udid } },
  }, 240000);
  const S = `/session/${made.sessionId}`;
  await call('POST', `${S}/timeouts`, { script: 60000, pageLoad: 90000, implicit: 0 });
  const el = (e) => Object.values(e)[0];
  const page = {
    capabilities: made.capabilities,
    goto: (url) => call('POST', `${S}/url`, { url }, 100000),
    /** Runs `fn` in the page (it may return a promise) with JSON arguments. */
    async run(fn, ...args) {
      const out = await call('POST', `${S}/execute/async`, {
        script: `const done = arguments[arguments.length - 1], args = Array.prototype.slice.call(arguments, 0, -1);
          Promise.resolve().then(() => (${fn}).apply(null, args)).then((v) => done({ v: v === undefined ? null : v }), (e) => done({ e: String((e && e.message) || e) }));`,
        args,
      }, 70000);
      if (out && out.e) throw new Error('in the page: ' + out.e);
      return out && out.v;
    },
    async until(what, fn, ms = 30000, ...args) {
      const end = Date.now() + ms;
      let last;
      for (;;) {
        try { last = await page.run(fn, ...args); if (last) return last; } catch (e) { last = e.message; }
        if (Date.now() > end) throw new Error(`waited ${ms / 1000} s for ${what} (last: ${JSON.stringify(last)})`);
        await sleep(300);
      }
    },
    find: async (css) => el(await call('POST', `${S}/element`, { using: 'css selector', value: css })),
    async tap(css) { const id = await page.find(css); await call('POST', `${S}/element/${id}/click`, {}); },
    async type(css, text) { const id = await page.find(css); await call('POST', `${S}/element/${id}/value`, { text }); },
    turn: (orientation) => call('POST', `${S}/orientation`, { orientation }).catch((e) => e.message),
    async shot(name) {
      fs.mkdirSync('iphone-shots', { recursive: true });
      sh('xcrun', ['simctl', 'io', phone.udid, 'screenshot', '--type=png', `iphone-shots/${name}.png`], { stdio: 'ignore' });
    },
    async close() { await call('DELETE', S).catch(() => {}); driver.kill(); },
  };
  return page;
}
