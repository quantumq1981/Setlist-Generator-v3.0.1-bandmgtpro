// Open each modal/overlay at a given viewport, check it fits and its close control is on-screen.
const { launch, newContext, openApp } = require('./harness');
const path = require('path');
const fs = require('fs');
const OUT = process.argv[2] || path.join(__dirname, 'out');
const label = process.argv[3] || 'm';
const widths = (process.argv[4] || '320,375,768,1024').split(',').map(Number);

const MODALS = [
  { name: 'venues', open: p => p.click('.navpill:has-text("Venues")') },
  { name: 'bookings', open: p => p.click('.navpill:has-text("Bookings")') },
  { name: 'analytics', open: p => p.click('.navpill:has-text("Analytics")') },
  { name: 'presskit', open: p => p.click('.navpill:has-text("Press Kit")') },
  { name: 'gigs', open: p => p.click('button:has-text("Gig Profiles")') },
  { name: 'roster', open: p => p.click('button:has-text("Roster")') },
  { name: 'bands', open: p => p.click('button:has-text("Manage Bands")') },
  { name: 'import', open: async p => { await p.click('[data-testid="import-menu"] > summary'); await p.click('[data-testid="import-menu"] button:has-text("Import + Normalize")'); } },
  { name: 'matchcharts', open: async p => { await p.click('[data-testid="import-menu"] > summary'); await p.click('[data-testid="match-charts-btn"]'); } },
];

const inspect = () => {
  const vw = innerWidth, vh = innerHeight;
  const cands = [...document.querySelectorAll('.modal-backdrop > *, [class*="overlay"] > *, [role=dialog]')]
    .filter(el => { const r = el.getBoundingClientRect(); return r.width > 150 && r.height > 80; });
  const box = cands.sort((a, b) => b.getBoundingClientRect().width * b.getBoundingClientRect().height - a.getBoundingClientRect().width * a.getBoundingClientRect().height)[0];
  if (!box) return { found: false };
  const r = box.getBoundingClientRect();
  const closeBtn = [...box.querySelectorAll('button')].find(b => /close|✕|×|done|cancel/i.test(b.textContent + (b.getAttribute('aria-label') || '')));
  const cr = closeBtn && closeBtn.getBoundingClientRect();
  const clipped = [...box.querySelectorAll('button, input, select, a')].filter(e => { const q = e.getBoundingClientRect(); return q.width && q.right > vw + 1; }).length;
  return { found: true, cls: box.className.toString().slice(0, 40), left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width), vw, fits: r.left >= -1 && r.right <= vw + 1,
    close: closeBtn ? { text: closeBtn.textContent.trim().slice(0, 12), onScreen: cr.right <= vw + 1 && cr.left >= 0, w: Math.round(cr.width), h: Math.round(cr.height) } : null,
    clippedControls: clipped, role: box.getAttribute('role') || box.parentElement.getAttribute('role'), ariaModal: box.getAttribute('aria-modal') || box.parentElement.getAttribute('aria-modal') };
};

(async () => {
  const h = await launch();
  const rows = [];
  for (const w of widths) {
        for (const m of MODALS) {
      const ctx = await newContext(h.browser, { viewport: { width: w, height: w < 700 ? 800 : 1000 }, hasTouch: true, isMobile: w < 900 });
      const { page, errors } = await openApp(ctx, h.url);
      let res;
      try { await m.open(page); await page.waitForTimeout(350); res = await page.evaluate(inspect); await page.screenshot({ path: path.join(OUT, `${label}-${w}-${m.name}.png`) }); }
      catch (e) { res = { error: String(e).slice(0, 120) }; }
      // Escape closes?
      try { await page.keyboard.press('Escape'); await page.waitForTimeout(200); res.escCloses = !(await page.evaluate(inspect)).found; } catch {}
      rows.push({ w, modal: m.name, ...res, errors: errors.length });
      console.log(w, m.name, JSON.stringify(res), 'errs', errors.length);
      await ctx.close();
    }
  }
  fs.writeFileSync(path.join(OUT, `${label}-modals.json`), JSON.stringify(rows, null, 2));
  await h.close();
})();
