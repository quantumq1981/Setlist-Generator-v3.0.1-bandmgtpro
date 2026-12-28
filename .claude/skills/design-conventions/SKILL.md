---
name: design-conventions
description: >-
  Engineering + design conventions for the BandLeaderHQ single-file app
  (index.html + featureHelp.js / InfoModal.jsx / InfoTrigger.jsx). Use this
  whenever you touch styling, theming, colors, fonts, layout, components,
  the header/band bar, PDF or EPK output styling, a rebrand, favicon/icons,
  or any UI/UX change in this repo — even a "quick" CSS tweak. It encodes the
  no-build constraint, the localStorage-key immutability rule that protects
  users' data, the three separate theming surfaces, the shared component
  patterns to reuse, the genre-color triple-sync rule, and the mandatory
  verification loop. Read it BEFORE editing so a change doesn't silently
  break the app, orphan saved data, or diverge one of the three color systems.
---

# BandLeaderHQ — design & engineering conventions

BandLeaderHQ (formerly "Setlist Generator Pro") helps working bands build
optimized setlists, run venue outreach/bookings, and share a press kit. It is a
**single-file React app**: you edit `index.src.html` (~20k lines) plus three
`text/babel` companions (`featureHelp.js`, `InfoModal.jsx`, `InfoTrigger.jsx`);
`npm run build` compiles them into the shipped `index.html` (generated — never edit it). Read `CLAUDE.md` for the full architecture and feature
history; this skill is the narrower "how to change the look without breaking
things" guide.

## The non-negotiables (why they matter)

### 1. One build step, no bundler
There is exactly one build step: `npm run build` (scripts/build.js) runs the same Babel
transform the browser used to run on every load, once, and writes `index.html`. There is still
no bundler, no `import` statements, no npm runtime dependency and no framework. A design change
ships as plain CSS in the single `<style>` block and JSX in the `text/babel` script of
**`index.src.html`** — then rebuild. Do not introduce Tailwind build tooling, a component
library that needs compilation, or an import statement. Utility classes copied from
shadcn/Tailwind must be hand-translated to real CSS. `index.src.html` still runs on its own
(Babel in the browser, slow) — open it to debug with readable source.

### 1b. No regex lookbehind
`(?<=…)` / `(?<!…)` is a *parse* error on Safari < 16.4 and neither Babel nor the build
transpiles it, so a single one blanks the entire app on an older iPad. Use a capture group or a hand loop.
`test/note-format.test.js` scans every shipped source file and fails the suite if one appears.

### 2. Never rename a `localStorage` key string
Every persisted key is `setlist_*`-prefixed (`LS_KEYS` factory in `index.html`;
`PDF_SETTINGS_STORAGE_KEY`; the backup restore filter
`k.startsWith('setlist_')`). These strings are the on-disk contract with every
existing user's saved bands, songs, venues, bookings, and EPK. **Renaming a key
orphans real data.** Rebrand *display* strings freely; leave key strings alone.
If a key genuinely must change, ship an explicit load-time migration that reads
the old key and writes the new one — never a bare rename.

### 3. There are THREE independent theming surfaces — keep them coherent
A visual change usually has to be made in all three, or they drift:

| Surface | Where | Notes |
|---|---|---|
| **App UI** | the single `<style>` block, `:root` custom properties | `--accent` (**blue** `#3d7bff`, borders/rings/fills) + `--accent-text` / `--accent-strong` (AA text shades) + `--energy` (orange, the Generate CTA and energy viz only), `--primary/secondary/text/...`, and ~90 `--style-*` genre vars |
| **EPK export** | `buildEPKHtml` — a separate `:root`/CSS built as a JS template string | its own accent + fonts; does **not** inherit the app theme |
| **PDF export** | `PDF_PALETTE` — RGB-array JS constant, plus `PDF_FONT_FAMILIES` | jsPDF colors as `[r,g,b]`; unrelated to the CSS vars |

When you recolor the brand, grep for hard-coded hex too (e.g. `#ff6b35`,
`rgba(255,107,53,…)`) — several focus rings, shadows, and inline
`style={{ color }}` overrides bypass the `--accent` var and must be updated by hand.

## Reuse these — don't re-hardcode

- **Genre badges + energy dots:** `StyleBadge({ song })` and `EnergyMeta({ song })`.
  Every row (library, setlist, unused-songs) renders them. Extend these, don't
  inline a new badge.
- **Buttons:** `.btn`, `.btn-primary`, `.btn-small`, `.btn-toggle-active`. Prefer a
  class over a new inline style; if you need an accent variant, add a modifier class.
- **Panels / modals:** `.panel` / `.panel-header` / `.panel-title`; `.modal-backdrop` +
  `.modal`; the `InfoModal.jsx` `.info-modal-*` family for help popups.
- **Rehearsal notes:** `<StructuredNote text mode="full|stage">` renders any arrangement note
  organized (headings, one bullet per idea) or as its stage summary, from the pure
  `structureNoteText` / `condenseNoteText`. Use it wherever note text is shown — never print a
  raw note string into the UI again (that is how run-on, Markdown-littered notes reached the stage).
