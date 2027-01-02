# Setlist generator, energy and pairings

> Moved word for word out of `CLAUDE.md` on 2027-01-02. It records what was true when each section was written;
> where it differs from `CLAUDE.md` or the code, those win. File paths are from the top of the repo.

## 9. Change log — 2026-07 algorithm pass

- **Per-song energy override** in `getCompositeEnergy`; Energy field added to the
  add/edit-song forms (persisted via `addSong`/`updateSong` spread).
- **Arc-shape energy targets** (`ENERGY_ARC_SHAPES`) so Classic Arc / Double Peak /
  Slow Burn / Freeform High shape the actual energy target; all `targetEnergyCurve`
  call sites now pass `opts.setTemplate`.
- **New sub-styles integrated** into every `SET_STRUCTURE_TEMPLATES` zone's
  `preferStyles`, and `templateStylePenalty`'s fallback generalized so any style is
  placed by energy/gravity feel (fixes Gospel Jazz being penalized everywhere).
- **Energy carried through CSV import** end-to-end (column synonyms,
  `importNormalizeRow` out, `importCanonicalRows` new+dedup-merge, the robust
  multi-file importer, gig-setlist import, and the canonical-CSV header/row), so a
  library's per-song `Energy` survives import and feeds `getCompositeEnergy`.
- **Song-meta UI surfaced** via shared `StyleBadge` + `EnergyMeta` components (used
  in the library, setlist, and unused-songs rows). The style badge carries a
  genre-aware tooltip (`styleBadgeTitle`: canonical name + description + energy/
  friction/bias) and every row shows an effective-energy dot (`energyColor`) that
  distinguishes a manual override from an auto style+BPM value.
- **Energy-curve preview** (`EnergyCurvePreview`) at the top of each generated set:
  an inline SVG plotting the target intensity arc (dashed, from
  `targetEnergyCurve` given the active preset + template) against the set's actual
  per-song energy (accent line, dots tinted by `energyColor`, per-point hover
  titles). Self-gates on `useEnergyCurve` + ≥2 songs; `SetlistView` now takes a
  `settings` prop.

Verification for this pass: Babel compile clean; unit tests on the changed pure
functions (energy override honored/clamped, arc contours assert 2 peaks for
doublePeak, monotonic rise for slowBurn, mid dip for highEnergy, new styles present
in template zones with sensible penalties); headless render with 0 page errors and
the Energy field present.

## 9b. Change log — 2026-07 opener/closer + pairing correctness pass

Fixes reported bugs where Force Opener / Force Closer duplicated songs across sets
and "pair together / keep apart" were unreliable. All in `generateSetlistsCore`
(greedy) with matching guards in `_WithTonalGravity` refinement and the SA cost.

- **No cross-set duplication of designated openers/closers.** The old code let a
  locked opener/closer bypass the dedup guard (`|| lockedOpeners.includes(id)`, and
  the closer candidate list never checked availability), so a single designated
  opener/closer was re-emitted in *every* set. Both now honor `isAvailable()` unless
  `allowSongReuse` — with N designations they distribute across up to N sets with no
  overlap; extra sets fall back to a style opener/closer.
- **Designated openers/closers are reserved** (`reservedRoleIds`) — held out of
  ordinary filler selection (primary + fallback candidate filters and both style
  fallbacks) so they remain available to fill their intended slot in a later set
  instead of being consumed as mid-set filler in set 1.
- **"Pair together" is now ordered + glued.** Affinities are read as directional
  `[a,b]` (a → b): `affinityNextMap`/`affinitySecondOf` drive (1) an order-bias that
  holds `b` back while `a` is still placeable and (2) a forced-adjacency pass that,
  right after `a` is placed, inserts `b` (and follows A→B→C chains via a cycle
  guard). Guarantees co-location, adjacency, and order rather than a soft bonus a
  timing/energy penalty could swamp.
- **"Keep apart" is now a hard non-adjacency guarantee.** At pick time the candidate
  pool is filtered to drop any song that is an anti-partner of the immediately
  preceding song, unless *no* alternative exists (deadlock-safe); the decayed
  gap-2/3 soft penalty is retained for extra spacing.
