# Data safety, the build, CI and the 2026-11 audit

> Moved word for word out of `CLAUDE.md` on 2027-01-02. It records what was true when each section was written;
> where it differs from `CLAUDE.md` or the code, those win. File paths are from the top of the repo.

## 9p. Change log — 2026-08 audit remediation (v3.8.0 audit spec)

Applied the four direct-edit fixes from the v3.8.0 code audit. Structural
tasks (TASK-2/6/7) are **deferred** with rationale below. One commit per task,
each referencing its task ID.

**Completed (direct edits):**

- **TASK-1 🔴 Band-switch persistence race.** The four per-band SAVE effects
  (songs/settings/venues/bookings) depended on `[dataSlice, activeBandId]`. On a
  band switch the transition render still held the outgoing band's data while
  `activeBandId` already pointed at the incoming band, so the effect wrote
  `LS.set(bandSongs(B), A_songs)` — self-healing in the common single-switch case
  but corrupting under rapid/interrupted switches or a mid-write quota throw. Fix:
  depend on the **data slice only** (`[songs]`, `[settings]`, `[venues]`,
  `[bookings]`); the transition render doesn't change the slice so the stale write
  never fires, and the LOAD effect assigns fresh arrays so the reconciling render
  re-runs each effect with the correct band. `activeBandId` read from the
  reconciled closure keeps the key correct. Grep confirmed no other
  `LS.set(LS_KEYS.band*(activeBandId))` effects need the treatment — the debounced
  snapshot autosave (`[songs,setlists,settings,locked,activeBandId]`) legitimately
  depends on the data slices and is cleanup-protected, and the direct-`LS.set`
  handlers (imports/gigs/roster/watermark) are out of scope per the spec.
- **TASK-4 🟡 Non-functional setState.** Converted addSong/updateSong/deleteSong/
  shelfSong/restoreSong and both band-creation sites (createBand, duplicateBand) to
  functional updaters so React 18 batching can't drop a coalesced write. All 7 sites.
- **TASK-5 🟡 EPK metaLine escaping.** `buildEPKHtml`'s `metaLine` now `.map(esc)`
  before joining location/actType/targetAudience, closing the one unescaped
  user-field path into the EPK header.
- **TASK-3 🟠 Reliability & mobile phases.** Flipped
  `FEATURE_FLAGS.phase1ReliabilityDataSafety` and `phase2MobileCompatibility` to
  `true` (after TASK-1 landed as the recovery net). Activates snapshot autosave,
  storage-health monitoring, backup-before-risky-action, and the app's own
  touch-drag fallback on the iPad target.

**Deferred (structural — recorded per audit guidance, code left unchanged):**

- **TASK-2 🔴 Babel Standalone at runtime.** Requires a build step and would change
  the project's core single-file / no-build distribution model (CLAUDE.md §1),
  which the audit forbids doing silently. Not undertaken this pass. Recommendation
  stands: pre-compile the inline `text/babel` block + the three companion files to
  one ES2018 bundle (esbuild), then inline the compiled output to preserve the
  single-file distribution, dropping the `@babel/standalone` CDN tag and all
  `type="text/babel"` scripts. Should be scoped as its own PR with a
  time-to-interactive before/after measurement.
- **TASK-6 🟡 Web Worker generation.** Large structural migration of the generator
  engine into a worker with `isGenerating`/spinner/Cancel and a fallback path;
  needs an output-parity harness (seeded randomness). Deferred to a dedicated PR.
- **TASK-7 🟢 SA delta evaluation.** The audit explicitly gates this on TASK-6 (or
  an equivalent parity harness) since SA is stochastic and easy to silently
  regress. Deferred with TASK-6.

