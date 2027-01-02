// One function per check; each drives the live sites and reports through ok(what, good, note).
import { SCORE } from './tab-score.mjs';

const cacheCounts = async () => {
  const out = {};
  for (const name of await caches.keys()) out[name] = (await (await caches.open(name)).keys()).length;
  return out;
};

/** A Band Maverick Pro release removes its own old offline files and nobody else's (§9bl). */
export async function offlineFiles({ page, ok, origin }) {
  // Old files go when the app installs. A check that ran before this one may have installed it already.
  await page.goto(`${origin}/Setlist-Generator-v3.0.1-bandmgtpro/`);
  await page.until('its worker to be there, and taken away', async () => { const reg = await navigator.serviceWorker.getRegistration(); return !!(reg && reg.active) && reg.unregister(); }, 90000);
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
  await page.until('Band Maverick Pro to install and clear its old files', async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    return !!(reg && reg.active && reg.active.state === 'activated') && !(await caches.has('bandleaderhq-shell-0000-old'));
  }, 90000);
  const after = await page.run(cacheCounts);
  ok('Pro keeps its offline files', after[pro] >= before[pro] && after[pro] > 30, `${before[pro]} files before, ${after[pro]} after`);
  ok("Tab Translator's downloads stay", after['ttp-models'] === 1 && after['audio-neural'] === 1);
  ok("Band Maverick Pro's own old files go", !('bandleaderhq-shell-0000-old' in after) && !('setlist-generator-shell-v1' in after), Object.keys(after));
  ok('the app is drawn', await page.run(() => !!document.querySelector('.app-container') && document.querySelectorAll('button').length > 20));
  const logo = await page.run(() => { const i = document.querySelector('.brand-logo'); return i ? [i.alt, i.naturalWidth] : null; });
  ok('the header shows its logo', !!logo && logo[1] > 0, logo);
  ok('nothing wider than the phone', await page.run(() => document.documentElement.scrollWidth <= innerWidth + 1), await page.run(() => [document.documentElement.scrollWidth, innerWidth]));
  await page.shot('band-maverick-portrait');
}

/** The public introduction: every name fills the width, nothing is cut off, and it leads into the app and back (§9bp). */
export async function introduction({ page, ok, origin }) {
  const app = `${origin}/Setlist-Generator-v3.0.1-bandmgtpro/`;
  await page.goto(app + 'about.html'); await page.until('the introduction', () => !!document.querySelector('.bill .name'));
  const seen = await page.run(async () => {
    await document.fonts.ready;
    const names = [...document.querySelectorAll('.bill .name')].map((el) => { const r = document.createRange(); r.selectNodeContents(el); return Math.round(100 * r.getBoundingClientRect().width / el.closest('article').clientWidth); });
    return { names, fonts: ['900 20px Archivo', '20px "Covered By Your Grace"'].every((f) => document.fonts.check(f)), wide: document.documentElement.scrollWidth - innerWidth, logo: document.querySelector('header img').naturalWidth };
  });
  await page.shot('introduction');
  ok('its names fill the width', seen.names.length === 6 && seen.names.every((n) => n >= 97 && n <= 101), seen.names);
  ok('its fonts and logo arrive, nothing wider than the phone', seen.fonts && seen.logo > 0 && seen.wide <= 1, seen);
  await page.goto(await page.run(() => document.querySelector('a.open').href)); await page.until('the app', () => !!document.querySelector('.app-container'));
  ok('its button opens the app, which links back', await page.run(() => /about\.html$/.test((document.querySelector('.header a.about-link') || {}).href || '')));
  await page.shot('introduction-link');
}

