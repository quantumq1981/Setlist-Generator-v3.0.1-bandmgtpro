# 8. Deferred and rejected proposals

| Proposal | Decision | Reason | What would unblock it |
|---|---|---|---|
| Precompile JSX into the page (drop in-browser Babel) | **Done** (§9bh: owner chose it after the load-time measurement; first render 6.5 s → 0.14 s) — was **Deferred** | Changes the no-build, single-file distribution model (CLAUDE.md §1) and needs a time-to-interactive measurement. The brief forbids material behavioral/distribution changes without sign-off. | Owner decision + a before/after load-time measurement on an iPad |
| Move focus into a dialog on open, trap Tab, restore focus on close | **Deferred** | Touches every dialog's mount/unmount and nested overlays (venue modal stacks three deep); easy to strand focus. Escape + ARIA covered the larger gaps safely. | A shared `<Dialog>` wrapper adopted one dialog at a time, with a drive per dialog |
| Merge Gig Profiles into Bookings | **Rejected for now** | Separate data stores with different fields; merging is a data migration and removes a user-facing feature. | A migration design with backup/rollback and owner sign-off |
| Collapse Venues / Bookings / Analytics / Press Kit nav items into one | **Rejected** | Undoes the §9v discoverability fix; the redundancy is intentional deep-linking. | — |
| Remove the band pill entirely | **Rejected** | Removes a visible element on desktop; the Phase C proposal only hides it on phones where the switcher shows the same thing. | — |
| Raise the arrangement macro chips to 44 px | **Rejected** | Doubles the editor's height for 21 small chips; 36 px meets WCAG 2.5.8 AA. | User feedback that chips are hard to hit |
| Change `viewport-fit=cover` for full-bleed on notched phones | **Deferred** | Every fixed element would need safe-area padding; little gain in a browser tab. | A home-screen (standalone) PWA push |
| Lighthouse / axe automated scans in CI | **Deferred** | Not installed here; the repo deliberately has no build tooling. `tools/ui-audit` covers the measured checks. | Owner OK to add a dev-only dependency |
