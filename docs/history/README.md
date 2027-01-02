# History: how each part was built, measured and decided

These files hold the change log that used to sit in `CLAUDE.md` (§9 to §12). Section numbers are unchanged, so a comment that says "CLAUDE.md §9bk" means the section with that number here. Read the file for the area you are about to change.

## [Setlist generator, energy and pairings](setlist-algorithm.md)

Generation, openers and closers, pairings, set length, energy, tempo and genre data, live re-scoring (§9–§9d, §9aj, §9al, §9as, §9at, §9bw)

- 9. Change log — 2026-07 algorithm pass
- 9b. Change log — 2026-07 opener/closer + pairing correctness pass
- 9c. Change log — 2026-07 per-set opener/closer + constraint validation
- 9d. Change log — 2026-07 committed test harness + order-guarantee hardening
- 9aj. Change log — 2026-09 live re-score on manual reorder + saveable energy/tonal profiles
- 9al. Change log — 2026-09 Set Configuration grouped into collapsible sections (PR 3b follow-on)
- 9as. Change log — 2026-10 whole-library set-length mode
- 9at. Change log — 2026-10 "pair together" order fixes + set-length mode in saved profiles
- 9bw. Change log — 2026-12-31 one energy per genre, an arc that works, the built-in list checked

## [Venues, outreach, Gmail and the press kit](venues-and-outreach.md)

Venues, prospector, directory, emails, calls, sequences, EPK links, the Gmail connection (§9e–§9o, §9y, §9ar, §9au–§9ax, §10)

