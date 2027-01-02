# Name, look, navigation and the public page

> Moved word for word out of `CLAUDE.md` on 2027-01-02. It records what was true when each section was written;
> where it differs from `CLAUDE.md` or the code, those win. File paths are from the top of the repo.

## 9t. Change log — 2026-09 rebrand to BandLeaderHQ + public shell (PR 1 of a phased effort)

First phase of renaming the app from "Setlist Generator Pro" to **BandLeaderHQ** and
making it a legitimate public web page. Display-only rename + hosting shell; no logic
or algorithm change. The visual design system, IA/navigation refresh, and genericizing
the Zemba-specific seed data are deliberately later phases (see the plan / §2 note).

- **Rename — display strings only.** `<title>` (now a public brand title, not a
  changelog string), the on-screen `<h1>` ("BandLeaderHQ") + subtitle tagline, the
  backup-validation toast, the backup payload's informational `app` field,
  `manifest.webmanifest` `name`/`short_name`, `sw.js` `CACHE_NAME`, and `package.json`
  `name`/`version` (→ **4.0.0**)/description. **`localStorage` key strings were left
  untouched** — they are the on-disk contract with existing users' data; the backup
  `kind` stays `'full-backup'` so old backups still restore. (See the localStorage-key
  rule in `.claude/skills/design-conventions/SKILL.md`.)
- **Killed the 17 MB background.** `.ide-background` no longer loads
  `assets/zemba-logo-bg.png` (17.4 MB, and Zemba-branded); it is now a zero-byte CSS
  gradient (warm orange + cool blue glows on near-black — a first hint of the new
  palette). The PNG/WebP were deleted (~18 MB out of the repo).
- **Real icon set + brand assets.** New `assets/icon.svg` (scalable favicon),
  `assets/icon-square.svg` (full-bleed raster source), `assets/icon-512.png`
  (PWA + Apple touch icon), and `assets/og-image.png` (1200×630 social card). Manifest
  icons repointed off the giant PNG; head gained the favicon/apple-touch links.
  Rasters are rendered with headless Chromium (no ImageMagick/rsvg in the sandbox;
  SVG intrinsic sizing is unreliable below ~512px, so smaller PNGs are downscaled from
  the 512 raster — see `assets/README.md`).
- **Public `<head>`.** Added meta description, Open Graph, Twitter card, and canonical.
  `theme-color` reconciled to `#0b0b0f` across the head meta and the manifest
  (`theme_color`/`background_color`), which also gained a `description`/`categories`.
  Absolute social URLs are anchored to the interim GitHub Pages base with a comment
  marking every spot to swap once the custom domain is live.
- **Hosting shell.** Added `404.html` (branded redirect to root) and `DEPLOY.md`
  (branch-based Pages today → custom domain DNS/CNAME/HTTPS + URL-swap steps). No
  Actions workflow — the app has no build step, so Pages serves the repo as-is.