Verification: per-task commits; Babel compile clean (index.html + 3 companion
files); `npm test` → 79/79; headless Playwright boot under an iPad user-agent
with both flags on → app mounted (`.app-container` present), 0 JS page errors
(only benign Babel size note + proxy-blocked font/manifest/worker 404s in the
sandbox). Live-iPad touch-drag and the phase1 recovery flows should still be
smoke-tested on a real device before release, per the audit's acceptance
criteria (the sandbox can't drive real touch input).

## 9bd. Change log — 2026-11 audit §12 remediation

Fixes every §12 finding except #9 (Babel precompile — a distribution-model change, see below).

- **#1 Service worker** — rewritten (§1 "Service worker"): network-first shell with a 6 s
  stall fallback to cache, pinned CDN files cache-first + precached, versioned shell cache,
  `skipWaiting` + `clients.claim`, `updateViaCache:'none'`, update check on foreground.
- **#2 PDF.js CVE-2024-4367** — every `getDocument` passes `isEvalSupported: false`
  (`test/pdfjs-security.test.js` scans all call sites). Upgrade to ≥ 4.2.67 still worth doing.
- **#3 Backups** — `_idbAll` retries a stale connection and rejects instead of resolving `{}`;
  `attStore.all()` returns `{ blobs, error }`. Export compares against every chart the stores
  reference (`backupReferencedAttachmentIds`), asks before writing a partial file and marks it
  (`attachmentsMissing`, `annotationsIncluded:false`). Restore validates (`planBackupRestore`),
  writes charts/ink **additively first** (nothing is cleared — orphans cost space only), then
  swaps localStorage all-or-nothing (`replaceStoresAtomically`, rolls back on quota), and
  reloads only on success.
- **#4 Stale venue overwrite** — background updates go through App `patchVenue(id, patchOrFn)`
  → pure `applyVenuePatch`, evaluated against live state; reply detection only moves a venue
  that is *still* Contacted. Use `onPatchVenue` (not `onUpdateVenue`) for any async work.
- **#5 Bounces/auto-replies** — `gmailClassifyThread` / `gmailMessageKind` (NDR senders, DSN
  content type, bounce subjects; Auto-Submitted, Precedence, X-Autoreply, no-reply senders, OOO
  subjects). A bounce stamps `venue.bouncedEmail` + a `kind:'bounce'` log entry; while the email
  equals `bouncedEmail`, `venueNeedsEmail` is true and `nextActionFor` stops following up.
- **#6 Two tabs** — a `storage` event for a data key (`crossTabChangeMakesStale`) sets
  `LS_WRITE_LOCK` (LS.set/remove become no-ops) and shows a blocking reload screen
  (`data-testid="stale-tab-lock"`).
- **#7 Watermark** — `shrinkImageToDataUrl` re-encodes to ≤ `WATERMARK_MAX_CHARS` (200 KB);
  a failed save says "session only" instead of success.
