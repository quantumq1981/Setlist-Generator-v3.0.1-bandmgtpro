# 3. Prioritized backlog

Scores 1–5. **I** impact · **E** effort · **R** regression risk · **C** confidence.
Ordered by value to phone/tablet users first, then by low risk.

| # | Item | Findings | I | E | R | C | Class | Phase |
|---|---|---|---|---|---|---|---|---|
| 1 | Stop the page overflowing the phone (setlist card track, band bar, Find-rooms menu, venue tabs) | RD-M1 | 5 | 1 | 1 | 5 | Quick Win | **B ✅** |
| 2 | Setlist row columns sized to content; actions on their own line in narrow cards | RD-M2 | 5 | 2 | 2 | 5 | Quick Win | **B ✅** |
| 3 | 44 px touch targets on coarse pointers | RD-M4 | 5 | 1 | 2 | 5 | Quick Win | **B ✅** |
| 4 | Escape closes dialogs (stack-aware, draft-safe) + dialog ARIA | RD-A4 | 4 | 2 | 2 | 5 | Quick Win | **B ✅** |
| 5 | Keyboard activation for role="button" elements | RD-A3 | 4 | 1 | 1 | 5 | Quick Win | **B ✅** |
| 6 | Global focus-visible ring | RD-A1 | 4 | 1 | 1 | 5 | Quick Win | **B ✅** |
| 7 | Accessible names for label-adjacent fields | RD-A5 | 3 | 1 | 1 | 5 | Quick Win | **B ✅** |
| 8 | Compact header on phones | RD-M3 | 3 | 1 | 1 | 5 | Quick Win | **B ✅** |
| 9 | Library rows wrap actions on phones | RD-M6 | 3 | 1 | 1 | 5 | Quick Win | **B ✅** |
| 10 | Reduced motion, toast safe area, "Move…" label | RD-A2, RD-M5, RD-U4 | 2 | 1 | 1 | 5 | Quick Win | **B ✅** |
| 11 | Collapsible "Add a song" (native `<details>`, closed once the library has songs, open on empty library and from onboarding) | RD-M7 | 5 | 2 | 2 | 4 | Strategic | **C ✅** |
| 12 | Export cluster beside the generated setlists (same handlers; the config-panel buttons stay) | RD-M8 | 4 | 2 | 2 | 4 | Strategic | **C ✅** |
| 13 | One "Import ▾" menu on the library toolbar describing each door (Quick multi-file, Guided with column mapping, Match charts, Master list) | RD-U2 | 4 | 2 | 2 | 4 | Strategic | **C ✅** |
| 14 | Data-safety group: Backup / Restore / Recover snapshot together; storage banner points at Backup | RD-U3 | 3 | 2 | 2 | 4 | Strategic | **C ✅** |
| 15 | Band bar: hide the redundant band pill under 700 px (the switcher shows the same name and icon) | RD-U1 | 2 | 1 | 1 | 4 | Quick Win | **C ✅** |
| 15a | Fix Clear All (backup prompt closed the follow-up confirm) | RD-F5 | 4 | 1 | 1 | 5 | Quick Win | **C ✅** |
| 15b | Confirm before clearing generated setlists | RD-F6 | 3 | 1 | 1 | 5 | Quick Win | **C ✅** |
| 16 | `--accent-text` token (AA on dark surfaces) applied to accent-colored text | RD-A6 | 4 | 3 | 2 | 4 | Strategic | **D ✅** |
| 17 | AA text on the Generate CTA and primary buttons | RD-A7 | 4 | 2 | 2 | 4 | Strategic | **D ✅** |
| 18 | Retire off-token inline colors into modifier classes | RD-V1, RD-V2 | 2 | 2 | 1 | 4 | Strategic | **D ✅** |
| 19 | Focus moved into dialogs on open and restored on close | RD-A8 | 3 | 3 | 3 | 3 | Deferred | — |
| 20 | Accessible names for the remaining config sliders/selects with live-value labels | RD-A5 | 2 | 2 | 1 | 4 | Quick Win | **D ✅** |
| 21 | Precompile JSX (remove in-browser Babel) | RD-F4 | 5 | 4 | 4 | 4 | Deferred | — (owner decision) |
| 22 | Merge Gig Profiles into Bookings | RD-U6 | 3 | 5 | 5 | 3 | Rejected for now | — |
