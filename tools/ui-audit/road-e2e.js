// Arrangement notes here + Road Map in Chord Sheet Maker Pro, with the real pages of both apps on one address:
//   node road-e2e.js --pro <Chord Sheet Maker Pro's built site> [width…]      (default 390 820 1366; SHOTS=<folder> for pictures)
// Checked: the notes in song order, the hand-off with the song's place in the set, a version made over there arriving here by
// itself, its length, a note edited here arriving there by itself, Stage Mode's card, the guide PDF, and that nothing overflows.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');
const { newContext, serve } = require('./harness');

const args = process.argv.slice(2), at = args.indexOf('--pro');
if (at < 0) { console.error('Give --pro <built site>'); process.exit(2); }
const PRO = path.resolve(args[at + 1]), widths = args.filter((a, i) => i !== at + 1 && +a).map(Number);
const SHOTS = process.env.SHOTS, HUB = 'Setlist-Generator-v3.0.1-bandmgtpro';
let failed = 0;

const song = (id, title, more) => ({ id, status: 'active', title, artist: 'The Examples', duration: 4, style: 'rock', key: 'A', bpm: '112', ...more });
const SONGS = [
  song('s1', 'Blue Monday Stomp', { style: 'shuffle', arrangement: JSON.stringify({
    intro_cue: 'Drums alone, two bars.', form_harmony: 'Intro: 4 bars\nVerse 1: 16 bars\nChorus: 8 bars\nVerse 2: 16 bars\nOutro: 4 bars',
    drums: 'Cross-stick in the verse.', general_notes: 'Straight 8ths at 119 BPM.', transition_outro: 'Segue straight into Red Barn.' }) }),
  song('s2', 'Red Barn', { arrangement: JSON.stringify({ general_notes: 'Keep it relaxed.' }) }),
  song('s3', 'Green Door'),
];

