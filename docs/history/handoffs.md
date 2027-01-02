# Session handoffs

> Moved word for word out of `CLAUDE.md` on 2027-01-02. It records what was true when each section was written;
> where it differs from `CLAUDE.md` or the code, those win. File paths are from the top of the repo.

# CLAUDE.md — Setlist Generator Pro

Authoritative engineering guide for this repository. Supersedes `docs/archive/Agent.MD` (kept
for historical handoff notes). Read this first.

Last updated: 2026-12-31 (**one energy per genre, the arc fitted to the songs, tempos and genres of the built-in list checked** — §9bw). Before that: 2026-12-31 (**arrangement notes + Road Map, one song in two halves** — §9bv). Before that: 2026-12-30 (**the app is orange, the family's Stage look** — §9bu). Before that: 2026-12-29 (**session handoff** — §0). Before that: 2026-12-29 (**"Move my songs" between the two addresses** — §9br). Before that: 2026-12-29 (**the family's own address, bandmaverickpro.com** — §9bq). Before that: 2026-12-29 (**public introduction `about.html`** — §9bp). Before that: 2026-12-28 (**charts come back from the other apps** — §9bn). Before that: 2026-12-28 (**unread history store removed, charts reach generated setlists, domain guide corrected** — §9bm). Before that: 2026-12-28 (**the app is now Band Maverick Pro: logo, name, icon, link card** — §9bo). Before that: 2026-12-28 (**a release clears only this app's own offline caches** — §9bl). Before that: 2026-12-21 (**BandLeaderHQ is the hub of the Chord Sheet Maker family** — §9bk: vendored `vendor/family-contract.js` + "Open in" hand-offs to Pro / Chord Sheet Maker / Tab Translator Pro; plan in §9bk). Before that: 2026-11-30 (redesign Phases A–D — §9be–§9bg, `docs/redesign/`; JSX precompiled — §9bh, so **edit `index.src.html` and run `npm run build`**; every audit §12 item is closed; audit-tool server hardened — §9bi; session handoff in §9bi; CI runs tests + build check on every PR — §9bj).

## 0. Handoff, 2026-12-29 (read this, then grep; don't re-derive)

**Done (no app code changed):**
- Merged three arrangement-note PDF exports (9/11, 12/1, 12/8) into one 27-song guide, newest
  wins; 22 songs carry notes. The owner has it as `Zemba Master Arrangement Guide.pdf`
  (from the chat; not committed, this repo is public).
- That PDF is importable. Checked with pdf.js 3.11.174 and the app's own `pdfExtractRows`,
  `pdfParseArrangementNotes`, `bestNoteForSong`: 22/22 decode exactly, each matches one
  `MASTER_LIBRARY` song by title.
- **Then run on the live app** (bandmaverickpro.com, a fresh library, Chromium): 122 songs stay 122, 21 get new or better worded
  notes, key and tempo untouched, no errors. Ain't No Sunshine and Use Me had no notes before; Rack 'Em Up gains marks C and D.
- To import: **Gig Profiles → 📋 Import Arrangement Notes**. Updates notes only (no key, BPM,
  style or new songs), in the library and saved gigs.
- **Answered by the owner:** Pride & Joy / Little Wing is Em. Superstition's "10 AINT TO PROUD - MY GIRL (Set 1)" was a mistake: deleted
  from the guide (page and embedded block), and the owner has the corrected PDF. Importing it over the first one clears the line (checked live).

**The domain is live:** `https://bandmaverickpro.com` has the front page, `/app/`, `/tabs/`, `/write/`, `/charts/`, HTTPS enforced, `www` redirects. The old
github.io addresses still work and offer the move (§9bt).
- "Move my songs" was run between the live addresses with made-up data, then by the owner on a real iPhone (Safari): it finished. It listed no songs
  because that browser had none saved, so the app started with the built-in 122.
- A change here reaches the domain within about an hour, or at once with Actions → Site → Run workflow in the `bandmaverickpro.com` repo.

**Suite look, 2026-12-29:** the front page and the three chart apps now share one orange (`#ff6f1a`), app names, bar and icons (owner's design fix list; checklist in
`bandmaverickpro.com/docs/DESIGN-FIX-LIST-2026-12-29.md`). This app followed on 2026-12-30 (§9bu).

**Import format:**
- PDF with text chunks `[[SLARR:i:n:<base64>]]` (1 pt, white): base64 of UTF-8 JSON
  `[{t, s, si, pi, a: {<ARR_FIELDS>: text}}]`. See `pdfEncodeArrangementData` /
  `pdfDecodeArrangementData` (~line 8256) and `applyArrangementNotesFromPDF` (~line 20198).
- Import overwrites only the fields it names. To clear a stale `global` / `endingCue`, send it
  with the same text as the sections; `dedupeArrangement` then drops it.

**Open, ask the owner:**
- Notes private (import the guide on each device) or in `MASTER_LIBRARY`? **That list ships to every visitor**, so whatever goes in it is public.
- Should new visitors get a small sample library instead of the owner's 122 songs (§9ay reversed §9z on purpose; the site is public now)?
- Big tempo gaps (12/8 used): One Way Out 118/212, Whipping Post 100/132, Statesboro 108/125.
- Dictation slips reworded: One Way Out's IV-chord cue, "rendition" (Do It Again), "last
  verse" (Superstition).
- Cold Shot says it segues into Red House, but the 12/8 list has them in different sets.
- Rack 'Em Up was tagged swing; its notes say straight 8ths, so it is marked straight.
- After import, What's Going On keeps its older short "Whole band" summary beside the new notes.

**Possible next work (only if the owner asks):**
- Settle what the two guides disagree on (§9bv lists what the app now shows): it is the owner's call, song by song.
- iPhone checks against the new address (`tools/iphone-check/run.mjs` has one hard-coded `ORIGIN`). Per-gig lineups.
- The owner's own steps: forward .info / .org / .store at IONOS; the iPad and any Home Screen icon hold their own storage (Backup and Restore, §9br).
- On the new address Tab Translator Pro can't open the Stem Splitter app's tracks (that app isn't there), and a Gmail connection may need the address allowed in Google.
- Fold the merged notes into `MASTER_LIBRARY` (§9ay, §9bb show how).
- This file is about 227 KB and loads every session. **Moving** (not deleting) the change logs
  to `docs/` would cut most of that token cost.

**Owner's working rules:** surgical fixes over rewrites; don't delete working code; no
scheduled monitoring of PR merges.

---
