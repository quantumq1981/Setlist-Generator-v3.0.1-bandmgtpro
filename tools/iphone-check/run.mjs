// Checks the live family apps in Safari on a simulated iPhone: node tools/iphone-check/run.mjs [check …]
// PRO_DIR=<folder>: Chord Sheet Maker Pro comes from that folder instead of the live site (a branch before it is merged).
import { bootPhone, openPage, startBridge } from './bridge.mjs';
import * as checks from './checks.mjs';

const ORIGIN = 'https://quantumq1981.github.io';
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(checks);
const phone = bootPhone();
console.log(`RESULT phone ${phone.name}, iOS ${phone.ios}`);
const dirs = process.env.PRO_DIR ? { 'chord-sheet-maker-pro': process.env.PRO_DIR } : {};
if (process.env.PRO_DIR) console.log(`RESULT note Chord Sheet Maker Pro is served from ${process.env.PRO_DIR}, not from the live site`);
const bridge = await startBridge({ origin: ORIGIN, dirs });
const page = openPage(phone, bridge);
let failed = 0;
for (const name of wanted) {
  const ok = (what, good, note = '') => {
    if (!good) failed++;
    console.log(`RESULT ${good ? 'ok  ' : 'FAIL'} ${name}: ${what}${note === '' ? '' : ' | ' + (typeof note === 'string' ? note : JSON.stringify(note))}`);
  };
  try { await checks[name]({ page, ok, origin: bridge.url }); } catch (e) { ok('ran to the end', false, e.message); await page.shot(`${name}-error`).catch(() => {}); }
}
console.log(`RESULT in ${bridge.state.ua}`);
bridge.close();
console.log(failed ? `RESULT ${failed} failed` : 'RESULT all ok');
process.exit(failed ? 1 : 0);
