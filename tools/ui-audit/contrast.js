// WCAG text-contrast scan. For every visible element that directly holds text, compare its
// computed color with the nearest opaque background behind it (a gradient counts as its
// LIGHTEST stop for dark text and its LIGHTEST stop for light text, i.e. the worst case).
// Usage: node contrast.js [outdir]   (APP_ROOT=… to scan another build)
const { launch, openApp } = require('./harness');

const scan = () => {
  const parse = (c) => { const m = c && c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map(x => parseFloat(x)); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const lum = ({ r, g, b }) => [r, g, b].map(v => v / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const bgOf = (el, fg) => {
    for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.backgroundImage && cs.backgroundImage.includes('gradient') && !n.matches('.ide-background, .ide-background__content, body')) {
        const stops = [...cs.backgroundImage.matchAll(/rgba?\([^)]+\)/g)].map(m => parse(m[0])).filter(s => s && s.a > 0.5);
        if (stops.length) return stops.reduce((w, s) => (ratio(fg, s) < ratio(fg, w) ? s : w));
      }
      const c = parse(cs.backgroundColor);
      if (c && c.a >= 0.95) return c;
    }
    return { r: 11, g: 14, b: 22, a: 1 };
  };
  const out = []; let checked = 0;
  for (const el of document.querySelectorAll('body *')) {
    if (!el.childNodes.length || ![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    if (!r.width || !r.height || cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) < 0.6) continue;
    if (el.closest('[disabled], .song-badge, svg, option, .style-badge, [class^="style-"], [class*=" style-"]')) continue; // genre colors + disabled are out of scope
    const fg = parse(cs.color); if (!fg || fg.a < 0.5) continue;
    checked++;
    const size = parseFloat(cs.fontSize), bold = parseInt(cs.fontWeight, 10) >= 700;
    const need = (size >= 24 || (bold && size >= 18.66)) ? 3 : 4.5;
    const cr = ratio(fg, bgOf(el, fg));
    if (cr < need) out.push({ text: el.textContent.trim().slice(0, 28), cls: (el.className || '').toString().slice(0, 30), cr: +cr.toFixed(2), need });
  }
  return { checked, fails: out };
};

(async () => {
  const h = await launch({ context: { viewport: { width: 1280, height: 900 } } });
  const { page, errors } = await openApp(h.context, h.url);
  const res = {};
  res.home = await page.evaluate(scan);
  await page.click('button:has-text("Generate")'); await page.waitForTimeout(1200);
  res.setlists = await page.evaluate(scan);
  await page.click('.navpill:has-text("Venues")'); await page.waitForTimeout(300);
  res.venues = await page.evaluate(scan);
  for (const [k, v] of Object.entries(res)) {
    const groups = {};
    for (const f of v.fails) { const key = `${f.cls || '(none)'} @ ${f.cr}`; groups[key] = (groups[key] || 0) + 1; }
    console.log(`${k}: ${v.fails.length} failing of ${v.checked} text elements`);
    Object.entries(groups).sort((a, b) => b[1] - a[1]).slice(0, 12).forEach(([g, n]) => console.log(`   ${n}× ${g}`));
  }
  console.log('page errors', errors.length);
  await h.close();
})();
