# Stage Mode, charts and attachments

> Moved word for word out of `CLAUDE.md` on 2027-01-02. It records what was true when each section was written;
> where it differs from `CLAUDE.md` or the code, those win. File paths are from the top of the repo.

## 9w. Change log — 2026-09 Reference Clips fixed + segment support (PR 5a)

First slice of the "airtight gig prep" goal — the Advance/rehearsal view should carry the
audio a note refers to so a sub can play cold. The per-song **Reference Clips (YouTube)**
feature existed but its **"+ Add" failed silently**: `getYTVideoId` matched only `youtu.be/`,
`?v=`, `/embed/`, and the add handlers did `if (!getYTVideoId(url)) return;` — so a YouTube
**playlist** URL (the common paste), a `/clip/` URL, or a `/shorts/` link vanished with no
feedback.

- **Parser broadened** (`getYTVideoId`): now also accepts `/shorts/<id>`, `/live/<id>`, and
  `youtu.be/<id>?…`; a `watch?v=<id>&list=…` link resolves to the video (not the playlist).
- **No more silent failure** (`ytUrlIssue`, new): both add handlers replace the bare `return`
  with a plain-language inline error (`.media-clip-err`) — a playlist link says "open the
  individual video and paste its URL", a clip link says "paste the full video URL, then set a
  start/end time", etc.
- **True segment clips:** clip objects gain an **end** time (`te`, MM:SS) beside the existing
  start (`ts`); `getYTEmbedUrl(url, ts, te)` now emits `?start=X&end=Y` so a player watches
  exactly the illustrating segment. New "End MM:SS" input in both add forms; the row shows the
  `start–end` range. `tsToSeconds` hardened for bare seconds / numbers.
- **Convenience** (`ytStartFromUrl`, new): a `?t=` / `&t=1m30s` / `?start=` in the pasted URL
  auto-fills the start field.
- Clip metadata is small text stored in `song.mediaLinks` (localStorage) — no storage concern.
  Embedded **document attachments** (PDF lead sheets / drum charts) are PR 5b, using IndexedDB
  for offline blobs (owner chose embed-offline).

Verification: `npm test` → 144/144 (6 new pure-function tests: parser accepts/rejects, issue
messages, `tsToSeconds`, start-from-URL, start-only vs start→end embeds); Babel compile clean;
headless drive — a playlist URL shows the inline error and adds nothing, a valid video with a
1:30–2:00 segment adds and displays the range, error clears on the next valid add, 0 JS page
errors.

---

## 9x. Change log — 2026-09 offline document attachments (PR 5b)

Second half of "airtight gig prep": a player can now open the **charts** a note refers to
(PDF lead sheets, drum-chart images) from the Advance/rehearsal view, **offline**. Owner chose
embed-offline, so the app gains its **first IndexedDB** store — `localStorage` (~5 MB, and it
holds the whole library) is the wrong place for PDFs/scans.

- **Storage layer** (module scope, after the reference-clip helpers): IndexedDB `bandleaderhq`,
  object store `attachments` keyed by attachment id; `attStore` = `put/get/del/clear/keys/all`.
  Pure `bytesToB64`/`b64ToBytes`/`blobToB64`/`b64ToBlob`/`fmtBytes` for the backup path (the b64
  pair is unit-tested — byte-exact incl. binary + chunked large payloads).
- **Song schema** gains `attachments: [{id, name, mime, size, kind}]` — **metadata only** in the
  song (persists through the existing `addSong`/`updateSong` spread); the **bytes live in IDB**
  keyed by `id`. `form`/`editForm` init + reset carry `attachments: []`.
- **`SongAttachments`** shared editor in both song forms (file input `application/pdf,image/*`,
  per-file kind selector + size + remove, a 15 MB/file guard, a live `navigator.storage.estimate()`
  meter). **`AttachmentRow`** on the Advance view lazily pulls the blob from IDB on click and
  opens it (revokes the object URL on unmount). Both mirror the Reference-Clips row styling.
