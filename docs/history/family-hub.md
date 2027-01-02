# The app family, two addresses, Road Map

> Moved word for word out of `CLAUDE.md` on 2027-01-02. It records what was true when each section was written;
> where it differs from `CLAUDE.md` or the code, those win. File paths are from the top of the repo.

## 9bk. Change log — 2026-12 BandLeaderHQ becomes the family hub (Phase 0 + 1)

Owner decision (2026-12-21): **BandLeaderHQ is the central hub** of the Chord Sheet Maker family
(Tab-Translator-Pro → recognize, chord-sheet-maker → write, chord-sheet-maker-pro → finish). All four
apps are served from `quantumq1981.github.io`, so they share `localStorage`/IndexedDB; the family's
same-origin hand-off channels are specified in **`chord-sheet-maker/docs/HANDOFF-CONTRACT.md`**.
Plan: BandLeaderHQ owns the *song* (identity, band, setlists, gigs); the other apps own *artifacts*
(charts, tabs, recognitions) and keep working without the hub. Phases: 0 typed contract, 1 hub → apps
(this PR), 2 apps → hub (`blhq:inbox:v1`, `?import=hub`, shared IDB inbox for big files), 3 setlist push
to Pro / CSM, 4 move this app's library off `localStorage`, 5 one family backup.

- **Vendored contract `vendor/family-contract.js`** (`window.FamilyContract`): a GENERATED, sha-stamped
  plain-JS copy of chord-sheet-maker `src/family/familyContract.ts` (channels, envelope types, readers
  that never throw, builders with the size budget, `HubRef`, `csmpnHeader`). **Never edit it here**:
  change the TS there, run `node scripts/build-family-contract.mjs`, copy the file and
  `src/family/fixtures/*.json` → `test/fixtures/family-contract/`. `scripts/build.js` inlines it
  **verbatim** (`PLAIN_COMPANIONS`, part of the source hash) before the app script; `index.src.html`
  loads it with a plain `<script src>`. `test/family-contract.test.js` re-hashes its body against its
  stamp, runs the golden fixtures and checks `index.html` carries it byte-for-byte.
- **Pure hub → apps core** (module scope, after `isRenderableChart`; whitelisted in
  `test/extract-algorithm.js`, which now passes the vendored contract into the sandbox):
  `hubOpenTargets(att)` (ChordPro → Pro; MusicXML text → Pro / Edit / Decode; `.mxl` and Guitar Pro →
  Edit / Decode; Power Tab → Decode; MIDI → Edit; PDF → Decode tab / Scan page; image → Scan; ABC and
  audio → none), `hubRefFor(bandId, songId)`, `hubStartChartCsmpn(song)` (a CSMPN header from the
  song's details + `- Chart`; metadata can't inject lines) and `buildHubHandoff(target, song, att,
  payload, opts)` → `{ ok, key, url, json }` | `{ ok:false, reason }`. `test/hub-open.test.js`.
- **Glue `OpenInApps`** (near `AttachmentRow`): reads the bytes from `attStore`, writes the envelope,
  navigates. Every envelope carries `hub: { app:'bandleaderhq', bandId, songId }` (no `returnTo` until
  the hub's inbox exists). **New tab** in a browser tab (keeps an unsaved song form; the tab is opened
  synchronously because iOS blocks `window.open` after an await); **same tab** in an installed
  home-screen app (`isStandaloneApp()` — standalone storage is not shared with Safari tabs). A browser
  tab whose pop-up was blocked shows "Allow pop-ups…" and does **not** fall back to leaving the page
  (Codex P2 on #182: that would drop an unsaved song form). The
  editor's hand-offs are hidden when standalone (leaving would drop the unsaved form); the Advance
  view's are always there.
- **UI:** a `↗` toggle on each attachment row that a family app can take (song editor and Advance view
  "Charts"), opening a row of "Open in Chord Sheet Maker Pro ↗" / "Edit in Chord Sheet Maker ↗" / "Read
  the chords in Tab Translator Pro ↗" buttons; "Start a chart in Chord Sheet Maker Pro ↗" under a titled
  song's attachments. `SongEditFields` takes `songId` (the edit form carries no id).
- `sw.js` `SHELL_VERSION` → `2026-12-21.1`.
- **Decided (§9bm, `DEPLOY.md` §2):** giving `bandleaderhq.com` to this repo alone would put it on
  a different origin and break every hand-off; it goes on the separate `bandmaverickpro.com`
  repo, which serves all four apps (§9bq; the user-site idea was wrong). The shared ~5 MB
  `localStorage` quota (this app's library + other apps' envelopes) is Phase 2/4 work.

Verification: `npm test` 357/357 (+15: `family-contract`, `hub-open`); `npm run build` clean; headless
Playwright drive of the built app (ui-audit harness) 17/17 + a blocked-pop-up drive 4/4 (stays on the page,
shows the error, writes nothing) — attach a `.cho` + `.gp5` in the song editor,
↗ → Open in Pro opens `/chord-sheet-maker-pro/?import=handoff` in a new tab with the ChordPro text and
the hub ref in `csm:handoff:v1`, the editor stays open, Start a chart writes a CSMPN header, GP offers
Edit + Decode only and writes the bytes to `csm:edit:v1`, Save → Advance view ↗ → Open in Pro works;
0 page errors. Not checked: the receivers on the deployed site (needs the shared origin) and a real
iPhone/iPad (popup + standalone behaviour).

---

## 9bm. Change log — 2026-12 storage, one path to the setlists, the domain guide

- **History store gone.** Every Generate wrote up to 50 whole setlists per band to
  `setlist_band_history_v3_<band>` and nothing read them (~0.5 M characters at 40 songs, ~1.5 M in whole-library
  mode, of the ~5 M all family apps share). It is no longer written; `clearRetiredStores` removes what is there on
  load; backups leave it out and old backups restore without it. **Never reuse a name in `RETIRED_STORE_RE`.**
- **`mapSetlistSongs(setlists, fn)` is the one way a song change reaches the generated setlists** (`updateSong`,
  `attachChartsToSongs`): it keeps the array's readouts and returns the same array when nothing changed. Match Charts
  used to update the library only, so Stage Mode missed new charts until the next Generate.
- **Domain:** a custom domain on this repo alone would cut every hand-off (`DEPLOY.md` §2): it goes on a
  `quantumq1981.github.io` repo that serves all four apps. `404.html` goes to the app's own path (it went to `/`, a 404).
- Dead code: `gmailThreadHasReply` (its tests now ask `gmailClassifyThread(...).replied`), `SET_LENGTH_MODES`, the
  replace-mode state, unused counters, 6 CSS classes. `midiControlChange` is unused too but has a test; left.
- Tests: `test/retired-stores.test.js`.
- **Stage Mode's top bar on phones.** With a chart open the title had no room at all and ✕ Exit was off the screen (at 390 px with an image, PDF
  or chord sheet), with no Escape key to leave by. Under 700 px the title and key now have the first line and the buttons the second.
  `tools/ui-audit/stage-bar.js` (`npm run stage-bar`) opens real charts at 320, 390, 430 and 820 px and fails if any button is unreachable.