- **#8 Supply chain** — §1 "CDN dependencies"; lazy notation/OCR loaders carry SRI too.
- **Minors** — RFC 2822 refuses CR/LF in To/From; Gmail fetches time out (20 s) and a 401
  refreshes the token and retries once (`GmailAPI._authed`); an unparseable store is copied to
  `setlist_quarantine_<key>` before it can be overwritten (`LS.get` → `lsQuarantine`); snapshots
  keep history ~10 min apart (`nextSnapshotRing`) and Recover picks one ≥ 60 s older
  (`pickRecoverySnapshot`); the backup URL is revoked after 60 s; Web EPK image data URLs must
  pass `safeImageDataUrl` and are escaped, and the page carries `EPK_HTML_CSP` (only the print
  button's hashed handler may run); `bulkAddVenues` dedups inside the state updater.
- **#9 not done**: precompiling the JSX (esbuild → inlined bundle) changes the no-build
  distribution model (§1) and needs the owner's decision plus a time-to-interactive measurement.

Verification: `npm test` → 336/336 (+23: `pdfjs-security`, `supply-chain`, `backup-restore`,
`gmail-reply-safety`, `storage-safety`); Babel compile clean (index.html + 3 companions);
headless Playwright drives of the real app (jsDelivr routed to vendored npm files, SRI
verifying) — SW 10/10 (deploy reaches reload + new tab, offline reload renders the latest
build; the **old** `sw.js` fails 4 of these), two-tab + backup/restore 11/11 (lock appears
only after a real write, damaged backup refused with data intact, restore brings chart bytes
back, partial backup asks + marks), watermark 46 MB PNG → 138 KB stored, Web EPK with hostile
fields renders under CSP without executing them; 0 page errors throughout.

## 9bh. Change log — 2026-11 JSX precompiled (audit §12 #9) — `index.html` is now generated

The owner chose to precompile after the load-time measurement (§12 #9). Babel Standalone
compiled 1.14 MB of JSX with react + env and inline source maps on **every** page load: one
~6.4 s frozen main-thread task before anything rendered.

- **`index.html` → `index.src.html`** (`git mv`; byte-identical). It is the source and still
  runs on its own with in-browser Babel, for debugging readable code.
- **`scripts/build.js`** (`npm run build`; devDependency `@babel/standalone@7.29.7`, the same
  version the page loaded) compiles the inline `text/babel` block and the three companions with
  **Babel Standalone's own runtime options** (`presets: ['react','env']`, plugins
  class-properties / object-rest-spread / flow-strip-types, no targets) minus the inline source
  maps — the exact code the browser used to produce, so behaviour is unchanged. It inlines the
  companions in their original order, removes the Babel `<script>`, refuses `<!--` and escapes
  `</script` in compiled code, adds a GENERATED banner, and stamps
  `<meta name="bandleaderhq-build" content="src-sha256=…; out-sha256=…">`.
- **`test/build-fresh.test.js`** (zero deps): the stamp must match the current sources
  (forgot to rebuild → fail) and `index.html` itself (hand edit → fail); no `text/babel` or
  Babel Standalone in the shipped page. Both failure modes were exercised.
- **Tests repointed:** `extract-algorithm.js`, `storage-safety` → `index.src.html`;
  `supply-chain` reads SRI/precache from the shipped page and the lazy-loader SRI from the
  source (compiled `const` → `var`), and asserts Babel is neither loaded nor precached;
  `pdfjs-security` and the lookbehind scan cover source **and** build.
- **`sw.js`**: Babel (641 KB gzip) and the three companions left the precache lists;
  `SHELL_VERSION` → `2026-11-30.3`.
- `.gitattributes` marks `index.html` `linguist-generated` (collapsed in GitHub diffs).

Measured (`tools/ui-audit/loadtime.js`, median of 5 cold loads, CPU only): first render
**6.5 s → 0.14 s**; CPU throttled 4× **31.5 s → 0.58 s**; longest main-thread task 6.1 s →
none over 120 ms. Download: `index.html` 321 → 327 KB gzip, minus `babel.min.js` 641 KB gzip.

Verification: `npm test` → 340/340; `regress.js` 78/78 on the shipped build **and** on
`index.src.html` (dev copy); `modals.js` 18/18; `contrast.js` 0 failures; 0 page errors.
Not verified: a real iPad cold load.

## 9bi. Change log — 2026-11 audit-tool server hardening + session handoff

- **`tools/ui-audit/static-server.js`** (new, zero deps) is the one static server for
  `harness.js` and `loadtime.js`: it binds **`127.0.0.1`** and resolves every request strictly
  inside the served root (`resolveInRoot`: decode → clamp `..` at the root → prefix check
  *with* the path separator; NUL bytes and malformed encodings refused). Before, both servers
  listened on all interfaces; `loadtime.js` had no containment check and `harness.js`'s
  `startsWith(ROOT)` let a sibling folder (`site-evil` beside `site`) through: a probe leaked
  a sibling file on 3 of 5 crafted paths for both; the new server 404s all 5.
  `test/ui-audit-server.test.js` covers containment + loopback binding. Raised by Codex on
  PR #177; shipped in PR #178.
- §12's status line corrected (every audit item is fixed); stale `index.html` references in
  §1/§2/§10 now point at `index.src.html`.

**Session handoff (2026-11-30).** Merged this session: #174 (redesign audit + phone/tablet/a11y,
§9be), #175 (IA consolidation + Clear All fix, §9bf), #176 (AA contrast tokens, §9bg), #177
(load-time measurement + JSX precompile, §9bh). Open: **#178** (this section). Still worth
doing, none started:
- A **real-device pass** (iPad/iPhone Safari): cold load of the precompiled build, safe areas,
  on-screen keyboard over inputs, VoiceOver reading the new dialog/field labels. Every check so
  far was headless Chromium with emulated touch.
- `docs/redesign/08-deferred-rejected.md`: focus-trap/restore for dialogs (RD-A8),
  `viewport-fit=cover`, automated axe/Lighthouse in CI.
- ~~No CI runs `npm test` on PRs~~ — done in §9bj (`.github/workflows/test.yml`).
- `index.html` is generated: edit `index.src.html`, `npm install` once, `npm run build`,
  commit both. `tools/ui-audit` (`npm run regress|modals|audit|contrast|loadtime`) needs the
  pinned libs installed there plus Playwright.

