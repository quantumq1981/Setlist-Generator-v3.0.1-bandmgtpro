# 7. Risk register and rollback plan

| # | Risk | Likelihood | Impact | Mitigation | Detection |
|---|---|---|---|---|---|
| 1 | `@container` unsupported (Safari < 16) | Low (iPadOS 16+ is the norm) | Low: rows fall back to auto-sized columns on one line; nothing overflows | Base rule already sizes columns to content | Visual check on an old iPad |
| 2 | 44 px minimums make some dense panels taller on touch | Medium | Low: more scrolling, no lost function | Dense macro chips kept at 36 px | Screenshots in 06 |
| 3 | Escape closes a dialog the user meant to keep | Low | Low–Medium | Same close path as the existing Close button and backdrop tap; venue modal guarded while drafts are open; only the top-most dialog reacts | `regress.js` checks 2 and 3 |
| 4 | An `aria-label` names a field differently from its visual label | Low | Low (screen-reader wording) | Labels copied verbatim from the visible `<label>` text | Code review of the diff |
| 5 | Global focus ring clashes with a component's own focus style | Low | Cosmetic | `:where()` has zero specificity, so component styles win | Visual check |
| 6 | Reduced-motion rule hides a state that relied on an animation | Low | Low | No `transitionend` / `animationend` listeners exist in the app (grep) | — |
| 7 | A user looks for the moved import buttons or the moved Recover button | Medium | Low | Labels unchanged; the menu says what each does; Recover sits with Backup/Restore | Feedback |
| 8 | The add form starts collapsed for someone who adds songs by hand daily | Medium | Low | One tap opens it; it stays open while used and never auto-collapses after a focus | Feedback |

| 9 | The darker button blue or dark Generate label reads as off-brand | Low | Low | `--accent` and the orange are unchanged; only text/fill shades moved; before/after reviewed | Owner review of the screenshots |

## Rollback

Phases B, C and D are separate commits on top of `main`; each reverts on its own. Phase D alone: revert its commit, or point `--accent-text` and `--accent-strong` back at `var(--accent)` and drop the `.btn-cta` color line.

1. **Whole phase:** `git revert <commit>`. No data migration was made, so a revert is safe
   at any time and users' stored data is untouched either way.
2. **CSS only:** delete the block that starts `/* ── Redesign Phase B (2026-11)` at the end of
   the `<style>` block. The layout returns to the previous rules exactly.
3. **Escape behavior only:** make `useDialogEscape` return immediately (first line
   `return;`); dialogs keep their Close buttons and backdrop taps.
4. Bump `SHELL_VERSION` in `sw.js` with the next release, as usual; network-first means
   users get the fix or the rollback on their next online load.
