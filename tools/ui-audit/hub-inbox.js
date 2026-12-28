// A chart saved in another family app comes back to its song: node hub-inbox.js [width…]
// The sender is a second tab running the vendored FamilyInbox, as the apps do.
const fs = require('fs');
const path = require('path');
const { launch, openApp } = require('./harness');

const VENDOR = path.join(__dirname, '..', '..', 'vendor');
const PRO = 'chord-sheet-maker-pro';
const widths = process.argv.slice(2).map(Number).filter(Boolean);
let failed = 0;
const ok = (what, good, note = '') => { if (!good) failed++; console.log(`${good ? 'PASS' : 'FAIL'} ${what}${note === '' ? '' : ' | ' + (typeof note === 'string' ? note : JSON.stringify(note))}`); };

// A small two-page PDF, so Stage Mode has something real to draw.
function pdf(words) {
  const objs = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R 4 0 R]/Count 2>>'];
  for (const i of [0, 1]) objs.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 400]/Contents ${5 + i} 0 R/Resources<</Font<</F1 7 0 R>>>>>>`);
  for (const w of [words, 'page two']) { const t = `BT /F1 24 Tf 40 300 Td (${w}) Tj ET`; objs.push(`<</Length ${t.length}>>stream\n${t}\nendstream`); }
  objs.push('<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>');
  let out = '%PDF-1.4\n'; const at = [];
  objs.forEach((o, i) => { at.push(out.length); out += `${i + 1} 0 obj${o}endobj\n`; });
  const xref = out.length;
  return Buffer.from(`${out}xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map(a => String(a).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`);
}

const SONGS = [
  { id: 's1', status: 'active', title: 'Mustang Sally', artist: 'Wilson Pickett', duration: 4, style: 'rock', key: '', bpm: '112', attachments: [] },
  { id: 's2', status: 'active', title: 'Cissy Strut', artist: 'The Meters', duration: 4, style: 'funk', key: 'C', bpm: '90', attachments: [] },
  { id: 's3', status: 'active', title: 'The Thrill Is Gone', artist: 'B.B. King', duration: 5, style: 'rock', key: 'Bm', bpm: '90', attachments: [] },
];
const seed = `(() => { if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded', '1');
  localStorage.setItem('setlist_bands_v3', JSON.stringify([{ id: 'b1', name: 'Trio', icon: 'T' }, { id: 'b2', name: 'Late Shift', icon: 'L' }]));
  localStorage.setItem('setlist_activeBandId_v3', JSON.stringify('b1'));
  localStorage.setItem('setlist_band_songs_v3_b1', JSON.stringify(${JSON.stringify(SONGS)}));
  localStorage.setItem('setlist_band_settings_v3_b1', JSON.stringify({ numSets: 1, setDuration: 15, setDurations: [15], setLengthMode: 'library' }));
  localStorage.setItem('setlist_band_songs_v3_b2', JSON.stringify([{ id: 'x1', status: 'active', title: 'Peg', artist: 'Steely Dan', duration: 4, style: 'rock', key: 'G', bpm: '117' }]));
})();`;

async function run(width) {
  const phone = width < 1000;
  const h = await launch({ context: { viewport: { width, height: phone ? 844 : 900 }, hasTouch: phone, isMobile: phone } });
  const { page, errors } = await openApp(h.context, h.url, { seed });
  const stored = (band = 'b1') => page.evaluate((b) => JSON.parse(localStorage.getItem('setlist_band_songs_v3_' + b)), band);
  const songNow = async (id, band) => (await stored(band)).find(s => s.id === id);
  // The other app: a blank page of the same origin with the two vendored files.
  const app = await h.context.newPage();
  await h.context.route('**/other-app', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>other app</title>' }));
  await app.goto(h.url.replace(/\/[^/]*$/, '/') + 'other-app');
  for (const f of ['family-contract.js', 'family-inbox.js']) await app.addScriptTag({ content: fs.readFileSync(path.join(VENDOR, f), 'utf8') });
  const send = (song, hub, words = 'Mustang Sally', name = 'Mustang Sally') => app.evaluate(([song, hub, bytes, name, source, words]) => FamilyInbox.sendToHub({
    song, artifacts: [
      { kind: 'chart', format: 'csmpn', name: name + '.csmpn', text: `Title: ${name}\n; ${words}\n| C7 | F7 |` },
      { kind: 'chart', format: 'pdf', name: name + '.pdf', type: 'application/pdf', bytes: Uint8Array.from(bytes), role: 'stage' },
    ],
  }, { source, hub }), [song, hub, [...pdf(words)], name, PRO, words]);
  const ref = (songId, bandId = 'b1') => ({ app: 'bandleaderhq', bandId, songId });
  const sheet = page.locator('[data-testid="hub-inbox"]');
  const add = async () => { await page.click('[data-testid="hub-inbox-add"]'); await sheet.waitFor({ state: 'detached', timeout: 8000 }); };
  const waiting = () => page.evaluate(async () => (await FamilyInbox.readInbox(FamilyInbox.idbInboxBackend(), new Date())).items.length);
  const bytesOf = (id) => page.evaluate((id) => new Promise((res) => { const q = indexedDB.open('bandleaderhq'); q.onsuccess = () => { const g = q.result.transaction('attachments').objectStore('attachments').get(id); g.onsuccess = () => { q.result.close(); res(new TextDecoder().decode(g.result.bytes)); }; }; }), id);
  const at = (what) => `${width}px: ${what}`;

  // 1. Band Maverick Pro is open: the sheet appears there, and the tab isn't locked.
  let r = await send({ title: 'Mustang Sally', artist: 'Wilson Pickett', key: 'C', bpm: 104 }, ref('s1'));
  await sheet.waitFor({ timeout: 8000 });
  const says = await sheet.innerText();
  ok(at('the open tab takes it, song chosen'), r.ok && r.hubOpen && (await page.inputValue('[data-testid="hub-inbox-song"]')) === 's1' && /Chord Sheet Maker Pro/.test(says));
  ok(at('it says what it fills in and what it leaves'), /fills in key C\./.test(says) && /your song says 112, this chart says 104/.test(says));
  ok(at('the sheet fits'), await page.evaluate(() => { const b = document.querySelector('.hub-inbox').getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight && document.documentElement.scrollWidth <= innerWidth; }));
  if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `hub-inbox-${width}.png`) });
  await add();
  let s = await songNow('s1');
  ok(at('chart, editable copy and key are on the song; the tempo is kept'), s.attachments.length === 2 && s.key === 'C' && s.bpm === '112', s.attachments.map(a => a.name));
  ok(at('the inbox is empty, nothing locked'), (await waiting()) === 0 && !(await page.locator('[data-testid="stale-tab-lock"]').count()));

  // 2. Generated setlists and Stage Mode have it at once.
  await page.click('button:has-text("Generate")'); await page.waitForTimeout(900);
  await page.locator('.stage-mode-btn').first().click(); await page.waitForTimeout(900);
  for (let i = 0; i < 6 && !(await page.locator('.stage-chart canvas, canvas').count()); i++) { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(400); }
  ok(at('Stage Mode draws the PDF'), (await page.locator('canvas').count()) > 0);

  // 3. A second save while Stage Mode is up waits until it is closed, then replaces the first.
  const before = s.attachments.find(a => /pdf$/.test(a.name));
  await send({ title: 'Mustang Sally', key: 'C' }, ref('s1'), 'Second version, longer');
  await page.waitForTimeout(700);
  ok(at('nothing covers the music stand'), (await sheet.count()) === 0);
  await page.keyboard.press('Escape'); await page.waitForTimeout(200); if (!(await sheet.count())) await page.keyboard.press('Escape');
  await sheet.waitFor({ timeout: 5000 });
  ok(at('saving again offers to replace'), (await page.inputValue('[data-testid="hub-inbox-choice-1"]')) === 'replace');
  await add(); s = await songNow('s1');
  const after = s.attachments.find(a => /pdf$/.test(a.name));
  ok(at('the same chart, new bytes'), s.attachments.length === 2 && after.id === before.id && after.size > before.size && (await bytesOf(after.id)).includes('Second version'));

  // 4. A copy with ink is kept beside the new one.
  await page.evaluate((id) => new Promise((res, rej) => { const q = indexedDB.open('bandleaderhq'); q.onsuccess = () => { const t = q.result.transaction('annotations', 'readwrite'); t.objectStore('annotations').put({ strokes: [{ points: [{ x: 0, y: 0 }] }] }, id + ':1'); t.oncomplete = () => { q.result.close(); res(); }; t.onerror = rej; }; }), after.id);
  await send({ title: 'Mustang Sally' }, ref('s1'), 'Third'); await sheet.waitFor({ timeout: 5000 });
  await page.waitForFunction(() => { const e = document.querySelector('[data-testid="hub-inbox-choice-1"]'); return e && e.value === 'both'; }, null, { timeout: 5000 }).catch(() => {});
  ok(at('ink notes: both are kept unless you say otherwise'), (await page.inputValue('[data-testid="hub-inbox-choice-1"]')) === 'both' && /ink notes/.test(await sheet.innerText()));
  await add(); s = await songNow('s1');
  ok(at('two PDFs, two names'), s.attachments.filter(a => /pdf$/.test(a.name)).map(a => a.name).join() === 'Mustang Sally.pdf,Mustang Sally (2).pdf', s.attachments.map(a => a.name));

  // 5. The song's editor is open: saving it afterwards keeps the new chart.
  const row = page.locator('.song-item, .library-song, li, tr').filter({ hasText: 'The Thrill Is Gone' }).filter({ has: page.locator('button:has-text("Edit")') }).first();
  await row.locator('button:has-text("Edit")').first().click(); await page.waitForTimeout(300);
  await send({ title: 'The Thrill Is Gone', key: 'Bm' }, ref('s3'), 'Thrill', 'The Thrill Is Gone'); await sheet.waitFor({ timeout: 5000 });
  await add();
  await page.locator('button:has-text("Save")').filter({ hasNotText: /profile|filter/i }).first().click(); await page.waitForTimeout(400);
  s = await songNow('s3');
  ok(at('saving an open song form keeps the chart that just arrived'), (s.attachments || []).length === 2, (s.attachments || []).map(a => a.name));

  // 6. A song in another band: added there, this band and its setlist stay.
  const sets = await page.locator('.setlist').count();
  await send({ title: 'Peg', key: 'G' }, ref('x1', 'b2'), 'Peg', 'Peg'); await sheet.waitFor({ timeout: 5000 });
  ok(at('the other band is named'), (await page.inputValue('[data-testid="hub-inbox-band"]')) === 'b2' && (await page.inputValue('[data-testid="hub-inbox-song"]')) === 'x1');
  await add();
  ok(at('added in its own band, without switching'), (await songNow('x1', 'b2')).attachments.length === 2 && (await stored()).length === 3 && (await page.locator('.setlist').count()) === sets && sets > 0);

  // 6b. A new version of both files, and no room for it: both keep their old version, and the new one keeps waiting.
  const thrill = (await songNow('s3')).attachments, old = await Promise.all(thrill.map(a => bytesOf(a.id)));
  const untouched = async () => JSON.stringify((await songNow('s3')).attachments) === JSON.stringify(thrill) && JSON.stringify(await Promise.all(thrill.map(a => bytesOf(a.id)))) === JSON.stringify(old) && (await waiting()) === 1;
  await send({ title: 'The Thrill Is Gone' }, ref('s3'), 'Thrill, second version', 'The Thrill Is Gone'); await sheet.waitFor({ timeout: 5000 });
  await page.evaluate(() => { const put = IDBObjectStore.prototype.put; window.__put = put; let n = 0; IDBObjectStore.prototype.put = function (...a) { if (this.name === 'attachments' && ++n % 2 === 0) throw new DOMException('full', 'QuotaExceededError'); return put.apply(this, a); }; });
  await page.click('[data-testid="hub-inbox-add"]'); await page.waitForSelector('.hub-inbox-err'); await page.waitForTimeout(200);
  ok(at('the second file does not fit: the first keeps its old version too'), await untouched());
  await page.evaluate(() => { IDBObjectStore.prototype.put = window.__put; const set = Storage.prototype.setItem; window.__set = set; Storage.prototype.setItem = function (k, v) { if (/band_songs/.test(k)) throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); }; });
  await page.click('[data-testid="hub-inbox-add"]'); const told = await page.waitForFunction(() => /could not be saved/.test((document.querySelector('.hub-inbox-err') || {}).textContent || ''), null, { timeout: 4000 }).then(() => true, () => false); await page.waitForTimeout(300);
  ok(at('a full library is not taken for a saved one'), told && await untouched());
  await page.evaluate(() => { Storage.prototype.setItem = window.__set; });
  if (await sheet.count()) await add();
  ok(at('with room again, both are the new version'), (await songNow('s3')).attachments.every((a, i) => a.id === thrill[i].id && a.rev === 1) && (await waiting()) === 0);

  // 7. No room: nothing is half-saved and the chart keeps waiting.
  await page.evaluate(() => { const put = IDBObjectStore.prototype.put; window.__put = put; IDBObjectStore.prototype.put = function (...a) { if (this.name === 'attachments') throw new DOMException('full', 'QuotaExceededError'); return put.apply(this, a); }; });
  await send({ title: 'Cissy Strut' }, ref('s2'), 'Cissy', 'Cissy Strut'); await sheet.waitFor({ timeout: 5000 });
  await page.click('[data-testid="hub-inbox-add"]'); await page.waitForSelector('.hub-inbox-err');
  ok(at('a full device is said, the song is untouched'), /out of storage/.test(await page.innerText('.hub-inbox-err')) && !((await songNow('s2')).attachments || []).length && (await waiting()) === 1);
  await page.evaluate(() => { IDBObjectStore.prototype.put = window.__put; const set = Storage.prototype.setItem; window.__set = set; Storage.prototype.setItem = function (k, v) { if (/band_songs/.test(k)) throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); }; });
  const blobs = () => page.evaluate(() => new Promise((res) => { const q = indexedDB.open('bandleaderhq'); q.onsuccess = () => { const g = q.result.transaction('attachments').objectStore('attachments').count(); g.onsuccess = () => { q.result.close(); res(g.result); }; }; }));
  const had = await blobs();
  await page.click('[data-testid="hub-inbox-add"]'); await page.waitForFunction(() => /could not be saved/.test((document.querySelector('.hub-inbox-err') || {}).textContent || ''));
  await page.waitForTimeout(300);
  ok(at('a full library is said, no stray files stay'), !((await songNow('s2')).attachments || []).length && (await waiting()) === 1 && (await blobs()) === had);
  await page.evaluate(() => { Storage.prototype.setItem = window.__set; });

  // 8. Later → a line that says so → "Don't add" asks first.
  await page.click('[data-testid="hub-inbox-later"]');
  ok(at('Later keeps it, and says so'), /Cissy Strut is waiting/.test(await page.innerText('[data-testid="hub-waiting"]')));
  await page.reload(); await page.waitForSelector('[data-testid="hub-waiting"]', { timeout: 15000 });
  ok(at('still waiting after a reload, without opening by itself'), (await sheet.count()) === 0);
  await page.click('[data-testid="hub-waiting"]'); await sheet.waitFor();
  await page.click('.hub-inbox-discard'); await page.locator('[role="alertdialog"] .btn-primary').click(); await page.waitForTimeout(400);
  ok(at('"Don’t add" empties the list'), (await waiting()) === 0 && (await sheet.count()) === 0 && (await page.locator('[data-testid="hub-waiting"]').count()) === 0);

  // 9. Band Maverick Pro is closed: the sender comes here, and a song that is gone becomes a new one.
  await page.close();
  await send({ title: 'New Tune', artist: 'Us', key: 'E', bpm: 88 }, ref('deleted'), 'New', 'New Tune');
  r = await send({ title: 'New Tune', artist: 'Us', key: 'E', bpm: 88 }, ref('deleted'), 'Newer', 'New Tune');
  ok(at('nobody answers, so the sender goes there'), r.ok && !r.hubOpen && /\?import=hub$/.test(r.url), r.url);
  const two = await openApp(h.context, h.url + (h.url.includes('?') ? '&' : '?') + 'import=hub');
  const p2 = two.page; await p2.waitForSelector('[data-testid="hub-inbox"]', { timeout: 15000 });
  const t2 = await p2.innerText('[data-testid="hub-inbox"]');
  ok(at('it opens by itself: newest of two, song gone, new song offered'), /newest of 2 saves/.test(t2) && /isn’t in your library/.test(t2) && (await p2.inputValue('[data-testid="hub-inbox-song"]')) === '');
  ok(at('the address is clean again'), !/import=/.test(p2.url()), p2.url());
  await p2.click('[data-testid="hub-inbox-add"]'); await p2.waitForSelector('[data-testid="hub-inbox"]', { state: 'detached' });
  const made = await p2.evaluate(() => JSON.parse(localStorage.getItem('setlist_band_songs_v3_b1')).find(x => x.title === 'New Tune'));
  ok(at('a new song with its chart, key and tempo'), made && made.artist === 'Us' && made.key === 'E' && made.bpm === '88' && made.attachments.length === 2 && made.duration === 4);
  ok(at('both saves are gone from the inbox'), (await p2.evaluate(async () => (await FamilyInbox.readInbox(FamilyInbox.idbInboxBackend(), new Date())).items.length)) === 0);
  ok(at('no page errors'), errors.length + two.errors.length === 0, [...errors, ...two.errors].slice(0, 3));
  await h.close();
}

(async () => {
  for (const w of widths.length ? widths : [390, 820, 1366]) await run(w);
  console.log(failed ? `${failed} failed` : 'all passed');
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
