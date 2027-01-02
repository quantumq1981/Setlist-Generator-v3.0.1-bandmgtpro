# Import, export, PDFs and arrangement notes

> Moved word for word out of `CLAUDE.md` on 2027-01-02. It records what was true when each section was written;
> where it differs from `CLAUDE.md` or the code, those win. File paths are from the top of the repo.

## 9q. Change log — 2026-08 arrangement-footnote PDF round-trip

Fixes the reported bug where **arrangement footnotes / rehearsal marks vanished on
PDF re-import**. The Advance export writes an "ARRANGEMENT NOTES" section, but the
BandHelper importer `break`s at "SETLIST SUMMARY", discarding the whole page — so
every re-imported song came back with `arrangement: ''`. Two failure modes are now
closed: notes are recovered on re-import, and notes containing musical symbols no
longer render as garbage in the export in the first place.

New module-scope pure helpers (after the BandHelper parser; all extracted +
unit-tested via `test/extract-algorithm.js`):
- **`pdfSafeText`** — transliterates characters jsPDF's WinAnsi fonts can't encode
  (♭→b, ♯→#, en/em dash→-, curly quotes, ellipsis, unicode spaces) and drops any
  remaining non-Latin-1. Without it, a note like "A♭7 … F♯m7" exported as
  per-character mojibake (the reported garbling). Applied to the footnote title +
  note text on export.
- **`pdfParseArrangementNotes(pages)`** (+ `pdfParseArrangementNotesVisible`,
  `matchArrRoleLabel`) — parses the visible ARRANGEMENT NOTES section straight from
  the export's own geometry (footnote number at x≈margin; TITLE + "(Set N)" on the
  baseline; each role `<LABEL>@margin+14  <note>@margin+86`; wrapped lines continue
  at margin+86). Indent, not casing, separates a role header from a continuation, so
  a note wrapping onto "Keys …" is never misread as a KEYS role.
- **Embedded lossless block** (`pdfEncodeArrangementData` / `pdfDecodeArrangementData`
  / `arrB64Decode`, markers `[[SLARR:i:n:<b64>]]`) — newer Advance exports also embed
  the exact arrangement objects as base64 (drawn tiny + white), so a round-trip is
  lossless even for characters the visible notes transliterate. `pdfParseArrangementNotes`
  prefers this block over the visible text; matched to songs by set/song index.