- **Refinement/SA respect pairings.** `_WithTonalGravity` swap sweeps (adjacent and
  distance-2/3) add a dominant `adjPairScore` so tonal gains never separate a pair
  or join an anti-pair; the deep-mode SA cost's affinity/anti adjacency weights were
  raised (−50 / +50) to the same effect.

Verification: Babel compile clean; pure-function unit tests (18 greedy + 7 tonal/SA)
asserting single/multi locked openers & closers appear exactly once and per-set with
no cross-set dup, affinity pairs stay adjacent & ordered & co-located, anti pairs
never adjacent — across greedy, always-on tonal refinement (under adversarial random
tonal scores), and deep SA; headless render boots with the app mounted and no JS
page errors.

## 9c. Change log — 2026-07 per-set opener/closer + constraint validation

Builds on 9b. Adds explicit per-set control and pre-generation conflict surfacing.

- **Per-set opener/closer assignment.** New settings maps `openerBySet` /
  `closerBySet` (`{ setIndex: songId }`). In `generateSetlistsCore`, an explicit
  assignment for a set takes precedence over the locked pool (`lockedOpeners` /
  `lockedClosers`) and the style fallback for that set; sets left on "auto" still use
  the pool → style path. Assigned songs join `reservedRoleIds` (held out of filler)
  and the `_WithTonalGravity` / SA locked-ID sets (never repositioned). Persisted per
  band with backward-compat defaults (`{}`).
- **UI**: a "Per-Set Opener / Closer" block in `SetConfiguration` renders one row per
  set (opener and/or closer dropdown, gated by the Force toggles). The old pool
  selectors remain as the "any of these" fallback.
- **Constraint validation.** New pure `validateGenerationConstraints(settings,
  activeSongs)` returns `[{severity:'error'|'warning'|'info', message}]` for: a song
  set as both opener & closer of one set; a song forced into multiple sets without
  reuse; pool openers/closers exceeding set count; a pair marked both "together" and
  "apart"; paired songs pinned/assigned to different sets; per-set picks with the
  Force toggle off; stale assigned IDs; and library-too-small-for-requested-minutes.
  Surfaced live as a "Constraint check" panel above Generate, and as a warning toast
  on generate when unresolved errors exist. Nothing blocks generation — it explains.

Verification: Babel compile clean; +14 pure-function unit tests (per-set openers &
closers land in their exact set with no cross-set dup, explicit picks override the
pool, and each validator rule fires on a crafted conflict and stays silent on a clean
config); prior 25 assertions still green; headless render boots with the per-set UI
present and 0 JS page errors.

## 9d. Change log — 2026-07 committed test harness + order-guarantee hardening

- **Committed, dependency-free test suite** (`npm test`, `test/`): 35 assertions over
  the real lifted algorithm source via `test/extract-algorithm.js` (see §2). Locks in
  the opener/closer, per-set, pairing, validation, and energy/tonal behavior so future
  algorithm changes have a regression net. Node's built-in runner; no `npm install`.
- **Hard pairing ORDER guarantee** (`generateSetlistsCore`). The "pair together" order
  was previously only a soft bias, so under randomness the second member of a pair
  could occasionally be picked before its leader — breaking A→B ordering and, more
  often, A→B→C chains. Selection now hard-excludes the second member of a pair while
  its leader is still placeable (deadlock-safe: skipped if every candidate is a
  held-back follower), making the forced-adjacency pass deterministic. Surfaced by the
  new chain test; the soft order-bias is retained as the ranking signal.
- **Infra**: added `.gitignore` (`node_modules/` is only ever transient for headless
  render) and a minimal `package.json` whose sole purpose is the `test` script.

Verification: `npm test` → 35/35, stable across repeated runs; Babel compile clean.

## 9aj. Change log — 2026-09 live re-score on manual reorder + saveable energy/tonal profiles

Two workflow-polish items from the owner's list.