- **Backup/restore made async** (`exportBackup`/`importBackup`): export base64s every IDB blob
  into `payload.attachments = {id:{name,mime,b64}}`; import clears IDB then writes each blob back
  **before** reload. Old backups (no `attachments` key) restore exactly as before —
  `kind:'full-backup'` unchanged, fully backward-compatible. `deleteSong` frees a song's blobs.
- **Deferred:** listing attachments in the Arrangement Guide PDF (kept off the heavily-tested PDF
  pipeline this pass) and a global orphan sweep (band-delete / abandoned add-form leaks are
  space-only, not correctness).

Verification: `npm test` → 149/149 (5 new: b64<->bytes/blob round-trips incl. binary, chunked
200 KB payload, mime default, `fmtBytes`); Babel compile clean; headless Playwright drive —
attach a PDF → song saved with attachment metadata → **reload: metadata + the IDB blob both
persist** (added 1 / after-reload 1 / idb-blob 1) → Backup carries the base64; 0 JS page errors.
The restore leg reuses the unit-tested `b64ToBlob` + the same `attStore.put` proven on attach.

---

## 9aa. Change log — 2026-09 StageStand: full-screen chart viewer / live music stand (PR 6)

Realizes the `LiveMusicStandAddon.md` ("StageStand") spec's non-negotiable outcome #1 —
*instantly display the exact chart/page for the selected song from a setlist* — **inside the
app**, not as the separate pnpm/Vite/Capacitor/Yjs monorepo the spec literally describes (that
model is irreconcilable with §1's no-build single-file constraint; see `docs/ASSUMPTIONS.md`
for the full reconciliation and the deferred-phase map). It builds on infrastructure that was
already ~60% of the spec's core: the IndexedDB attachment store (§9x), setlists, the
arrangement roadmap (§11), the `StageModeOverlay`, and the **already-loaded PDF.js** — so it
adds **zero new dependencies**. The prior Stage Mode showed only text; `AttachmentRow` opened
charts in a new browser tab (wrong on stage). Both gaps are closed.

- **Pure navigation core** (module scope, after `fmtBytes`; extracted + unit-tested via
  `test/extract-algorithm.js`, so add any new symbol to its whitelist): `resolveChartKind(mime)`
  (`'pdf'|'image'|'unsupported'` — the renderer-registry key and the extension seam for future
  MusicXML/Guitar Pro/ABC/ChordPro), `buildChartQueue(setlists)` (flattens sets to an ordered
  nav queue — one entry per renderable chart attachment; a chart-less song yields one
  `att:null` **cue-card** entry so paging walks the whole set and every song shows *something*),
  `clampChartPage`, and `stageNavStep(queue, cursor, page, numPages, dir)` (page/song stepping
  with spill-over across entries and set boundaries; `dir` ∈ nextPage/prevPage/nextSong/prevSong
  /first/last). `test/stage-chart.test.js` locks all four (18 assertions).
- **Renderer components** (near `StageModeOverlay`): `PdfPageCanvas` (renders one page to a
  `<canvas>` via `window.pdfjsLib` — the first *render* use of PDF.js, which until now only
  extracted text on import; cancels the in-flight `renderTask` on page/size change, re-renders
  on resize/orientation, warms the next page, destroys the doc on unmount), `ImageChart`
  (object-URL `<img>`, revoked on unmount), `CueCard` (big title + `deriveArrangementSections`,
  run through `sanitizeNotation`), and `ChartViewer` (dispatches on `resolveChartKind`, lazily
  pulling the blob from `attStore.get`).