- **`arrNoteMatchesTitle`** / `arrTitleKey` / `arrApplyNoteToArrangement` — reattach a
  footnote to its song, tolerant of the superscript the table glues onto the title
  (after it in the column layout, before it in the stacked layout — only the
  footnote's own number is stripped, so a real leading/trailing number survives).
  Merge is per-role: imported roles win, untouched roles preserved.

Wiring:
- **`importBandHelperSetlist`** now recovers notes and re-attaches them (title match
  first, embedded index as a backstop) instead of hardcoding `arrangement: ''`; the
  toast reports "N arrangement notes restored".
- **New "📋 Import Arrangement Notes → Library"** in the Gig Profiles modal
  (`applyArrangementNotesFromPDF` → `onApplyArrangementNotes`): upload an app-generated
  Advance PDF (or its notes page) and every footnote is matched to a library song by
  title and its rehearsal marks restored — no manual re-entry after an export.
- **Export** embeds the data block after the visible notes and sanitizes note text
  through `pdfSafeText`.

Verification: Babel compile clean; `npm test` → 93/93 (14 new: sanitize map,
embedded encode/decode incl. multi-chunk + out-of-order + corrupt, visible-geometry
parse incl. 2-word ENDING CUE label + the "Keys" continuation trap, embedded-over-
visible precedence, superscript-tolerant title matching both ends, per-role merge).
Real jsPDF→pdf.js round-trip (rendered, not synthetic): embedded path lossless with
♭/♯ intact and index-matched; visible fallback parses the geometry and reads back the
sanitized ASCII. Parsed the user's two actual exports → 9 and 13 notes recovered with
correct titles/sets/roles. Headless Playwright drive (vendored npm libs): app mounts,
0 page errors; the notes PDF applied to a seeded library updated 4 songs (merge
preserved a pre-existing bass note, non-matching song untouched, correct toast); the
full setlist PDF re-imported as a gig with 7 arrangement notes restored (the 2 misses
are songs the pre-existing stacked table parser drops, not a footnote regression).

---

## 9r. Change log — 2026-09 PDF export decoupling

- **Two documents, two pipelines.** The 350-line `exportPDF` closure was replaced by a
  thin dispatcher over module-scope `buildStageSetlistModel` / `generateStageSetlistPDF`
  and `buildArrangementGuideModel` / `generateArrangementGuidePDF`. The stage sheet lost
  the ARRANGEMENT NOTES section and the footnote superscripts (now a `*` marker); its
  summary page keeps the quality scores and points at the guide.
- **`sanitizeNotation`** — repairs the byte-pair and per-glyph mojibake in the reference
  PDFs and normalises real Unicode notation; applied to every string in both documents.
- **Sectioned schema** — `intro_cue` / `form_harmony` / `transition_outro` /
  `general_notes` added alongside the roles, with a classifier that back-fills them for
  every existing library and a shared editor component in both song forms.
- **`arrRowText`** — geometry-aware row joining, so re-importing an old damaged export
  recovers words rather than letter-spaced characters.
- **UI** — three export buttons in the Setlist view, a document radio group + Venue/Event
  field in the PDF settings modal.

Verification: Babel compile clean (index.html + 3 companion files); `npm test` → 132/132
(32 new); real jsPDF → pdf.js round-trip driven by the verbatim corrupted notes from both
reference PDFs → 41/41 (mojibake gone, `I-IV-V` / `#V9` / `(I -VI7- II7-V7)` restored,
stage sheet provably free of prose, guide re-parses via both the embedded block and the
visible grid); both reference PDFs re-parsed → 13/13 notes each, all rendering clean;
headless Playwright drive → 19/19 (structured fields present, three export buttons, each
producing the right file, package producing both, settings modal honouring the choice),
0 page errors.

## 9s. Change log — 2026-09 import dedup carries arrangement notes onto the existing song

A duplicate song name has always been flagged and not re-added, but its rehearsal notes
were lost with the row. Both import doors now fold a duplicate's arrangement notes onto
the copy already in the library, **filling only empty fields** so a hand-curated note is
never overwritten (the conflict policy the user chose).

- **`mergeArrangementFillEmpty(existing, incoming)`** (new pure helper next to
  `arrApplyNoteToArrangement`): per-field union over `ARR_FIELDS` (the six roles + the
  four sections); keeps the existing field when it already has content, else takes the
  incoming one. Returns `{ arrangement, filled }`; `filled` counts populated fields and
  is 0-safe (the original string is returned byte-identical, so legacy libraries never
  churn). Storage stays raw — sanitize/repair still happens at render via
  `deriveArrangementSections`, so a mojibake note imported onto a duplicate reads back
  clean in the guide.
- **`importCanonicalRows` (Import + Normalize, CSV **and** PDF)**: the arrangement merge
  went from "only if the existing song had no notes, wholesale replace" to the per-field
  fill-empty union. Fixed a batch bug in the same pass — merges were applied with
  `setSongs([...songs])` per row from a stale closure, so with two duplicates in one
  import only the last survived; all merges now accumulate in a `Map` keyed by song id
  and commit in one functional `setSongs`. The toast flags "N notes merged into existing
  songs".
- **`importCSVRobust` (Quick Import, multi-file CSV/PDF)**: previously dropped a duplicate
  row outright. Now fill-empty-merges its notes onto the batch entry it duplicates (an
  earlier file in the same drop) or the library song, via the same helper and a functional
  commit; same toast flag.

Verification: `npm test` → 138/138 (6 new: fill-empty, conflict-keeps-existing, all
sections+roles eligible, raw-storage-renders-clean, no-op byte-identity, idempotent
re-import); Babel compile clean; headless Playwright drive of the real Quick Import door
→ 7/7 (seed a curated song, upload a CSV duplicating it with extra + conflicting notes
plus a new song: duplicate not re-added, new song added, curated drums note preserved,
empty harmony/keys fields filled, the conflicting import note never lands), 0 page errors.

---

## 9ag. Change log — 2026-09 Gig Profiles "Import Arrangement Notes" fixes

Fixes the reported bug: uploading a **Master Arrangement Guide** PDF to the Gig Profiles
"Import Arrangement Notes" button attached nothing, while the same PDF worked through the
main-site library importer. Two independent defects, one on the parse side and one on the
apply side.

- **Root cause A — wrapped titles truncated.** The guide renders a long song title across
  two or more column-A rows (e.g. "PRIDE & JOY - LITTLE" / "WING", "LOVE ME TWO TIMES /" /
  "ROADHOUSE BLUES", "WHAT YOU WON'T DO" / "FOR LOVE"). `pdfParseArrangementGuideVisible`
  only captured the number row's title text, so those notes carried a truncated title and
  `arrNoteMatchesTitle` never matched them to a song. Column geometry alone can't fix it —
  a *single-line* title's italic artist even shares the BPM row's baseline — but the **font
  does**: the title runs render in the bold title font, the artist in italic. So
  `pdfExtractRows` now carries each item's `fontName` (additive; every other parser ignores
  it), and the guide parser records the title font on the number row and appends any later
  column-A run that is entirely in that same font, stopping at the italic artist line. Real
  Zemba guide → all 28 titles now recover in full. Guarded: when items carry no font (the
  synthetic `pdf-export-split.test.js` fixtures), the continuation append is skipped and the
  parser behaves exactly as before.

- **Root cause B — apply targeted the library only.** `applyArrangementNotesFromPDF` matched
  the parsed notes against `songs` (the library) exclusively. A user who imports setlists
  straight into Gig Profiles (the workflow in the report) never adds those songs to the
  library, so matching found nothing and the notes silently attached to no one — while the
  main-site importer "worked" only because it *creates* the songs from the same doc. The
  handler now also merges each note onto every **saved gig's setlist songs** (persisted via
  `setGigs` + `LS.set(LS_KEYS.bandGigs(...))`, mirroring `importBandHelperSetlist`), using the
  same tested `arrApplyNoteToArrangement` role-merge. Library updates stay a pure functional
  `setSongs` (id-keyed map). The toast now reports library and gig counts separately and, when
  nothing matches, says the titles must match the PDF. Button relabeled "Import Arrangement
  Notes" (no longer "→ Library") with matching help text.

