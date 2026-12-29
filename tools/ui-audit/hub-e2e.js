// The whole trip, with the real pages of every app on one address: a song here → another app → Save to Band Maverick Pro →
// the sheet here → the song → Stage Mode. Each app is given as its BUILT site (what its pages.yml publishes):
//   node hub-e2e.js --pro <folder> --ttp <folder> --csm <folder> [width…]     (any of the three; widths default 390 820 1366)
// Or the family's own site, built by the bandmaverickpro.com repo, on its real host name and short paths:
//   node hub-e2e.js --site <folder> [width…]
// Checked per app: the song is known after a reload over there, both files arrive, blanks are filled and nothing the user typed is
// replaced, Stage Mode draws it, and a file opened by hand does not inherit the song.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');
const { newContext, serve } = require('./harness');

const args = process.argv.slice(2);
const sites = {}; const widths = [];
for (let i = 0; i < args.length; i++) { if (args[i].startsWith('--')) sites[args[i].slice(2)] = path.resolve(args[++i]); else if (+args[i]) widths.push(+args[i]); }
const SITE = 'bandmaverickpro.com', own = sites.site; delete sites.site;
const PATHS = own ? { hub: 'app', pro: 'charts', ttp: 'tabs', csm: 'write' } : { hub: 'Setlist-Generator-v3.0.1-bandmgtpro', pro: 'chord-sheet-maker-pro', ttp: 'Tab-Translator-Pro', csm: 'chord-sheet-maker' };
const SHOTS = process.env.SHOTS; // a folder for screenshots
let failed = 0;

let SCORE; // eight bars of G, C and D on a guitar (../iphone-check/tab-score.mjs)
const file = (name) => ({ name, mimeType: 'application/xml', buffer: Buffer.from(SCORE) });

