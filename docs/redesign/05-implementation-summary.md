# 5. Implementation summary (Phases A, B, C)

All app changes are in `index.html`. No schema, storage key, dependency, routing or
setlist-algorithm change. No feature was removed or renamed. The only behavior fixes are
RD-F5 (Clear All silently did nothing) and RD-F6 (Clear setlists now asks first).

| Change | Location | Findings | Kind |
|---|---|---|---|
| Phase B CSS block (overflow, setlist/library rows, compact header, touch sizing, focus ring, reduced motion, toast safe area) | end of the `<style>` block, comment "Redesign Phase B" | RD-M1–M6, RD-A1, RD-A2 | CSS only, additive |
| `useDialogEscape` hook + `_dialogEscapeStack` | module scope above `ConfirmDialog` | RD-A4 | New hook |
| Hook calls in 9 dialogs (Email/Share, Import, Match Charts, Bands, Gig Profiles, Venues — guarded, Roster, Confirm, PDF settings) | before each component's `if (!open) return null` | RD-A4 | 1 line each |
| `role="dialog"` / `aria-modal` / `aria-label` on 10 dialog boxes (`alertdialog` for Confirm) | each dialog's inner box | RD-A4 | Attributes only |
| `activateOnKey` + `onKeyDown` on 3 onboarding cards, chart drop zone, next-gig banner (banner also gets `role`, `tabIndex`, `aria-label`) | App render, `ChartMatchModal` | RD-A3 | Additive handlers |
| `aria-label` on 103 label-adjacent fields + 13 arrangement textareas + 8 clip inputs + profile name | forms throughout | RD-A5 | Attributes only |
| Move-to-set placeholder "Set" → "Move…" | `SetlistView` row | RD-U4 | Copy |
| `tools/ui-audit/` | new | — | Verification tooling, not shipped |
| `docs/redesign/` | new | — | Deliverables |
| CLAUDE.md §9be, design-conventions skill | docs | RD-V3 | Docs |

## Phase C (second commit)

| Change | Location | Findings |
|---|---|---|
| Add-song form wrapped in `<details data-testid="add-song-group">`; `addOpen` state opens it on an empty library and closes it once songs load, unless the user has focused or toggled it; the onboarding card calls `openAddSongForm()` | `SongLibrary`, App | RD-M7 |
| Library toolbar → `📥 Import ▾` menu (`data-testid="import-menu"`) with 5 described items; file picker is a `<label role="menuitem">` that closes the menu on `change`; `match-charts-btn` / `load-master-btn` test ids kept | `SongLibrary` | RD-U2 |
| Export bar (`data-testid="setlist-export-bar"`) under the setlists header, calling the same `exportPDF` / `openEmailShare` / `copyToClipboard` / PDF-settings handlers; the config-panel buttons stay | App render | RD-M8 |
| `data-safety-group` in the band bar: Backup · Restore · ⟲ Recover (moved from the PDF export row; handler unchanged, still confirms); storage banner copy points at Backup | App render, `SetConfiguration` | RD-U3 |
| Band pill hidden ≤ 700 px | CSS | RD-U1 |
| `promptBackupBeforeRiskyAction` closes its dialog **before** running the action | App | RD-F5 |
| Setlist "Clear" asks first (`data-testid="clear-setlists"`) | App render | RD-F6 |
| Phase C CSS block ("Redesign Phase C") | end of `<style>` | — |

## Why Escape is guarded in the venue modal

The venue modal holds drafts (compose overlay, add/edit venue and booking forms, unsaved
EPK edits). Escape there only closes the modal when none of those is open, so a stray
keypress can never discard typed work. Every other dialog already closed on a backdrop
tap, so Escape adds no new way to lose data. It runs the same close path.