async function trip(browser, origin, width) {
  const ok = (what, good, note) => { if (!good) failed++; console.log(`${good ? 'PASS' : 'FAIL'} ${width}px: ${what}${good || note === undefined ? '' : ' | ' + JSON.stringify(note).slice(0, 600)}`); };
  const phone = width < 1000;
  const c = await newContext(browser, { viewport: { width, height: phone ? 844 : 900 }, hasTouch: phone, isMobile: phone, acceptDownloads: true });
  const p = await c.newPage(); p.setDefaultTimeout(15000);
  const errors = []; c.on('page', (x) => x.on('pageerror', (e) => errors.push(e.message))); p.on('pageerror', (e) => errors.push(e.message));
  const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `road-${name}-${width}.png`) }); };
  const flat = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  try {
    await p.addInitScript((songs) => {
      if (localStorage.getItem('seeded')) return;
      const put = (k, v) => localStorage.setItem(k, JSON.stringify(v));
      put('seeded', 1); put('setlist_bands_v3', [{ id: 'b1', name: 'Trio' }]); put('setlist_activeBandId_v3', 'b1');
      put('setlist_band_settings_v3_b1', { numSets: 1, setDuration: 15, setDurations: [15], setLengthMode: 'library', forceCloser: false, useEnergyCurve: false });
      put('setlist_band_songs_v3_b1', songs);
      put('setlist_band_gigs_v3_b1', [{ id: 'g1', name: 'Harbor Wedding', setlists: [{ id: 'x', name: 'Set 1', songs: [songs[0], songs[2], songs[1]], totalTime: 12, duration: 15 }] }]);
    }, SONGS);
    await p.goto(`${origin}/${HUB}/`); await p.waitForSelector('.app-container');
    await p.click('button:has-text("Gig Profiles")'); await p.locator('button', { hasText: /^\W*Load/ }).first().click();
    await p.click('button:has-text("Advance View")');
    const row = (title) => p.locator('.setlist-song').filter({ has: p.locator('.song-title', { hasText: title }) });
    const card = row('Blue Monday Stomp');
    const names = () => card.locator('[data-testid="road-sections"] .road-section-name').allTextContents();
    const warns = () => card.locator('[data-testid="road-warnings"] li').allTextContents();
    ok('the notes are in song order, on the form they spell out', (await names()).join() === 'Intro,Verse 1,Chorus,Verse 2,Outro', await names());
    ok('tempo, feel and segue are questioned', /119 BPM.*112/.test((await warns()).join()) && /straight/.test((await warns()).join()) && /next song is Green Door/.test((await warns()).join()), await warns());
    ok('a song without notes still has its Road Map button', await row('Green Door').locator('[data-testid="road-open"]').isVisible());
    await card.scrollIntoViewIfNeeded(); await shot(p, '1-notes'); ok('nothing wider than the screen', await flat(p));
    await p.click('[data-testid="notes-order-topic"]'); ok('by topic: as they were written', /Drums/.test(await card.locator('.arr-role-display-label').allTextContents().then((x) => x.join())) && !(await card.locator('[data-testid="road-sections"]').count()));
    await p.click('[data-testid="notes-order-song"]');

    const [q] = await Promise.all([c.waitForEvent('page'), card.locator('[data-testid="road-open"]').click()]);
    q.setDefaultTimeout(15000); await q.waitForSelector('#roadMapDialog[open]');
    ok('the Road Map opens on the same form, at this place in the set', await q.locator('.rmSection').count() === 5 && /Set 1, song 1.*Green Door/.test(await q.textContent('#rmGig')), await q.textContent('#rmGig'));
    await q.fill('#rmCommand', 'Delete Verse 2'); await q.press('#rmCommand', 'Enter'); await q.waitForTimeout(300);
    ok('a change makes a version named after the gig', await q.inputValue('#rmName') === 'Harbor Wedding', await q.textContent('#rmStatus')); await shot(q, '2-roadmap');

    await p.bringToFront(); await p.waitForTimeout(300);
    ok('that version is here by itself', (await names()).join() === 'Intro,Verse 1,Chorus,Outro' && await card.locator('[data-testid="road-version"] option:checked').textContent() === 'Harbor Wedding', await names());
    await card.scrollIntoViewIfNeeded(); await shot(p, '3-version'); ok('nothing wider than the screen with a version', await flat(p));
    await card.locator('[data-testid="road-version"]').selectOption('master');
    ok('the band\u2019s own form can be picked back', (await names()).length === 5);
    await card.locator('[data-testid="road-version"]').selectOption({ label: 'Harbor Wedding' });
    const length = await card.locator('.road-length').textContent();
    const use = card.locator('[data-testid="road-use-time"]');
    ok('the version\u2019s length is offered', await use.count() === 1, length);
    await use.click(); await p.waitForTimeout(200);
    const lib = await p.evaluate(() => JSON.parse(localStorage.getItem('setlist_band_songs_v3_b1')).find((s) => s.id === 's1').duration);
    ok('it counts in this set only, the library keeps its own', lib === 4 && !(await use.count()) && !/\b4min/.test(await card.locator('.song-meta').textContent()), [lib, await card.locator('.song-meta').textContent()]);

    await card.locator('.action-btn[title^="Edit song"]').click();
    await p.locator('[role="dialog"] textarea[aria-label="Drums"]').fill('Brushes in the verse.');
    await p.keyboard.press('Control+Enter'); await p.waitForTimeout(400);
    ok('a note edited here is on the open Road Map by itself', /Brushes/.test((await q.locator('.rmNotes li').allTextContents()).join()), await q.locator('.rmNotes li').allTextContents());
    ok('and the gig keeps its length', !/\b4min/.test(await card.locator('.song-meta').textContent()));

    const [dl] = await Promise.all([p.waitForEvent('download'), p.locator('[data-testid="setlist-export-bar"] button', { hasText: 'Guide' }).click()]);
    const file = path.join(os.tmpdir(), `guide-${width}.pdf`); await dl.saveAs(file);
    const back = await p.evaluate(async (b64) => {
      const bytes = Uint8Array.from(atob(b64), (x) => x.charCodeAt(0));
      const doc = await pdfjsLib.getDocument({ data: bytes, isEvalSupported: false }).promise; let t = '';
      for (let i = 1; i <= doc.numPages; i++) t += (await (await doc.getPage(i)).getTextContent()).items.map((x) => x.str).join(' ') + '\n';
      return t;
    }, fs.readFileSync(file).toString('base64'));
    if (SHOTS) fs.copyFileSync(file, path.join(SHOTS, 'road-guide.pdf'));
    ok('the guide prints the gig\u2019s form', /ROAD MAP\s+Harbor Wedding: Intro \(4\)/.test(back), back.slice(0, 500));

    await p.locator('.stage-mode-btn').first().click(); await p.waitForSelector('[data-testid="cue-form"]');
    ok('Stage Mode shows the form', /Harbor Wedding.*Intro4Verse 1/.test((await p.textContent('[data-testid="cue-form"]')).replace(/\s*\n\s*/g, '')), await p.textContent('[data-testid="cue-form"]'));
    await shot(p, '4-stage'); await p.click('[data-testid="cue-full-toggle"]');
    ok('and the notes on it', await p.locator('.stage-cue-card .road-section').count() === 4); await shot(p, '5-stage-full');
    ok('no page errors', !errors.length, errors);
  } catch (e) { ok('ran to the end', false, e.message); await shot(p, 'error').catch(() => {}); }
  await c.close();
}

(async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'family-road-'));
  fs.symlinkSync(path.join(__dirname, '..', '..'), path.join(root, HUB)); fs.symlinkSync(PRO, path.join(root, 'chord-sheet-maker-pro'));
  const { srv, url } = await serve(root);
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  await Promise.all((widths.length ? widths : [390, 820, 1366]).map((w) => trip(browser, url.replace(/\/$/, ''), w)));
  await browser.close(); srv.close(); fs.rmSync(root, { recursive: true, force: true });
  console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e.message.slice(0, 600)); process.exit(1); });
