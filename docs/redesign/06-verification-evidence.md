# 6. Verification evidence

Environment: Linux container, Playwright Chromium (headless), npm-vendored copies of the
exact pinned CDN libraries (SRI verified). Real iOS Safari and real touch hardware were
not available; touch is emulated (`hasTouch`, `isMobile`, `pointer: coarse` matches).

## Static checks

| Check | Before | After |
|---|---|---|
| `npm test` | 336/336 | **336/336** |
| Babel compile (`index.html` + 3 companions) | clean | **clean** |

## Responsive audit (`tools/ui-audit/audit.js`, 8 widths: 320, 375, 414, 768, 820, 1024, 1180, 1280)

| Metric (375 px, touch) | Before | After |
|---|---|---|
| Layout width on a 375 px phone (home / setlists / venues) | 406 / 448 / 483 px | **375 / 375 / 375** |
| Visible controls under 44×44 px (home) | 592 of 604 | **0 of 604** apart from 21 macro chips (36 px) and 4 info icons (32 px), both above the 24 px AA minimum |
| Fields with no accessible name (home) | 37 | **14** |
| Page errors | 0 | **0** |

Desktop (1280, mouse) is intentionally unchanged for touch sizing.

## Dialog audit (`modals.js`, 320 / 375 / 768 / 1024)

9 dialogs × 4 widths: all fit the viewport, Close button on-screen and 44 px tall on
touch, `role="dialog"` + `aria-modal="true"`, Escape closes. Before: `role` null and
Escape ignored for all 9; 4 controls clipped in the venue modal at 375 px.

## Non-regression drive (`regress.js`) — 78/78 pass (Phases B + C)

Run at 375×812 (phone), 812×375 (phone landscape) and 1280×900 (desktop):
no horizontal overflow (home and setlists) · Generate builds sets · every setlist row's
controls fit inside the row · Move-to-set moves the song · ✎ opens the song editor and
Esc closes it · Esc on a Clear All confirm cancels only the confirm and the library
stays intact · Esc does **not** close the venue modal while the Add Venue form is open ·
venue Close still works · Stage Mode opens and Esc exits · keyboard focus shows a ring ·
0 page errors. Phase C adds (per viewport): add-song form collapsed with a loaded
library · a typed draft survives collapse/reopen · Import menu lists 5 options, fits the
screen, Import + Normalize opens the guided import and closes the menu · export bar has
6 actions and Stage PDF downloads `setlist-*.pdf` · data-safety group holds Backup /
Restore / Recover and Recover is gone from the PDF row · Clear setlists asks; Cancel keeps
them; confirm removes only the setlists · Clear All empties the library and the add form
opens.

**RD-F5 reproduced before the fix:** on the previous build, Clear All → "Continue anyway"
closes the dialog, no "Delete all songs?" follows, and all 122 songs remain.

The same drive on the previous build fails "no horizontal overflow" and "row controls fit
their row" (24 rows spilled at 375 px) and cannot find the dialog roles, which shows the
checks measure the fixed defects.

## Contrast scan (`contrast.js`, Phase D)

Every visible element holding text, measured against the opaque background behind it
(gradients at their worst stop; genre badges and disabled controls excluded), 1280 px:

| View | `main` before Phase D | After |
|---|---|---|
| Home (1,392 text elements) | 11 below AA | **0** |
| Generated setlists (2,345) | 11 | **0** |
| Venue modal open (2,367) | 14 | **0** |

Failures before: Generate label 2.84:1, white on blue buttons / active nav pill 3.84:1,
blue labels 4.40:1. Before/after: [assets/phaseD-before-after.png](assets/phaseD-before-after.png). Phase D also re-ran `regress.js` 78/78 and `modals.js` 18/18, and the
label scan finds 0 unnamed fields on the home view (was 37 before Phase B, 14 after it).

## Screenshots reviewed

375 px home, library, setlists, venue modal; 820 px and 1280 px setlists, before and
after. Before: clipped band bar and venue modal, crushed row columns. After: rows show
title/meta/time on one line and Move… ✎ 🔓 ✕ on a second line in narrow cards, inline
in wide ones.

## Not verified here

Real iPad/iPhone Safari (safe areas, the on-screen keyboard over inputs, VoiceOver
reading the new dialog labels). Worth one device pass before or right after merge.