---

## 9bn. Change log — 2026-12 charts come back from the other apps (hub Phase 2, receiver)

"Save to Band Maverick Pro" in Chord Sheet Maker Pro, Chord Sheet Maker or Tab Translator Pro puts an item in the shared inbox
(IndexedDB `family-inbox`); this app reads it and asks **"Add this chart?"**. The transport is `vendor/family-inbox.js`
(`window.FamilyInbox`), generated in chord-sheet-maker with `family-contract.js` 1.1.0; never edit either here (§9bk).
- **Pure core** (after `buildHubHandoff`; `test/hub-inbox.test.js`): `planHubInbox` (song it was opened from → title + artist, other
  bands too → a guess → none), `hubInboxFiles`, `hubSongChange`, `hubWritePlan`, `applyHubChange`, `hubNewSong`, `latestHubItems`.
- **UI:** `useHubInbox` + `HubInboxSheet`. The sheet opens when an app has just saved (another tab, or `?import=hub`); at any other
  start there is only the "chart is waiting" line. Never over Stage Mode. `Later` keeps it, `Don't add` asks first.
- **Rules.** The files are stored first, all or none (`attStore.saveAll`, which throws instead of falling back to memory and returns a
  function that puts the old versions back), then the song, which is read back whole because `LS.set` says nothing when there is no room;
  the inbox copy goes last, so a full device loses nothing. Blank key / tempo are filled; different ones are shown, never applied.
- **Saving again replaces that app's earlier copy** (`attachment.from = { app, name }`) under the **same attachment id**, so its
  kind, page marks, ink and saved gigs follow it; `rev` goes up so open viewers reload. A file of yours with that name, or a
  copy with ink, defaults to Keep both.
- **A song in another band is changed in that band's own store, without switching**: switching clears the setlist on screen.
- **Open edit forms take the chart too** (`announceAddedCharts` / `useAddedCharts`; Match Charts uses it as well). Saving a form writes
  its own copy of the song back, so before this a chart added while the form was open was lost. `SongEditModal` closes on
  Escape through `useDialogEscape` now, so Escape on a dialog above it no longer drops the edit.
- **`.csmpn`** is a chart format: opens back in Pro, never shown in Stage Mode (its PDF is).
- **Loading a saved gig shows the charts its songs have now** (`setlistsWithLibraryCharts`): a gig keeps copies of its songs, so a chart
  added later was missing from the music stand.
- `tools/ui-audit/hub-inbox.js` (`npm run hub-inbox`): 28 checks per width, 390 / 820 / 1366. No app sends yet; the senders come next.
- **All four apps together:** `tools/ui-audit/hub-e2e.js` serves this repo and the other apps' built sites under one address and drives song →
  app → Save → sheet → Stage Mode for each (15 checks at 390, 820 and 1366 px, all passing). Run it before changing the contract, the
  inbox or any sender.

## 9bq. Change log — two addresses: bandmaverickpro.com and GitHub's own (2026-12-29)

