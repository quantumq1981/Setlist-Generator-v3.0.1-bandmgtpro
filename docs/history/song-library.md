# The built-in song list and the workshop playlist

> Moved word for word out of `CLAUDE.md` on 2027-01-02. It records what was true when each section was written;
> where it differs from `CLAUDE.md` or the code, those win. File paths are from the top of the repo.

## 9z. Change log — 2026-09 genericize the Zemba seed data + opt-in demo band (PR 4)

Productization pass: a stranger's fresh install is now identity-neutral, while the owner's
real Chris Zemba / Zemba Music profile is preserved verbatim as an opt-in demo. This is the
last phase of the BandLeaderHQ public roadmap. **No `localStorage` key changed** and the
owner's already-saved data is untouched (it lives in `setlist_epk_settings_v3`, not in the
defaults; genericizing the defaults only changes what a *never-saved* field falls back to).

- **Neutral defaults.** `EPK_SETTINGS_DEFAULT` is now all-blank (every branding/bio/contact
  field `''`), and `EMAIL_TEMPLATES_DEFAULT` was rewritten identity-neutral — the six
  templates drive off `{{band_name}}` (the active band) + a **new `{{location}}` token**
  (added to `fillTemplate`'s repl map, sourced from `epkSettings.location`) instead of the
  hardcoded "Chris Zemba" / "Las Vegas, NV" signatures. A signature `{{location}}` line that
  resolves empty is swallowed by `fillTemplate`'s existing blank-line hygiene, so a
  half-filled EPK never ships a dangling separator.
- **Blanked URL constants.** `EPK_LIVE_URL` / `EPK_SITE_URL` / `EPK_SYNC_URL` are `''` and
  `EPK_LEGACY_URLS` is `[]` in the public build. The "EPK is live" block and the `🔄 Sync
  from EPK` button already gate on a hosted URL, so they self-hide for strangers. The sync
  fetch now reads a **new blank-default `syncUrl` EPK field** (with a user-settable input in
  EPK & Templates) rather than the module constant, and the button additionally gates on it.
- **The owner's profile preserved as `DEMO_EPK_PROFILE` + `EMAIL_TEMPLATES_DEMO`** (the exact
  prior Zemba content, including the real hosted-EPK URL + sync manifest so "EPK is live" +
  Sync light up again after loading it).
- **Opt-in "Load demo band".** A `DEMO_LIBRARY_CSV` (the neutral classic-rock sample, now
  shared with the "Get a sample CSV" download) + `loadDemoBand()` seed an 11-song library
  through the **same tested `importCSVRobust` path** (via a synthetic file-input event) and
  load the demo press kit via `saveEpkSettings`. Surfaced as a "Load a demo band →" link on
  the first-run onboarding card; guarded with a confirm so it never silently overwrites a
  press kit the user already started.
- **Source hygiene:** the members-field hint and the three "Zemba-style PDF" code comments
  were de-branded ("BandHelper-style"). The historical CLAUDE.md changelog, `LICENSE`, and
  `drafts/` keep their references (they are records, not runtime).

Verification: `npm test` → 149/149 (the template/EPK constants aren't lifted by
`extract-algorithm.js`, and no algorithm logic was touched); Babel compile clean; headless
Playwright drive — fresh install shows no "Zemba" on the home view or in a compose draft (the
draft reads "…on behalf of Default Band…"), the fresh EPK tagline/bio are blank; "Load a demo
band" seeds 11 songs and the demo press kit (tagline + bio verified via the live field values
+ persisted in `localStorage`), all surviving a reload; a pre-seeded custom EPK
(`MY CUSTOM TAGLINE`) survives load with no Zemba injected — proving the owner's data is
untouched; 0 JS page errors.

---

## 9ay. Change log — 2026-11 built-in default master library

Owner request: merge the two working song lists into one de-duplicated library and ship it
as the app's default, so testing never starts with a re-upload. Future rehearsal notes
arrive as new work orders and are added to this list in place.