- **Not changed:** the embedded `[[SLARR:…]]` lossless block in this user's guide is clipped
  (only 84 of 106 chunks survive extraction — an older export drew it past the page with no
  overflow paging), so `pdfDecodeArrangementData` returns null and the visible parser is the
  live path. The current export code already pages the block, so new large guides embed
  cleanly; the visible-title fix covers the existing PDFs regardless.

Verification: Babel compile clean (index.html + 3 companion files); `npm test` → 199/199
(+1: wrapped-title recovery via font, single-line artist not folded in); real-browser drive
with the reported PDFs (vendored pdfjs 3.11.174, exact repo functions) — the guide parses to
28 full-title notes, and the exact match+merge the handler runs attaches **24/28** onto a gig
built from the companion setlist PDF (including every previously-truncated wrapped title); the
4 misses are genuine cross-document title differences (medley naming, a set-parser title clip)
that the main-site path would miss too. 0 page errors.

---

## 9ah. Change log — 2026-09 package-export fix + in-setlist song editing (live library sync)

Two reported items. (1) "Package (both PDFs)" produced **only the arrangement guide**, never
the stage sheet — though each exported fine on its own. (2) There was no way to tweak a song's
details/arrangement/notes/attachments from inside a generated setlist without deleting,
re-adding and repositioning it.

- **Root cause A — download clobbering.** `exportPDF('package')` built both docs correctly and
  called `stageDoc.save()` then `guideDoc.save()` back-to-back in the same tick. Browsers —
  iOS Safari most aggressively (the reporter is on iPad) — coalesce multiple programmatic
  downloads fired in one tick down to the **last** one, so the stage sheet (saved first) was
  silently dropped and only the guide (saved second) landed. Fix: build every requested doc
  synchronously into a `jobs[]` array, then dispatch the saves **staggered** — the first on the
  current user-gesture tick (iOS requires the download stay on the gesture), each subsequent one
  on a `setTimeout(i * 700)` so it registers as its own download. Single-doc exports are
  unchanged (one job). No test/PDF-pipeline change — the generators are untouched; this is
  purely the App-level save dispatcher.

- **In-setlist song editing + bidirectional library↔setlist sync.** The generated `setlists`
  is separate React state holding **copied** song objects (they carry the library `id` — locks,
  swap and dedup all key on it — but a library `updateSong` never touched them). So:
  - **Extracted `SongEditFields({ value, onChange })`** — a controlled form body carrying every
    editable field (identity, style/key/BPM/energy, sectioned arrangement + role notes with the
    macro strip, reference clips with their own draft state, `SongAttachments`, `MidiPresetFields`).
    The library inline editor was refactored to render it (its old ~120-line inline JSX + the
    now-dead `editClip`/`editClipErr` state removed) so there is exactly one song-edit form.
  - **`SongEditModal`** (+ `songToEditForm`) opens that form over a generated setlist. A new
    `✎` button in each `SetlistView` row's `.song-actions` opens it (via `onEditSong` →
    App `editSetlistSongId`); the song object is looked up live from the library, falling back
    to the setlist copy if it is no longer in the library.
  - **`updateSong` is now the single sync point.** Besides mapping `songs`, it maps every set in
    `setlists`, applying the same `updates` to any song with a matching id and recomputing that
    set's `totalTime` (duration edits stay accurate). Array-level metadata attached to the
    `setlists` array (`qualityScores` / `anchorKey` / `diagnostics` / `stats`) is copied onto the
    new array so a mid-session edit never blanks the quality readouts or PDF summary. Because the
    modal saves through `updateSong` and the library inline editor already called it, **both
    directions sync**: edit in the setlist → library + every set update live; edit in the library
    → the setlist updates. The snapshot autosave (`[songs,setlists,…]`) persists both.

Verification: Babel compile clean (index.html + 3 companion files); `npm test` → 199/199 (no
algorithm logic touched — the change is App-level state + a shared UI component); headless
Playwright drive of the real app (vendored npm libs) → 12/12, 0 page errors — a generated
setlist shows the `✎` control, editing a song's title in the setlist modal updates the setlist
row live AND persists into `localStorage` (setlist→library), editing a song in the library
inline editor updates the setlist row (library→setlist), and **"Package (both PDFs)" now
downloads two files** (`setlist-*.pdf` + `arrangement-guide-*.pdf`) where before only the guide
arrived.

---

## 9ai. Change log — 2026-09 combined single-PDF package (iOS-safe export)

Follow-up to §9ah. The staggered two-file "package" export is reliable on desktop but iOS/iPadOS
Safari can still drop one of two programmatic downloads even across ticks. Added a combine option
that produces the whole package as **one** PDF, so the export is a single download.