The family gets its own site from the `bandmaverickpro.com` repo (a home page + `/app/` Band Maverick Pro, `/tabs/` Tab Translator Pro,
`/write/` Chord Sheet Maker, `/charts/` Chord Sheet Maker Pro). The github.io addresses keep working. One build runs at both: contract 1.2.0
`FamilyContract.channelUrl(channel, location.origin)` picks the path from the host. **Never write another app's path by hand**, and never
give an app's repo its own domain or `CNAME`. Browser storage is separate per address.
`DEPLOY.md` §2 replaces the earlier "user site" advice: a domain on `quantumq1981.github.io` turns the old addresses into redirects, which
strands every song saved in a browser there.

## 9br. Change log — 2026-12 "Move my songs" (`move.html`, `move.js`)

Browser storage belongs to one address, so work saved at the github.io address doesn't appear on bandmaverickpro.com by itself. One page does
both halves: at the old address it sends, at `/app/move.html` it receives (`sides(location)`), over `postMessage` between the two windows.
- **Everything from all four apps**: localStorage by app (`STORES`), four IndexedDB databases (`DATABASES`), Tab Translator's private files (sent as its
  IndexedDB fallback, which it also reads). **An app that adds a store or bumps a database version must update these lists.**
- **Not moved:** hand-offs, crash marks, running splits, the retired history, and the Claude key (`csm:ai:v1`).
- **The old address is only read. The new one changes only once everything has arrived:** records wait in the `band-maverick-move` database; then
  new ones are added, identical ones skipped, and the few that differ replaced in one transaction per database. localStorage goes in last, all or
  nothing, only for the apps that are arriving. Any failure undoes all of it. **No journal is replayed later** (Codex P1 on #189): a page closed
  half-way leaves at most extra records, and the user's later edits are never rolled back. Whatever would be replaced is named, by app, first.
- Each side accepts one exact origin AND one exact window, never sends to `"*"`, and shows the other page's text as text, never as HTML.
- From a Home Screen icon it explains Backup and Restore instead: those have storage of their own.
- The old address links to it from a notice (§9bt).
- Tests: `test/move.test.js`; `tools/ui-audit/move-e2e.js [--site <folder>]` drives the whole trip between both host names and opens the four real apps
  afterwards. Both address checks need Playwright's full Chromium (`channel: 'chromium'`): the slim headless one ignores the trust flag.

---

## 9bt. Change log — 2026-12 the old address offers the move

`MoveNotice` (under the header; pure rule `moveNoticeDue`): only on `quantumq1981.github.io`, only once `https://bandmaverickpro.com/versions.json`
answers, and only while no setlist is generated (they live in memory, the link leaves the page). "Later" hides it for a week in
`bandmaverick_move_later`, deliberately not a `setlist_` key. Tests: `test/move.test.js`, part 4 of `tools/ui-audit/move-e2e.js`.

## 9bv. Change log — 2026-12-31 arrangement notes + Road Map, one song in two halves

Spec: chord-sheet-maker `docs/HANDOFF-CONTRACT.md` → "Live stores". The other half: chord-sheet-maker-pro `docs/ROAD-MAP.md`.
- **One writer per store, both read live.** This app writes the notes (`song.arrangement`); Chord Sheet Maker Pro's Road Map writes the form and its versions
  for a gig (`csmp_forms_v1`). They are put together when drawn (`buildSongRoad`, pure). **Never copy a form into a song, never write that store here**
  (a test fails on it). `vendor/band-notes.js` decides which section an idea belongs to; it is generated in chord-sheet-maker: fix a wrong reading there.
- **Advance view** (`SongArrangement`): notes on the song's sections in played order when its form is known (its Road Map, else the notes spell it out), "By
  topic" shows them as written. What can't be placed is under "Whole song"; nothing is dropped. The role filter applies to both.
- **Amber lines** say what disagrees: tempo, key, straight / swing, and a segue whose song isn't next in the set. Nothing is changed for the user.
- **Road Map ↗** sends the song's place in the set and its chart, if it has one that can be read (`buildRoadMapHandoff`); a chart too big is left behind.
- **Which version:** `song.roadVersion` on the set-list copy (`'master'` = the band's own form), else the version named after the gig. `gigLabel` = the
  Venue / Event line of the PDF settings, else the gig profile the set lists were loaded from or saved to.
- **Length:** offered only when every bar count is certain. The band's own form sets the library song; a gig's version sets this set list only
  (`song.roadMinutes`, which `updateSong` leaves alone).
- Stage Mode's cue card shows the form, and with "full notes" the notes on it. The guide PDF prints a ROAD MAP line **first** in a song's block: the visible
  re-import starts at the first label it knows, so the line is never read back as a note.
- `openFamilyApp` is the one way to open a family app (tab opened inside the tap, §9bk). `move.js` carries Road Map's recordings (`csmp-media`) too.
- Limits: apps on an iPhone's Home Screen have separate storage, so the halves only meet in the browser. A saved gig keeps its own copy of the notes, while Road
  Map reads the library's. Not checked on a real iPhone or iPad.
- Tests: `test/song-road.test.js`; `tools/ui-audit/road-e2e.js --pro <built site>` runs both real apps at 390 / 820 / 1366 px.