// How each app is reached, what is done there, and how its Share offers the save.
const APPS = {
  pro: {
    async arrive(p, url) {
      await p.evaluate(() => { const r = FamilyContract.buildChartEnvelope({ title: 'Mustang Sally', formats: { csmpn: 'Title: Mustang Sally\nComposer: Wilson Pickett\nKey: G\nTempo: 104\nTime: 4/4\n\n- Verse\n| G7 | % | C7 | G7 |\n| D7 | C7 | G7 | D7 ||\n' } }, { source: 'bandleaderhq', hub: { app: 'bandleaderhq', bandId: 'b1', songId: 's1' } }); if (!r.ok) throw new Error(r.reason); localStorage.setItem('csm:handoff:v1', r.json); });
      await p.goto(url + '?import=handoff');
      await p.waitForFunction(() => /Verse/.test(document.getElementById('source')?.value || ''));
    },
    again: (p) => p.waitForFunction(() => /Verse/.test(document.getElementById('source')?.value || '')),
    other: (p) => p.evaluate(() => { const e = document.getElementById('source'); e.value = 'Title: Peg\n| G | C |'; updatePreview(); }),
    async share(p) { await p.click('#btnShare'); await p.waitForTimeout(300); return p.locator('[data-share="btnSaveToHub"]'); },
    files: [/\.csmpn$/, /\.pdf$/], stage: 'canvas',
  },
  ttp: {
    async arrive(p, url) {
      await p.evaluate((xml) => { const r = FamilyContract.buildDecodeEnvelope({ filename: 'Mustang Sally.musicxml', bytes: new TextEncoder().encode(xml) }, { source: 'bandleaderhq', hub: { app: 'bandleaderhq', bandId: 'b1', songId: 's1' } }); if (!r.ok) throw new Error(r.reason); localStorage.setItem('ttp:decode:v1', r.json); }, SCORE);
      await p.goto(url + '?import=decode'); await APPS.ttp.again(p); await p.waitForTimeout(1500); // the session is saved shortly after
    },
    again: (p) => p.waitForFunction(() => /\d+ bars/.test(document.body.innerText) && !!document.querySelector('[role=toolbar]'), null, { timeout: 30000 }),
    async other(p) { await p.locator('.tdp-nav button[data-dest="open"]').click(); await p.waitForTimeout(300); await p.locator('input[type=file]').first().setInputFiles(file('peg.musicxml')); await p.waitForFunction(() => /peg/.test(document.body.innerText) && !!document.querySelector('[role=toolbar]')); await p.waitForTimeout(500); },
    async share(p) { await p.locator('[role=toolbar] button', { hasText: 'Share' }).first().click(); return p.locator('button', { hasText: 'Save to Band Maverick Pro' }); },
    files: [/\.csmpn$/, /\.svg$/], stage: 'img[src^="blob:"]',
  },
  csm: {
    async arrive(p, url) {
      await p.evaluate((xml) => { const r = FamilyContract.buildEditEnvelope({ title: 'Mustang Sally', filename: 'Mustang Sally.musicxml', bytes: new TextEncoder().encode(xml), open: 'write' }, { source: 'bandleaderhq', hub: { app: 'bandleaderhq', bandId: 'b1', songId: 's1' } }); if (!r.ok) throw new Error(r.reason); localStorage.setItem('csm:edit:v1', r.json); }, SCORE);
      await p.goto(url + '?import=edit'); await APPS.csm.drawn(p); await p.waitForTimeout(1500);
    },
    drawn: (p) => p.waitForFunction(() => document.querySelectorAll('.alphatab-container svg text').length > 5, null, { timeout: 60000 }),
    async again(p) { // after a reload the work is in its Library
      await p.locator('.places-nav button', { hasText: 'Library' }).click(); await p.locator('text=Mustang Sally').first().click(); await APPS.csm.drawn(p);
      await p.locator('button', { hasText: /^Done$/ }).click(); await p.waitForTimeout(600); await APPS.csm.drawn(p);
    },
    async other(p, url) { await p.goto(url); await p.waitForSelector('.open-place'); await p.locator('.open-place input[type=file]').first().setInputFiles(file('peg.musicxml')); await p.waitForSelector('.score-container svg', { timeout: 30000 }); },
    async share(p) { await p.click('.btn-share'); await p.waitForTimeout(400); return p.locator('button', { hasText: 'Save to Band Maverick Pro' }); },
    files: [/\.gp$/], stage: '.stage-guitarpro svg text',
  },
};

