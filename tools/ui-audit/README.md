# UI audit drives

Headless checks behind the numbers in `docs/redesign/`. Not part of the app and not
run by the root `npm test` (which stays dependency-free).

```bash
cd tools/ui-audit
npm install                 # the pinned app libraries, served locally in place of the CDN
npm install playwright      # skip if Playwright is already available globally
npm run regress             # non-regression drive at phone, phone-landscape and desktop
npm run modals              # every dialog at 320/375/768/1024: fits, close on-screen, ARIA, Escape
npm run audit               # 8-width responsive + accessibility counts, screenshots in out/
npm run contrast            # WCAG text contrast of every visible text element (home, setlists, venues)
npm run loadtime            # time to first render, full speed and CPU throttled 4x (median of 5 cold loads)
```

- The drives exercise the shipped, built `index.html` at the repo root (run `npm run build` at
  the root first). Point `APP_ROOT` at a folder holding a copy of `index.src.html` renamed to
  `index.html` to drive the uncompiled source instead.
- `static-server.js` serves the folder on `127.0.0.1` only and refuses any path outside it
  (`test/ui-audit-server.test.js` covers both).
- jsDelivr requests are answered from `node_modules` (same bytes, so the SRI hashes in
  `index.html` still verify) and the service worker is blocked so those routes apply.
- `APP_ROOT=/path/to/other/checkout npm run regress` drives another build, which is how
  the before/after comparison in `06-verification-evidence.md` was made.
- `CHROMIUM_PATH` points Playwright at a specific browser binary if needed.