/** Band Maverick Pro: in Stage Mode with a chart open, the song's title is readable and Exit can be tapped (§9bm). */
export async function stageExit({ page, ok, origin }) {
  const app = `${origin}/Setlist-Generator-v3.0.1-bandmgtpro/`;
  await page.goto(app); await page.until('the app', () => !!document.querySelector('.app-container'));
  await page.run(async () => {
    const chart = { id: 'iphone-check-chart', name: 'chords.cho', mime: 'text/plain', size: 60, kind: 'lead_sheet' };
    const song = { id: 's1', status: 'active', title: 'Since I’ve Been Loving You / The Lemon Song', artist: 'Led Zeppelin', duration: 7, style: 'slow blues', key: 'Cm', bpm: '112', attachments: [chart] };
    localStorage.setItem('setlist_bands_v3', JSON.stringify([{ id: 'b1', name: 'iPhone check' }]));
    localStorage.setItem('setlist_activeBandId_v3', '"b1"');
    localStorage.setItem('setlist_band_songs_v3_b1', JSON.stringify([song]));
    localStorage.setItem('setlist_band_settings_v3_b1', JSON.stringify({ numSets: 1, setDuration: 15, setDurations: [15], setLengthMode: 'library' }));
    await new Promise((done, no) => {
      const q = indexedDB.open('bandleaderhq', 2);
      q.onupgradeneeded = () => { for (const n of ['attachments', 'annotations']) if (!q.result.objectStoreNames.contains(n)) q.result.createObjectStore(n); };
      q.onerror = () => no(q.error);
      q.onsuccess = () => { const t = q.result.transaction('attachments', 'readwrite'); t.objectStore('attachments').put({ __att: 1, type: chart.mime, bytes: new TextEncoder().encode('{title: Lemon}\n[Cm]Working from [Fm]seven\n').buffer }, chart.id); t.oncomplete = () => { q.result.close(); done(); }; t.onerror = () => no(t.error); };
    });
  });
  await page.goto(app); await page.until('the seeded song', () => /Lemon Song/.test(document.body.innerText));
  await page.run(() => { [...document.querySelectorAll('button')].find((b) => /Generate Setlists/.test(b.textContent)).click(); });
  await page.until('a setlist', () => !!document.querySelector('.stage-mode-btn'));
  await page.run(() => document.querySelector('.stage-mode-btn').click());
  await page.until('the chart on stage', () => /Working from/.test((document.querySelector('[data-testid="stage-chart"]') || document.body).innerText) && !!document.querySelector('.stage-chart-bar'));
  const bar = await page.run(() => {
    const el = document.querySelector('.stage-chart-bar'), off = [...el.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.left < 0 || r.right > innerWidth + 0.5 || r.top < 0 || !(top && (top === b || b.contains(top))); }).map((b) => b.textContent.trim());
    return { off, title: Math.round(el.querySelector('.stage-chart-title').getBoundingClientRect().width), exit: [...el.querySelectorAll('button')].some((b) => /Exit/.test(b.textContent)) };
  });
  await page.shot('band-maverick-stage');
  ok('every Stage Mode button is on the screen, Exit too', bar.exit && !bar.off.length, bar);
  ok('the song title is readable', bar.title >= 110, bar.title + ' px');
  await page.run(() => { [...document.querySelectorAll('.stage-chart-bar button')].find((b) => /Exit/.test(b.textContent)).click(); });
  await page.until('Stage Mode to close', () => !document.querySelector('[data-testid="stage-chart"]'), 5000); ok('Exit leaves Stage Mode', true);
}

// Eight bars, C G Am F twice, 120 to the quarter: as a score and as a recording of it.
const LOOP = [['C', [48, 64, 67, 72]], ['G', [43, 62, 67, 71]], ['Am', [45, 64, 69, 72]], ['F', [41, 65, 69, 72]]];
const musicXml = () => {
  const STEP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const note = (m, i) => `<note>${i ? '<chord/>' : ''}<pitch><step>${STEP[m % 12][0]}</step><octave>${Math.floor(m / 12) - 1}</octave></pitch><duration>4</duration><type>whole</type></note>`;
  const bars = [...LOOP, ...LOOP].map(([, ms], b) => `<measure number="${b + 1}">${b ? '' : '<attributes><divisions>1</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes><direction><sound tempo="120"/></direction>'}${ms.map(note).join('')}</measure>`);
  return `<?xml version="1.0"?><score-partwise version="3.1"><work><work-title>iPhone check</work-title></work><part-list><score-part id="P1"><part-name>Guitar</part-name></score-part></part-list><part id="P1">${bars.join('')}</part></score-partwise>`;
};

