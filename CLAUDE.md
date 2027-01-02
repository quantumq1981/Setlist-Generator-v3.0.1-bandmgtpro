# CLAUDE.md: Band Maverick Pro (Setlist-Generator-v3.0.1-bandmgtpro)

Last updated: 2027-01-02 (split: what you need every session is here, the change log is in [`docs/history/`](docs/history/README.md)).

Songs, set lists, gigs, venues and Stage Mode for working bands, and the hub of the app family. Live at `https://bandmaverickpro.com/app/` and
`https://quantumq1981.github.io/Setlist-Generator-v3.0.1-bandmgtpro/`.

## Commands

```bash
npm test                        # all tests, no install needed
npm install && npm run build    # compiles index.src.html + companions into index.html (commit both)
cd tools/ui-audit && npm run regress    # phone / tablet / desktop checks in a real browser; also modals, audit, contrast, hub-inbox, stage-bar
```

Every pull request runs `npm test` and checks that `index.html` is exactly what the build produces. GitHub Pages serves the **whole repo root** from `main`:
a merge is live at once, and **every file here is public**.

## Where the detail is

Code comments and tests cite sections such as "CLAUDE.md §9bk". §1 to §8 are below; **§0 and §9 to §12 are in `docs/history/`** under the same numbers
([index](docs/history/README.md)). **Read the file for an area before you change it.**

| File | Read it before changing |
|---|---|
| [`setlist-algorithm.md`](docs/history/setlist-algorithm.md) | Generation, openers and closers, pairings, set length, energy, tempo and genre data, live re-scoring (§9–§9d, §9aj, §9al, §9as, §9at, §9bw) |
| [`venues-and-outreach.md`](docs/history/venues-and-outreach.md) | Venues, prospector, directory, emails, calls, sequences, EPK links, the Gmail connection (§9e–§9o, §9y, §9ar, §9au–§9ax, §10) |
| [`import-export-and-notes.md`](docs/history/import-export-and-notes.md) | CSV and PDF import, the two PDF documents, arrangement notes, notation repair (§9q–§9s, §9ag–§9ai, §9ao, §9aq, §9ba, §11) |
| [`stage-mode.md`](docs/history/stage-mode.md) | Stage Mode, attachments in IndexedDB, notation viewers, audio, MIDI, ink, chart matching (§9w, §9x, §9aa–§9af, §9an) |
| [`song-library.md`](docs/history/song-library.md) | `MASTER_LIBRARY`, demo data, the playlist link and QR code (§9z, §9ay, §9az, §9bb, §9bc) |
| [`look-and-navigation.md`](docs/history/look-and-navigation.md) | Names, colours, icons, navigation, dialogs, accessibility, `about.html` (§9t–§9v, §9ak, §9am, §9ap, §9be–§9bg, §9bo, §9bp, §9bu) |
| [`family-hub.md`](docs/history/family-hub.md) | Hand-offs to and from the other apps, the shared inbox, `move.html`, Road Map (§9bk, §9bm, §9bn, §9bq, §9br, §9bt, §9bv) |
| [`safety-build-and-ci.md`](docs/history/safety-build-and-ci.md) | Saving, backup and restore, the service worker, the build, CI, iPhone checks (§9p, §9bd, §9bh–§9bj, §9bl, §9bs, §12) |
| [`handoffs.md`](docs/history/handoffs.md) | The old update line and the 2026-12-29 session handoff (§0) |

**When you finish something:** put the dated note in the matching `docs/history/` file (and its heading in the index). Add to this file only a command, a rule or an open item.

Also: `.claude/skills/design-conventions/SKILL.md` before UI work, `DEPLOY.md` for hosting, `docs/ASSUMPTIONS.md` for Stage Mode decisions.

## Rules

**Build and release**
- Edit `index.src.html`, never `index.html`. Bump `SHELL_VERSION` in `sw.js` per release.
- `sw.js` may delete only caches named with `OWN_CACHE_PREFIXES`: the other apps share this address's storage. A rename adds a prefix, never removes one.
- CDN files are exact jsDelivr npm versions with an integrity hash, listed in `sw.js` too.
- No regex lookbehind in shipped code: older iPads show a blank page.