async function trip(browser, origin, app, width) {
  const a = APPS[app], tag = `${app} ${width}px`;
  const ok = (what, good, note) => { if (!good) failed++; console.log(`${good ? 'PASS' : 'FAIL'} ${tag}: ${what}${good || note === undefined ? '' : ' | ' + JSON.stringify(note).slice(0, 500)}`); };
  const phone = width < 1000;
  const context = await newContext(browser, { viewport: { width, height: phone ? 844 : 900 }, hasTouch: phone, isMobile: phone });
  const p = await context.newPage(); p.setDefaultTimeout(20000);
  const errors = []; p.on('pageerror', (e) => errors.push(e.message));
  try {
    await p.addInitScript(() => {
      if (localStorage.getItem('seeded')) return;
      const put = (k, v) => localStorage.setItem(k, JSON.stringify(v));
      put('seeded', 1); put('setlist_bands_v3', [{ id: 'b1', name: 'Trio' }]); put('setlist_activeBandId_v3', 'b1');
      put('setlist_band_settings_v3_b1', { numSets: 1, setDuration: 15, setDurations: [15], setLengthMode: 'library' });
      put('setlist_band_songs_v3_b1', [{ id: 's1', status: 'active', title: 'Mustang Sally (our key)', artist: 'Wilson Pickett', duration: 4, style: 'rock', key: '', bpm: '99' }]);
    });
    const hub = `${origin}/${PATHS.hub}/`, url = `${origin}/${PATHS[app]}/`;
    const save = async () => { const row = await a.share(p); await row.scrollIntoViewIfNeeded(); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `hub-${app}-${width}-share.png`) }); await row.click(); await p.waitForURL(`**/${PATHS.hub}/**`, { timeout: 30000 }); await p.waitForSelector('[data-testid="hub-inbox"]'); };
    const waiting = () => p.evaluate(async () => (await FamilyInbox.readInbox(FamilyInbox.idbInboxBackend(), new Date())).items.map((i) => ({ song: i.envelope.hub ? i.envelope.hub.songId : null, title: i.envelope.song.title, files: i.envelope.artifacts.map((x) => x.name) })));

    await p.goto(hub); await p.waitForSelector('.app-container');
    await a.arrive(p, url); await p.reload(); await a.again(p); await save();
    const item = await waiting();
    ok('the song is known after a reload over there, and every file is here', item.length === 1 && item[0].song === 's1' && a.files.every((re, i) => re.test(item[0].files[i])), item);
    await p.click('[data-testid="hub-inbox-add"]'); await p.waitForSelector('[data-testid="hub-inbox"]', { state: 'detached' });
    const song = await p.evaluate(() => JSON.parse(localStorage.getItem('setlist_band_songs_v3_b1'))[0]);
    ok('it is on the song; the blank key is filled, the typed title and tempo stay', song.attachments.length === a.files.length && song.key === 'G' && song.bpm === '99' && song.title === 'Mustang Sally (our key)', song);
    await p.click('button:has-text("Generate")'); await p.waitForTimeout(700); await p.locator('.stage-mode-btn').first().click();
    const drawn = await p.waitForSelector(`[data-testid="stage-chart"] ${a.stage}`, { timeout: 40000 }).then(() => true, () => false); await p.waitForTimeout(500);
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `hub-${app}-${width}-stage.png`) });
    ok('Stage Mode draws it', drawn && !(await p.locator('.stage-err-toast').count()));

    await p.goto(url); await a.again(p).catch(() => {}); await a.other(p, url); await save();
    const next = await waiting();
    ok('a file opened by hand does not inherit the song', next.length === 1 && next[0].song === null, next);
    ok('nothing wider than the screen, no page errors', (await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)) && !errors.length, errors);
  } catch (e) {
    ok('ran to the end', false, e.message);
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `hub-${app}-${width}-error.png`) }).catch(() => {});
  }
  await context.close();
}

(async () => {
  ({ SCORE } = await import('../iphone-check/tab-score.mjs'));
  const apps = Object.keys(APPS).filter((k) => own || sites[k]);
  if (!apps.length) { console.error('Give at least one built site: --pro, --ttp or --csm <folder>, or the whole --site <folder>'); process.exit(2); }
  const root = own || fs.mkdtempSync(path.join(os.tmpdir(), 'family-site-'));
  if (!own) { fs.symlinkSync(path.join(__dirname, '..', '..'), path.join(root, PATHS.hub)); for (const k of apps) fs.symlinkSync(sites[k], path.join(root, PATHS[k])); }
  const { srv, url } = await serve(root);
  const { port } = new URL(url), origin = own ? `http://${SITE}:${port}` : url.replace(/\/$/, '');
  // The real host name, answered by this machine and trusted like https (the apps need a secure page for their storage).
  const args = own ? [`--host-resolver-rules=MAP ${SITE} 127.0.0.1`, `--unsafely-treat-insecure-origin-as-secure=${origin}`, `--proxy-bypass-list=${SITE}`] : [];
  const browser = await chromium.launch({ args, ...(own ? { channel: 'chromium' } : {}) /* the slim headless one ignores the trust flag */, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  for (const w of widths.length ? widths : [390, 820, 1366]) await Promise.all(apps.map((k) => trip(browser, origin, k, w)));
  await browser.close(); srv.close(); if (!own) fs.rmSync(root, { recursive: true, force: true });
  console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e.message.slice(0, 600)); process.exit(1); });