/** In the page: give a file input a file, as the picker would. */
const giveRecording = (loop) => {
  const sr = 22050, bar = 2 * sr, n = bar * 8, pcm = new Int16Array(n);
  for (let b = 0; b < 8; b++) for (let beat = 0; beat < 4; beat++) for (const m of loop[b % 4][1]) {
    const f = 440 * 2 ** ((m - 69) / 12), at = b * bar + (beat * bar) / 4;
    for (let i = 0; i < sr / 2; i++) {
      const t = i / sr, env = Math.min(1, t * 200) * Math.exp(-3 * t);
      let v = 0; for (let h = 1; h <= 5; h++) v += Math.sin(2 * Math.PI * f * h * t) / h ** 1.5;
      pcm[at + i] += v * env * 2200;
    }
  }
  const head = new DataView(new ArrayBuffer(44)), put = (o, s) => [...s].forEach((c, i) => head.setUint8(o + i, c.charCodeAt(0)));
  put(0, 'RIFF'); head.setUint32(4, 36 + n * 2, true); put(8, 'WAVEfmt '); head.setUint32(16, 16, true); head.setUint16(20, 1, true); head.setUint16(22, 1, true);
  head.setUint32(24, sr, true); head.setUint32(28, sr * 2, true); head.setUint16(32, 2, true); head.setUint16(34, 16, true); put(36, 'data'); head.setUint32(40, n * 2, true);
  const label = [...document.querySelectorAll('label')].find((l) => /Upload audio/.test(l.textContent)), input = label && label.querySelector('input[type=file]');
  if (!input) throw new Error('no Upload audio field');
  const dt = new DataTransfer(); dt.items.add(new File([head.buffer, pcm.buffer], 'iphone-check.wav', { type: 'audio/wav' }));
  input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true }));
  return input.files.length;
};
const noCrash = () => !/Something went wrong|crashed/i.test(document.body.innerText);

/** Tab Translator: a score handed over by a sibling app opens, and a recording is read with it. */
export async function linkedRecording({ page, ok, origin }) {
  await page.goto(`${origin}/Tab-Translator-Pro/`);
  await page.run((xml) => localStorage.setItem('ttp:decode:v1', JSON.stringify({ v: 1, source: 'chord-sheet-maker', createdAt: new Date().toISOString(), filename: 'iphone-check.musicxml', b64: btoa(xml), intent: 'link' })), musicXml());
  await page.goto(`${origin}/Tab-Translator-Pro/?import=decode`);
  await page.until('the Audio panel with the score attached', () => /upload the recording above to link it/.test(document.body.innerText), 60000);
  ok('the score arrives and the Audio panel opens with it', await page.run(() => /iphone-check\.musicxml/.test(document.body.innerText)));
  await page.run(giveRecording, LOOP);
  await page.until('the link', () => /linked — score bars/.test(document.body.innerText) && !/⏳|linking…/.test(document.body.innerText), 150000);
  const said = await page.run(() => { const t = document.body.innerText; return { link: (t.match(/linked — score bars[^\n]*/) || [''])[0], agree: +(t.match(/agrees with the score (\d+)%/) || [])[1] }; });
  ok('the recording is linked to the score', /match \d+%/.test(said.link), said.link);
  ok('its chords agree with the score', said.agree >= 90, said.agree + '%');
  ok('the chord model listened, once', (await page.run(() => performance.getEntriesByType('resource').filter((r) => /chord-net-worker\.js/.test(r.name)).length)) === 1);
  ok('its switch is on', await page.run(() => [...document.querySelectorAll('button')].some((b) => /Chord model/.test(b.textContent) && b.getAttribute('aria-pressed') === 'true')));
  ok('no crash, nothing wider than the phone', (await page.run(noCrash)) && (await page.run(() => document.documentElement.scrollWidth <= innerWidth + 1)));
  await page.shot('tab-translator-linked');
}

