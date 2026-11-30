# 2. Findings matrix

Severity: **P0** blocks or corrupts a task · **P1** major friction or an accessibility
failure · **P2** noticeable friction · **P3** polish.
Evidence comes from the scripts in `tools/ui-audit/` unless stated; "before" numbers are
from `main` at `2d5a783`.

## Mobile / tablet

| ID | Finding | Sev | Evidence | Status |
|---|---|---|---|---|
| RD-M1 | Page wider than the phone. At 375 px the layout was 407 px (home) and 448–483 px (setlists, venue modal), so iOS shrank the whole app and Backup/Restore, the band switcher, the venue tab strip and the Find-rooms menu were cut off at the right edge. Causes: `.setlists-container` `minmax(380px,1fr)`, non-wrapping `.band-bar`, a 250 px-min Find-rooms menu anchored mid-toolbar, non-wrapping `.import-tabs`. | P0 | `ovf.js`: `scrollWidth` 406/448 at 375; screenshot `before-375-home.png` | **Fixed** (Phase B) |
| RD-M2 | Setlist rows crushed at every width. Time and action columns were fixed at 46–60 px but hold "+12m", a move-to-set select and three buttons, so they rendered as slivers ("+1ı m") overlapping the title; at 820 px rows spilled out of the card. | P0 | Screenshots `before-1280-sets.png`, `before-820-sets.png`; drive check "row controls fit their row" fails 24 rows at 375 on old build | **Fixed** |
| RD-M3 | Header logo took ~250 px, a third of a phone's first screen. | P2 | `before-375-home.png` | **Fixed** |
| RD-M4 | Touch targets: 592 of 604 visible controls under 44×44 px on a touch screen (`.btn-small` 30 px, nav pills 37 px, row actions 26–34 px, macro chips 19 px). | P1 | `audit.js` at 375 | **Fixed** for buttons, pills, tabs, selects, inputs, row actions (592 → 38). The remaining 38 are the arrangement macro chips and checkbox labels. |
| RD-M5 | Toast could sit under the iPhone home indicator. | P3 | CSS review | **Fixed** |
| RD-M6 | Library rows squeeze the title beside five buttons on a phone. | P2 | `before-375-library.png` | **Fixed** (actions wrap below) |
| RD-M7 | The Add-Song form (~1,400 px on a phone) sits above the song list, so the library itself starts two screens down. | P1 | `before-375-library.png` | **Fixed** (Phase C: collapsed once the library has songs, open when empty) |
| RD-M8 | Exports live in the config panel; on a phone the generated setlists are far below them, so export means scrolling back up. | P2 | Layout review | **Fixed** (Phase C export bar) |

## Accessibility (WCAG 2.2 AA)

| ID | Finding | Sev | Evidence | Status |
|---|---|---|---|---|
| RD-A1 | No consistent keyboard focus ring; most buttons/summaries had none. (2.4.7) | P1 | CSS review: `:focus-visible` defined for 4 components only | **Fixed** (global `:where(...)` ring) |
| RD-A2 | No `prefers-reduced-motion` handling. (2.3.3) | P2 | grep | **Fixed** |
| RD-A3 | `role="button"` cards (onboarding, chart drop zone) and the next-gig banner were mouse-only: no Enter/Space. (2.1.1) | P1 | Code review | **Fixed** (`activateOnKey`) |
| RD-A4 | No dialog had `role="dialog"`/`aria-modal`, and none except the song editor closed on Escape. (4.1.2, 2.1.2) | P1 | `modals.js`: `role:null, escCloses:false` for all 9 | **Fixed** (`useDialogEscape` + ARIA; Escape is stack-aware and never closes the venue modal while a draft, form or EPK edit is open) |
| RD-A5 | 37 visible fields had no accessible name (visual `<label>` not associated). (1.3.1, 4.1.2) | P1 | `labels.js` | **Fixed** (all 37 on the home view: 125 fields in Phase B, the last 14 config, pairing, pin and band-switch fields in Phase D) |
| RD-A6 | Blue accent text on panels is 4.40:1 (`#3d7bff` on `#161d2b`), below 4.5:1 for normal text. | P1 | Contrast calc | **Fixed** (Phase D: `--accent-text` `#6b9bff`, 6.23:1) |
| RD-A7 | White on the orange Generate CTA is 2.84:1; white on the light end of the blue primary buttons is 3.84:1. | P1 | Contrast calc | **Fixed** (Phase D: CTA label `--on-energy`, 4.98–6.85:1; white text sits on `--accent-strong`, 5.27:1) |
| RD-A8 | Focus is not moved into a dialog on open, nor returned on close. | P2 | Code review | Deferred (see 08) |

