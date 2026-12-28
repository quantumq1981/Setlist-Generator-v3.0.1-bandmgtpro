// One function per check; each drives the live sites and reports through ok(what, good, note).

const cacheCounts = async () => {
  const out = {};
  for (const name of await caches.keys()) out[name] = (await (await caches.open(name)).keys()).length;
  return out;
};

/** A BandLeaderHQ release removes its own old offline files and nobody else's (§9bl). */
export async function offlineFiles({ page, ok, origin }) {
  await page.goto(`${origin}/chord-sheet-maker-pro/`);
  const pro = await page.until('Pro to keep its files offline', async () => {
    const names = (await caches.keys()).filter((n) => n.startsWith('csmp-'));
    return navigator.serviceWorker.controller || names.length ? (await (await caches.open(names[0])).keys()).length > 30 && names[0] : false;
  }, 60000);
  await page.run(async () => {
    for (const n of ['ttp-models', 'audio-neural', 'bandleaderhq-shell-0000-old', 'setlist-generator-shell-v1'])
      await (await caches.open(n)).put('/iphone-check-' + n, new Response('kept?'));
  });
  const before = await page.run(cacheCounts);
  await page.goto(`${origin}/Setlist-Generator-v3.0.1-bandmgtpro/`);
  await page.until('BandLeaderHQ to install and clear its old files', async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    return !!(reg && reg.active && reg.active.state === 'activated') && !(await caches.has('bandleaderhq-shell-0000-old'));
  }, 90000);
  const after = await page.run(cacheCounts);
  ok('Pro keeps its offline files', after[pro] === before[pro] && after[pro] > 30, `${before[pro]} files before, ${after[pro]} after`);
  ok("Tab Translator's downloads stay", after['ttp-models'] === 1 && after['audio-neural'] === 1);
  ok("BandLeaderHQ's own old files go", !('bandleaderhq-shell-0000-old' in after) && !('setlist-generator-shell-v1' in after), Object.keys(after));
  ok('the app is drawn', await page.run(() => !!document.querySelector('.app-container') && document.querySelectorAll('button').length > 20));
  ok('nothing wider than the phone', await page.run(() => document.documentElement.scrollWidth <= innerWidth + 1), await page.run(() => [document.documentElement.scrollWidth, innerWidth]));
  await page.shot('bandleaderhq-portrait');
}