- **Manual reorder now re-scores (and no longer wipes scores).** Every manual setlist edit
  rebuilt the array with `[...setlists]`, which dropped the array-level `qualityScores` /
  `anchorKey` — so a drag/move/remove/swap made the quality readout **vanish**, and any
  surviving number went stale. New App helpers `recomputeSetlistScores(sets)` (re-derives the
  anchor key like `generate()` and recomputes `calculateSetlistQualityScore` per set, mutating
  + returning the array) and `commitSetlists(sets)` (recompute → `setSetlists`). Every manual
  handler now commits through it — `swapSong`, `moveSong`, `reorderSongWithinSet`,
  `moveSongBetweenSets`, `removeSongFromSetlist`, `addSongToSet`, `replaceSongInSet`,
  `moveToSetDropdown` (via the move helper), and `resetToOriginal`; `updateSong` (§9ah) also
  recomputes (an energy/duration edit changes the score). The `EnergyCurvePreview` was already
  live (it renders from `set.songs`); this makes the energy/tonal/diversity/duration **scores**
  track the current order too. Manual order is never re-optimized away — we re-score, not
  re-sort.
- **Saveable energy/tonal profiles.** Pure `extractEnergyProfile(settings)` /
  `applyEnergyProfile(settings, profile)` over `ENERGY_PROFILE_FIELDS` (the optimizer knobs:
  `useEnergyCurve`, `energyCurveType`, `energyWeight`, `useTonalGravity`, `tonalSmoothness`,
  `anchorKey`, `tonalWeight`, `setTemplate`, `optimizationLevel`, `randomness`,
  `diversityWeight`) capture/reapply just those fields, leaving everything else untouched.
  Profiles are a reusable, cross-band list in the additive global key
  `setlist_energy_profiles_v3` (never touches a per-band key); App `energyProfiles` state +
  `saveEnergyProfile` (overwrites a same-name profile) / `applyEnergyProfileById` /
  `deleteEnergyProfile`. A **Profile bar** at the top of `SetConfiguration` (`.profile-bar`,
  `data-testid="energy-profile-bar"`) loads a saved profile, names + saves the current knobs,
  and deletes the selected one. Loading applies the config to `settings`; the next Generate
  uses it.

Verification: Babel compile clean (index.html + 3 companion files); `npm test` → 204/204 (+5 in
`test/energy-profiles.test.js`: field-only extract, absent-field omit, overlay-preserves-rest +
no-mutate, extract→apply round-trip, empty-config tolerance); headless Playwright drive of the
real app → 8/8, 0 page errors — save profile "P1" (persists to `localStorage` with
`config.energyCurveType==='standard'`), change the curve to "party", load P1 → reverts to
"standard"; after Generate the quality reads Set 1: 68/100, and a manual reorder (mobile ↓)
keeps the readout and updates it to 67/100 (before this fix it vanished).

---

## 9al. Change log — 2026-09 Set Configuration grouped into collapsible sections (PR 3b follow-on)