- **Sources** (parsed with the app's own `pdfParseBandHelperSets` +
  `pdfParseArrangementNotes`, so the merge sees exactly what an import would):
  1. *Zemba Master List (QR code, Arrangement Notes)*: the Tropicana Laughlin Oct 30–31
     stage sheet plus the Master Arrangement Guide. 61 songs and 15 notes, read losslessly
     from the embedded `[[SLARR]]` block. **Newest source**: its key/BPM/style and notes
     win on every overlap (e.g. I Know a Little 212 → 106 BPM, One Way Out 212 → 118).
  2. *Zemba Master List July 2026*: the 114-song stage sheet. 58 rows duplicate (1); 56 are
     appended. Its truncated `…` titles/styles were resolved by prefix (styles only to a
     unique `ENERGY_MAP` key).
  Result: **117 songs**, 15 with notes. Medleys stay separate from their single-song
  versions (both sources list both). Artist spellings normalised (Black Crowes → The Black
  Crowes, CCR → Creedence Clearwater Revival, …), titles stored in Title Case (every
  renderer uppercases at draw time). Six rows had no artist in the July sheet: three got the
  obvious one (Kool & the Gang, Garth Brooks, Luke Bryan); the owner confirmed the rest
  (Street Corner Symphony → Matchbox Twenty, Sunday Morning → Maroon 5, Second Guessing →
  Jonny Lang). Neither PDF has durations, so every song is
  `DEFAULT_SONG_MINUTES` (4), the figure both exports' totals were computed from. Notes are
  stored as authored; only the one with encoding damage (*Slow Blues for Z from the 5*,
  NUL-interleaved per-glyph mojibake) went through `sanitizeNotation`.
- **Data + pure helpers** (module scope after `DEMO_LIBRARY_CSV`; whitelisted in
  `extract-algorithm.js`): `MASTER_LIBRARY` (one entry per song,
  `{title, artist, key, bpm, style, arrangement?: {<ARR_FIELDS>}}`), `masterTitleKey`
  (case/punctuation-blind, `Runnin'` = `Running`, words kept so a medley never matches its
  single), `buildMasterLibrarySongs(idFn)` → full song objects (arrangement via
  `serializeArrangement`), `mergeMasterLibrary(existing, idFn)` → `{songs, added, updated}`,
  which appends missing songs and fills **only empty** artist/key/BPM/style and note fields
  (`mergeArrangementFillEmpty`). Never overwrites, never mutates the input, idempotent.
- **Fresh-install seed.** The first-run `Default Band` carries `seedMasterLibrary: true`;
  the LOAD ACTIVE BAND DATA effect seeds `buildMasterLibrarySongs(genId)` when that band's
  song store is `null` (never written). The save effect then writes it, so it never
  re-seeds; deleting every song leaves `[]` and stays empty. Bands made later start empty.
  No `localStorage` key added or renamed. This makes a fresh install show the owner's
  repertoire. That reverses §9z's "identity-neutral" default **for the song library only**
  (EPK/templates stay neutral); revisit if the public build needs a neutral library again.
- **Existing installs**: a `📥 Master List` button in the Song Library toolbar
  (`data-testid="load-master-btn"`) runs `mergeMasterLibrary` on the active band and toasts
  the added/filled counts ("already loaded" when there is nothing to do).
- **Importer fix found on the way:** the app's stage sheet marks a song that has a guide
  entry with `*`, and `pdfParseBandHelperSets` kept it in the title (`* CISSY STRUT`,
  `WHAT YOU WON'T DO FOR LOVE*`), which broke title matching on re-import. Leading/trailing
  `*` runs are now stripped from every parsed title.

**Adding notes from a later work order:** edit the matching `MASTER_LIBRARY` entry's
`arrangement` (fields are `ARR_FIELDS`: the six roles + four sections). Add an entry for a
new song. Fresh installs get it automatically; existing installs get missing songs and
empty fields through 📥 Master List (it does not overwrite a note the user already has).
Update the counts in `test/master-library.test.js`. Run new notes through
`dedupeArrangement` before pasting them in (§9ba).