const SCALE_MXL = 'UEsDBAoAAAAAAMYmnF0AAAAAAAAAAAAAAAAJAAAATUVUQS1JTkYvUEsDBAoAAAAAAMYmnF1ZbzWxZAAAAGQAAAAWAAAATUVUQS1JTkYvY29udGFpbmVyLnhtbDw/eG1sIHZlcnNpb249IjEuMCI/Pjxjb250YWluZXI+PHJvb3RmaWxlcz48cm9vdGZpbGUgZnVsbC1wYXRoPSJzY29yZS54bWwiLz48L3Jvb3RmaWxlcz48L2NvbnRhaW5lcj5QSwMECgAAAAAAxiacXbyAUZP8BAAA/AQAAAkAAABzY29yZS54bWw8P3htbCB2ZXJzaW9uPSIxLjAiIGVuY29kaW5nPSJVVEYtOCI/Pgo8c2NvcmUtcGFydHdpc2UgdmVyc2lvbj0iMy4xIj48d29yaz48d29yay10aXRsZT5TY2FsZTwvd29yay10aXRsZT48L3dvcms+PHBhcnQtbGlzdD48c2NvcmUtcGFydCBpZD0iUDEiPjxwYXJ0LW5hbWU+R3VpdGFyPC9wYXJ0LW5hbWU+PC9zY29yZS1wYXJ0PjwvcGFydC1saXN0PjxwYXJ0IGlkPSJQMSI+CjxtZWFzdXJlIG51bWJlcj0iMSI+PGF0dHJpYnV0ZXM+PGRpdmlzaW9ucz4xPC9kaXZpc2lvbnM+PGtleT48ZmlmdGhzPjA8L2ZpZnRocz48L2tleT48dGltZT48YmVhdHM+NDwvYmVhdHM+PGJlYXQtdHlwZT40PC9iZWF0LXR5cGU+PC90aW1lPjxjbGVmPjxzaWduPkc8L3NpZ24+PGxpbmU+MjwvbGluZT48L2NsZWY+PC9hdHRyaWJ1dGVzPjxkaXJlY3Rpb24+PGRpcmVjdGlvbi10eXBlPjxyZWhlYXJzYWw+QTwvcmVoZWFyc2FsPjwvZGlyZWN0aW9uLXR5cGU+PC9kaXJlY3Rpb24+PGhhcm1vbnk+PHJvb3Q+PHJvb3Qtc3RlcD5DPC9yb290LXN0ZXA+PC9yb290PjxraW5kPm1ham9yPC9raW5kPjwvaGFybW9ueT48bm90ZT48cGl0Y2g+PHN0ZXA+Qzwvc3RlcD48b2N0YXZlPjQ8L29jdGF2ZT48L3BpdGNoPjxkdXJhdGlvbj4xPC9kdXJhdGlvbj48dHlwZT5xdWFydGVyPC90eXBlPjxseXJpYz48c3lsbGFiaWM+c2luZ2xlPC9zeWxsYWJpYz48dGV4dD5vbmU8L3RleHQ+PC9seXJpYz48L25vdGU+PG5vdGU+PHBpdGNoPjxzdGVwPkQ8L3N0ZXA+PG9jdGF2ZT40PC9vY3RhdmU+PC9waXRjaD48ZHVyYXRpb24+MTwvZHVyYXRpb24+PHR5cGU+cXVhcnRlcjwvdHlwZT48L25vdGU+PG5vdGU+PHBpdGNoPjxzdGVwPkU8L3N0ZXA+PG9jdGF2ZT40PC9vY3RhdmU+PC9waXRjaD48ZHVyYXRpb24+MTwvZHVyYXRpb24+PHR5cGU+cXVhcnRlcjwvdHlwZT48L25vdGU+PG5vdGU+PHBpdGNoPjxzdGVwPkY8L3N0ZXA+PG9jdGF2ZT40PC9vY3RhdmU+PC9waXRjaD48ZHVyYXRpb24+MTwvZHVyYXRpb24+PHR5cGU+cXVhcnRlcjwvdHlwZT48L25vdGU+PC9tZWFzdXJlPgo8bWVhc3VyZSBudW1iZXI9IjIiPjxoYXJtb255Pjxyb290Pjxyb290LXN0ZXA+Rzwvcm9vdC1zdGVwPjwvcm9vdD48a2luZCB0ZXh0PSI3Ij5kb21pbmFudDwva2luZD48L2hhcm1vbnk+PG5vdGU+PHBpdGNoPjxzdGVwPkc8L3N0ZXA+PG9jdGF2ZT40PC9vY3RhdmU+PC9waXRjaD48ZHVyYXRpb24+NDwvZHVyYXRpb24+PHR5cGU+d2hvbGU8L3R5cGU+PC9ub3RlPjwvbWVhc3VyZT48L3BhcnQ+PC9zY29yZS1wYXJ0d2lzZT4KUEsBAhQACgAAAAAAxiacXQAAAAAAAAAAAAAAAAkAAAAAAAAAAAAQAAAAAAAAAE1FVEEtSU5GL1BLAQIUAAoAAAAAAMYmnF1ZbzWxZAAAAGQAAAAWAAAAAAAAAAAAAAAAACcAAABNRVRBLUlORi9jb250YWluZXIueG1sUEsBAhQACgAAAAAAxiacXbyAUZP8BAAA/AQAAAkAAAAAAAAAAAAAAAAAvwAAAHNjb3JlLnhtbFBLBQYAAAAAAwADALIAAADiBQAAAAA=';
/** In the page: give the file input matching `css` a file, as the picker would. */
const giveFile = (css, name, b64) => {
  const input = document.querySelector(css);
  if (!input) throw new Error('no file input ' + css);
  const dt = new DataTransfer(); dt.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], name));
  input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true }));
  return input.files.length;
};
const b64 = (text) => Buffer.from(text).toString('base64');
const fits = () => document.documentElement.scrollWidth <= innerWidth + 1;

