# assets

Brand assets for BandLeaderHQ. All are lightweight (no multi-MB images ship).

- `icon.svg` — rounded-tile monogram, used as the scalable browser-tab favicon
  (`<link rel="icon" type="image/svg+xml">`).
- `icon-square.svg` — full-bleed source of the raster app icons (no transparent
  corners, so iOS/Android home-screen masks crop cleanly).
- `icon-512.png` — 512×512 raster of `icon-square.svg`; the PWA manifest icon and
  the Apple touch icon (the OS downscales it).
- `band-maverick-pro-logo.webp` — the header logo (1056×501, clear background). Made from the owner's 2694×1836 PNG on
  black: cropped to the artwork, and the black turned into transparency by brightness (6 → clear, 78 → solid), so the
  metal stays solid and the edges have no dark rim. The dark "PRO" letters show the page through the plate.
- `og-image.png` — 1200×630 social share card (`og:image` / `twitter:image`).

Regenerating the rasters (no ImageMagick/rsvg in the sandbox — use headless
Chromium): render `icon-square.svg` inline at 512×512 and screenshot; downscale
that PNG for any smaller sizes via a raster `<img>` (SVG intrinsic sizing is
unreliable below ~512px in headless Chromium). See the PR that introduced them.