- **Not touched (verified, not blindly "fixed"):** `test/epk-links.test.js` uses a
  github.io URL only as a pure-function *input fixture*, not an app-state assertion, so
  it needs no change; §9o's EPK URL is historical changelog text and the live EPK URL
  (Zemba's domain) is genericized in a later phase, not here.

Verification: Babel compile clean (index.html + 3 companion files); `npm test` → 138/138
(no logic touched); headless Playwright boot → app mounted, 0 JS page errors; icon +
OG assets visually verified.

---

## 9u. Change log — 2026-09 BandLeaderHQ visual design system (PR 2)

Reskin only — no logic, no algorithm, no schema change; behavior identical. Applies the
owner-approved "command center" direction (blue leads, orange fires) across all three
theming surfaces (CLAUDE.md §2 / the `design-conventions` skill), driven off a sign-off
mockup canvas.

- **Token flip in the app `:root`.** `--accent` changed from orange to **blue (`#3d7bff`)**
  so every structural/primary usage it already drove — primary buttons, focus rings,
  active toggles, panel titles, the header bar, venue/booking/stage-current highlights,
  drop zones, drag handles — became blue in one edit. A new **`--energy` (orange
  `#ff6b35`, the logo's accent) is reserved** for the one Generate CTA per view and the
  energy visualisation only, so orange never competes with itself. Added
  `--accent-soft`/`--accent-glow`/`--energy-glow` tints; surfaces cooled to a navy-black
  base (`--primary`/`--secondary`/body/`.ide-background`); text/border cooled.
- **The few genuinely-energy spots repointed to `--energy`:** the Generate button (new
  `.btn-cta` modifier, orange gradient over the blue `.btn-primary`), the energy-preview
  "actual" line + legend, and the "ending" macro category. Semantic oranges left as-is
  (ambient backdrop glow, pool-exhaustion warning, playlist "Hits" category). Header
  accent bar is now a blue→orange brand gradient; the on-screen wordmark uses a cool
  blue-tinted gradient.
- **EPK export CSS** (`buildEPKHtml`): two-tone `--accent`/`--gold` moved from red/gold to
  **blue/orange**, base cooled — the EPK now matches the app brand.
- **PDF `PDF_PALETTE`**: `ACCENT` moved from slate to a **print-deepened brand blue**
  `[40,78,150]`; `SECTION` blue; `ROLE` a warm energy tone `[176,82,40]`. Print discipline
  kept (no heavy fills).

Verification: Babel compile clean (index.html + 3 companion files); `npm test` → 138/138
(reskin touched no logic); headless Playwright render of the app → mounts, blue-primary
chrome with orange reserved, 0 JS page errors; screenshot compared against the approved
mockup. EPK/PDF changes are isolated color values validated by the compile + suite.

---

## 9v. Change log — 2026-09 BandLeaderHQ top-level navigation + onboarding (PR 3a)

First IA pass. The app had **no top-level navigation** — every destination was a modal off
the band bar, and Analytics, the EPK builder and Bookings were buried three layers deep
inside `VenueModal` (reachable only via band bar → Venues → an internal tab). A new user
never found them. PR 3a makes them discoverable **without** re-architecting the venue
subsystem (a hard refactor — `renderAnalyticsTab`/`renderSettingsTab` close over ~25 of
`VenueModal`'s local `useState` hooks). Mockup-gated and owner-approved before code.

- **Persistent top-level nav** (`.topnav`, inserted between the band bar and the workspace):
  **Setlists** (the Library+Config+setlist workspace = home, always the active pill) ·
  **Venues** · **Bookings** (with a live count badge) · **Analytics** · **Press Kit**, plus a
  right-hand utility cluster (Gig Profiles, Roster). The band bar was slimmed to band identity
  + Manage Bands + Backup/Restore + the band switcher; the scattered nav-ish buttons moved
  into the nav.
- **Deep-linking into the venue mega-modal.** `VenueModal` gained an `initialTab` prop; App
  holds `venueInitialTab` + an `openVenue(tab)` helper. Because the modal stays mounted and
  returns null while closed (so `vTab` persists), a `React.useEffect([open, initialTab])`
  seeds the tab on open. Venues/Bookings/Analytics/Press Kit nav items and the next-gig banner
  now land directly on their tab — one click from anywhere.
- **First-run onboarding.** When `songs.length === 0`, a welcome card (`.onboard`, the "B"
  monogram tile) renders above the workspace with three real actions: **Import a CSV**
  (`setImportModal`), **Get a sample CSV** (`downloadSampleCSV`), **Add songs by hand**
  (scrolls to the library). It disappears once a song exists. Reuses the PR-2 component
  vocabulary; no new tokens.
- **Deferred to PR 3b** (kept out to hold regression risk down): flattening `VenueModal`'s
  3-deep overlay path + folding its 7-button toolbar into a "Find rooms ▾" menu; splitting the
  `SetConfiguration` wall; and extending the `InfoTrigger`/`featureHelp` help system to the
  venue/EPK area. The "Load demo band" onboarding path waits on PR 4's demo data.

Verification: `npm test` → 138/138 (no algorithm logic touched); Babel compile clean; headless
Playwright drive → nav renders all five destinations, an empty library shows the onboarding
card, clicking **Analytics** deep-links straight to the venue modal's Analytics tab, 0 JS page
errors; screenshots compared against the approved mockup.

---

## 9ak. Change log — 2026-09 faster song→setlist loop + wider one-tap editing

Workflow polish (no algorithm change).

- **Quick-duplicate a song.** `duplicateSong(id)` clones a library song into an editable copy
  (new id, `status:'active'`, title + " (copy)"), deep-copying `mediaLinks`/`midi` and starting
  with **no attachments** — attachment metadata points at IndexedDB blobs keyed by attachment
  id, so sharing ids would let deleting one song free the other's charts. A "Duplicate" button
  sits in each library row's toolbar.
- **Inline add-to-set from the library.** Each active library row shows a compact "+ Set…"
  `<select>` once at least one set exists, routing straight through the existing `addSongToSet`
  (with its dedup guard). No trip through the Unused-Songs panel for a song already in the list.
- **✎ edit reaches the Unused-Songs panel.** `UnusedSongsPanel` rows gain a "✎ Edit" button
  wired to the same `SongEditModal` (via `onEditSong` → `editSetlistSongId`). The setlist rows
  already carry ✎ in every view (Stage/Advance), so editing is now reachable wherever a song
  appears — library (inline), setlist, and unused pool.
- **Keyboard shortcuts in `SongEditModal`.** A document-level listener (active only while open)
  handles **Esc** (close) and **⌘/Ctrl+Enter** (save) regardless of focus; the hint line names
  them. (The prominent one-tap "↻ Regenerate" that reuses the current settings already exists in
  the setlist toolbar.)

Verification: Babel compile clean (index.html + 3 companion files); `npm test` → 204/204 (UI-only,
no logic touched); headless Playwright drive of the real app → 9/9, 0 page errors — Duplicate adds
an "Alpha (copy)" and grows the library by one; the library "+ Set…" select appears after Generate;
the Unused-Songs ✎ opens the editor; **Esc** closes it and **Ctrl+Enter** saves + persists the edit
to the setlist.

---

## 9am. Change log — 2026-09 inline band quick-edit

Last of the workflow-polish items. The active band's identity could only be changed by opening
Manage Bands; the EPK/press-kit is already one click from the top nav (Press Kit deep-links into
`VenueModal`'s settings tab, PR 3a §9v), so this pass closes the remaining gap — band identity.

- **`BandQuickEdit`** component in the band bar (next to Manage Bands): a "✎ Edit band" button
  expands an inline row of name / icon (emoji) / color inputs that write **live** through the new
  App `updateActiveBand(patch)` (`setBands` map over the active id; persisted by the existing
  `bands`→`LS_KEYS.bands` effect). Enter or Done collapses it. No new localStorage key; the band
  switcher and pill reflect the change immediately.

Verification: Babel compile clean (index.html + 3 companion files); `npm test` → 204/204
(UI-only); headless Playwright drive of the real app → 6/6, 0 page errors — "✎ Edit band" opens
the inline editor, renaming updates the pill live, persists to `localStorage` (`bands[0].name`),
and the band switcher option reflects the new name.

---

## 9ap. Change log — 2026-09 BandLeaderHQ hero logo + dimmed-hero backdrop

Owner supplied the 3D-chrome "BANDLEADER HQ" hero art and asked for it as the app logo
and backdrop. Display-only; no logic/schema/localStorage change (`npm test` untouched).

- **Assets (lightweight, no multi-MB payload):** `assets/bandleaderhq-hero.jpg` (the full
  1365×768 hero, 131 KB) and `assets/bandleaderhq-logo.jpg` (the wordmark lockup cropped
  from it with `jimp`, 700×350, 69 KB). Total added ≈ 200 KB — nothing like the 17 MB
  background §9t removed.
- **Header logo.** The text `<h1>BandLeaderHQ</h1>` became `<img className="brand-logo"
  src="assets/bandleaderhq-logo.jpg" alt="BandLeaderHQ">`. `.brand-logo` feathers the
  rectangular photo crop into the dark header with a radial `mask-image`
  (`radial-gradient(130% 118% at 50% 42%, #000 60%, transparent 90%)`) + a drop-shadow, so
  there is no hard image edge. `width: min(440px, 78vw)` keeps it responsive.
- **Backdrop — the calm-chrome compromise.** The design skill's rule was "never a
  full-bleed hero behind data" (readability on dense screens; the 17 MB removal). To honor
  the owner's request without breaking that principle, the hero is rendered as **blurred,
  dimmed atmosphere** on a fixed `.ide-background::before` (`blur(26px) brightness(0.5)
  saturate(1.12)`, `opacity: 0.55`, `inset: -8%` so blurred edges sit off-screen) — the
  cosmic constellation + warm/cool brand glow read as texture, but the hero's own wordmark
  dissolves so it never competes with the crisp header logo. The base `.ide-background`
  keeps the dark ground + the two brand-glow radials; `.ide-background__content` is
  `position: relative; z-index: 1` so all app content stacks above the backdrop. Content
  panels keep their opaque `--secondary` surfaces, so tables/charts stay fully readable.
  Tuning knobs are documented inline (lower blur / raise opacity for a bolder backdrop).
- **Docs:** the `design-conventions` skill's "brand imagery is edge-only" bullet was
  updated to describe this owner-approved dimmed-hero backdrop so a future pass doesn't
  revert it to a bare gradient. Favicon/OG assets and the EPK/PDF theming surfaces were
  left untouched (out of scope).

Verification: Babel compile clean (index.html + 3 companion files); `npm test` → 225/225
(no logic touched); headless Playwright render of the real app (vendored npm libs) → app
mounts, `.brand-logo` loads (natural 700×350), 0 page errors; screenshot reviewed — the
crisp wordmark logo reads in the header and the backdrop is soft brand atmosphere with no
legible duplicate wordmark. The blur/dim was tuned up from an initial 7 px (which left the
hero's wordmark legible as a doubled watermark) to 26 px after reviewing the render.

---

## 9be. Change log — 2026-11 redesign Phases A + B (audit docs + phone/tablet/a11y quick wins)

Owner brief: *Band Leader HQ Redesign MD*. Non-regression first; phone/tablet usability
second; branding last. All eight deliverables are in `docs/redesign/`. Findings carry IDs
(`RD-M*` mobile, `RD-A*` accessibility, `RD-U*` IA, `RD-V*` visual, `RD-F*` functional)
that also tag the CSS comments. Phases C (IA consolidation) and D (tokens/branding) are
specified in `docs/redesign/04-design-ia-spec.md` and not built yet.

- **Phone overflow fixed (RD-M1).** A 375 px phone got a 406–483 px layout (iOS then shrank
  the app and clipped Backup/Restore, the band switcher, venue tabs, Find rooms ▾). Causes:
  `.setlists-container` `minmax(380px,1fr)` (now `minmax(min(380px,100%),1fr)`), non-wrapping
  `.band-bar` / `.import-tabs`, and the Find-rooms menu anchored mid-toolbar (spans the
  toolbar ≤ 640 px).
- **Setlist rows (RD-M2).** Time/action columns were fixed at 46–60 px but hold "+12m", a
  move-to-set select and three buttons, so they were crushed at every width. Columns are now
  `minmax(0,1fr) auto auto`; `.setlist` is a size container and at ≤ 520 px card width the
  actions drop to their own line. Move-to-set placeholder reads "Move…".
- **Touch (RD-M4).** `@media (pointer: coarse)` gives buttons, pills, tabs, summaries, fields,
  sliders and row actions 44 px; arrangement macro chips 36 px (above WCAG 2.5.8's 24 px).
  Undersized controls on a phone: 592 → 0 of 604 (excluding the chips and 4 info icons).
- **Phone header (RD-M3), library rows wrap (RD-M6), toast safe area (RD-M5).**
- **Accessibility.** Global `:where(...)` focus-visible ring (zero specificity); a
  `prefers-reduced-motion` block; `activateOnKey(fn)` gives Enter/Space to every
  `role="button"` element (onboarding cards, chart drop zone, next-gig banner, which also
  gained a role and label); `aria-label` on 125 fields whose visual label wasn't associated.
- **Dialogs (RD-A4).** New module-scope `useDialogEscape(active, onClose)`: Escape runs the
  dialog's own close path, and a stack means only the top-most dialog reacts (Esc on a
  confirm over the Import modal cancels just the confirm). The venue modal passes
  `open && !compose && !showDirectory && !prospector && !callVenueId && !todayOpen &&
  !venueForm && !bookingForm && !epkDirty`, so Escape never discards a draft. All 10 dialog
  boxes carry `role="dialog"` (`alertdialog` for `ConfirmDialog`), `aria-modal`, `aria-label`.
  **New dialogs: call `useDialogEscape` before `if (!open) return null` and add the ARIA.**
- **`tools/ui-audit/`**: the headless drives behind every number (`regress.js`, `modals.js`,
  `audit.js`), with their own `package.json` so the root `npm test` stays dependency-free.
- `sw.js` `SHELL_VERSION` → `2026-11-30`.

Verification: `npm test` → 336/336; Babel compile clean (index.html + 3 companions);
`regress.js` → 42/42 at 375×812, 812×375 and 1280×900 (no overflow, rows fit, move-to-set,
✎ editor + Esc, stacked confirm Esc, venue modal ignores Esc with a form open, Stage Mode
Esc, focus ring, 0 page errors), and the old build fails the overflow and row-fit checks;
`modals.js` → 9 dialogs fit, close on-screen, carry ARIA and close on Escape at 320, 375,
768 and 1024. Not checked: real iOS Safari / VoiceOver.

## 9bf. Change log — 2026-11 redesign Phase C (IA consolidation) + Clear All fix

Spec: `docs/redesign/04-design-ia-spec.md`. Entry points moved or grouped; every handler,
label and data path is unchanged except the two fixes marked ⚠.

- **Add-song form collapses (RD-M7).** Wrapped in `<details className="config-group
  add-song-group" data-testid="add-song-group">`. `addOpen` opens it on an empty library
  and closes it once songs load (the library loads after first render), unless the user has
  focused or toggled it (`addTouchedRef`); an empty library always reopens it. Onboarding's
  "Add songs by hand" calls App's `openAddSongForm()` (DOM: open + scroll + focus).
- **`📥 Import ▾` menu (RD-U2)** replaces five toolbar buttons (Import CSV, Import +
  Normalize, Match Charts, Master List, Sample CSV) with one described list — labels kept.
  Reuses `.findrooms-menu` styling; the quick-import file picker is a `<label
  role="menuitem">` and closes the menu on `change` (not click, so iOS keeps the picker's
  input alive). `.import-toolbar` is positioned so the menu spans the toolbar on phones.
  Export CSV and Clear All stay on the toolbar.
- **Export bar beside the setlists (RD-M8)** — `data-testid="setlist-export-bar"`: Stage
  PDF · Guide (n) · Package · Share · Copy Text · PDF settings, same handlers; the Set
  Configuration buttons stay.
- **Data safety grouped (RD-U3)** — band-bar `data-safety-group`: 💾 Backup · ↩ Restore ·
  ⟲ Recover (moved out of the PDF export row). Storage banner points at Backup.
- **Band pill hidden ≤ 700 px (RD-U1)**; the switcher shows the same icon + name.
- ⚠ **Clear All was dead (RD-F5).** `promptBackupBeforeRiskyAction`'s "Continue anyway" ran
  the action and *then* closed the dialog — but Clear All's action opens its own "Delete all
  songs?" confirm, which that close wiped. With `phase1ReliabilityDataSafety` on (since §9p)
  Clear All did nothing. Now it closes first, then runs the action. **Rule: a confirm's
  `onConfirm` that may open another dialog must close itself before calling it.**
- ⚠ **Setlist "Clear" now confirms (RD-F6)** (`data-testid="clear-setlists"`).

Verification: `npm test` → 336/336; Babel compile clean; `tools/ui-audit/regress.js` →
78/78 at 375×812, 812×375, 1280×900 (adds: form collapsed with a library, draft survives
collapse, Import menu 5 items + fits + opens guided import, export bar Stage PDF downloads,
data-safety group, Clear confirm/cancel, Clear All empties library and reopens the form);
`modals.js` → 18/18 at 320 and 768; RD-F5 reproduced on the previous build (122 songs remain).

## 9bg. Change log — 2026-11 redesign Phase D (AA contrast tokens + last field names)

Last phase of the redesign brief (`docs/redesign/04-design-ia-spec.md`, "Phase D"). Look
is deliberately unchanged — `--accent` (blue) and `--energy` (orange) keep their values;
only the text/fill shades that failed WCAG AA moved.

- **New tokens** in the app `:root`: `--accent-text` `#6b9bff` (blue **text** on the dark
  surfaces, 6.2–6.7:1; `--accent` was 4.40:1), `--accent-strong` `#2f63e0` (blue under
  **white** text, 5.27:1; `--accent` was 3.84:1), `--on-energy` `#0a0d14` (the Generate
  label on orange, 4.98–6.85:1; white was 2.84:1), `--violet` (Roster).
- **Rule:** `color: var(--accent)` is never used for text — use `--accent-text`. White text
  sits on `--accent-strong` (or `--accent-dark`), never on `--accent`. `--accent` stays for
  borders, focus rings, fills, bars and icons. All 32 CSS + 18 inline text uses were
  converted; `.btn-primary` / `.navpill.on` / onboarding prime gradients start at
  `--accent-strong`; stage active chips/controls and the active drag handle fill with it.
- **Off-token inline colors retired:** Gig Profiles / Email-Share / Roster now use
  `.btn-outline-accent` / `.btn-outline-violet`.
- **Last 14 unnamed fields** got `aria-label`s (band switcher, add-form energy, per-set
  durations, curve preset, optimization, energy/randomness/diversity sliders, locked
  opener/closer adders, pairing and pin selects): 0 unnamed fields on the home view.
- **Not changed:** the EPK export CSS and `PDF_PALETTE` (separate theming surfaces on
  light/print backgrounds).
- `tools/ui-audit/contrast.js`: WCAG text-contrast scan (gradients at their worst stop).
  `sw.js` `SHELL_VERSION` → `2026-11-30.2`.

Verification: `npm test` → 336/336; Babel compile clean; `contrast.js` → 0 failing text
elements on home / setlists / venue modal (`main`: 11 / 11 / 14); `regress.js` → 78/78;
`modals.js` → 18/18 at 375 and 1024; label scan → 0 unnamed fields; 0 page errors.

## 9bo. Change log — 2026-12 the app is Band Maverick Pro + iPhone checks on GitHub's Macs

- **New name everywhere people read it** (owner, 2026-12-28; domain not bought yet): page title, social tags, manifest
  (`short_name` "Band Maverick", which fits under an icon), in-app text, 404 page, live docs. The other apps' wording comes
  with their next PRs (`APP_NAMES` in the family contract). **Unchanged ids:** storage keys, the `bandleaderhq` IndexedDB and
  cache prefixes, the backup's `app`, channel names, the URL path. `test/brand.test.js` holds both halves.
- **Logo:** `assets/band-maverick-pro-logo.webp` (the owner's second, orange version; clear background, so `.brand-logo` lost its
  radial mask). `icon-512.png` / `icon-64.png` = its treble clef; `og-image.jpg` = the full artwork. The old logo and monogram files
  are gone, from `sw.js` `SHELL_ASSETS` too; a test fails if a listed offline file is missing (the worker
  skips it without a word, so it would only show up offline). An icon already on a home screen keeps its old picture and name until it is added again, and on an
  iPhone **removing that icon removes the data saved in it: Backup first**.
- **`tools/iphone-check/` + `.github/workflows/iphone-check.yml`**: opens the live family apps in Safari on a simulated iPhone
  (GitHub's Intel Mac; the Apple-silicon ones are often all taken). `run.mjs <check…>` boots the phone, `bridge.mjs` passes the live
  site through a local address with a small script in the page that runs the steps (Apple's own driver wouldn't start there), and
  `checks.mjs` holds one check per area: offlineFiles, stageExit, linkedRecording, writerViews, keyControl, proFiles, saveFromPro, saveFromTab, saveFromWriter. Start it by hand
  with the ones you want (`gh api -X POST …/workflows/iphone-check.yml/dispatches -f ref=main -f 'inputs[checks]=…'`); GitHub cancels a
  run that has waited 15 minutes for a Mac, so ask again. It can't rotate the phone, play sound, or show a Home Screen app, and the page's own content
  policy is off during a check.

---

## 9bu. Change log — 2026-12-30 the app is orange (the family's Stage look)

Owner's request: "Start Free" opened a blue app. Tokens now = the Stage column of `docs/FAMILY-DESIGN.md` §2 in the chart apps' repos. §9u, §9bg and
`docs/redesign/` describe the blue version; for colours this section wins.
- **One job per colour:** `--accent` orange `#ff6f1a` = main action, selected, active. `--info` cyan `#57d1d6` = links, information, jump-to-time, every focus ring.
  `--warning` amber = unsure. Headings are `--text`, song numbers muted, chord names `--chord`. **Never white on orange** (2.8:1): text on
  `--accent-strong` / `--energy` is `--on-accent`. Selected = tint + orange text; a filled button = the main action; the rest are ink.
- **Not changed:** genre badges, venue pipeline colours, ink pens, and what the owner sends out: the Web EPK and the PDFs keep their blue (owner's call).
- Stage Mode's cue cards and chord sheets re-map `--text`, `--chord`, `--info` for its own light / amber contrast setting: check all three when a shared colour changes.
- "Import ▾" / "Find rooms ▾" labels are centred on touch screens. `test/brand.test.js` holds the colours; `tools/ui-audit/contrast.js` reads 0 failures.

## 9bp. Change log — 2026-12 "Write for the players you've got", the public introduction

- **`about.html`** is the page to share: the owner's text (second version, 2026-12-29). The bill (Miles Davis, Charlie Parker, Steely
  Dan, James Brown, Zappa, Prince), what a Band Maverick is (`#band-maverick`), the five jobs, the four things the app does. Static:
  no script, no build, own fonts (`assets/fonts/`, OFL). Its own title, description and link card; `sw.js` keeps it offline.
- **One claim is worded to what the app does** (2026-12-29): "assign musicians to the gig through their player profiles" → a profile per
  player + who already knows the songs (the Roster's coverage; a gig has no lineup). Put the owner's wording back when that exists. The
  first version also promised AI-drafted outreach: there is no AI in the app.
- **The history was checked** against interviews and reference sites (Becker's own tries at "Peg", the Bozzio quote from the 40th-anniversary
  Orchestral Favorites booklet, the Purple Rain rehearsals). Check a changed fact the same way.
- **Miles Davis and Charlie Parker** replaced Duke Ellington (owner's text, 2026-12-29; subheads taken from it). The 1947–48 quintet is no longer named
  as a sober stretch (owner agreed): Davis's biographies put its tensions down to Parker's addiction.
- **The headline** is the owner's "A Maverick bandleader solicits opinions, not permission…" (2026-12-29; it was "Write for the players you've got").
- **Names on the bill** fill the width: `--k` is the name's width in em at its own `--w` (stretch), measured, plus 0.3 %. A changed or
  new name needs its own (`tools/iphone-check` `introduction` fails outside 97–101 %). `.low` = a name with g / p / y.
- **Links:** "The story behind the name" under the header's subtitle, only while no setlist exists (setlists live in memory; leaving the
  page loses them); the welcome card names the five jobs; README. When the domain arrives, this can become the front page.
- The musicians are named as music history; the footer says they have no connection with the app. Keep both.