Verification: `npm test` → 295/295 (+7 in `test/master-library.test.js`: 117 unique titles
with valid styles/keys/BPM and no `*`/`…`/NUL damage; 15 notes on real fields incl. the
repaired Slow Blues text and newest-wins BPM; key normalisation incl. `ain't` ≠ dropped-g;
build; empty/curated/idempotent merge; the `*` strip on real row geometry from the owner's
export, which **fails on the previous parser**). Babel compile clean (index.html + 3
companions). Headless Playwright drive of the real app → 14/14, 0 page errors: fresh
install seeds 117 songs (15 with notes) and survives a reload without duplicating; Generate
builds sets and the guide button counts the noted songs; 📥 Master List is a no-op on a
seeded library; an existing 2-song install is not auto-seeded, and the button merges to
118 while keeping the user's key/note and filling the blank BPM + empty note fields.

---

## 9az. Change log — 2026-11 band-wide workshop playlist (link + QR)

Owner request: hired musicians use a "workshop" playlist (Linktree) of reference audio and
interactive charts that back up the arrangement notes. Show it with each song's details
alongside the chart uploads. Not every song is on it, so it is **one link per band**, not
per song.

- **Data:** `settings.workshopPlaylistUrl` (per band, persisted with the band settings; no
  new `localStorage` key). Absent/`null` → the built-in `WORKSHOP_PLAYLIST_DEFAULT_URL`
  (`https://tr.ee/zhH1AI`, the owner's unlisted YouTube "Workshed" playlist); `''` → turned
  off; any other value → that link.
- **QR:** `assets/workshop-playlist-qr.png` (2 KB, dark-on-white, generated for that URL with
  the `qrcode` npm package, error correction M, 3-module margin; verified by decoding it back).
  It encodes exactly the default URL, so it is shown **only** while the band uses that link. A
  custom link shows as text only, never under the wrong QR. The owner sent two QR images: the
  white one is this playlist; the black one (`tr.ee/vFPR90hvp169`) opens the owner's Charlie
  Parker Songbook Trainer site and is not used. Both were checked by following the link.
- **Pure helpers** (module scope before `BLANK_VENUE`; whitelisted + tested in
  `test/workshop-playlist.test.js`): `normalizePlaylistUrl` (https for bare links, rejects
  non-http(s) such as `javascript:`) and `workshopPlaylistFor(settings)` → `{url, qr}` or
  `null`.
- **UI:** `WorkshopPlaylistContext` (provided by App; a context so no prop threading) feeds
  `WorkshopPlaylistCard` (labelled "Workshed playlist"): QR + "Open playlist ↗" + Change link / Turn off / Reset to default.
  It sits under "Charts & lead sheets" in the add-song form and in `SongEditFields` (the
  library inline editor and the in-setlist ✎ editor). The Advance view shows a read-only copy
  above the setlist.
- **Arrangement Guide PDF:** page 1 gets a "WORKSHED PLAYLIST (YOUTUBE)" strip under the header with
  the QR (when the band uses the built-in link) and the link, both clickable. App preloads the
  QR as a data URL on mount, so the export stays synchronous on the tap (the iOS gesture
  rule, §9ah). The stage sheet is unchanged.

Verification: `npm test` → 300/300 (+5: URL normalisation, default/custom/off resolution,
and the guide strip with QR, without QR, and turned off via the stub jsPDF). Babel compile
clean. Headless drive of the real app: the card and QR load in the add form, the library edit
form and the ✎ editor; the Advance banner is read-only; the exported guide carries the strip,
the link and an embedded image (page 1 reviewed visually); a custom link hides the QR,
persists to band settings and survives a reload; Turn off removes it; 0 page errors.

---

## 9bb. Change log — 2026-11 Tropicana Oct 30–31 work order → master list

Owner request: review the Tropicana Laughlin Oct 30–31 export (stage sheet + Master
Arrangement Guide, generated 10/27, re-saved on iOS 10/29) and fold into `MASTER_LIBRARY`
any rehearsal notes for songs that lack them and any songs not yet on the list. Data-only.

- **Review.** Notes were read losslessly from the embedded `[[SLARR]]` block (58/58 chunks,
  15 notes); the 61 songs from the stage grid. The iOS re-save added only one stray Pencil
  stroke (a Stamp annotation on page 6, no text). Result of the diff against the §9ba list:
  - **Songs:** all 61 are already on the master list (`AINT TO PROUD -MY GIRL` = the
    *Ain't Too Proud to Beg / My Girl* medley). Nothing added.
  - **Metadata:** 3 differences, all the owner's later edits recorded in §9ba (Tightrope Bb,
    Rack 'Em Up 119, Superstition Em / up-tempo funk). The master keeps them.
  - **Notes:** 12 of 15 were already in the master, identical or as the concise rewrite. Cissy
    Strut and Shaky Ground carry only the generator's auto `[OPENER]` tag, so they stay
    note-free (§9ba policy).
- **Added: Hard to Handle / Hush** (the one song with real notes and none in the master).
  The wording is as authored, except: the clipped first line (`Handle" / "Hush" Medley`) is repaired, and
  item 6 ("Closer: Extended vamp; end on a visual cue.") is dropped. Item 6 is the generator's
  `[CLOSER]` tag reworded, and it contradicts item 5's 3-tag ending. Stored in **explicit sections**
  (`form_harmony`: heading + items 1–3; `transition_outro`: item 4 + the "Vocals alone on"
  cue + item 5). In a whole-band (`global`) field, the guide's line classifier re-split it and
  parted item 4 from its vocal cue. The source PDF shows that same scramble.
- **Filled: Black Cat Bone** `guitar2` → "Cold Guitar open band comes in on the IV (F7)". This adds the F7
  the export named, and fixes `|V` → `IV` (F7 is the IV in C, matching the entry's intro cue).
  Existing installs: 📥 Master List fills only *empty* fields, so it adds Hush to a song
  with no notes but never rewrites a Black Cat Bone note the user already has.
- Result: **118 songs, 24 with notes.**

Verification: `npm test` → 313/313 (master-library test updated to 24 notes, plus one test for
this work order: Hush in sections + repaired heading + no closer/opener tag + dedupe-stable, the
Black Cat Bone F7, the opener-tag-only songs still note-free, the owner's later edits kept).
Babel compile clean (index.html + 3 companions). Headless Playwright drive of the real app
(vendored npm libs) → 12/12, 0 page errors: fresh install seeds 118 songs / 24 with notes;
the whole-library guide export prints the Hush entry once, items 1→5 in order; an
existing 2-song install is not auto-seeded, and 📥 Master List fills Hush and keeps the user's own
Black Cat Bone note.

---

## 9bc. Change log — 2026-11 master list check (75-song live-library print)

Owner request: check a 75-song "ZembaMusic Co Master Song List" (printed from the live
library on iOS, 2026-11-17) against `MASTER_LIBRARY` and add whatever is missing. Data-only.

- **Added 4 songs** (key/BPM/style as printed): Boys Are Back in Town (Thin Lizzy, A, 81,
  straight-ahead rock), No Woman No Cry (Bob Marley, C, 78, reggae), I'll Be Around (The
  Spinners, E, 101, soul ballad), The Joker (Steve Miller Band, F, 83, rock). Titles follow the
  library's spelling so `masterTitleKey` matches them on 📥 Master List. Result: **122 songs,
  24 with notes** (no new notes — every song in the print with real notes already has them).
- **Not added (already present under another spelling):** `AINT TO PROUD -MY GIRL` = the
  *Ain't Too Proud to Beg / My Girl* medley; `LEMON SONG` = *The Lemon Song*. Both spellings
  produce a different `masterTitleKey`, so 📥 Master List on a library holding the print's
  spelling adds the master's spelling as a second song. Left as-is pending the owner's choice.
- **Metadata differences left alone** (the master was not changed): Superstition, Tightrope and
  Rack 'Em Up print with their pre-§9ba values (E/funk, E, 112). The master keeps the owner's
  later edits. Rows 62–75 print different BPM/style than the July-sheet values in the master:
  Hoochie Coochie Man, Dixie Chicken, Plush, Mustang Sally, Deal, Hey Joe, Honky Tonk Women,
  The Sky Is Crying, and Hey Hey What Can I Do.

Verification: `npm test` → 313/313 (master-library counts 118 → 122); Babel compile clean.

---