**Saved data**
- Never rename a `localStorage` key, and never rename `bandleaderhq` in lower case (database, cache prefixes, backup id). Never reuse a name in `RETIRED_STORE_RE`.
- Save effects depend on the data, not on `activeBandId`; otherwise a band switch writes one band's songs into another. Use functional state updates.
- Background work on venues goes through `patchVenue`, never a whole-object replace.
- Attachments are stored as bytes, not as Blob or File (iOS private browsing refuses those). Store the files first, then the song.
- Every PDF.js call goes through `pdfDataCopy` (it empties the buffer it is given) with `isEvalSupported: false`.
- A song change reaches the generated set lists only through `mapSetlistSongs`.
- An app that adds a store or bumps a database version must also be updated in `move.js`.

**Generator**
- A style's energy comes from `GENRE_DATABASE` only. Compare songs with a target through `fitEnergyTarget`, never `targetEnergyCurve` directly.
- When a tempo or genre in `MASTER_LIBRARY` changes, put the old value in `MASTER_LIBRARY_PREVIOUS`. That list ships to every visitor.

**Notes and PDFs**
- New notes go through `dedupeArrangement`; text in a PDF goes through `sanitizeNotation`. The stage sheet never carries arrangement prose.

**Screens**
- One job per colour: orange = main action or selected, cyan = links and focus, amber = unsure. Never white text on orange.
- New dialogs call `useDialogEscape` before `if (!open) return null` and carry a role and a label. A confirm that may open another dialog closes itself first.
- Open a window or start a download inside the tap itself; iOS blocks both after an `await`. Two downloads in one tap: only the last arrives.

**Family**
- `vendor/` is generated in chord-sheet-maker: never edit it here. Never write another app's path by hand, and never add a `CNAME` to this repo.
- This app writes the arrangement notes and never Road Map's form (`csmp_forms_v1`). Put the two together when drawing.

**Words**
- Only say what the app does today: there is no AI in it, and a gig has no lineup yet. Facts on `about.html` are checked against sources.

**How the owner wants to work:** surgical fixes over rewrites, don't delete working code, no scheduled monitoring of pull request merges.

## Still open (ask the owner)

- Arrangement notes: private (each device imports the guide) or in the public `MASTER_LIBRARY`? Should new visitors get a small sample library instead?
- Settle what the two arrangement guides disagree on; the app shows those lines in amber (§9bv). Cold Shot is said to run into Red House, but a set list has them apart.
- Real iPhone and iPad: cold load, safe areas, VoiceOver, Road Map from a Home Screen icon. Apps on the Home Screen have storage of their own.
- `tools/iphone-check/run.mjs` still checks only the github.io address. Its `pro_branch` input tries a Chord Sheet Maker Pro branch before it is merged.
- Not built: a lineup per gig; a focus trap in dialogs.

---

## 1. What this is

A **single-file React app**. The source is `index.src.html` (~20k lines) plus three small
companion files loaded as `text/babel`: `featureHelp.js`, `InfoModal.jsx`, `InfoTrigger.jsx`.
**`index.html` — the page that ships — is generated from them** (§9bh).

- **Vendored family contract:** `vendor/family-contract.js` (generated in chord-sheet-maker, sha-stamped)
  is inlined verbatim by the build — never edit it here (§9bk).
- **One build step, no bundler.** `npm run build` (`scripts/build.js`, the only
  devDependency is `@babel/standalone@7.29.7`) runs the exact transform Babel Standalone used
  to run in every visitor's browser (react + env presets, same plugins), once, inlines the
  companions, drops the Babel `<script>`, and writes `index.html` with a sha256 stamp. **Never
  edit `index.html`**: edit the sources, run `npm run build`, commit both. `npm test` fails if
  the build is stale or hand-edited (`test/build-fresh.test.js`). `index.src.html` still runs
  on its own with Babel in the browser (slow) — open it to debug readable source.