- 9e. Change log — 2026-07 venue outreach (mass messaging) + EPK usability pass
- 9f. Change log — 2026-07 built-in Las Vegas venue directory
- 9g. Change log — 2026-07 Gig Prospector (OpenStreetMap venue discovery)
- 9h. Change log — 2026-07 preloaded Zemba Music EPK profile
- 9i. Change log — 2026-07 data safety + outreach feedback loop + rebooking pass
- 9j. Change log — 2026-07 Gmail API integration (sends + reply detection)
- 9k. Change log — 2026-07 contact enrichment + phone-first outreach
- 9l. Change log — 2026-07 outreach sequences ("Today's Outreach")
- 9m. Change log — 2026-07 EPK publish flow + per-venue tagged links
- 9n. Change log — 2026-07 feedback-driven scoring (the learning loop)
- 9o. Change log — 2026-07 EPK tracking links: per-venue act + token
- 9y. Change log — 2026-09 venue toolbar "Find rooms ▾" consolidation (PR 3b)
- 9ar. Change log — 2026-10 Gig Prospector v2 (vetting pass)
- 9au. Change log — 2026-10 Vegas venue directory expansion (Oct 2026 booking-leads research)
- 9av. Change log — 2026-10 directory contact research + Prospector ↔ directory contacts
- 9aw. Change log — 2026-10 club + speculative-room research pass
- 9ax. Change log — 2026-11 venue list merge, per-room act fit, solo/duo EPK routing
- 10. Gmail API integration (BUILT 2026-07 — see §9j; spec kept for reference)
- Architecture (respect the app's constraints)
- Sending
- Reply detection
- Where things live (current code map)
- Verification recipe (sandbox cannot reach Google)
- Out of scope for the first PR

## [Import, export, PDFs and arrangement notes](import-export-and-notes.md)

CSV and PDF import, the two PDF documents, arrangement notes, notation repair (§9q–§9s, §9ag–§9ai, §9ao, §9aq, §9ba, §11)

- 9q. Change log — 2026-08 arrangement-footnote PDF round-trip
- 9r. Change log — 2026-09 PDF export decoupling
- 9s. Change log — 2026-09 import dedup carries arrangement notes onto the existing song
- 9ag. Change log — 2026-09 Gig Profiles "Import Arrangement Notes" fixes
- 9ah. Change log — 2026-09 package-export fix + in-setlist song editing (live library sync)
- 9ai. Change log — 2026-09 combined single-PDF package (iOS-safe export)
- 9ao. Change log — 2026-09 Arrangement-notes import routing + artist-aware matching + CSV round-trip
- 9aq. Change log — 2026-10 normalizer PDF import, iOS/private-mode attachments, structured rehearsal notes
- 9ba. Change log — 2026-11 duplicate rehearsal notes fixed + master list refreshed
- 11. PDF export — two decoupled documents
- `sanitizeNotation(text)` — the notation sanitizer
- Sectioned note schema
- Round-trip
- Verification for this area

## [Stage Mode, charts and attachments](stage-mode.md)

Stage Mode, attachments in IndexedDB, notation viewers, audio, MIDI, ink, chart matching (§9w, §9x, §9aa–§9af, §9an)

- 9w. Change log — 2026-09 Reference Clips fixed + segment support (PR 5a)
- 9x. Change log — 2026-09 offline document attachments (PR 5b)
- 9aa. Change log — 2026-09 StageStand: full-screen chart viewer / live music stand (PR 6)
- 9ab. Change log — 2026-09 StageStand: page-pin markers (PR 7, first of the follow-on trio)
- 9ac. Change log — 2026-09 StageStand: notation renderers (PR 8, second of the trio)
- 9ad. Change log — 2026-09 StageStand: audio / click + MIDI (PR 9, third of the trio)
- 9ae. Change log — 2026-09 StageStand: personal ink annotation (PR 10) + audio/MIDI re-land
- 9af. Change log — 2026-09 StageStand: MusicXML transpose (F5) + bulk chart→song match (F1)
- 9an. Change log — 2026-09 StageStand annotation exit (no-way-out fix)

## [The built-in song list and the workshop playlist](song-library.md)

`MASTER_LIBRARY`, demo data, the playlist link and QR code (§9z, §9ay, §9az, §9bb, §9bc)

- 9z. Change log — 2026-09 genericize the Zemba seed data + opt-in demo band (PR 4)
- 9ay. Change log — 2026-11 built-in default master library
- 9az. Change log — 2026-11 band-wide workshop playlist (link + QR)
- 9bb. Change log — 2026-11 Tropicana Oct 30–31 work order → master list
- 9bc. Change log — 2026-11 master list check (75-song live-library print)

## [Name, look, navigation and the public page](look-and-navigation.md)

Names, colours, icons, navigation, dialogs, accessibility, `about.html` (§9t–§9v, §9ak, §9am, §9ap, §9be–§9bg, §9bo, §9bp, §9bu)

- 9t. Change log — 2026-09 rebrand to BandLeaderHQ + public shell (PR 1 of a phased effort)
- 9u. Change log — 2026-09 BandLeaderHQ visual design system (PR 2)
- 9v. Change log — 2026-09 BandLeaderHQ top-level navigation + onboarding (PR 3a)
- 9ak. Change log — 2026-09 faster song→setlist loop + wider one-tap editing
- 9am. Change log — 2026-09 inline band quick-edit
- 9ap. Change log — 2026-09 BandLeaderHQ hero logo + dimmed-hero backdrop
- 9be. Change log — 2026-11 redesign Phases A + B (audit docs + phone/tablet/a11y quick wins)
- 9bf. Change log — 2026-11 redesign Phase C (IA consolidation) + Clear All fix
- 9bg. Change log — 2026-11 redesign Phase D (AA contrast tokens + last field names)
- 9bo. Change log — 2026-12 the app is Band Maverick Pro + iPhone checks on GitHub's Macs
- 9bu. Change log — 2026-12-30 the app is orange (the family's Stage look)
- 9bp. Change log — 2026-12 "Write for the players you've got", the public introduction

## [The app family, two addresses, Road Map](family-hub.md)

Hand-offs to and from the other apps, the shared inbox, `move.html`, Road Map (§9bk, §9bm, §9bn, §9bq, §9br, §9bt, §9bv)

- 9bk. Change log — 2026-12 BandLeaderHQ becomes the family hub (Phase 0 + 1)
- 9bm. Change log — 2026-12 storage, one path to the setlists, the domain guide
- 9bn. Change log — 2026-12 charts come back from the other apps (hub Phase 2, receiver)
- 9bq. Change log — two addresses: bandmaverickpro.com and GitHub's own (2026-12-29)
- 9br. Change log — 2026-12 "Move my songs" (`move.html`, `move.js`)
- 9bt. Change log — 2026-12 the old address offers the move
- 9bv. Change log — 2026-12-31 arrangement notes + Road Map, one song in two halves

## [Data safety, the build, CI and the 2026-11 audit](safety-build-and-ci.md)

Saving, backup and restore, the service worker, the build, CI, iPhone checks (§9p, §9bd, §9bh–§9bj, §9bl, §9bs, §12)

- 9p. Change log — 2026-08 audit remediation (v3.8.0 audit spec)
- 9bd. Change log — 2026-11 audit §12 remediation
- 9bh. Change log — 2026-11 JSX precompiled (audit §12 #9) — `index.html` is now generated
- 9bi. Change log — 2026-11 audit-tool server hardening + session handoff
- 9bj. Change log — 2026-11 CI: `npm test` + build reproducibility on every PR
- 9bl. Change log — 2026-12 a release no longer wipes the other apps' offline files
- 9bs. Change log — 2026-12 the iPhone checks wait like a person does
- 12. Audit findings (2026-11-22) — all fixed (§9bd; #9 in §9bh)

## [Session handoffs](handoffs.md)

The old update line and the 2026-12-29 session handoff (§0)

- CLAUDE.md — Setlist Generator Pro
- 0. Handoff, 2026-12-29 (read this, then grep; don't re-derive)