## 9bj. Change log — 2026-11 CI: `npm test` + build reproducibility on every PR

`.github/workflows/test.yml` (owner request), on `pull_request` and pushes to `main`,
`permissions: contents: read`, Node 22, one run per ref (older runs cancelled):
- **`test`** — `npm test` (no install needed; covers the build-stamp freshness check too).
- **`build`** — `npm install` (the pinned `@babel/standalone` devDependency only), `npm run
  build`, then `git diff --exit-code index.html`: the committed page must be byte-identical to
  a fresh build of its sources. Verified locally both ways (clean tree → identical; a source
  change without a committed rebuild → fails).
- Actions are pinned to **commit SHAs** with the release tag in a comment
  (`actions/checkout@11d5960… # v4.4.0`, `actions/setup-node@49933ea… # v4.4.0` — what `v4`
  pointed at on 2026-11-30), so a moved or hijacked tag can't change what runs. To upgrade,
  look the tag up (`git ls-remote --tags https://github.com/actions/<name>`; use the `^{}`
  line for an annotated tag) and replace the SHA and comment together. Nothing in the workflow
  deploys — Pages still serves the committed repo.

---

## 9bl. Change log — 2026-12 a release no longer wipes the other apps' offline files

`sw.js` `activate` deleted **every** cache on the origin except its own two. All family apps share
`quantumq1981.github.io`, so each BandLeaderHQ release removed Chord Sheet Maker Pro's offline files
(`csmp-v1`) and Tab Translator Pro's downloaded model weights (`ttp-models`, `audio-neural`). Reproduced in
Chromium before the fix. Now only caches whose name starts with one of `OWN_CACHE_PREFIXES` go
(`bandleaderhq-`, and the older `setlist-generator-shell-`); **a rename of the app adds a prefix and
never removes one**. `test/service-worker.test.js` runs the real `sw.js` against fake caches.

## 9bs. Change log — 2026-12 the iPhone checks wait like a person does

Three checks failed on a slow Mac while the app was fine (2026-12-29). `page.tap` now waits until the button is switched on ("Add to song"
stays off while the sheet looks for ink); an answer lost between phone and Mac is sent again (the code has run and must not run twice);
`offlineFiles` first takes this app's worker away, because old files go only when it installs and an earlier check may have installed it.
A page gets 4 minutes to load and a run 45: run a few checks at a time, all ten don't fit on a slow Mac.

## 12. Audit findings (2026-11-22) — all fixed (§9bd; #9 in §9bh)

Independent production audit. **Status: every item is fixed** — #1–#8 and the minor items in
§9bd, #9 (Babel precompile) in §9bh. Kept for the record; line numbers are as of commit
`08362ac` and no longer match.

**Critical**
1. **Service worker pins returning users to a stale build forever** (`sw.js:1-17`,
   registered `index.html:51-55`). Cache-first for `index.html`, `CACHE_NAME` unchanged
   since 2026-09-05 while `index.html` changed in 41 commits. Proven headlessly: after a
   deploy, reloads and new tabs still serve the old HTML. It also never caches the CDN
   libs, so offline is a blank page anyway. Fix: network-first for navigations/HTML
   (cache as fallback), version the cache per release, `skipWaiting` + `clients.claim`.
   Verify: Playwright — load, change `index.html`, reload → new build served.
2. **PDF.js 3.11.174 is exposed to CVE-2024-4367** (arbitrary JS via a crafted font;
   default `isEvalSupported: true`). User-supplied PDFs are rendered in Stage Mode
   (`index.html:12869`) and OCR (`:13031`); parsed at `:6601`, `:6921`. JS in the app
   origin reads all `localStorage` and the in-memory Gmail token. Fix: pass
   `isEvalSupported: false` to every `getDocument` (upgrade to ≥4.2.67 later). Verify: a
   source-scan test that every `getDocument(` call carries it.

**Major**
3. **Backup can silently omit every attachment** — `_idbAll` swallows errors and skips
   the stale-connection retry (`:1891-1897`), so after iOS backgrounding `exportBackup`
   writes `attachments: {}` with a success toast. Restoring that file runs
   `attStore.clear()` (`:17018`) and deletes the charts; restore errors are swallowed and
   it reloads anyway. `importBackup` also wipes `localStorage` before writing with no
   rollback. Fix: route `_idbAll` through the retry, fail the backup loudly, verify
   counts before clearing, snapshot current stores before wiping.