- **Contextual help:** the `featureHelp.js` (`window.featureDefinitions`) +
  `InfoTrigger` + `InfoModal` trio. To add help for a feature, add a definition
  and drop an `<InfoTrigger>` — don't invent a new tooltip mechanism.

## Phone, tablet and accessibility rules (redesign Phase B, `docs/redesign/`)

Phones and tablets are most of the audience, so these are not optional:

- **Never fix a width that can exceed the screen.** Use `minmax(min(Npx, 100%), 1fr)` for
  grid tracks, let toolbars `flex-wrap`, and give dropdown menus a `max-width` in `vw`.
  Check with `tools/ui-audit` (`regress.js` fails on any horizontal overflow at 375 px).
- **Touch targets:** anything tappable gets ≥ 44 px under `@media (pointer: coarse)` —
  add the class to the coarse block at the end of `<style>`, don't inline sizes.
- **Rows with many controls** size those columns `auto`, never a fixed px width; the
  setlist row is the model (`.setlist` is a size container; ≤ 520 px card → actions wrap).
- **Dialogs:** call `useDialogEscape(open, close)` before `if (!open) return null`, put
  `role="dialog" aria-modal="true" aria-label="…"` on the box, and guard Escape when the
  dialog holds a draft (see the venue modal).
- **Clickable non-buttons:** prefer `<button>`; if it must be a `div`, give it
  `role="button" tabIndex={0} onKeyDown={activateOnKey(fn)}`.
- **Fields:** associate the label (or add `aria-label` with the visible label's text).
- **Contrast (Phase D tokens):** text in the brand blue uses `--accent-text`, never
  `--accent` (4.40:1 fails AA). White text sits on `--accent-strong`/`--accent-dark`,
  never on `--accent` (3.84:1). Labels on the orange use `--on-energy`. Check new UI with
  `tools/ui-audit/contrast.js` (it must report 0 failures).

## The genre-color triple-sync rule

A style/genre lives in **three** places that must stay in lockstep (see CLAUDE.md
§4): `GENRE_DATABASE`/`GENRE_PARAMS`+`ENERGY_MAP`, the `--style-slug` CSS var **and**
its `.style-slug` badge class, and the `STYLE_GROUPS` editor dropdown. Adding or
recoloring a genre means updating all three (badge slug = `style.replace(/\s+/g,'-')`).

## Design direction (BandLeaderHQ brand)

- **Palette:** orange × blue complementary. **Blue is primary** (HQ/pro/trust);
  the legacy `#ff6b35` **orange is the secondary/energy accent** — demoted, not
  removed. Deep near-black base, disciplined neutrals, real elevation.
- **Motifs** (from the logo): network constellation (the venue/prospecting graph),
  soundwave "B" monogram, hexagon node. Translate them into flat SVG/CSS — dividers,
  icons, empty-state art.
- **Fonts:** Space Mono for display/data, Manrope for text. Retire Oswald from the
  app (reserve for print/PDF).
- **Brand imagery on the backdrop must stay calm chrome.** Dense data screens (chord
  charts, venue tables, the setlist grid) must stay readable — a busy backdrop is why
  the old 17 MB image was removed. The owner-approved backdrop (§9ap) uses the brand
  hero **as heavily blurred, dimmed atmosphere** on `.ide-background::before`
  (`assets/bandleaderhq-hero.jpg`, 131 KB, `blur(26px) brightness(0.5) opacity(0.55)`),
  so no legible wordmark competes with the crisp header logo; content panels keep their
  opaque `--secondary` surfaces on top. The crisp header logo is the owner's **Band Maverick
  Pro** mark (`assets/band-maverick-pro-logo.webp`, clear background, no CSS mask). A sharp hero
  belongs to a splash or the OG image — **never sharp and full-bleed behind data**. If you touch
  the backdrop, keep the blur/dim heavy; do not drop a sharp photo behind the app.
- **Icons:** `assets/icon.svg` (scalable favicon), `assets/icon-square.svg` (full-bleed
  raster source), `assets/icon-512.png` (PWA/Apple), `assets/og-image.png` (social).
  No multi-MB images ship. Regenerate rasters with headless Chromium (see
  `assets/README.md`) — there is no ImageMagick/rsvg in the sandbox.

## Verify before you push (always)

The sandbox has no CDN access, so verification is a fixed recipe (CLAUDE.md §2):

1. **`npm run build`** — compiles the sources into `index.html`; a JSX syntax error fails
   here instead of shipping a blank page. Commit the regenerated `index.html`.
2. **`npm test`** — the dependency-free suite (Node's `node:test`). It also fails if
   `index.html` is stale or hand-edited (`test/build-fresh.test.js`).
3. **Headless render** (vendor libs from npm, rewrite CDN `src`→`node_modules`, serve
   over http, drive Chromium at `/opt/pw-browsers/…`). Assert `pageerror` count is 0
   and the changed surface is present. Screenshot it for the PR.

A visual change that compiles but throws at runtime still ships a blank page — the
headless render is what catches that. Don't skip it.
