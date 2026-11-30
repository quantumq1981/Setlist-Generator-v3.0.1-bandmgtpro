# 1. Baseline report

Measured on `main` at `2d5a783` (merge of PR #173), 2026-11-30.

## Architecture

| Aspect | State |
|---|---|
| Delivery | Single file `index.html` (20,022 lines) + `featureHelp.js`, `InfoModal.jsx`, `InfoTrigger.jsx`. No build step: React 18.3.1 + Babel Standalone 7.29.7 compile JSX in the browser. |
| Components | 44 function components, ~150 `useState` hooks, all in one `text/babel` script. App state lives in the `App` component. |
| Persistence | `localStorage` (`setlist_*` keys; see CLAUDE.md §2, never rename) + IndexedDB `bandleaderhq` (chart bytes, ink). No backend. |
| Auth / permissions | None in-app. Gmail uses a user-supplied OAuth client ID (token in memory only). |
| Offline | Service worker `sw.js`: network-first shell, cache-first pinned CDN files. |
| Feature flags | `FEATURE_FLAGS.phase1ReliabilityDataSafety`, `phase2MobileCompatibility` (both `true`). |
| Theming surfaces | App CSS `:root` tokens; EPK export CSS (`buildEPKHtml`); PDF palette (`PDF_PALETTE`). |

## Screen and navigation inventory

There is no router. The app is one workspace plus modal destinations.

| Entry point | Opens | Notes |
|---|---|---|
| Header logo + tagline | — | Decorative |
| Band bar: band pill, ✎ Edit band, Manage Bands, 💾 Backup, ↩ Restore, band `<select>` | Inline editor / `BandModal` / file download / file picker / band switch | Three band controls (pill, select, modal) show the same identity |
| Top nav **Setlists** | Home workspace (always active) | |
| Top nav **Venues / Bookings / Analytics / Press Kit** | `VenueModal` opened on that tab | Deep links into one 2,000-line modal |
| Top nav utility **Gig Profiles**, **🎸 Roster** | `GigProfileModal`, `RosterModal` | Off-token inline colors (accent border, `#a78bfa`) |
| Next-gig banner | `VenueModal` → Bookings | Was mouse-only (fixed, RD-A3) |
| Onboarding card (empty library) | Import modal / sample CSV / scroll to form / demo band | Cards were mouse-only (fixed, RD-A3) |
| Song Library: Active/Cold tabs, Add-Song form, Import CSV, Import + Normalize, 📎 Match Charts, 📥 Master List, Export CSV, Sample CSV, Clear All; per row + Set…, Edit, Duplicate, Shelf/Restore, Delete | Inline edit / `ImportSongsModal` / `ChartMatchModal` / confirm dialogs | Add-Song form (~1,400 px tall on a phone) sits above the list |
| Set Configuration: profile bar, set count/length, collapsible Energy / Openers & Closers / Tonal / Advanced, ⚡ Generate, Copy Text, 📧 Email / Share, ⚙ Export PDF…, 🎤 Stage Setlist / 📘 Arrangement Guide / 📦 Package (Both), Recover previous snapshot | `EmailShareModal`, `PdfSettingsModal`, PDF downloads, snapshot restore | Exports live in the config panel, not beside the setlists they export; a data-recovery action sits in the export row |
| Setlist view: Stage View / Advance View / 📱 Stage Mode, Reset Order, swap sets, Balance Sets, Regenerate, Clear; per row reorder ↑↓ / drag, Move…, ✎, 🔒, ✕ | `StageModeOverlay`, `SongEditModal` | |
| Unused-songs panel | Add to set / ✎ | |
| VenueModal internal | Tabs Venues, Bookings, Analytics, EPK & Templates; toolbar Search, 🔎 Find rooms ▾ (Directory, Prospector, Import CSV, Sample CSV), 📆 Today, + Add Venue; overlays: compose, call script, directory, prospector, today queue | Overlays stack up to 3 deep |

Modal count: 10 `.modal-backdrop` dialogs + `StageModeOverlay` + the stale-tab lock.

## Primary journeys

1. **Band leader, first run**: empty library → onboarding → import CSV or load demo/master list → Generate → export PDF.
2. **Band leader, gig prep (iPad)**: open → adjust config/profile → Generate → reorder/lock → Advance view → Package PDF → Stage Mode at the gig.
3. **Band leader, booking**: Venues → Find rooms → Today queue → compose/send → Bookings → Analytics.
4. **Hired musician (secondary)**: receives the PDF / Workshed link; does not use the app directly.

## Tests and build

| Check | Result |
|---|---|
| `npm test` (336 pure-function tests, zero dependencies) | **336/336 pass** (6.3 s) |
| Babel compile of `index.html` + 3 companions | Clean |
| Headless render (vendored npm libs, Playwright Chromium) | Mounts, 0 page errors |
| Build | None by design |

## Tool inventory (what was actually used)

| Tool | Status | Used for | Limits |
|---|---|---|---|
| Grep / Read / Edit, Bash, Python | ✅ | Code inventory, mechanical edits | — |
| Node `node:test` (`npm test`) | ✅ | Regression net for algorithm code | Does not cover UI |
| `@babel/standalone` 7.29.7 | ✅ | JSX compile check | — |
| Playwright + preinstalled Chromium | ✅ | Responsive audit at 8 widths, modal audit, non-regression drive, screenshots | Synthetic touch only; no real iOS Safari |
| Playwright MCP plugin | ✅ available | Not needed (local scripts covered it) | — |
| `design-conventions` skill, `design-superpowers:design` skill | ✅ | Repo rules, maturity routing (L1: tokens in `:root`, no Figma) | — |
| UXKIN real-product comparisons | ⚠️ needs sign-in | Not used | Conventions cited from platform guidance instead |
| Lighthouse / axe-core | ❌ not installed | — | Contrast and target sizes measured with own scripts |
| Figma | Available, unused | No Figma file exists for this app | — |
| Analytics / user research | ❌ none | — | The "80% churn on mobile/tablet" figure is taken from the brief as given; no data was invented |