- **`pdfBaseLayout` append seam.** It now accepts `ctx.doc`: when present the renderer draws into
  that existing jsPDF instance (`doc.addPage(...)` to start fresh) instead of `new jsPDF()`.
  Both renderers are untouched otherwise — they still call `pdfBaseLayout` and destructure `doc`.
- **`exportPDF` combined branch.** For `docKind==='package'` with `pdfSettings.combinePackage`,
  it builds the stage sheet, then calls `generateArrangementGuidePDF(guideEntries, {...ctx, doc})`
  to append the guide onto the same doc, and does a single `combined.save(...)`. Falls back to
  just the stage sheet (still one doc) when there are no guide entries. The non-combined path is
  the §9ah staggered `jobs[]`. Shared `stageSummary()` feeds both.
- **`combinePackage` setting** (`DEFAULT_PDF_SETTINGS`, additive): defaults **on** for iOS/iPadOS
  (UA + touch-Mac detection, `typeof navigator` guarded so the Node test sandbox sees `false`),
  off elsewhere; user-toggleable via a "Combine into one PDF" checkbox in `PdfSettingsModal` that
  shows when the Package radio is selected. The package radio description and the export button
  label reflect the choice ("Export combined PDF" vs "both PDFs").
- **`pdfExportFilename('package', …)`** → `setlist-package-<band>-<date>.pdf`.

Verification: Babel compile clean (index.html + 3 companion files); `npm test` → 199/199 (no
algorithm logic touched; the generators are unchanged); headless Playwright drive of the real app
→ 9/9, 0 page errors — stage-only exports 1 file (2pp), guide-only 1 file (1pp), the **combined
package is ONE download** named `setlist-package-*` whose page count equals stage+guide (3 == 2+1),
and the non-combined package still produces **two** downloads.

---

## 9ao. Change log — 2026-09 Arrangement-notes import routing + artist-aware matching + CSV round-trip

Fixes two reported bugs and closes the "one file for songs + rehearsal notes" loop. Root
causes were confirmed empirically against the user's own three files (Master Arrangement
Guide PDF, Master Song List PDF, the Late Shift Band songs CSV) by running the **lifted**
parser/matcher over pdfjs-reconstructed `pages`.