4. **Reply detection overwrites venues with a stale copy** (`:13672-13696` →
   `updateVenue` `:16943`, whole-object replace). A send/call/status change made while
   the sequential Gmail checks run is lost, and a manually Booked venue can drop back to
   Responded. Fix: functional patch by id that re-checks `status === 'contacted'`.
5. **Bounces and auto-replies count as replies** (`gmailThreadHasReply` `:5142`). Gmail
   threads `mailer-daemon` NDRs into the original thread, so bad scraped emails flip to
   Responded, halt the sequence, and inflate the §9n learning loop. Fix: ignore
   mailer-daemon/postmaster/no-reply senders and `Auto-Submitted` ≠ `no`.
6. **Two tabs = silent last-writer-wins** on whole arrays (save effects `:16919-16938`,
   no `storage` listener). Fix: `storage` event → reload or warn and lock the second tab.
7. **Watermark data URL written unbounded to `localStorage`** (`:18176`). A phone photo
   (2–5 MB → ~1.33× as base64) fails silently with a success toast, or succeeds and
   starves later song saves. Fix: downscale to ≤~200 KB or move to IndexedDB.
8. **Supply chain**: `react@18` / `react-dom@18` float (`:34-35`, contrary to §1) and
   no script has an SRI `integrity` hash (`:34-41`). Fix: pin exact versions + SRI.
9. **Babel Standalone compiles 1.14 MB of JSX on every load.** **FIXED in §9bh** (precompiled:
   first render 6.5 s → 0.14 s, 4× throttled 31.5 s → 0.58 s). **Measured 2026-11-30** (`tools/ui-audit/loadtime.js`, median of 5
   cold loads, CDN libs served locally so the numbers are CPU only, 2.1 GHz Xeon core): the
   browser path runs Babel with **`react` + `env` and inline source maps** (Babel Standalone's
   default for `text/babel`), so first render takes **6.8 s** — one ~6.4 s main-thread task —
   and **32.9 s** with the CPU throttled 4× (a rough slower-phone proxy). The ~1.0 s figure
   above was a Node compile with the react preset only. Prototypes (scratch, not committed):

   | Build | 1× CPU | 4× CPU | Parity (`regress.js`) |
   |---|---|---|---|
   | Current (runtime Babel, react+env) | 6.8 s | 32.9 s | — |
   | Runtime Babel, `data-presets="react"` (no ES5 step) | 1.9 s | 7.1 s | 78/78 |
   | Precompiled, same ES5 output | 0.17 s | 0.63 s | 78/78 |
   | Precompiled, react preset only | 0.15 s | 0.63 s | 78/78 |

   Precompiling also drops `babel.min.js` (641 KB gzip / 410 KB br) from the first visit; the
   compiled page is about the same size as today's (316 vs 321 KB gzip). The owner chose
   precompiling (§9bh); the shipped build uses the "same ES5 output" settings.

**Minor** — `To:` header not checked for CR/LF (`:5126`, OSM/CSV emails flow in);
Gmail `_fetch` has no timeout and no 401 → token refresh (`:5209`); corrupt JSON reads as
"empty" and is then overwritten (`LS.get` `:5034` → LOAD effect); snapshots hold 3
debounced copies seconds apart, so "recover" rarely reaches a pre-mistake state
(`:16710-16733`); `URL.revokeObjectURL` right after `a.click()` on backup (`:16999`);
EPK HTML written into a same-origin window (`:17380`) with an unescaped
`data:image` src (`:17276`); `bulkAddVenues` dedups against a stale closure (`:16951`).

**Checked and not a problem:** deep-mode generation on the 122-song library runs in
~25–40 ms in Node, so the Web Worker (§9p TASK-6) is not needed yet.

**Test gap (narrowed):** backup/restore planning + rollback, the SW strategy, PDF.js flags,
supply-chain pinning and Gmail classification now have unit tests, and the SW / two-tab /
backup flows were driven headlessly (§9bd). Still untested in `npm test`: the band-switch
persistence effects, the IndexedDB layer itself, and the live Gmail send loop.
