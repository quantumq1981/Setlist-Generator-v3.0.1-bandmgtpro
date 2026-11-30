// Non-regression drive for Phase B: core flows still work after the layout/dialog changes.
const { launch, openApp } = require('./harness');
const path = require('path');
const fs = require('fs');
const OUT = process.argv[2] || path.join(__dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });
const checks = [];
const ok = (name, cond, extra = '') => { checks.push([name, !!cond]); console.log(cond ? 'PASS' : 'FAIL', name, extra); };
(async () => {
  for (const vp of [{ width: 375, height: 812, touch: true }, { width: 812, height: 375, touch: true }, { width: 1280, height: 900, touch: false }]) {
    const tag = `${vp.width}x${vp.height}`;
    const h = await launch({ context: { viewport: { width: vp.width, height: vp.height }, hasTouch: vp.touch, isMobile: vp.touch } });
    const { page, errors } = await openApp(h.context, h.url);
    ok(`${tag} no horizontal overflow (home)`, await page.evaluate((w) => document.documentElement.scrollWidth <= w + 1 && innerWidth <= w + 1, vp.width));
    await page.click('button:has-text("Generate")'); await page.waitForTimeout(1200);
    const sets = await page.locator('.setlist').count();
    ok(`${tag} generate builds sets`, sets >= 1, `sets=${sets}`);
    ok(`${tag} no horizontal overflow (setlists)`, await page.evaluate((w) => document.documentElement.scrollWidth <= w + 1 && innerWidth <= w + 1, vp.width));
    // every setlist row's controls stay inside its row
    const spill = await page.evaluate(() => [...document.querySelectorAll('.setlist-song')].filter(r => { const rr = r.getBoundingClientRect(); return [...r.querySelectorAll('.song-actions > *, .song-time')].some(c => { const q = c.getBoundingClientRect(); return q.right > rr.right + 1 || q.width < 20; }); }).length);
    ok(`${tag} setlist row controls fit their row`, spill === 0, `spill=${spill}`);
    // move-to-set still works
    const first = await page.locator('.setlist').first().locator('.song-title').first().textContent();
    const sel = page.locator('.setlist').first().locator('.move-to-set-select').first();
    if (await sel.count()) {
      await sel.selectOption({ index: 1 }); await page.waitForTimeout(400);
      const inSet2 = await page.locator('.setlist').nth(1).locator('.song-title').allTextContents();
      ok(`${tag} move-to-set moves the song`, inSet2.includes(first), first);
    }
    // edit modal opens + Escape closes (its own handler)
    await page.locator('.setlist .action-btn[title^="Edit song"]').first().click(); await page.waitForTimeout(300);
    ok(`${tag} ✎ opens song editor`, await page.locator('[aria-label="Edit song"]').count() === 1);
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    ok(`${tag} Esc closes song editor`, await page.locator('[aria-label="Edit song"]').count() === 0);
    // confirm stacked over import: Esc cancels only the confirm
    await page.click('button:has-text("Clear All")'); await page.waitForTimeout(200);
    const confirmUp = await page.locator('[role="alertdialog"]').count();
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    ok(`${tag} Esc cancels confirm dialog, library intact`, confirmUp >= 1 && await page.locator('[role="alertdialog"]').count() === 0 && (await page.locator('.song-item').count()) > 50);
    // venue modal: Esc ignored while add-venue form open, works after
    await page.click('.navpill:has-text("Venues")'); await page.waitForTimeout(300);
    await page.click('button:has-text("+ Add Venue")'); await page.waitForTimeout(300);
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    ok(`${tag} Esc does NOT close venue modal with a form open`, await page.locator('[aria-label="Venues and bookings"]').count() === 1);
    // Find rooms menu fits
    // Stage Mode Esc still exits
    await page.locator('[aria-label="Venues and bookings"] button:has-text("Close")').first().click(); await page.waitForTimeout(300);
    ok(`${tag} venue Close button still closes`, await page.locator('[aria-label="Venues and bookings"]').count() === 0);
    const stageBtn = page.locator('button:has-text("Stage Mode")').first();
    if (await stageBtn.count()) {
      await stageBtn.click(); await page.waitForTimeout(500); ok(`${tag} Stage Mode opens`, await page.locator('[data-testid="stage-chart"]').count() === 1);
      await page.keyboard.press('Escape'); await page.waitForTimeout(150);
      await page.keyboard.press('Escape'); await page.waitForTimeout(300);
      ok(`${tag} Stage Mode opens and Esc exits`, await page.locator('[data-testid="stage-chart"]').count() === 0);
    }
    // keyboard focus ring visible on a nav pill
    await page.focus('.navpill:not(.on)');
    await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab');
    const ring = await page.evaluate(() => { const a = document.activeElement; return a ? getComputedStyle(a).outlineStyle : 'none'; });
    ok(`${tag} focus ring on keyboard focus`, ring !== 'none', ring);
    ok(`${tag} 0 page errors`, errors.length === 0, errors.join(' | '));
    await page.screenshot({ path: `${OUT}/regress-${tag}.png` });
    await h.close();
  }
  const fails = checks.filter(c => !c[1]).length;
  console.log(`\n${checks.length - fails}/${checks.length} passed`);
  process.exit(fails ? 1 : 0);
})();