- **Bug A — a Master Arrangement Guide PDF imported through "Import + Normalize" became
  ~23 junk songs.** `ImportSongsModal.handleFileUpload` sent *every* PDF to
  `pdfExtractLibrarySongs` (a song-list parser), which scraped the guide's artist lines
  ("Grover Washington Jr.", "Cream", "Bill Withers") and wrapped-title fragments ("FOR
  LOVE") into songs. The **notes parser was already correct** (24/24 notes, full wrapped
  titles). Fix is *routing*: new pure **`pdfLooksLikeArrangementNotes(pages)`** (a
  deterministic header/marker sniff — `MASTER ARRANGEMENT GUIDE`, `ARRANGEMENT & HARMONIC
  DIRECTIVES`, an `ARRANGEMENT NOTES` section, or the embedded `[[SLARR:…]]` block; the
  app's own exports ARE the recognized standard). When it fires, the modal shows a
  **notes panel** (`data-testid="notes-doc-panel"`) — "N notes, M match your library" +
  the unmatched list — with **Apply notes to my songs** (→ the existing, now-upgraded
  `applyArrangementNotesFromPDF`), **Import as songs instead** (fallback), and **Cancel**.
  A plain song-list PDF is unaffected (`pdfLooksLikeArrangementNotes` → false, verified on
  the real Master Song List). New `onApplyArrangementNotes` prop wired from App.
- **Bug B — "CSV export blocked: invalid control characters detected."** Damaged
  arrangement notes stored raw (NUL-interleaved per-glyph mojibake) tripped
  `validateCSVRows`, blocking the whole export. Fix: **`guardCSVCell`** (the single CSV
  cell choke point) now strips C0 controls (except TAB/LF/CR) — so no stored data can ever
  block an export — and `exportSongs` runs every arrangement cell through
  `sanitizeNotation` (repairs the mojibake → readable). The literal reproduction: OLD
  `validateCSVRows` → false; NEW → true, and `S␀o␀ ␀s␀l␀o␀w Ⅰ-Ⅴ` exports as `So slow I-V`.
- **Lossless songs+notes CSV round-trip.** The songs-CSV export wrote only the six *role*
  columns, so section-heavy notes (the norm after a guide import) exported blank. Added the
  four **section** columns (`Arr Intro Cue` / `Arr Form Harmony` / `Arr Transition Outro` /
  `Arr General Notes`) to `exportSongs` + `importToCanonicalCSV`, and taught the importers
  to read them via new `ARR_SECTION_IMPORT_HEADERS` / `ARR_FIELD_IMPORT_HEADERS` /
  `ARR_FIELD_EXPORT_HEADERS` (consumed by `importNormalizeRow` + `csvArrangementFromRow`).
  `general_notes` deliberately does not claim the bare "general notes" header (that stays
  the `global` role), so legacy CSVs are unaffected.
- **Artist-aware, fuzzy tiered matching** ("match by artist / abbreviation when the title
  isn't exact"). `pdfParseArrangementGuideVisible` now captures the italic **artist** line
  under each title (font-discriminated from title continuations). New pure
  **`normalizeArtistKey`** ("The Allman Brothers Band"/"Allman Brothers"→`allmanbrothers`;
  "SRV / Hendrix"/"SRVHendrix"→`srvhendrix`; strips feat./ft. tails; guarded so "The Band"
  survives), **`artistKeysMatch`** (equal / substring, ≥4-char guard), and
  **`bestNoteForSong(song, notes, opts)`** — tiers strongest-first: exact title →
  high-similarity fuzzy title → same artist + a weak-but-real title overlap (never artist
  alone). `applyArrangementNotesFromPDF`'s `mergeFor` now routes through it, so the real
  lone miss ("WHAT'S GOING ON / MERCY MERCY ME" vs library "…Mercy Mercy") now attaches:
  the guide's 24 notes match **24/24** (was 23/24) against the user's library.

Verification: Babel compile clean (index.html + 3 companion files); `npm test` → **225/225**
(+21 in `test/arrangement-import.test.js`: detection true/false, artist-key normalize +
match, `bestNoteForSong` tiers incl. exact-over-fuzzy and artist-never-alone, section CSV
round-trip, `guardCSVCell` control strip + formula guard); real-PDF probe of the lifted
functions (24/24 parsed, 24/24 matched, artist captured, detection guide=true/songlist=false);
export-block simulation (OLD blocks, NEW passes + repairs); headless Playwright drive of the
**real app** (vendored npm libs) → 11/11, 0 page errors — the guide upload shows the notes
panel (NOT the song "Map Columns" step), reports 3/24 matched to a seeded 3-song library, and
**Apply** attaches notes to both the exact-title song and the fuzzy-title song, persisted to
`localStorage`. (The drive also caught a self-inflicted regression — two new regexes had
landed as literal control bytes rather than `\u` escapes, which broke the browser's regex
parser though Node tolerated it — now fixed to match the `validateCSVRows` convention.) The
`importBandHelperSetlist` note-apply loop and the setlist→library `flattenSetlistSongs` were
left on exact-title matching (round-trips of the app's own exports; changing them risks the
existing suite for no user-visible gain).

---

## 9aq. Change log — 2026-10 normalizer PDF import, iOS/private-mode attachments, structured rehearsal notes

Three user-reported problems (iPad/iPhone Safari, "same in Chrome"), each reproduced on `main` with
the user's own files before fixing, plus two defects the drives surfaced.

- **"PDF fails in Import + Normalize but works in Gig Profiles" — detached `ArrayBuffer`.** PDF.js
  *transfers* the buffer passed to `getDocument({data})` to its worker, detaching it. §9ao's
  notes-detection pre-pass called `pdfExtractRows(buf)` and then `parsePdfAsSongs(buf)` re-used the
  now-empty buffer → `Cannot perform Construct on a detached ArrayBuffer` on **every** song-list PDF
  in every browser (Gig Profiles reads once, so it worked). `pdfExtractLibrarySongs`' own flat
  fallback had the same latent bug (Quick Import). Fix at the source: new pure **`pdfDataCopy`**
  hands PDF.js a private copy in both `pdfExtractRows` and `pdfExtractText`. **Rule: never pass a
  caller-owned buffer straight to `getDocument`.** The normalizer's `<input>` also stopped its click
  bubbling back into the drop zone's `.click()` (re-entrant picker on iOS), accepts MIME types
  alongside extensions, and resets `value` only after the read.
- **Stacked-layout title leak (both import doors).** A long centered title's last word sat past the
  Title/Key midpoint (`THAT'S THE WAY LOVE` | `GOES`), so the title row passed for the meta line:
  title clipped, key = "GOES", the real Key/BPM/Style dropped — **24/175** songs in the user's list.
  New pure `bhStackedRowIsMeta` (row number, numeric BPM/duration, or a Key cell that parses as a
  key — `BH_KEY_CELL_RE`) decides; non-meta rows push their full x-ordered text. Now 175/175 clean.
- **Attachments failing in private browsing / "occasionally" otherwise.** `attStore.put` stored the
  raw `File`; WebKit (every iOS browser, Chrome included) refuses Blob/File values in IndexedDB in
  private mode and can fail on picker-backed Files elsewhere. And `_attDbPromise` cached the
  connection forever — iOS kills IDB connections when Safari is backgrounded, so the dead handle
  failed every later attach until reload. Rewritten storage layer:
  - bytes stored as **`{__att:1, type, bytes:ArrayBuffer}`** (`attRecordFromBytes` /
    `attRecordToBlob`; legacy Blob values still read, so existing libraries need no migration);
  - self-healing connection: cache dropped on `close`/`versionchange`/open failure, 8 s open
    timeout (iOS first-open hang), and a failed transaction reconnects + retries once;
  - last resort **session-memory fallback**: `put` resolves `{persisted:false, reason}`, the chart
    still attaches/renders/rides a Backup, and the form says plainly it won't survive the tab
    (`attStorageErrorMessage` maps Quota/NotReadable/blocked to actionable text);
  - `SongAttachments` reads before clearing the input; Match Charts reports failed/session-only
    counts; `AttachmentRow` opens its tab synchronously (iOS blocks `window.open` after an
    `await`) and shows "not on this device" instead of doing nothing.
  - **Add Song no longer fails silently** — it names the missing required fields (Title/Artist/
    Duration). Attaching a lead sheet then tapping Add with Artist blank looked exactly like
    "the attachment didn't work".
- **Rehearsal notes: structured + condensed rendering** (pure, deterministic, no AI/network):
  `structureNoteText` recovers structure from run-on notes — inline `*` bullets, raw Markdown
  (`**Verse** - **Bars 1-4:**`), role labels glued mid-sentence (`…along with. Bass: …`), `[n]`
  footnotes, nested chord lists, one-sentence-per-line for long prose — into heading/item/text/
  footnote blocks. `formatNoteText` re-emits them as clean line-per-idea text (idempotent);
  `condenseNoteText` builds a stage summary: cue chips (`noteCueTags`) + ≤5 short lines, grouped by
  sub-heading, chord-dense sections collapsed to their cycle (`Verse (12-Bar Cycle): Emaj7 · C#m7 ·
  F#m7 · A/B`), generic advice and footnotes dropped. Surfaces:
  - shared **`<StructuredNote text mode="full|stage">`** component;
  - **Advance view** now renders *section* notes too — previously it showed only role fields, so
    everything an Arrangement Guide import writes (sections) was invisible there;
  - **Stage Mode cue card** defaults to the stage summary, "Show full notes" toggles;
  - **editor** (`ArrSectionFields`): "✨ Tidy formatting (N fields)" applies `formatNoteText` to every
    note field in one atomic `onReplace` (the forms' `upd` closes over a stale form, so per-field
    calls would drop writes) — reviewable, nothing saves until the song does; plus a collapsible
    "🎤 Stage summary preview";
  - **Arrangement Guide PDF**: new `pdfSettings.guideNoteStyle` = `organized` (default: bold
    sub-headings, square bullets with hanging indent, small muted footnotes) | `condensed` (stage
    summary) | `raw` (pre-change behaviour), chosen in `PdfSettingsModal`; layout via the pure
    `guideNoteRuns`. The embedded `[[SLARR:…]]` block is untouched, so re-import stays lossless.
  - Fixed while there: guide titles/artists wrapped to the full column width but were drawn 28pt in
    (after the number badge), overflowing into the KEY column.
- **No regex lookbehind, ever.** Safari < 16.4 cannot parse `(?<=` / `(?<!` and Babel Standalone
  does not transpile it — one blanks the whole app on an older iPad. A test now scans every
  shipped source file for it.

Verification: `npm test` → **243/243** (+18: `test/pdf-import-robustness.test.js` — buffer copy vs
a simulated transfer-detach, real song-list geometry; `test/attachments.test.js` record format +
error mapping; `test/note-format.test.js` over verbatim notes in `test/fixtures/rehearsal-notes.json`,
incl. idempotency and the lookbehind guard); Babel compile clean (index.html + 3 companions).
Headless drives (vendored libs) — each failure first **reproduced on `main`**:
normalizer + real song-list PDF → Map → Review 175/175 → Import; guide PDF through the same door →
notes panel 24/24 matched → applied; attach under four emulated failure modes (normal, WebKit
private Blob rejection, lost connection, IDB blocked → session-only notice) 4/4 (all 4 fail on
`main`); legacy Blob records + backup enumeration; stored PDF renders in Stage Mode after reload;
editor Tidy/preview/save + cue card summary↔full 8/8; guide PDF rendered in all three styles and
reviewed visually; organized guide re-imports 24/24. 0 page errors throughout. Real-device
confirmation (iOS private tab, backgrounding mid-session) is still worth a smoke test.


---

## 9ba. Change log — 2026-11 duplicate rehearsal notes fixed + master list refreshed

Owner report: every song's notes showed twice in the editor and the guide (screenshots: the
same text under Form & Harmony and again under the role "General Notes").

- **Root cause.** The Arrangement Guide prints sections *derived* from the role notes
  ("Drums: …", "Ending Cue: …", the whole-band note under Form & Harmony). When a guide was
  re-imported and its embedded `[[SLARR]]` block could not be decoded (clipped by iOS
  printing), the visible text was parsed and `arrApplyNoteToArrangement` wrote those derived
  sections as **real** fields, beside the role notes they came from. Once a song has real
  sections the guide/editor print sections **and** roles, so every note appeared twice, and
  each further export → re-import cycle compounded it. The setlist generator's
  `[OPENER] Establish groove before vocal.` / `[CLOSER] Extended vamp – end on visual cue.`
  tags (written onto a generated set's first/last song) leaked into stored notes the same way.
- **`dedupeArrangement(arrangement)`** (pure, module scope beside
  `mergeArrangementFillEmpty`; whitelisted + tested in `test/arrangement-dedupe.test.js`):
  strips the two auto tags (`ARR_AUTO_ROLE_TAGS`); drops a whole-band (`global`) or
  `endingCue` role note whose every line already sits in a section; keeps an instrument note
  (drums/keys/bass/guitar2) on its role and cuts its `"<Label>: …"` echo from the sections;
  strips the redundant `Ending Cue:` label inside Transition / Outro. Lines compare after
  `sanitizeNotation`, case, punctuation and bullets (`arrDupKey`); a long line whose words are
  95%+ inside one section line also matches (a garbled-encoding copy loses a few symbols).
  Only repeats are removed; distinct notes are never merged; unchanged input is returned
  byte-identical; idempotent.
- **Wired in:** `arrApplyNoteToArrangement` and `mergeArrangementFillEmpty` (every import
  door), and a one-time clean-up in the LOAD ACTIVE BAND DATA effect over the band's songs and
  saved Gig Profiles setlists (persisted by the existing save effect / a direct
  `LS.set(bandGigs)`). No `localStorage` key added.
- **Editor:** the role field formerly labelled "General Notes" is now **"Whole band"**, so it
  no longer reads as a second copy of the General Notes section.
- **Stage cue line** (`getArrangementCue`): one clean line from the ending cue → whole-band
  note → sections, skipping bullets, numbering and heading-only lines ("Song Structure:",
  "Outro:•::"), passed through `sanitizeNotation`. A multi-line cue used to spill into the next
  song's row on the stage sheet.
- **Master list refresh** (`MASTER_LIBRARY`, §9ay): rebuilt from the owner's live library as
  printed from the app (113 songs; notes from its embedded block, 29 of 31 recovered exactly,
  the two clipped ones — Crossroads, Help the Poor — from its visible guide). Changes vs the
  §9ay list: the owner's own edits carried over (Hotel California Bm, Tightrope Bb, Rack 'Em
  Up 119, Don't Change Horses F); the two Superstition entries merged into one
  "Superstition / Living for the City" (the owner's newer Em / up-tempo funk entry and its
  concise notes; the long auto-generated medley map dropped); single songs a medley already
  covers left out (Ain't Too Proud to Beg, My Girl, Superstition, Living for the City,
  Roadhouse Blues — the owner had removed them; the medley "Ain't Too Proud to Beg / My Girl"
  stays); Rack 'Em Up's stray "GENERAL NOTES" heading and `[1]…[5]` citation markers removed;
  6 songs added from the July 2026 list (Trouble No More, Soul Medley, and four with no artist
  in the sheet: Heartbreaker → Led Zeppelin, Let's Stay Together → Al Green, Gravity → John
  Mayer, Susie Q → Creedence Clearwater Revival, each matching the listed key). Result: **118
  songs, 23 with real notes** (7 songs' only "note" was an auto opener/closer tag).

Verification: `npm test` → 312/312 (+12 in `test/arrangement-dedupe.test.js`, from the
owner's real duplicated notes: whole-band/section repeat, dash/bullet/case variants, ending-cue
echo + label strip, instrument echo cut (Do It Again), short labelled echo, note split across
sections (Black Cat Bone), garbled-vs-repaired near repeat (Red House), distinct notes and
byte-identity, guide re-import onto role notes, auto-tag strip, single-line cue, and a master
list with no duplicated notes / medley components / one Superstition / the 6 additions).
Babel compile clean. Headless drives of the real app, 0 page errors: an existing library
seeded with the owner's duplicated notes is cleaned on load and saved (songs and a saved gig);
the editor shows each note once with the "Whole band" label; the exported guide prints each
note once; a fresh install seeds 118 songs (23 with notes) and 📥 Master List still merges
without overwriting.

---

## 11. PDF export — two decoupled documents

Exports split into two independent pipelines, both fed by pure model builders. Nothing
in the pipeline touches React state: `exportPDF(kind)` in `App` builds a context object
and hands it to a module-scope renderer, so both renderers are drivable headlessly.

| | Stage Setlist | Master Arrangement Guide |
|---|---|---|
| Purpose | on the music stand | in the rehearsal folder |
| Model | `buildStageSetlistModel(sets, {includeCues})` | `buildArrangementGuideModel(sets, {roleFilter})` |
| Renderer | `generateStageSetlistPDF(model, ctx)` | `generateArrangementGuidePDF(entries, ctx)` |
| Content | `#`, title, artist, key, BPM, style; `*` marks a song with a guide entry; one ≤40-char cue line in Advance view | 3-column grid `[Song # & Title] \| [Key/BPM/Style] \| [Arrangement & Harmonic Directives]`, grouped by set |
| Arrangement prose | **never** | all of it |
| Filename | `setlist-<band>-<date>.pdf` | `arrangement-guide-<band>-<date>.pdf` |

`kind` is `'stage' | 'guide' | 'package'` (`PDF_DOC_KINDS`). The Setlist view exposes
all three as buttons (`data-testid="export-stage" / "export-guide" / "export-package"`);
`PdfSettingsModal` carries the same choice as a radio group (`data-testid="pdf-doc-kind"`)
plus an optional **Venue / Event** line (`pdfSettings.eventLabel`) printed in both headers.
`arrangementSongCount` (memo in `App`) drives the guide button's count + enablement.

**`'package'` — two paths (§9ah, §9ai).** When `pdfSettings.combinePackage` is **off**,
`exportPDF` builds each doc into a `jobs[]` array and dispatches the `.save()` calls on separate
ticks — the first synchronously (so iOS keeps the download on the user gesture), the rest via
`setTimeout(i * 700)`. Firing both saves in one tick makes browsers (iOS Safari especially) drop
all but the last, which is why "Package" once produced only the guide. When `combinePackage` is
**on** (default on iOS/iPadOS, user-toggleable in `PdfSettingsModal`), the two documents are
concatenated into **one** PDF (`setlist-package-<band>-<date>.pdf`) so the export is a single
download — the fully reliable path where multi-download suppression bites. The concatenation
seam is `pdfBaseLayout`: pass `ctx.doc` and the renderer `addPage`s onto that existing doc
instead of `new jsPDF()`, so `generateStageSetlistPDF` then `generateArrangementGuidePDF({...ctx,
doc})` draw into one instance. Keep both paths if you touch the dispatcher.

**Note style (§9aq).** `pdfSettings.guideNoteStyle` — `organized` (default) | `condensed` | `raw` —
picks how column C lays each note out, via the pure `guideNoteRuns(text, style)` (headings bold,
items with a drawn square bullet + hanging indent, footnotes small/muted). Runs are wrapped with
the font they're drawn in, so `measureBlocks` stays exact. Column A wraps title/artist to
`COL_A − 2·PAD − 28` (the badge offset).

**Layout rules the guide must keep.** No full-bleed watermark — a background wash under
dense chord prose is what made the combined export unreadable; the logo is a 30pt mark in
the header band instead. Rows are measured (`measureBlocks`) before they are drawn, so a
song is never split across a page and a continuation page repeats its set band. Zebra
striping is a flat tint, never a graphic.

### `sanitizeNotation(text)` — the notation sanitizer

Every string entering either document goes through it. Two phases:

1. **Repair.** jsPDF's built-in fonts are WinAnsi/Latin-1: handed a codepoint above
   U+00FF they emit the two raw bytes. That is the exact corruption in the reference
   exports — U+2160 (Ⅰ) came out as ``!` ``, U+2164 (Ⅴ) as `!d`, U+266D (♭) as `&m`,
   U+266F (♯) as `&o`; a second fallback mode drew one glyph at a time and interleaved
   NULs, producing the letter-spaced `S  o    s  l  o  w` rows. `repairNotationMojibake`
   undoes the byte pairs (the `&` pass runs **before** the `!` pass so `&o!` `9` resolves),
   `repairRomanChain` recovers a partially damaged progression (`!e7-a7-1d7` → `VI7-II7-V7`),
   and the NUL collapse undoes the per-glyph mode.
2. **Normalise.** Roman-numeral codepoints (U+2160–U+217F) → ASCII, accidentals
   (♭ ♯ ♮ 𝄪 𝄫 Δ ∅ °) → `b # (nat) x bb maj o/ dim`, superscript extensions → digits,
   then `pdfSafeText` for the Latin-1 net and whitespace hygiene. Idempotent.

Guards keep prose safe: the marker may not be glued to a word character (`R&B`, `Yeah!ok`)
and `!` may not be followed by a lowercase letter.

`arrRowText` closes the same loop on **import**: when a row's items carry measured widths
it re-joins them by horizontal gap (`ARR_WORD_GAP_PT` = 2.6), so a per-glyph row comes back
as words instead of `S o s l o w`. Rows without widths keep the old single-space join.

### Sectioned note schema

`ARR_SECTIONS = ['intro_cue', 'form_harmony', 'transition_outro', 'general_notes']`
sit **alongside** the six `ARR_ROLES` in the same arrangement object (`ARR_FIELDS` is the
union). Roles answer "who"; sections answer "where in the song". `parseArrangement` /
`serializeArrangement` / `hasArrangementData` / `normalizeArrObj` /
`arrApplyNoteToArrangement` all operate over `ARR_FIELDS`; a lone free-text note still
serialises as a plain string, so legacy libraries are byte-identical.

`deriveArrangementSections(arrangement)` gives every legacy note a sectioned view:
explicit section fields always win; otherwise each role line is **repaired first** and
then classified by `classifyArrLine` (a leading `[tag]` is authoritative, then harmony,
then outro, then intro, else general). When the sections are derived, the guide suppresses
the roles block (`derivedFromRoles`) — they would print the same text twice. Both song
forms render the shared `<ArrSectionFields>` component; do not re-hardcode the field list.

### Round-trip

Guide PDFs still carry the lossless `[[SLARR:…]]` block, so re-import is exact —
including characters the visible text transliterates. `pdfParseArrangementNotes` resolves
embedded → legacy footnote layout (`pdfParseArrangementNotesVisible`) → guide grid
(`pdfParseArrangementGuideVisible`, which recovers column origins from the header strip
rather than assuming them).

### Verification for this area

`npm test` (`test/pdf-export-split.test.js` drives the renderers through a recording stub
jsPDF, so the suite stays dependency-free), plus the scratchpad recipe from §2 for a real
jsPDF → pdf.js round-trip and the Playwright drive.
