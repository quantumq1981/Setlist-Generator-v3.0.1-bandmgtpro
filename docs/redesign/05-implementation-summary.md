# 5. Implementation summary (Phases A + B)

All app changes are in `index.html`. No logic, schema, storage key, dependency or
routing change. No feature was removed or renamed.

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

## Why Escape is guarded in the venue modal

The venue modal holds drafts (compose overlay, add/edit venue and booking forms, unsaved
EPK edits). Escape there only closes the modal when none of those is open, so a stray
keypress can never discard typed work. Every other dialog already closed on a backdrop
tap, so Escape adds no new way to lose data. It runs the same close path.