- **No backend.** All state lives in `localStorage`.
- The app helps working bands manage a song library and **generate ordered
  setlists** using an energy/tonal/diversity optimization algorithm, then export
  them to PDF/CSV and share them.

### CDN dependencies (pinned, SRI)
React 18.3.1, ReactDOM 18.3.1, jsPDF 2.5.1, PapaParse 5.4.1,
PDF.js 3.11.174, mobile-drag-drop 3.0.0-rc.0 — **all from jsDelivr `npm/` paths** (byte-identical
to the npm tarballs) with `integrity="sha384-…"` + `crossorigin="anonymous"`. Never use a
floating version (`react@18`) or a non-npm CDN path: a version bump means recomputing the hash
(`curl -sS <url> | openssl dgst -sha384 -binary | base64`) and updating `sw.js` `CDN_PRECACHE`.
`test/supply-chain.test.js` enforces exact versions, SRI, and the SW precache list.
`@babel/standalone` 7.29.7 is **not** loaded by the shipped page (§9bh): it is the build's one
devDependency, and only `index.src.html` (the debug copy) still loads it from jsDelivr, pinned with SRI.

### Service worker (`sw.js`)
Network-first for every same-origin request (cache is the offline / slow-network fallback),
cache-first for the pinned CDN files (precached on install). **Bump `SHELL_VERSION` per
release** — network-first means a missed bump no longer strands users, but the bump retires
the old fallback copies. Registered with `updateViaCache: 'none'`. **`activate` may delete only
caches named with `OWN_CACHE_PREFIXES`**: Cache Storage is shared with the other family apps (§9bl).

**Lazy-loaded notation renderers** (§9ac): abcjs 6.7.0, OpenSheetMusicDisplay 2.1.2,
`@coderline/alphatab` 1.8.4 — jsDelivr `npm` URLs in `NOTATION_LIBS`, injected on first
use of that format only (never on initial app load). Not in the `<head>`.

---

## 2. Working in this repo

### Editing
Edit **`index.src.html`** (never the generated `index.html`), then `npm run build`. It is one
enormous file. Use `Grep`/`Read` to locate a region before
editing. The main app logic lives in the final `<script type="text/babel">` block
(roughly lines 1250 to the end). Top-of-script module scope holds the pure algorithm and
data (genre DB, energy/tonal functions, generator); React components are defined
below them in the same scope.

### Verification workflow (important — the headless browser has no CDN access)

The agent proxy blocks `unpkg`/`cdnjs`; as of 2026-11-22 `cdn.jsdelivr.net` *is* reachable
with `curl` (use it to compute SRI hashes), but headless Chromium doesn't use the proxy, so
the app's `<script src=…>` CDN tags still won't load in a headless browser as-is.
Two-step recipe that works and should be reused:

1. **`npm run build`** (after `npm install` once) — compiles the JSX, so a syntax error fails
   the build instead of shipping a blank page, and regenerates `index.html`.