## UX / information architecture

| ID | Finding | Sev | Evidence | Status |
|---|---|---|---|---|
| RD-U1 | Three controls show the same band identity: band pill, band `<select>`, Manage Bands modal. | P2 | Inventory | **Fixed** on phones (pill hidden ≤ 700 px; desktop unchanged) |
| RD-U2 | Two song-import doors on the library toolbar ("Import CSV" = quick multi-file, "Import + Normalize" = guided) with no explanation of the difference; arrangement notes can come in through three doors (Normalize auto-detect, Gig Profiles, quick import). | P1 | Inventory | **Fixed** (Import ▾ menu; labels unchanged, each item says how it differs) |
| RD-U3 | Data safety is split: Backup/Restore in the band bar, "Recover previous snapshot" in the PDF export row, and the storage banner tells users to "Export CSV backup" although the full Backup is the complete one. | P2 | Inventory | **Fixed** (Backup · Restore · ⟲ Recover grouped; banner points at Backup) |
| RD-U4 | Move-to-set placeholder read just "Set", which looks like a value, not an action. | P3 | Screenshot | **Fixed** ("Move…") |
| RD-U5 | Venues/Bookings/Analytics/Press Kit are four nav items that all open one modal; the modal re-shows the same four as tabs. | P2 | Inventory | Kept (deep links were added on purpose in §9v); documented in 04 |
| RD-U6 | Gig Profiles vs Bookings both model "a gig" with separate data. | P2 | Inventory | Deferred (data-model change) |

## Visual design / branding

| ID | Finding | Sev | Evidence | Status |
|---|---|---|---|---|
| RD-V1 | Off-token inline colors: Roster `#a78bfa`, Email/Share `#60a5fa`, onboarding SVG `#ff6b35`, Recover `var(--warning)` borders. | P3 | grep | **Fixed** (Phase D: `.btn-outline-accent` / `.btn-outline-violet`) |
| RD-V2 | Mixed button vocabularies in one row (outlined accent, outlined purple, plain). | P3 | Screenshots | **Fixed** (Phase D: `.btn-outline-accent` / `.btn-outline-violet`) |
| RD-V3 | Design-conventions skill still says the accent is orange (blue since §9u) and the file is ~14k lines. | P3 | Doc review | **Fixed** (doc updated) |

## Functional completeness / production readiness

| ID | Finding | Sev | Evidence | Status |
|---|---|---|---|---|
| RD-F1 | No TODO stubs, no-op handlers or `href="#"` links found. | — | grep | No action |
| RD-F2 | 0 console/page errors across all audited flows and widths. | — | All drives | No action |
| RD-F3 | Destructive actions (delete song, clear all, restore backup) already confirm. | — | Code review | No action |
| RD-F5 | **"Clear All" did nothing.** With the data-safety flag on (since §9p), the "Export backup first?" prompt ran its action (which opens "Delete all songs?") and then closed the dialog state, closing that new confirm too. Library untouched, no feedback. | P1 | Reproduced on the previous build: 122 songs remain, no second dialog | **Fixed** (close, then run the action) |
| RD-F6 | The setlist "Clear" button wiped generated sets, manual reordering and locks with no confirmation. | P2 | Code review | **Fixed** (confirm dialog; Recover snapshot still available) |
| RD-F4 | Babel compiles 1.14 MB of JSX on every load (CLAUDE.md §12 #9). | P1 (perf) | Prior audit | Deferred — distribution-model change |