/** Chord Sheet Maker: a light first page, and every view it loads on demand. */
export async function writerViews({ page, ok, origin }) {
  await page.goto(`${origin}/chord-sheet-maker/`);
  await page.until('the Open screen', () => !!document.querySelector('.open-place'));
  const kb = await page.run(() => Math.round(performance.getEntriesByType('resource').filter((r) => /\/chord-sheet-maker\/assets\/.*\.(js|css)/.test(r.name)).reduce((n, r) => n + (r.encodedBodySize || 0), 0) / 1024));
  ok('the first page is light', kb > 20 && kb < 300, `${kb} KB of code and styles`);
  const place = (name) => page.run((n) => { const b = [...document.querySelectorAll('.places-nav button')].find((x) => x.textContent.includes(n)); if (!b) throw new Error('no place ' + n); b.click(); }, name);
  const view = (name) => page.run((n) => { const b = [...document.querySelectorAll('.view-controls button')].find((x) => x.textContent.trim() === n); if (!b) throw new Error('no view ' + n); b.click(); }, name);
  const drawn = (what, css) => page.until(what, (c) => { const e = document.querySelector(c); return !!e && e.getBoundingClientRect().width > 0; }, 60000, css);
  await page.run(giveFile, '.open-place input[type=file]', 'scale.mxl', SCALE_MXL);
  await drawn('notation', '.score-container svg'); ok('notation draws', true);
  await view('Tab'); await drawn('the tab', '.tab-container svg'); ok('tab view draws', true);
  await view('Notation + tab'); await page.until('notation + tab', () => document.querySelectorAll('.alphatab-container svg text').length > 5, 60000); ok('notation + tab draws', true);
  await page.shot('writer-notation-tab');
  await view('Notation'); await drawn('notation again', '.score-container svg'); ok('notation is there after the tab view', true);
  await place('Open'); await place('Chart'); await drawn('notation, back from Open', '.score-container svg'); ok('notation is there after visiting another place', await page.run(fits));
  await page.tap('.btn-share');
  await page.until('the Share sheet', () => !!document.querySelector('dialog[open]'));
  await page.run(() => { [...document.querySelectorAll('dialog[open] button')].find((b) => /^PDF file/.test(b.textContent.trim())).click(); });
  const pdf = await page.until('the PDF', async () => { const a = document.querySelector('.open-pdf-link'), said = document.querySelector('.export-feedback.error'); if (!a) return said ? { head: 'none', said: said.textContent.trim().slice(0, 300) } : false; const t = new Uint8Array(await (await fetch(a.href)).arrayBuffer()); return { head: String.fromCharCode(...t.slice(0, 5)), kb: Math.round(t.length / 1024) }; }, 60000);
  ok('PDF from the Share sheet', pdf.head === '%PDF-', pdf);
  await page.run(() => { const d = document.querySelector('dialog[open]'); if (d) d.close(); });
  await place('Write'); await page.until('Write', () => /Write/.test(document.body.innerText) && !/Loading/.test(document.body.innerText)); ok('Write opens, nothing wider than the phone', (await page.run(fits)) && !(await page.run(() => /Couldn't load/.test(document.body.innerText))));
}

// The way back: a song's chart opened in another app, saved there, and added to the song (contract: blhq:inbox:v1).
const HUB = '/Setlist-Generator-v3.0.1-bandmgtpro/';
const button = (re) => { const b = [...document.querySelectorAll('button')].find((x) => new RegExp(re).test(x.textContent.trim()) && x.getClientRects().length); if (!b) throw new Error('no button ' + re); b.click(); };
async function saveBack({ page, ok, origin }, { app, arrive, there, share, files, stage }) {
  await page.goto(origin + HUB); await page.until('the app', () => !!document.querySelector('.app-container'));
  await page.run(() => {
    const put = (k, v) => localStorage.setItem(k, JSON.stringify(v));
    put('setlist_bands_v3', [{ id: 'b1', name: 'iPhone check' }]); put('setlist_activeBandId_v3', 'b1');
    put('setlist_band_settings_v3_b1', { numSets: 1, setDuration: 15, setDurations: [15], setLengthMode: 'library' });
    put('setlist_band_songs_v3_b1', [{ id: 's1', status: 'active', title: 'Mustang Sally (our key)', artist: 'Wilson Pickett', duration: 4, style: 'rock', key: '', bpm: '99' }]);
  });
  await page.goto(origin + HUB); await page.until('the seeded song', () => /our key/.test(document.body.innerText));
  await page.run(arrive, SCORE);
  await page.goto(origin + app); await page.until('the chart over there', there, 90000); await pause(1500);
  await page.run(share); await page.until('Save to Band Maverick Pro in Share', () => [...document.querySelectorAll('button')].some((b) => /Save to Band Maverick Pro/.test(b.textContent) && b.getClientRects().length));
  ok('Share fits the phone', await page.run(fits)); await page.shot('save-back-share');
  await page.run(button, 'Save to Band Maverick Pro').catch((e) => { if (!/went away|no answer/.test(e.message)) throw e; }); // it leaves for the other app
  await page.until('the sheet back at the song', () => !!document.querySelector('[data-testid="hub-inbox"]'), 120000);
  ok('the sheet names the song', await page.run(() => /our key/.test(document.querySelector('[data-testid="hub-inbox"]').textContent + [...document.querySelectorAll('[data-testid="hub-inbox"] select')].map((s) => s.selectedOptions[0] && s.selectedOptions[0].text).join(' ')))); await page.shot('save-back-sheet');
  await page.tap('[data-testid="hub-inbox-add"]'); await page.until('the sheet to close', () => !document.querySelector('[data-testid="hub-inbox"]'));
  const song = await page.until('the song to be saved', () => { const s = JSON.parse(localStorage.getItem('setlist_band_songs_v3_b1'))[0]; return (s.attachments || []).length > 0 && s; });
  ok('its files are on the song', files.every((re, i) => re.test((song.attachments[i] || {}).name)), song.attachments.map((a) => `${a.name} ${a.size}`));
  ok('the blank key is filled, the typed title and tempo stay', song.key === 'G' && song.bpm === '99' && song.title === 'Mustang Sally (our key)', [song.key, song.bpm, song.title]);
  await page.run(button, 'Generate Setlists'); await page.until('a setlist', () => !!document.querySelector('.stage-mode-btn')); await page.tap('.stage-mode-btn');
  await page.until('the chart on stage', (css) => { const e = document.querySelector(`[data-testid="stage-chart"] ${css}`); return !!e && e.getBoundingClientRect().width > 0; }, 60000, stage); await pause(800);
  ok('Stage Mode draws it', await page.run(() => !document.querySelector('.stage-err-toast'))); await page.shot('save-back-stage');
}

export const saveFromPro = (x) => saveBack(x, {
  app: '/chord-sheet-maker-pro/?import=handoff', files: [/\.csmpn$/, /\.pdf$/], stage: 'canvas',
  arrive: () => { const r = FamilyContract.buildChartEnvelope({ title: 'Mustang Sally', formats: { csmpn: 'Title: Mustang Sally\nComposer: Wilson Pickett\nKey: G\nTempo: 104\nTime: 4/4\n\n- Verse\n| G7 | % | C7 | G7 |\n| D7 | C7 | G7 | D7 ||\n' } }, { source: 'bandleaderhq', hub: { app: 'bandleaderhq', bandId: 'b1', songId: 's1' } }); if (!r.ok) throw new Error(r.reason); localStorage.setItem('csm:handoff:v1', r.json); },
  there: () => /Verse/.test((document.getElementById('source') || {}).value || ''),
  share: () => document.getElementById('btnShare').click(),
});

export const saveFromTab = (x) => saveBack(x, {
  app: '/Tab-Translator-Pro/?import=decode', files: [/\.csmpn$/, /\.svg$/], stage: 'img[src^="blob:"]',
  arrive: (xml) => { const r = FamilyContract.buildDecodeEnvelope({ filename: 'Mustang Sally.musicxml', bytes: new TextEncoder().encode(xml) }, { source: 'bandleaderhq', hub: { app: 'bandleaderhq', bandId: 'b1', songId: 's1' } }); if (!r.ok) throw new Error(r.reason); localStorage.setItem('ttp:decode:v1', r.json); },
  there: () => /\d+ bars/.test(document.body.innerText) && !!document.querySelector('[role=toolbar]'),
  share: () => [...document.querySelectorAll('[role=toolbar] button')].find((b) => /Share/.test(b.textContent)).click(),
});

export const saveFromWriter = (x) => saveBack(x, {
  app: '/chord-sheet-maker/?import=edit', files: [/\.(gp|musicxml)$/], stage: 'svg text',
  arrive: (xml) => { const r = FamilyContract.buildEditEnvelope({ title: 'Mustang Sally', filename: 'Mustang Sally.musicxml', bytes: new TextEncoder().encode(xml), open: 'chart' }, { source: 'bandleaderhq', hub: { app: 'bandleaderhq', bandId: 'b1', songId: 's1' } }); if (!r.ok) throw new Error(r.reason); localStorage.setItem('csm:edit:v1', r.json); },
  there: () => !!document.querySelector('.btn-share') && document.querySelectorAll('.score-container svg text, .alphatab-container svg text').length > 5,
  share: () => document.querySelector('.btn-share').click(),
});

const setChart = (text) => { const e = document.getElementById('source'); e.value = text; e.dispatchEvent(new Event('input', { bubbles: true })); };
const chart = () => document.getElementById('source').value;
const keyChip = () => { const k = document.querySelector('#songChips [data-field=key]'); return k ? k.querySelector('.songChipValue').textContent + ' ' + k.querySelector('.songChipStep').textContent : 'no Key chip'; };
const chooseKey = (label) => { const s = document.querySelector('.songChipSelect'); const o = [...s.options].find((x) => x.textContent.includes(label)); if (!o) throw new Error('no key ' + label); s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

/** Pro: choosing a key moves the chords; "Written in" only renames; a saved chart starts from its own key. */
export async function keyControl({ page, ok, origin }) {
  await page.goto(`${origin}/chord-sheet-maker-pro/`);
  await page.until('the chart', () => !!document.querySelector('#songChips .songChipSelect'));
  await page.run(setChart, 'Title: Mine\nKey:C\nCapo: 2\n| C | F | G |\n{tab\n  C: 0,1,0,2,3,x; G: 3,0,0,0,2,3\n}'); await pause(700);
  await page.run(chooseKey, '(+2)'); await pause(500);
  let t = await page.run(chart), k = await page.run(keyChip);
  ok('choosing D moves the chords and the Key line', /\| D \| G \| A \|/.test(t) && /Key: ?D/.test(t) && /^D \+2/.test(k), k);
  ok('capo stays, every tab voicing moves', /Capo: 2/.test(t) && /D: 2,3,2,4,5,x/.test(t) && /A: 5,2,2,2,4,5/.test(t), t.split('\n').slice(4).join(' / '));
  await page.shot('pro-key');
  await page.run(() => { const e = document.getElementById('setWrittenIn'); e.value = 'E'; e.dispatchEvent(new Event('change', { bubbles: true })); }); await pause(400);
  t = await page.run(chart); ok('"Written in" renames only', /Key: ?E/.test(t) && /\| D \| G \| A \|/.test(t));
  await page.run(() => { [...document.querySelectorAll('#toastHost button')].filter((b) => /Undo/.test(b.textContent)).pop().click(); }); await pause(400);
  k = await page.run(keyChip); ok('Undo brings D, moved from C, back', /^D \+2/.test(k), k);
  const moved = await page.run(chart);
  await page.run(setChart, 'Title: Other\nKey: A\n| A | D |'); await pause(700);
  await page.run(setChart, moved); await pause(700);
  k = await page.run(keyChip); ok('the moved chart opened again is in D as written', /^D\s*$/.test(k), k);
  ok('nothing wider than the phone', await page.run(fits));
}

/** Pro: libraries load when they are needed, and PDF, .mxl, .abc and {vt} work. */
export async function proFiles({ page, ok, origin }) {
  await page.goto(`${origin}/chord-sheet-maker-pro/`);
  await page.until('the chart', () => document.querySelectorAll('#preview .measure').length > 0);
  ok('no library in the page at start', await page.run(() => !window.pdfjsLib && !window.jspdf && !window.html2canvas && !document.querySelector('script[src*="//"]')));
  await page.run(setChart, 'Title: iPhone check\nKey: C\n- Verse\n| C | F | G | C |\n{vt [4/4] bass: C3/q[chord="Cm7"] D3/q E3/h}');
  await page.until('{vt} notation', () => !!document.querySelector('.notation-block svg path'), 60000); ok('{vt} notation draws', true);
  await page.shot('pro-vt');
  // Keep the file instead of letting Safari ask where to put it.
  await page.run(() => { window.__files = []; const make = URL.createObjectURL.bind(URL); URL.createObjectURL = (b) => { window.__files.push(b); return make(b); }; HTMLAnchorElement.prototype.click = function () { window.__names = (window.__names || []).concat(this.download); }; });
  for (const [id, name, head] of [['btnDownloadPdf', 'PDF', '%PDF-'], ['btnPng', 'Image', '\x89PNG']]) {
    await page.run(() => { window.__files.length = 0; window.openShareSheet(); });
    await page.tap(`#shareSheet [data-share="${id}"]`);
    const got = await page.until(name + ' from the Share sheet', async (h) => { for (const b of window.__files) if (b.size > 2000) { const s = String.fromCharCode(...new Uint8Array(await b.slice(0, h.length).arrayBuffer())); if (s === h) return Math.round(b.size / 1024) + ' KB'; } return false; }, 60000, head).catch((e) => e.message);
    ok(name + ' from the Share sheet', / KB$/.test(got), got);
  }
  const imported = async (name, data) => {
    await page.run(() => { document.getElementById('status').textContent = '…'; }); const t0 = Date.now();
    await page.run(giveFile, '#fileInput', name, data);
    const said = await page.until(name, () => { const s = document.getElementById('status').textContent; return /Imported|extracted|fail|Couldn/i.test(s) && s; }, 60000);
    return { said, ms: Date.now() - t0, text: await page.run(chart) };
  };
  let r = await imported('scale.mxl', SCALE_MXL); ok('.mxl opens', !/fail|Couldn/i.test(r.said), r.said);
  r = await imported('four.abc', b64('X:1\nT:Four\nM:4/4\nK:C\n"C"C4|"F"F4|"G"G4|"C"C4|\n')); ok('.abc opens at once', /C F G C/.test(r.text) && r.ms < 4000, `${r.ms} ms`);
  const made = await page.run(async () => { const { jsPDF } = await window.CdnLibs.load('jspdf'); const d = new jsPDF({ unit: 'pt' }); d.setFontSize(22); d.text('Test Song', 200, 60); d.setFontSize(12); [['C', 'Am', 'F', 'G'], ['C', 'Am', 'F', 'G7'], ['Dm7', 'G7', 'Cmaj7', 'A7']].forEach((row, i) => row.forEach((c, j) => d.text(c, 80 + j * 110, 160 + i * 90))); return d.output('datauristring').split('base64,')[1]; });
  r = await imported('test.pdf', made); ok('a PDF opens and its chords are read', !/fail|Couldn/i.test(r.said) && /Am/.test(r.text) && /Cmaj7/.test(r.text), r.said.slice(0, 100));
  ok('pdf.js runs from its checked copy', await page.run(() => /^blob:/.test(window.pdfjsLib.GlobalWorkerOptions.workerSrc)));
  ok('nothing wider than the phone', await page.run(fits));
}

// In the page: how far each chart row's chords reach past the sheet they are drawn on, in pixels.
export const rowsPastSheet = () => [...document.querySelectorAll('#preview .barlineRow')].map((row) => {
  const r = document.createRange();
  const right = Math.max(...[...row.querySelectorAll('.measure')].map((m) => { r.selectNodeContents(m); return r.getBoundingClientRect().right; }));
  return Math.round(right - row.closest('.sheet').getBoundingClientRect().right);
});
export const DENSE = 'Title: Busy rows\nKey: G\nTime: 4/4\n\n- Verse\n|: C#m7_F#7b9_Bmaj7_G#m7 | A#m7b5_D#7b9_G#m7_C#7 | F#m7_B7_Emaj7_Amaj7 | D#m7b5_G#7b9 :|\n- Chorus\n| Ebmaj7_Abmaj7_Dm7b5_G7b9 | Cm7_F7_Bbmaj7_Ebmaj7 | Am7b5_D7b9_Gm7_C7 | F7sus4_F7 |\n- Out\n| C | F | G | C |\n';

/** Pro: a row with several long chords in a bar stays on the phone, and a plain row stays on one line. */
export async function denseRows({ page, ok, origin }) {
  await page.goto(`${origin}/chord-sheet-maker-pro/`);
  await page.until('the chart', () => document.querySelectorAll('#preview .measure').length > 0);
  await page.run(setChart, DENSE); await page.until('the busy chart', () => document.querySelectorAll('#preview .barlineRow').length === 3);
  await page.run(async () => { await document.fonts.ready; document.querySelector('#preview .barlineRow').scrollIntoView({ block: 'center' }); }); await pause(800);
  const past = await page.run(rowsPastSheet);
  await page.shot('pro-busy-rows');
  ok('no chord runs off the sheet', past.length === 3 && past.every((x) => x <= 1), past.map((x) => x + ' px'));
  const lines = await page.run(() => new Set([...[...document.querySelectorAll('#preview .barlineRow')].pop().querySelectorAll('.measure')].filter((m) => m.textContent.trim()).map((m) => Math.round(m.getBoundingClientRect().top))).size);
  ok('a plain four-bar row stays on one line', lines === 1, lines);
  ok('nothing wider than the phone', await page.run(fits));
}