2. **Headless render** by vendoring the libs from **npm** (npm registry *is*
   reachable; CDNs are not). `npm i react@18 react-dom@18 jspdf@2.5.1
   papaparse@5.4.1 pdfjs-dist@3.11.174 mobile-drag-drop@3.0.0-rc.0
   @babel/standalone@7.29.7`, rewrite the CDN `src`/`href` URLs to the local
   `node_modules/**/umd/*.js` copies (or, simpler and SRI-safe, keep the URLs and
   `context.route('https://cdn.jsdelivr.net/npm/**')` to fulfil each `pkg@ver/path` from
   `node_modules/pkg/path` — same bytes, so the integrity hashes still verify; context-level
   routes also cover the service worker's fetches), serve the folder over `http`, and drive it
   with the preinstalled Chromium at `/opt/pw-browsers/chromium` via Playwright.
   Assert `pageerror` count is 0 and the expected DOM is present.

### Automated test suite (`npm test`)

A committed suite exercises the pure setlist-algorithm functions with **zero
dependencies** (Node's built-in `node:test` + `node:assert`), so it runs anywhere
`node` is available and needs no `npm install`:

```
npm test        # runs node --test test/*.test.js
```

`test/extract-algorithm.js` is the bridge: it lifts the **exact source** of a
whitelisted set of top-level declarations out of `index.src.html` (the source, a
comment/string/template/regex-aware brace/semicolon scanner) and evaluates them in
a Node sandbox, then hands the live functions to the tests. There is nothing to keep
in sync — change a function in `index.src.html` and the tests exercise the new source on
the next run. If you add an algorithm function that depends on a new module-scope
symbol, add that symbol's name to the whitelist arrays in `extract-algorithm.js`.

Coverage: openers/closers (no cross-set duplication, pool distribution, reservation),
per-set opener/closer assignment + precedence, pairing (ordered adjacency, chains,
co-location, keep-apart non-adjacency) across the greedy, tonal-refinement, and deep
SA paths, constraint validation, and the energy/tonal pure functions (arc contours,
composite-energy precedence, `targetEnergyCurve` bounds, circle-of-fifths distance,
key parsing, quality score). Run it before and after any algorithm change.

For a one-off probe you can still lift a single function ad hoc, but prefer adding a
case to the suite so the check is permanent.

### Git / PRs
Feature branch: whichever `claude/*` branch the session assigns (historically
`claude/skill-point-usability-qqdkbn`). Open PRs against `main`.
When a PR merges, restart the branch from `origin/main` for the next change.

**The app's name is "Band Maverick Pro"** (since 2026-12-28, §9bo; before that "BandLeaderHQ", and "Setlist Generator
Pro" first). Older sections below keep the name of their time. **`bandleaderhq` in lower case is an id, not the
name** (IndexedDB, cache prefixes, the backup's `app`, the hand-off contract): never rename it. `DEPLOY.md` is the
hosting runbook. Design and engineering conventions also live in `.claude/skills/design-conventions/SKILL.md`.

---

## 3. Song object schema

```
{
  id, status: 'active'|'cold',
  title, artist,
  duration,   // decimal minutes, e.g. 4.5
  style,      // lowercase style key — see §4
  key,        // musical key, e.g. 'Am', 'F#'
  bpm,        // tempo as string
  energy,     // OPTIONAL manual energy 1–10 — overrides computed energy (see §6)
  vocalist,
  arrangement,// JSON { global, drums, keys, bass, guitar2, endingCue,      <- roles
              //        intro_cue, form_harmony, transition_outro, general_notes }  <- sections
              // or legacy free text. See §11.
  styleInferred?, mediaLinks?,
  attachments?  // [{id,name,mime,size,kind}] — metadata only; bytes live in IndexedDB (§9x) as
                // {__att:1,type,bytes:ArrayBuffer} records (legacy Blob values still read — §9aq)
}
```

`style` is stored **lowercase**, matching the keys of `GENRE_PARAMS` / `ENERGY_MAP`
and the `<option value>`s in the editor. Always keep those three in sync.

---

## 4. Genre / style system

Three layers, all near the top of the script:

1. **`GENRE_DATABASE`** (~line 1190): the canonical styles. Each entry has
   `{ style, baseEnergy (1–10), gravityGroup (1–4), harmonicFriction
   (Low/Mid/High/Fluid), gravityBias (Static/Clockwise/Counterclockwise/Fluid),
   description }`. This is the single source of truth for a style's musical
   behavior. `GENRE_PARAMS[style.toLowerCase()]` is the O(1) lookup;
   `ENERGY_MAP` is derived from it: never write a number there (§9bw).

2. **Quick tags** (`_QUICK_TAGS`): older libraries saved
   styles like `rock`, `blues`, `funk`, `slow blues`. These are mapped to canonical
   params so they still resolve energy/tonal data.

3. **Editor dropdown** (`STYLE_GROUPS` + `<StyleOptions>` component, ~line 1300):
   the sub-categorized Style picker used in the add/edit-song forms. Values are
   lowercase; labels are display-case. Both the add form and the inline-edit form
   render `<StyleOptions />` — **do not** re-hardcode option lists.

**Import aliasing:** `STYLE_ALIASES` (~line 2120) normalizes variant style spellings
on CSV/PDF import. Keep it from collapsing distinct first-class styles (e.g. do
*not* map `slow blues`→`blues`). `PDF_KNOWN_STYLES` is derived from `ENERGY_MAP`.

### Adding a new style — checklist
1. Add an entry to `GENRE_DATABASE` with sensible `baseEnergy` / `gravityGroup` /
   `harmonicFriction` / `gravityBias` / `description`.
2. Add a CSS color var (`--style-slug`) and a `.style-slug` badge class (badge slug
   = `style.replace(/\s+/g,'-')`).
3. Add it to the right `STYLE_GROUPS` sub-category so it's selectable.
4. Add it to the appropriate `SET_STRUCTURE_TEMPLATES` zones' `preferStyles` so the
   arc templates place it well (or rely on the energy/gravity fallback in
   `templateStylePenalty`).
5. Add import aliases in `STYLE_ALIASES` for common spellings.

Styles currently include the five sub-styles added 2026-07: **Minor Blues,
Up-Tempo Boogie, Funk Shuffle, Gospel, Gospel Jazz** (Smooth Jazz already existed).

---

## 5. The setlist algorithm

Two entry points, selected by `settings.useTonalGravity`:
`generateSetlistsCore(songs, opts)` (energy/diversity/template only) and
`generateSetlistsCore_WithTonalGravity(...)` (wraps the core, then refines).

Pipeline:

1. **`generateSetlistsCore`** — greedy construction. For each slot it scores the
   candidate pool and picks by weighted penalty, with `randomness` injecting
   controlled jitter. Penalty terms:
   - **timePenalty** — fit remaining set duration.
   - **diversityPenalty** — same style/artist back-to-back, plus a run penalty for
     3+ consecutive songs of the same `gravityGroup`. Scaled by `diversityWeight`.
   - **energyPenalty** — `|getCompositeEnergy(song) − fitted target(pos)|` (`fitEnergyTarget`, §9bw)
     × `energyWeight`, plus a jump-smoothness term. Only when `useEnergyCurve`.
   - **tonalPenalty** — `−tonalScore × tonalWeight` when `useTonalGravity`.
   - **templatePenalty** — `templateStylePenalty(style, pos, setTemplate)`.
   - **affinity/anti-affinity** — user "keep together / keep apart" song pairs.
   Also honors forced openers/closers, locks/pins, and set-count/duration targets.
   **Set-length mode** (`settings.setLengthMode`, §9as): `'time'` (default — fill each
   set to `setDurations`/`setDuration`) or `'library'` (split the whole active library
   evenly across `numSets`; every song placed exactly once). Per-set targets for either
   mode come from `resolveSetDurations(settings, songs)` — use it, not raw `setDurations`.

2. **Tonal-gravity refinement** (`_WithTonalGravity`) — bidirectional adjacent-swap
   sweeps + distance-2/3 swaps that improve `calculateTonalTransitionScore_TG`
   while respecting locks and (optionally) energy-curve adherence.

3. **Simulated annealing** (`simulatedAnnealingOptimize`) — runs only when
   `optimizationLevel === 'deep'`. Minimizes a global `cost()` combining energy
   adherence, energy jumps, tonal transitions, style/artist diversity,
   `gravityGroup` runs, and affinities. Locked indices never move.

4. **Diagnostics + quality score** — `calculateSetlistQualityScore` returns
   `{ overall, energy, tonal, diversity, duration }` (0–100), shown in the UI/PDF.

### The four documented configuration features

| Website feature | Setting | Code |
|---|---|---|
| **Energy Curve Optimization** | `useEnergyCurve`, `energyWeight` | `getCompositeEnergy`, `targetEnergyCurve`, energyPenalty/cost |
| **Curve Presets** (arc shapes) | `setTemplate` | `ENERGY_ARC_SHAPES`, `SET_STRUCTURE_TEMPLATES`, `templateStylePenalty` |
| **Tonal Gravity** | `useTonalGravity`, `tonalSmoothness`, `anchorKey` | `normalizeKey_TG`, `circleDistance_TG`, `calculateTonalTransitionScore_TG` |
| **Optimization Modes** | `optimizationLevel` `'standard'`\|`'deep'` | greedy core vs `simulatedAnnealingOptimize` |

There is also a **venue "Curve Preset"** control (`energyCurveType`:
standard/party/jazz/festival/wedding/acoustic) that sets the *baseline and
amplitude* of the energy target. It is distinct from the arc **shape** (below).

---

## 6. Energy model (`getCompositeEnergy`)

Precedence:
1. **Explicit per-song `song.energy`** (1–10) wins outright — the truest
   "song as a whole" signal. Settable in the add/edit-song forms (Energy field).
2. Otherwise blend style energy (`ENERGY_MAP[style]`, 60%) with BPM-derived energy
   (40%); fall back to whichever exists; neutral `4` if no data.

This is the single energy entry point used everywhere (greedy, SA, refinement,
quality score, exports), so tuning it propagates consistently.

**Import carries energy.** CSV import reads an `Energy` column (synonyms
`energy`/`intensity`/`vibe`) through every song-creating path — the validated
`importNormalizeRow` → `importCanonicalRows`, the robust multi-file importer, and
the gig-setlist CSV importer (`row['Energy']`). Values are parsed, clamped to 1–10,
and stored as `song.energy`; a blank cell stays blank so the song falls back to
style+BPM. A non-numeric value raises the `energy_invalid` import warning. PDF
imports have no energy source, so those songs stay on auto. Because CSV **export**
writes the effective (computed-or-manual) energy, a round-trip pins each song's
energy to its exported value — clear the editor's Energy field to return a song to
auto.

---

## 7. Energy-arc shapes (Curve Presets)

`targetEnergyCurve(position, curveType, template)` computes the target energy at a
normalized set position (0→1). When `template` names an arc with a defined shape it
uses `ENERGY_ARC_SHAPES[template]` for the **contour** and the venue preset for
baseline/amplitude; otherwise (`freeform`/unset) it falls back to the original
venue sine (so default behavior is unchanged).

Verified contours (`ENERGY_ARC_SHAPES`):
- **classic** — single deliberate summit near mid-set, controlled landing.
- **doublePeak** — two surges (~25% and ~74%) with a real valley (~50%).
- **slowBurn** — patient, monotonically rising build to a late peak.
- **highEnergy** ("Freeform High") — sustained high plateau with one mid-set dip.

Because the shape now drives the *energy target the optimizer aims at* (greedy,
SA, refinement, and quality score all pass `opts.setTemplate`), the Set Template
and Energy Curve Optimization are coherent: picking "Slow Burn" actually targets a
late-building energy contour, not just style placement.

`SET_STRUCTURE_TEMPLATES` additionally biases *style* placement per zone via
`preferStyles` (explicit −0.8 bonus) with an energy/gravity **fallback** so any
canonical style — including newly added sub-styles — is placed by feel even if not
named in a zone.

---

## 8. Tonal Gravity (Circle of Fifths)

`normalizeKey_TG` parses a key string into `{ tonic, mode, displayTonic }`.
`circleDistance_TG` is the min steps around the 12-tone circle.
`calculateTonalTransitionScore_TG(prev, next, pos, len, smoothness, opts)` scores a
transition from base distance + relative/parallel mode bonuses − repetition, plus:
- **directionBonus** — clockwise lifts early, counterclockwise releases late.
- **anchorBonus** — proximity to the set's anchor key at boundaries.
- **frictionBonus** — from the outgoing style's `harmonicFriction`.
- **biasBonus** — rewards movement that flows with each style's `gravityBias`
  (and penalizes large leaps out of `Static` genres).

`tonalSmoothness` (0–100) trades cohesion vs. intentional contrast slots. Genre
params flow in automatically for any style in `GENRE_DATABASE`, so new styles
participate in tonal scoring with no extra wiring.

---
