// Stage Mode's top bar on phones: the song's title is readable and every button, Exit above all, is on the screen and can be tapped,
// whatever kind of chart is open (a chord sheet adds transpose, an image or PDF adds the pencil). There is no Escape key on a phone.
// node stage-bar.js [out folder for screenshots]
const { launch } = require('./harness');
const path = require('path');
const out = process.argv[2];
let bad = 0;
const ok = (name, good, note = '') => { if (!good) bad++; console.log(good ? 'PASS' : 'FAIL', name, good ? '' : note); };

const CHARTS = [
  { id: 'c1', name: 'chords.cho', mime: 'text/plain', text: '{title: Since I’ve Been Loving You}\n[Cm]Working from [Fm]seven\n' },
  { id: 'c2', name: 'page.svg', mime: 'image/svg+xml', text: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#fff"/></svg>' },
];
const SONG = { id: 's1', status: 'active', title: 'Since I’ve Been Loving You / The Lemon Song', artist: 'Led Zeppelin', duration: 7, style: 'slow blues', key: 'Cm', bpm: '112', attachments: CHARTS.map((c) => ({ id: c.id, name: c.name, mime: c.mime, size: c.text.length, kind: 'leadsheet' })) };

(async () => {
  for (const [w, h] of [[320, 568], [390, 844], [430, 932], [820, 1180]]) {
    const x = await launch({ context: { viewport: { width: w, height: h }, hasTouch: true, isMobile: true } });
    const page = await x.context.newPage();
    await page.addInitScript((song) => {
      if (localStorage.getItem('setlist_bands_v3')) return;
      localStorage.setItem('setlist_bands_v3', JSON.stringify([{ id: 'b1', name: 'Trio' }]));
      localStorage.setItem('setlist_activeBandId_v3', '"b1"');
      localStorage.setItem('setlist_band_songs_v3_b1', JSON.stringify([song]));
      localStorage.setItem('setlist_band_settings_v3_b1', JSON.stringify({ numSets: 1, setDuration: 15, setDurations: [15], setLengthMode: 'library' }));
    }, SONG);
    await page.goto(x.url); await page.waitForSelector('.app-container');
    await page.evaluate((charts) => new Promise((done, no) => {
      const q = indexedDB.open('bandleaderhq', 2);
      q.onupgradeneeded = () => { for (const s of ['attachments', 'annotations']) if (!q.result.objectStoreNames.contains(s)) q.result.createObjectStore(s); };
      q.onerror = () => no(q.error);
      q.onsuccess = () => { const t = q.result.transaction('attachments', 'readwrite'); for (const c of charts) t.objectStore('attachments').put({ __att: 1, type: c.mime, bytes: new TextEncoder().encode(c.text).buffer }, c.id); t.oncomplete = () => { q.result.close(); done(); }; };
    }), CHARTS);
    await page.click('button:has-text("Generate")'); await page.waitForTimeout(700);
    await page.locator('.stage-mode-btn').first().click(); await page.waitForSelector('[data-testid="stage-chart"]'); await page.waitForTimeout(400);
    for (const c of CHARTS) {
      await page.locator('[data-testid="stage-chart"] button', { hasText: c.name.split('.')[0] }).first().click({ timeout: 1500 }).catch(() => {}); // the chip that switches between a song's charts
      await page.keyboard.press(c === CHARTS[0] ? 'Home' : 'ArrowRight'); await page.waitForTimeout(400);
      const r = await page.evaluate(() => {
        const bar = document.querySelector('.stage-chart-bar'), t = bar.querySelector('.stage-chart-title');
        const lost = [...bar.querySelectorAll('button')].filter((b) => { const q = b.getBoundingClientRect(); const e = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2); return q.left < 0 || q.right > innerWidth + 0.5 || !(e === b || b.contains(e)); }).map((b) => b.textContent.trim());
        return { lost, title: Math.round(t.getBoundingClientRect().width), exit: [...bar.querySelectorAll('button')].some((b) => /Exit/.test(b.textContent)), buttons: bar.querySelectorAll('button').length };
      });
      ok(`${w}px ${c.name}: every button on the screen`, r.exit && !r.lost.length, JSON.stringify(r));
      ok(`${w}px ${c.name}: the title is readable`, r.title >= 110, `${r.title}px`);
      if (out) await page.screenshot({ path: path.join(out, `stage-bar-${w}-${c.id}.png`) });
    }
    await page.locator('.stage-chart-bar button', { hasText: 'Exit' }).tap({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(200);
    ok(`${w}px Exit leaves Stage Mode`, await page.locator('[data-testid="stage-chart"]').count() === 0);
    await x.close();
  }
  console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e.message.slice(0, 500)); process.exit(1); });
