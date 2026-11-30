# 4. Design / IA specification

Design maturity: **L1**. Tokens live in the app `:root` and the rules in
`.claude/skills/design-conventions/SKILL.md`; there is no Figma library. Every value below
uses existing tokens unless marked *new*.

## Navigation model (kept)

```
Band bar ─ identity + band switching + data safety
Top nav  ─ Setlists (home) · Venues · Bookings · Analytics · Press Kit │ Gig Profiles · Roster
Home     ─ Song Library │ Set Configuration
           Generated setlists (+ view toggles, Stage Mode)
```

The four venue-area destinations stay as top-level nav items even though they open one
modal: §9v added them on purpose so Analytics, Bookings and the EPK are one tap away.
Merging them back would undo a deliberate discoverability fix (RD-U5).

## Phase C changes (built)

| Area | Change | Why | Safety |
|---|---|---|---|
| Song Library | Wrap the add form in `<details className="config-group">` titled "＋ Add a song". Closed when the library has songs; open when empty; the onboarding "Add songs by hand" card opens it. | The list starts ~1,400 px down on a phone (RD-M7). | Native `<details>` keeps the inputs mounted, so form state survives collapse (same pattern as §9al). |
| Library toolbar | "📥 Import ▾" menu (same `<details>` pattern as Find rooms ▾) with one described line per door, keeping the existing labels: *Import CSV* (quick, multi-file), *Import + Normalize* (guided), *Match Charts*, *Master List*, *Sample CSV*. Export CSV and Clear All stay on the toolbar. | Two unexplained import buttons (RD-U2). | Each item calls its existing handler unchanged. |
| Setlists | An export bar under the setlists header: 🎤 Stage PDF · 📘 Guide (n) · 📦 Package · 📧 Share · Copy Text · ⚙ PDF settings. | Exports are two screens away on a phone (RD-M8). | Same `exportPDF` / share / copy handlers; config-panel buttons remain. |
| Band bar | "Data" group: 💾 Backup · ↩ Restore · ⟲ Recover snapshot. Storage banner text points at Backup. | Recovery is buried in the PDF row (RD-U3). | Moves the button; handler unchanged. |
| Band bar < 700 px | Hide the band pill; the switcher already shows icon + name. | Three identity controls (RD-U1). | Display only. |

## Component and token rules introduced in Phase B

| Rule | Where | Value |
|---|---|---|
| Touch target | `@media (pointer: coarse)` | `min-height: 44px` for `.btn`, `.navpill`, `.import-tab`, summaries, form fields, sliders, view toggles; row actions 44×44; macro chips 36 px (WCAG 2.5.8 AA ≥ 24) |
| Focus ring | global, zero specificity | `:where(button, a[href], summary, [role=button], [tabindex]):focus-visible { outline: 2px solid var(--accent); outline-offset: 2px }` |
| Narrow card layout | `.setlist { container-type: inline-size }` + `@container (max-width: 520px)` | Row actions drop to their own line |
| Dialogs | `useDialogEscape(active, onClose)` + `role="dialog" aria-modal="true" aria-label` | Escape = the dialog's own Close; only the top-most dialog reacts |
| Keyboard activation | `activateOnKey(fn)` | Enter/Space for any `role="button"` element |

## Phase D token changes (proposed)

| Token | Current | Proposed | Contrast on `--secondary` |
|---|---|---|---|
| `--accent-text` *new* | (uses `--accent` `#3d7bff`, 4.40:1) | `#6b9bff` | 6.23:1 |
| `.btn-primary` gradient | `#3d7bff → #2149c9` (white text 3.84:1 at the light end) | start at `#2f63e0` | ≥ 4.5:1 throughout (verify with the script) |
| `.btn-cta` (Generate) text | white on `#ff6b35` (2.84:1) | `#0a0d14` text on the existing orange | 6.85:1 |
| Roster / Share outline colors | inline `#a78bfa`, `#60a5fa` | `.btn-outline-accent` modifier using `--accent-text` | — |

The CTA change keeps the orange "energy" brand color and changes only the label color,
so the brand rule (blue leads, orange fires) is intact.

## Breakpoints

| Width | Behavior |
|---|---|
| ≤ 640 | Find-rooms menu spans the toolbar; onboarding cards stack |
| ≤ 700 | Compact header, library row actions wrap, existing setlist rules |
| ≤ 1100 | Library and config stack (existing) |
| Card ≤ 520 (container) | Setlist row actions on their own line |
| `pointer: coarse` | Touch sizing, drag handle + ↑↓ reorder (existing) |

Orientation: checked at 812×375 (phone landscape) in the non-regression drive; no layout
depends on orientation beyond the width rules above.