The `SetConfiguration` panel was one long flat wall of controls. It is now organized so the
**basics stay up top** (Number of Sets, Duration per set, Allow Reuse, the Profile bar) and the
heavier control blocks live in native `<details className="config-group">` collapsibles:
**⚡ Energy Curve** (open), **🎬 Openers & Closers** (open — holds the Force toggles + locked
pools + per-set assignment), **🎵 Tonal Gravity** (collapsed), **⚙ Advanced Settings**
(collapsed — Set Template, Optimization, Randomness, Diversity/Tonal weight, Song Pairings,
Pin-to-Set). Native `<details>` (same low-risk pattern as §9y's Find-rooms menu) means **no new
React state** and the children always render, so every input keeps its value when a section is
collapsed — only visibility toggles via CSS. The inner "Advanced Settings" text header was
dropped in favor of the summary. `.config-group` styling is built on the PR-2 tokens; each
summary has a `data-testid` (`group-energy`/`group-openers`/`group-tonal`/`group-advanced`).

Verification: Babel compile clean (index.html + 3 companion files; the `<details>` nesting
balances); `npm test` → 204/204 (UI-only); headless Playwright drive of the real app → 9/9, 0
page errors — 4 groups render; Energy + Openers open by default, Tonal + Advanced collapsed; the
Randomness control is hidden while Advanced is collapsed and appears when its summary is clicked;
Generate still produces a setlist after the reorg.

---

## 9as. Change log — 2026-10 whole-library set-length mode

Owner request: generate N sets from the **entire library** without picking minutes, then trim —
instead of nudging per-set durations until omitted songs fit. Time-based mode is unchanged and
stays the default.

- **Setting (additive):** `settings.setLengthMode` = `'time'` (default; absent ⇒ time) |
  `'library'`. Persisted with the per-band settings — no new localStorage key.
- **Pure helpers** (module scope, just above `generateSetlistsCore`; whitelisted in
  `extract-algorithm.js`): `LIBRARY_FILL_UNDERSHOOT` (0.9),
  `libraryDistributedDurations(songs, n)` (even split of total minutes; blank durations count
  as 4), `resolveSetDurations(settings, songs)` (per-set targets for either mode — the single
  source for `generate()`, `recomputeSetlistScores` and the UI), and
  `distributeLeftoverSongs(sets, leftovers, opts)`.
- **Core (`generateSetlistsCore`)** in library mode: each set's greedy target is its fair share
  × 0.9, so the builder never exhausts the pool mid-set (the no-reuse abort guard would drop
  that whole set); pool exhaustion no longer aborts in this mode. After the set loop a sweep
  places every unplaced song (dedup by id **and** title+artist, same keys as the reuse guard):
  highest-energy first, into the currently shortest set, at the slot whose
  `targetEnergyCurve` best matches it, never at a forced opener/closer slot, never splitting a
  pair, avoiding keep-apart neighbours, and seated beside an already-placed pair partner when it
  has one. Tonal refinement / deep SA then polish the order as usual. `allowSongReuse` is
  forced off in library mode (each song exactly once by definition).
- `results.targetDurations` now rides on the output; the tonal wrapper's quality score uses it
  per set (previously it scored every set against the uniform `opts.setDuration`, ignoring
  per-set overrides). The validator skips the "library too small for the requested minutes"
  warning in library mode.
- **UI** (`SetConfiguration`): a "Set length" radio pair — ⏱ By duration / 📚 Whole library
  (`data-testid="set-length-time" / "set-length-library"`). Library mode swaps the duration
  inputs for a summary (`data-testid="library-split"`: "All N active songs → K sets, ≈ songs ·
  ~min per set") and hides Allow Song Reuse and the pool-size meter. Generate toast reads
  "Generated K set(s) from all N songs — trim as needed".
- ~~Known, pre-existing: the closer swap could replace a pair's follower~~ — fixed in §9at.

Verification: `npm test` → **267/267** (+12 in `test/set-length-library.test.js`: even split,
mode resolution, every song once across 1/3/4 sets from 200 songs, balanced set times, locked
closers last, pairs/anti-pairs, tonal+deep path, time mode unchanged, sweep opener/closer +
partner seating, validator, reuse ignored); Babel compile clean (index.html + 3 companions);
headless Playwright drive of the real app (vendored libs, 200-song library with 10 shelved) →
14/14, 0 page errors: toggle defaults to By duration, library mode hides duration inputs and
shows "All 190 active songs → 4 sets", Generate yields 4 sets holding all 190 active songs once
(no shelved songs) at 190/189/191/191 min, the mode persists, switching back restores the inputs.

---

## 9at. Change log — 2026-10 "pair together" order fixes + set-length mode in saved profiles

Follow-ups to §9as. A stress probe (60 songs, 3 sets, locked opener + closer pools, a pair, an
A→B→C chain, a keep-apart pair) showed pairs breaking on **every** generator path in both
set-length modes — on `main`: greedy 532/600, tonal 437/600, deep 85/150 runs clean. Three
independent root causes, each fixed at its source:

1. **Forced-closer swap orphaned a pair's follower** (`generateSetlistsCore`, closer block). When
   the set's last song is the trailing half of a pair (`affinityNextMap` says its predecessor
   leads it — `lastIsPairFollower`), a designated closer is now **appended** after the pair
   instead of replacing the follower, and the soft style-closer swap is skipped.
2. **End-of-set deadlock fallback let a follower in before its leader.** Near the end of a set
   the duration window can leave a pair's follower as the *only* candidate; the hard order
   guard then fell through and picked it, the leader landed after it (or got evicted by the
   closer and reused in the next set). Now, when every candidate is a held-back follower, the
   generator places that follower's **leader** instead (never a reserved opener/closer), and the
   existing forced-adjacency pass glues the follower after it.
3. **Tonal refinement + deep SA scored pairs symmetrically.** `_affSet` (wrapper) and the SA
   adjacency term treated `B,A` like `A,B`, so an adjacent swap could reverse a pair for a
   marginal tonal gain. The adjacency reward is now **ordered** (`_affSet` holds `a|b` only; SA
   uses a new `affinityOrdered` set for its −50 term). Anti-affinity stays bidirectional; SA's
   small gap-2/3 affinity bonus still uses the either-order set.

After: 600/600, 600/600, 150/150 in both modes, no duplicates, openers first, closers last.

**Profiles.** `ENERGY_PROFILE_FIELDS` gains `setLengthMode`. A whole-library profile also stores
`numSets` (in that mode the count is the gig's shape); `applyEnergyProfile` restores it and
resizes `setDurations` to match (same rule as the Number of Sets input). By-duration profiles
never store the set count, and profiles saved before this change (no `setLengthMode`) leave the
current mode and count alone. `saveEnergyProfile` stamps the effective mode (`|| 'time'`) so a
band that never touched the toggle still saves "by duration".

Verification: `npm test` → **277/277** (+7 in `test/pairing-order.test.js` — all 3 paths × both
modes with locked openers/closers, plus the pair-at-set-tail case; all 7 **fail on the previous
`index.html`**; +3 profile tests); Babel compile clean; headless Playwright drive of the real app
→ 20/20, 0 page errors (save a 4-set whole-library profile, switch to by-duration × 2, load it →
mode + 4 sets restored; 5 generations with an S10→S11→S12 chain + 4 locked closers: chain always
adjacent and ordered, every set ends on a locked closer, all 190 songs placed).

---

## 9bw. Change log — 2026-12-31 one energy per genre, an arc that works, the built-in list checked

**What was wrong (measured on the built-in list, 3 × 48 min sets, deep optimizer):**
- **Two energies per genre.** The optimizer used the old `ENERGY_MAP` literals, the badge tooltip and `templateStylePenalty` the genre's `baseEnergy`
  (`jazz rock` 5 and 9, `funk` 6 and 9, `ska` 6.5 and 8). `ENERGY_MAP` is now derived from `GENRE_PARAMS`; a test compares every style.
- **The arc was out of reach.** `targetEnergyCurve` runs about 2–6; most songs sit above it, so every order missed it by the same total and the liveliest songs
  were never picked (1 % of a Classic Arc set, 19 % of the library). **`fitEnergyTarget`** moves the same contour to the songs' own average and spread. Use it, never
  `targetEnergyCurve` directly, wherever songs are compared with a target: per set for ordering, scoring and the preview; the whole library (plus
  `venueEnergyShift`) when choosing songs.
- **Openers and closers knew only the old quick tags**, and a Slow Burn was closed with a ballad. `isOpenerStyle` / `isCloserStyle` go by the genre's energy and the shape.
- How well a set follows its shape (correlation; same songs, old engine → new): Classic 0.56 → 0.65, Double Peak 0.61 → 0.66, Slow Burn 0.38 → 0.88, High Energy
  0.14 → 0.59 (Standard venue). Key flow and variety unchanged. Energy scores can't be compared across this change: the target moved.

**Genres:** Straight-Ahead Rock 9 → 8, Blues-Rock 8 → 7, Up-Tempo Funk 9 → 8, Jazz Fusion 9 → 7, Bluegrass 5 → 7. Slow Blues (3) and Shuffle (6) are full genres
now. A quick tag that is another spelling has its genre's energy; a broad one (`rock`, `funk`, `soul`, `midtempo`, `uptempo`, `groove`, `jazz rock`) its own.

**Built-in list:** 81 of 122 songs corrected. Tempos come from the band's own live recordings, then the records it keeps, then published tempos; a song counted in
half time is listed at the count-in tempo (Plush 72, Voodoo Child 88, Whipping Post 66 to the dotted quarter). Gravity's 74 is the owner's own number. No song uses a placeholder genre.
- **Saved libraries:** Import ▾ → Master List now also corrects a BPM or genre that is still exactly the list's old value (`MASTER_LIBRARY_PREVIOUS`); hand edits stay.
  When a built-in tempo or genre changes again, put the old value in that table. Saved set lists and gigs keep their own copies.
- `suggestForVenue` rates songs by the same energy, not raw BPM.
- Limits: a slow count reads as low energy (Whipping Post 5.1, Free Bird 5.0); rate such a song by hand.
