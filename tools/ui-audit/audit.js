// Responsive + a11y audit across the spec's widths. Usage: node audit.js <outdir> [label]
const { launch, newContext, openApp } = require('./harness');
const fs = require('fs');
const path = require('path');
const OUT = process.argv[2] || path.join(__dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });
const VIEWPORTS = [
  { w: 320, h: 640, touch: true }, { w: 375, h: 812, touch: true }, { w: 414, h: 896, touch: true },
  { w: 768, h: 1024, touch: true }, { w: 820, h: 1180, touch: true }, { w: 1024, h: 768, touch: true },
  { w: 1180, h: 820, touch: true }, { w: 1280, h: 800, touch: false },
];

const measure = () => {
  const vis = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
  const sel = 'button, a[href], input:not([type=hidden]), select, textarea, [role=button], summary, [tabindex="0"]';
  const els = [...document.querySelectorAll(sel)].filter(vis);
  const small = [];
  for (const el of els) {
    const r = el.getBoundingClientRect();
    if (el.type === 'checkbox' || el.type === 'radio') { if (el.closest('label')) continue; }
    if (r.width < 44 || r.height < 44) small.push({ tag: el.tagName.toLowerCase(), cls: (el.className || '').toString().slice(0, 40), text: (el.textContent || el.value || el.getAttribute('aria-label') || el.placeholder || '').trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) });
  }
  const tinyInputs = [...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not([type=color]), select, textarea')].filter(vis).filter(el => parseFloat(getComputedStyle(el).fontSize) < 16).length;
  const unnamed = els.filter(el => (el.tagName === 'BUTTON' || el.getAttribute('role') === 'button') && !(el.textContent || '').trim() && !el.getAttribute('aria-label') && !el.getAttribute('title')).length;
  const unlabeledFields = [...document.querySelectorAll('input:not([type=hidden]):not([type=file]), select, textarea')].filter(vis).filter(el => !el.labels?.length && !el.getAttribute('aria-label') && !el.getAttribute('aria-labelledby') && !el.title).length;
  const overflowX = document.documentElement.scrollWidth - window.innerWidth;
  const offenders = overflowX > 0 ? [...document.querySelectorAll('body *')].filter(vis).filter(el => el.getBoundingClientRect().right > window.innerWidth + 1).slice(0, 8).map(el => `${el.tagName.toLowerCase()}.${(el.className || '').toString().split(' ')[0]}`) : [];
  return { interactive: els.length, small: small.length, smallSample: small.slice(0, 12), tinyInputs, unnamed, unlabeledFields, overflowX, offenders };
};

(async () => {
  const label = process.argv[3] || 'run';
  const report = {};
  const h = await launch();
  for (const vp of VIEWPORTS) {
    const ctx = await newContext(h.browser, { viewport: { width: vp.w, height: vp.h }, hasTouch: vp.touch, isMobile: vp.touch && vp.w < 900, deviceScaleFactor: 1 });
    const { page, errors } = await openApp(ctx, h.url);
    const home = await page.evaluate(measure);
    await page.screenshot({ path: path.join(OUT, `${label}-${vp.w}-home.png`), fullPage: false });
    // generate
    const gen = page.locator('button:has-text("Generate")').first();
    let setl = null;
    if (await gen.count()) {
      await gen.click();
      await page.waitForTimeout(1200);
      setl = await page.evaluate(measure);
      await page.screenshot({ path: path.join(OUT, `${label}-${vp.w}-full.png`), fullPage: true });
    }
    // venue modal
    await page.locator('.navpill:has-text("Venues")').click();
    await page.waitForTimeout(400);
    const venue = await page.evaluate(measure);
    await page.screenshot({ path: path.join(OUT, `${label}-${vp.w}-venues.png`) });
    report[vp.w] = { home, setlist: setl, venue, errors };
    console.log(vp.w, 'home small', home.small, '/', home.interactive, 'ovX', home.overflowX, home.offenders.join(','), '| set small', setl?.small, 'ovX', setl?.overflowX, setl?.offenders?.join(','), '| venue small', venue.small, 'ovX', venue.overflowX, venue.offenders.join(','), '| tinyInputs', home.tinyInputs, 'unnamed', home.unnamed, 'unlabeled', home.unlabeledFields, 'errors', errors.length);
    await ctx.close();
  }
  fs.writeFileSync(path.join(OUT, `${label}-report.json`), JSON.stringify(report, null, 2));
  await h.close();
})().catch(e => { console.error(e); process.exit(1); });