- **`StageModeOverlay` reworked into a chart-first music stand** (same
  `{open,onClose,setlists}` props, same trigger button/mount): full-bleed `ChartViewer`; a
  ☰ Setlist index overlay (reuses the old `.stage-overlay-*` list) to jump to any song; auto-
  hiding top/bottom chrome; click-zones (left 28% ⟵, right 28% ⟶, center toggles chrome) and a
  horizontal-swipe handler (vertical scroll preserved for tall charts); a page/song indicator
  and per-song multi-chart chips. **Keyboard + Bluetooth foot-pedal nav** (most pedals emit
  arrow/PageUp-Down keys): →/PageDown/Space next page, ←/PageUp prev, ↓/j next song, ↑/k prev
  song, Home/End set ends, F fit, Esc closes the index then exits. Fit (`width`/`page`) and
  contrast (dark/amber/light, for stage lighting) persist in the **new additive** localStorage
  key `setlist_stage_prefs_v3` (never touches an existing key — §1 data-contract rule).
- **Deferred** (see `docs/ASSUMPTIONS.md`, mapped to the spec's F-modules): notation renderers
  (OSMD/VexFlow/alphaTab/ABCJS/ChordPro) + importing those formats; the Apple-Pencil ink
  annotation engine; audio backing-tracks/click + MIDI triggers; band-wide CRDT sync (no
  backend); and page-pinning arrangement sections to PDF pages.

Verification: Babel compile clean (index.html + 3 companion files); `npm test` → 167/167 (+18);
headless Playwright drive of the **real app** (vendored npm libs, PDF.js worker repointed local)
→ 13/13 — seed a 3-song library (PDF / image / chart-less), generate, open Stage Mode: the PDF
attachment renders to a sized canvas reporting 2 pages, → advances p1→p2, the image renders to
an `<img>`, the chart-less song renders a cue card carrying its arrangement text, contrast
cycles, fit persists to `localStorage`, Esc exits; 0 JS page errors.

---

## 9ab. Change log — 2026-09 StageStand: page-pin markers (PR 7, first of the follow-on trio)

First of three follow-on phases the owner green-lit after §9aa merged (page-pinning →
notation renderers → audio/click+MIDI, as separate PRs). Realizes the spec's F2
"page-pinned arrangement sections" on top of the merged chart viewer: a PDF chart
attachment can carry named jump points ("Verse 1" → p2, "Solo" → p3) and Stage Mode jumps
straight to them. No new dependency.

- **Schema (additive):** a PDF attachment's metadata may carry
  `marks: [{ id, label, page }]`, alongside the existing `{id,name,mime,size,kind}`. It
  persists through the same `attachments` spread as everything else — no new localStorage
  key, no migration (a song without marks is byte-identical).
- **Pure helpers** (module scope, after `stageNavStep`; extracted + unit-tested, whitelisted
  in `extract-algorithm.js`): `normalizeMarks(marks)` (coerce pages to positive ints, drop
  invalid, default a blank label to "Mark", sort by page) and `nextMarkPage(marks,
  currentPage, dir)` (page of the next/prev marker, or null). `test/chart-marks.test.js`
  locks both (6 assertions).
- **Editor** in `SongAttachments`: each **PDF** row gets a 🔖 toggle opening a markers panel —
  add `{label, page}` rows (Enter submits, blank label defaults to `Page N`), remove, live
  count on the toggle. Image/other attachments don't show it (single-page).
- **Stage viewer**: a `.stage-marks` chip strip renders above the transport for the current
  PDF chart; tapping a chip jumps to that page (chip highlights when it's the current page),
  and `[` / `]` jump to the prev/next marker. `jumpToPage` deliberately does **not** clamp to
  the possibly-stale `numPagesRef` (chips render instantly from metadata, before the PDF
  reports its count) — `PdfPageCanvas` clamps at render and `handlePages` re-clamps `nav.page`
  once the true count is known, so an early tap still lands correctly. Strip auto-hides with
  the rest of the chrome.

Verification: `npm test` → 173/173 (+6); Babel compile clean (index.html + 3 companion
files); headless Playwright drive of the real app → 6/6, 0 page errors (a PDF seeded with
Verse@p1 + Solo@p2: strip shows both, tapping Solo jumps p1→p2 and highlights the chip, `[`
jumps back to Verse@p1); the §9aa stage drive re-run → 13/13, no regression.

---

## 9ac. Change log — 2026-09 StageStand: notation renderers (PR 8, second of the trio)

Second follow-on phase. Extends the chart renderer registry beyond PDF/image to the
notation formats the owner named — realizing spec F2/§5. Charts of these formats now import
as attachments and render inside Stage Mode; **ChordPro** additionally transposes live.

- **Format registry** (pure, whitelisted + tested): `chartExt(name)` + `resolveChartFormat(att)`
  key off the filename EXTENSION first, then MIME (notation files usually have no MIME) →
  `pdf|image|chordpro|abc|musicxml|guitarpro|powertab|unsupported`. `buildChartQueue` now uses
  it, so notation attachments become queue entries; `SongAttachments`'s marks panel and the
  stage `showPages`/`marks` gate migrated from the old `resolveChartKind` to it (PDF-only).
  `resolveChartKind` stays for its own tests.
- **ChordPro engine** (pure, no dependency, tested hard — `test/notation-chordpro.test.js`,
  +11): `transposeNote` / `transposeChord` (preserve quality + slash bass, sharp/flat spelling,
  wrap-around, negatives, non-chord pass-through), `parseChordProLine` (chord/lyric segments),
  `parseChordPro` (directives title/subtitle/key/tempo, comments, sections). Covers plain chord
  sheets and slash-rhythm charts too.
- **Renderers** (module scope, near the other chart components): `ChordProChart`
  (custom chord-over-lyric layout, applies transpose), `AbcChart` (ABCJS), `MusicXmlChart`
  (OpenSheetMusicDisplay; text for .xml/.musicxml, bytes for compressed .mxl), `GuitarProChart`
  (alphaTab, worker off / main-thread, Bravura font auto-resolved from the script dir),
  `PowerTabNote` (**.ptb has no in-browser renderer** — the spec routes it through offline
  conversion, so we show a convert-to-GP/MusicXML guidance card rather than fail).
- **Lazy library loading** (`NOTATION_LIBS` + `loadScriptOnce` + `ensureNotationLib`): the three
  heavy libs are injected only when a chart of that format is first opened — the app is byte-for-
  byte unchanged on initial load for everyone else (mirrors the Gmail GIS lazy-load). jsDelivr
  `npm` URLs mirror the pinned packages exactly.
- **Import widened**: `SongAttachments`' file `accept` + hint now include the notation
  extensions; `ChartViewer` dispatches on `resolveChartFormat`, reading blob text for
  ChordPro/ABC. **Stage transpose UI**: a ♭ / n / ♯ control (ChordPro only) plus `-` / `=` / `0`
  keys; transpose is ephemeral and per-song (resets on song change). No schema/localStorage change.

Verification: `npm test` → 184/184 (+11); Babel compile clean (index.html + 3 companion files);
headless Playwright drive of the real app (jsDelivr routed to the vendored npm copies; service
worker blocked so the route can serve them) → 9/9, 0 unexpected page errors — ChordPro renders
C,G,Am and `+2` → D,A,Bm, ABC → SVG (ABCJS), MusicXML → SVG (OSMD), alphaTab loads + mounts (a
real .gp render needs a real file the sandbox can't synthesize — verified in a real browser),
PowerTab shows the guidance card; §9aa (13/13) and §9ab (6/6) drives re-run green.

---

## 9ad. Change log — 2026-09 StageStand: audio / click + MIDI (PR 9, third of the trio)

Final follow-on phase — the **pragmatic subset** of spec F6/F7 the owner chose. Adds a Stage
Mode transport: a per-song backing track (offline), a BPM-derived metronome click, and MIDI
Program Change on song select. **No multichannel routing, no MIDI clock/SysEx** (not reliably
achievable client-side — see `docs/ASSUMPTIONS.md`). Shipped **stacked onto PR #150's branch**
at the owner's request (that PR then merged notation + audio/MIDI together).

- **Pure helpers** (whitelisted + tested — `test/audio-midi.test.js`, +6): `beatIntervalMs(bpm)`
  (clamped 20–400), `midiProgramChange(ch, prog)` / `midiControlChange(ch, cc, val)` (status-byte
  build + clamping), `isRenderableChart(fmt)`. `resolveChartFormat` gains an **audio** branch
  (mp3/m4a/wav/ogg/aac/flac/… + `audio/*`), and `buildChartQueue` filters via `isRenderableChart`
  so a backing-track attachment is **not** drawn as a chart (it plays through the transport; a
  song with only audio still gets a cue-card queue entry).
- **Backing track**: reuses the existing IndexedDB `attStore` — audio files import as attachments
  with `kind:'audio'` ("Backing track"), fully offline, and ride the existing backup path. No new
  store. `AudioTransport` loads the blob → `<audio>` with play/pause + loop.
- **Metronome**: `useMetronome` — Web Audio lookahead scheduler, accent on beat 1, click generated
  from the song's BPM (no file needed). Auto-stops on song change and on overlay close.
- **MIDI**: `MidiManager` (lazy — `navigator.requestMIDIAccess` only on connect; graceful when Web
  MIDI is absent). A per-song preset `song.midi = { ch, program }` (edited via the shared
  `MidiPresetFields` in both song forms; additive schema, persists through the `addSong`/`updateSong`
  spread) is sent as a Program Change when the song becomes current in Stage Mode.
- **Stage transport row** (auto-hides with the chrome): 🥁 click toggle (shows BPM), the audio
  ▶/🔁 transport when the song has a backing track, and a 🎹 MIDI connect/status control. Import
  widened (`SongAttachments` `accept` + audio kind detection).

Verification: `npm test` → 189/189 (+6); Babel compile clean; headless drive of the real app →
10/10, 0 page errors (MIDI preset persists; transport renders; click toggles Start/Stop and shows
BPM; the backing-track play control enables after the IDB blob loads; Web MIDI connect path runs
without throwing; the click stops on song change). The §9aa (13/13), §9ab (6/6) and §9ac (9/9)
drives re-run green. Real MIDI **output to a device** and multi-second audio playback are device/
gesture concerns verified in a real browser (the sandbox has no MIDI hardware).

---

## 9ae. Change log — 2026-09 StageStand: personal ink annotation (PR 10) + audio/MIDI re-land

Two things in one PR. (1) **Re-lands the audio/MIDI work (§9ad)** that did not make it onto
`main` — PR #150 merged only the notation half; the audio/MIDI commits were cherry-picked back
on. (2) Adds **F4 personal ink annotation** on charts. The band-sync half of F4 (F8) needs a
backend and stays out — this is a **local-only, per-device** ink layer.

- **IndexedDB v2.** `attOpen` bumped 1→2, adding an `annotations` object store beside
  `attachments` (additive `onupgradeneeded`; existing v1 users keep their blobs). New
  `annoStore` (get/set/del/clear/all) keyed `${attId}:${page}`; the tx/cursor plumbing was
  factored into `_idbTx`/`_idbAll` shared by both stores.
- **Pure geometry** (whitelisted + tested — `test/annotation.test.js`, +4): `annoKey`,
  `pointSegDist` (point→segment distance), `strokeNearPoint` (eraser hit-test over a stroke's
  segments). Stroke points are stored **normalised (0–1)** so ink stays pinned as the chart
  zooms/reflows.
- **`AnnotationLayer`** — a transparent `<canvas>` positioned exactly over the chart element
  (`targetRef` + `ResizeObserver`, sized/offset to the target). Pointer Events capture pressure
  (→ pen line-width; highlighter is wide + translucent; eraser removes whole strokes). Pen/
  highlighter/eraser, 5 colors, undo/redo/clear in a floating toolbar. Strokes load/save to
  `annoStore` on each change. Tilt/azimuth are not used (pressure is the meaningful signal).
- **Wired into the raster renderers only** (PDF + image): `PdfPageCanvas`/`ImageChart` now wrap
  their element in `.stage-anno-wrap` and mount `AnnotationLayer` when annotation is on;
  `ChartViewer` threads an `anno` prop. Notation/ChordPro/cue cards don't annotate. A ✏️ toggle
  in the stage bar (shown for pdf/image) enables it; while on, tap-zone/swipe page-turns are
  suppressed so drawing works (keyboard/pedal still turn pages).
- **Backup/restore** carries annotations (plain JSON `{strokes}` per key — no base64); old
  backups without the key restore unchanged. No `localStorage` key added (ink lives in IDB).

Verification: `npm test` → 193/193 (+4); Babel compile clean; headless drive → 9/9, 0 page
errors (✏️ shows for a PDF; drawing persists to IDB in normalised coords; a 2nd stroke → 2,
undo → 1; toggling off removes the canvas; the stroke survives a reload). The §9aa (13/13),
§9ab (6/6), §9ac (9/9) and §9ad (10/10) drives re-run green. Real Apple-Pencil pressure/tilt is
a device concern verified on the iPad (the sandbox drives synthetic pointer events).

---

## 9af. Change log — 2026-09 StageStand: MusicXML transpose (F5) + bulk chart→song match (F1)

The remaining backend-free items from the `LiveMusicStandAddon.md` spec. F5 extends live
transposition from ChordPro to MusicXML; F1 realizes the "OCR / fuzzy auto-match / bulk
chart auto-organize" module. No new dependency loads on app start (Tesseract is lazy, like
the notation libs and Gmail GIS). Backend-dependent items (F8 CRDT sync) and no-build-
infeasible ones (Capacitor, OSC, external presenter view) stay out — see `docs/ASSUMPTIONS.md`.

- **F5 — MusicXML transposition.** `MusicXmlChart` now takes a `transpose` prop: it assigns
  OSMD's `TransposeCalculator` before load and sets `osmd.Sheet.Transpose = semitones` +
  `updateGraphic()` before render (both guarded — older OSMD builds without the calculator
  no-op safely). The Stage Mode transpose control (♭ / n / ♯ + `-`/`=`/`0` keys), previously
  ChordPro-only, now also shows for MusicXML; `ChartViewer` threads `transpose` through. As
  with ChordPro, transpose is ephemeral and per-song (resets on song change). Guitar Pro/ABC
  have no clean live-transpose seam in their libraries, so they stay fixed-key for now.
- **F1a — pure fuzzy matcher** (module scope, after the ChordPro/annotation helpers;
  whitelisted + tested — `test/fuzzy-match.test.js`): `normalizeTitle` (strip extension,
  leading track number, punctuation, and noise words — the/live/acoustic/remaster/lead
  sheet/…), `titleTokens`, `titleSimilarity` (token-Jaccard 0–1 with an exact/substring
  bonus), `fuzzyMatchSong(query, songs, threshold=0.5)` → `{song, score}` or null, and
  `ocrTitleGuess(text)` (pick the most title-like line out of an OCR block — drop page
  numbers / symbol rows, prefer the letter-rich line near the top).
- **F1b — "Match Charts to Songs" modal** (`ChartMatchModal`, next to `ImportSongsModal`):
  a "📎 Match Charts" button in the Song Library toolbar opens a bulk drop zone. Each
  dropped chart file (PDF/image/notation/backing-track — same `accept` as `SongAttachments`)
  becomes a row auto-matched to a library song by **filename** (`fuzzyMatchSong`), with a
  song-override `<select>`, a strong/likely/weak/no-match confidence chip, and a per-file
  size guard. **"Attach N charts"** puts every matched file's blob into `attStore` and folds
  the metadata onto each song in one functional `setSongs` (`attachChartsToSongs`, grouped by
  song id) — no `localStorage`/schema change (metadata rides the existing `attachments`
  spread, §9x; blobs live in IndexedDB).
- **On-demand OCR** (spec F1, lazy + graceful): a per-row **🔍 Read title** button (PDF/image
  only) lazily injects Tesseract.js (`ensureTesseract`, jsDelivr, mirrors `ensureNotationLib`),
  renders page 1 via the **already-loaded PDF.js** (or the image) to a canvas, OCRs it, distils
  a title with the pure `ocrTitleGuess`, and re-runs the match. The engine fetches its own
  worker/core/lang on first use (needs one live connection, then caches); when it can't load it
  shows an inline notice and the filename match stands — the app is byte-identical on load for
  everyone who never clicks it.

Verification: Babel compile clean (index.html + 3 companion files); `npm test` → 198/198
(+7 in `test/fuzzy-match.test.js`: normalize/similarity/match + `ocrTitleGuess`); headless Playwright
drive of the real modal → 16/16, 0 page errors (drop 3 files → 2 auto-match to the right songs
with strong chips, the no-library-song file defaults to skip, Read-title degrades gracefully
when the CDN is blocked, Attach lands both blobs in IndexedDB on the correct songs and they
survive a reload); the §9ac notation drive re-run → 9/9 (MusicXML still renders with the
transpose prop). Real Tesseract OCR accuracy and MusicXML transpose output are device/network
concerns verified in a real browser (the sandbox proxy blocks the Tesseract CDN, and transpose
is a live interaction like the pedal/MIDI paths).

---

## 9an. Change log — 2026-09 StageStand annotation exit (no-way-out fix)

Fixes the reported bug: in Stage Mode the ink-annotation feature (§9ae) drew fine but
**had no way out**. The only exit was the `✏️` toggle in the top `.stage-chart-bar`,
which auto-hides after 4.5s idle — and while annotating the tap-to-reveal-chrome and
click-zone page-turns early-return on `annoOn`, so once the chrome hid the user was
trapped in draw mode with no reachable control. Three coordinated edits, all in
`StageModeOverlay` / `AnnotationLayer`; no schema, localStorage, or algorithm change.

- **Explicit "✓ Done" exit in the ink toolbar.** `AnnotationLayer` gains an `onExit`
  prop and a prominent green **✓ Done** button at the end of the always-on-screen
  `.stage-anno-tools` strip (`z-index:10001`, so it never hides with the chrome). The
  callback is threaded `StageModeOverlay → ChartViewer(anno.onExit) →
  PdfPageCanvas/ImageChart → AnnotationLayer`, resolving to `() => setAnnoOn(false)`.
  This is the primary, unmissable exit on both web and mobile.
- **Escape exits annotation first** on desktop/web (the requested escape-to-exit):
  precedence in the keydown handler is now `indexOpen → annoOn → onClose`, so a first
  Esc leaves drawing and a second closes Stage Mode. `annoOn` added to the effect deps
  so the closure isn't stale.
- **Chrome stays pinned while annotating.** The auto-hide effect now exempts `annoOn`,
  keeping the top-bar `✏️` toggle (relabeled **✏️ Drawing** when active) and `✕ Exit`
  reachable as a secondary path and preserving page/exit controls during a drawing pass.

Verification: Babel compile clean (index.html + 3 companion files); `npm test` →
204/204 (UI-only, no logic touched); headless Playwright drive of the real app (seeded
song + real 2-page PDF attachment in IndexedDB, generate, open Stage Mode) → 14/14, 0
page errors — annotation toggles on, the **✓ Done** button is present, the chrome stays
visible past the 4.5s auto-hide window while annotating, **✓ Done** exits ink mode
without leaving Stage Mode, re-entering then pressing **Esc** exits ink first, and a
second **Esc** closes Stage Mode. Real Apple-Pencil pressure remains a device concern
verified on the iPad (the sandbox drives synthetic pointer events).

---
