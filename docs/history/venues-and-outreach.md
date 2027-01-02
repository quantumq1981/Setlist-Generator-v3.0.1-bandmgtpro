# Venues, outreach, Gmail and the press kit

> Moved word for word out of `CLAUDE.md` on 2027-01-02. It records what was true when each section was written;
> where it differs from `CLAUDE.md` or the code, those win. File paths are from the top of the repo.

## 9e. Change log — 2026-07 venue outreach (mass messaging) + EPK usability pass

All inside `VenueModal` (plus CSS + one constant). Replaces the old per-venue row of
five blind `mailto:` template buttons with a preview-first, bulk-capable outreach flow.

- **Compose overlay** (`fillTemplate` → `openCompose`/`composeSend`): every email is
  now previewed in an editable To / Subject / Message panel before anything opens.
  Template chips switch + re-fill the draft in place; a warning flags unfilled
  `[EPK Link]` / `[Demo Link]` placeholders. Send options: default email app
  (`mailto:`), Gmail web compose, clipboard copy, or "Mark sent" (log-only, for
  copy-paste workflows). Sending stamps `lastContactDate`, bumps `prospect` →
  `contacted`, appends to a per-venue `contactLog` (new, backward-compatible field),
  and saves an email typed into To back onto the venue.
- **Mass messaging**: per-row checkboxes + "select all shown" + a sticky bulk bar
  ("N selected · Compose to selected →"). Bulk compose steps through the selected
  venues in pipeline order, personalizing each draft, with a progress bar,
  sent/skipped tallies, Skip, and a wrap-up summary toast. Venues without an email
  are flagged up front and can be filled in as you go.
- **Pipeline navigation**: live search (name/city/state/contact/email/type) and
  status filter chips with counts, plus a **⏰ Follow-up due** chip/badge for venues
  sitting in Contacted for ≥ `FOLLOWUP_DUE_DAYS` (7) days. Rows show touch count +
  last template used.
- **Smart template default** (`defaultTemplateFor`): prospect → Initial Outreach,
  contacted → Follow-Up, responded/call_scheduled → Let's Connect, booked → Booking
  Confirmed. The bookings-tab ✉ button now opens the same compose overlay with the
  booking's context (and no longer requires a saved email).
- **EPK completeness meter** in the EPK & Templates tab: 10-field checklist
  (tagline, pitch, bio, photo, video, genres, testimonials, email, phone, EPK/hub
  link) rendered as a progress bar with the missing fields named.
- Unfilled subject placeholders no longer leave dangling punctuation (trailing
  comma tidy in `fillTemplate`).

Verification: Babel compile clean (index.html + the three companion files);
`npm test` → 35/35; headless Playwright drive (vendored npm libs, seeded venues in
every pipeline state): 32/32 interaction checks — search/chip filtering, smart
default template, placeholder fill, template re-fill, single + bulk queue advance
with tallies, email save-back, prospect→contacted bump, touch log, EPK meter,
0 page errors.

## 9f. Change log — 2026-07 built-in Las Vegas venue directory

- **`VENUE_DIRECTORY`** (module scope, next to `BLANK_VENUE`): 49 curated live-music
  bars/restaurants/lounges/casino rooms across Las Vegas, Henderson, Boulder City,
  North Las Vegas, Goodsprings and Pahrump, grouped by `region`. Each entry carries
  booking `contactName`, direct `email`/`phone` where known, `website`, `addr`,
  the `styles`/formats the room actually books, and how it publishes schedules
  (`extra`). Entries sourced from user-supplied research are `verified: true`;
  supplemental entries are `verified: false` and get a "⚠ verify before outreach"
  prefix. `directoryEntryToVenue` maps an entry onto the venue schema (address +
  styles + booking route land in `notes`).
- **Directory browser** in the Venues tab ("📂 Vegas Directory" toolbar button): a
  region-grouped overlay with per-venue checkboxes (all-new preselected), contact
  preview, an `unverified` badge, "✓ in your list" markers for venues already in
  the pipeline (checkbox disabled), select-all-new/clear, and an "+ Add N venues"
  action that routes through `onBulkAddVenues` (which dedups by name, so re-adding
  is always safe).
- Added venues arrive as prospects with full contact info attached, so they flow
  straight into the compose/mass-messaging pipeline from §9e.

Verification: Babel compile clean; `npm test` → 35/35; headless drive extended to
44/44 checks — directory opens with 49 rows in 6+ regions, unverified flags render,
bulk add lands all entries in the pipeline with contacts intact, re-open shows
everything as added with the add button disabled, and a directory venue composes
with its booking email prefilled; 0 page errors.

## 9g. Change log — 2026-07 Gig Prospector (OpenStreetMap venue discovery)

- **Prospecting engine** (module scope, next to `VENUE_DIRECTORY`): queries the free
  Overpass API (no key, CORS-open; primary + kumi.systems mirror fallback) for every
  *named* bar/pub/restaurant/nightclub/cafe/casino around a point. `PROSPECT_AREAS`
  covers 8 Vegas-area centers (Central/Strip, Downtown, West/Summerlin, East, North LV,
  Henderson, Boulder City, Pahrump); radius 3/5/10 mi; `PROSPECT_KINDS` toggles the
  amenity classes. `buildOverpassQuery` / `overpassToProspects` / `prospectToVenue`
  are pure.
- **Solo/duo fit scoring** (`scoreProspect`, 0–10 with named signal chips): base by
  amenity, +4 `live_music=yes`, +2 `outdoor_seating` (patio/acoustic), +2 bar-room
  style name (saloon/tavern/lounge/taproom/winery/…), +1 dinner-crowd cuisine,
  +1 contactable (phone/website/email); anything with a `brand` tag (chains) is
  zeroed and flagged. Surfaces rooms that never advertise entertainment.
- **UI**: "🔎 Prospector" toolbar button in the Venues tab opens an overlay with
  area/radius/kind controls, a score-sorted result list (signal chips, address,
  phone/website, "✓ in your list" dedup markers, "Select top 25"), and an
  "+ Add N prospects" action through `onBulkAddVenues`. Adds land as prospects with
  find signals in `notes`, ready for the §9e compose/mass-messaging flow.
- Venue rows now display the phone number in the contact line (prospects are often
  phone-only).

Verification: Babel compile clean; `npm test` → 35/35; headless drive extended to
53/53 checks (Overpass mocked via route interception): search returns scored rows,
live-music venue ranks first, chains score 0 and are flagged, in-pipeline names are
disabled, selected prospects land with phone intact; 0 page errors. Live Overpass
calls can't run from the sandbox (proxy 403) but the endpoints are CORS-open in a
real browser.

## 9h. Change log — 2026-07 preloaded Zemba Music EPK profile

- **`EPK_SETTINGS_DEFAULT` now ships pitch-ready** with the Zemba Music brand
  profile: tagline, act type (Zemba Music umbrella — Solo / Duo / The Chris Zemba
  Band / Chris Zemba & The Late Shift Band), elevator pitch, ~200-word bio, location,
  target buyers, 2026–27 booking milestone, buyer-confidence bullets, members,
  genres, formats, show feel, stats grid, audience demographics, and tech-advance
  bullets. Media links, gallery, testimonials, rider links, booking email/phone,
  website/hub, and socials stay blank (the EPK completeness meter names them).
- **Loader backfill** (App mount): stored EPK settings are merged so that *empty*
  string fields pick up new/preloaded defaults while anything the user actually
  typed always wins; `templates` keep their own merge. Existing installs see the
  preload without losing edits.

Verification: Babel compile clean; `npm test` → 35/35; headless drive extended to
56/56 checks — a stored profile with an empty tagline + custom bio loads with the
tagline backfilled from defaults, the custom bio preserved, genres preloaded, and
the completeness meter at 40%; 0 page errors.

## 9i. Change log — 2026-07 data safety + outreach feedback loop + rebooking pass

- **Full-app backup/restore** (band bar): 💾 Backup downloads every `setlist_*`
  localStorage store as one JSON (`kind:'full-backup'`); ↩ Restore validates,
  confirms, replaces all stores, reloads. A toast nudges after 14 days without a
  backup (`setlist_last_backup_at`).
- **Outcome tracking**: `updateVenue` (App) logs every status transition into
  `contactLog` as `{kind:'status', status}`; compose sends log `{kind:'sent',
  template}`. Legacy entries without `kind` count as sent.
- **Outreach Performance dashboard** (Analytics tab): venues contacted, reply
  rate, avg touches-to-reply, and per-template reply-rate bars. A "reply" is a
  status move to responded/call_scheduled/booked, attributed to the last send on
  or before that date. Renders even with zero bookings.
- **Rebooking motion**: `isRebookDue` (completed booking + nothing upcoming) drives
  a green 🔁 Rebook filter chip + row badge, and `defaultTemplateFor` now returns
  the new `postGig` template (thanks + rebook + testimonial ask) for those venues.
- **Small fixes**: templates no longer claim an "attached" EPK (mailto can't
  attach); compose warns when a draft exceeds ~1800 encoded chars (mailto
  truncation risk — use Gmail/Copy); Prospector dedupes by phone digits as well as
  name; booking form warns on date clashes with other live bookings; the venue
  touch-log line expands into a full dated timeline (sends + status moves).

Verification: Babel compile clean; `npm test` → 35/35; headless drive → 65/65
(backup download event, rebook chip/badge + postGig default, timeline expand,
dashboard reply attribution "100% of 1" for the seeded reply, double-booking
warning); 0 page errors.

## 9j. Change log — 2026-07 Gmail API integration (sends + reply detection)

Implements §10 (connect → send → detect). Closes the outreach loop: real sends
through the user's own Gmail and automatic reply detection, so the pipeline
advances itself (contacted → responded) and the §9i dashboard measures ground
truth instead of honor-system status bumps.

- **Gmail module** (module scope, after `LS_KEYS`): GIS token client with the
  script injected **lazily** on first use (app untouched when unconnected —
  verified: no `gsi/client` tag and zero Gmail traffic while disconnected);
  scopes `gmail.send` + `gmail.readonly`; `{ clientId, connectedEmail }` in LS
  key `setlist_gmail_v3`; access token **memory-only** with silent refresh
  (`prompt: ''`). Pure, unit-tested helpers: `gmailB64Utf8` / `gmailBase64Url` /
  `gmailEncodeHeader` (RFC 2047) / `gmailBuildRfc2822` (text/plain, base64 body,
  76-char wrap) / `gmailThreadHasReply` / `gmailReplyCheckCandidates`. `GmailAPI`
  singleton: `connect` (consent + `/profile` → address), `send`
  (`POST /messages/send` `{ raw }`), `threadHasReply` (metadata-only thread GET),
  `disconnect` (revoke + clear). Plain `fetch` — no `gapi`.
- **Compose**: when connected, "✉ Send via Gmail" becomes the primary action
  (Email App demoted to fallback; mailto/Gmail-web/Copy/Mark-sent all retained
  verbatim). Success routes through `recordOutreach` with `{ via: 'gmail',
  threadId, messageId }` appended to the sent log entry (additive schema); the
  touch timeline marks these "via Gmail ✓". Failures toast and keep the draft.
- **Reply detection**: on venue-modal open, venues still `contacted` whose log
  has a sent `threadId` (and not checked within a 3 h cooldown —
  `lastReplyCheckAt`) are checked sequentially, ≤50 threads, via
  `threads/{id}?format=metadata&metadataHeaders=From`; a foreign `From` flips the
  venue to `responded` through `onUpdateVenue`, which auto-logs the `kind:'status'`
  event that feeds Outreach Performance. Silent token only — never pops consent.
- **Settings**: "📧 Gmail" block in EPK & Templates — Client ID input, Connect /
  Disconnect, and a 6-step bring-your-own-Client-ID walkthrough (Cloud project →
  enable Gmail API → consent screen + test user → Web client → JS origin —
  http(s) only, not file:// → paste ID).

Verification: Babel compile clean; `npm test` → 43/43 (8 new: base64url
round-trip/url-safety, RFC 2047, RFC 2822 shape + 76-char body wrap + emoji
round-trip, reply detection incl. display-name/case/malformed inputs, candidate
filter incl. cooldown); headless drive → 32/32 with `**/gmail/v1/**` fixtures
(GIS stubbed): send POST carries unpadded base64url `raw` decoding to a
well-formed message, threadId/messageId logged, prospect→contacted; fixture
thread with foreign From flips to Responded and lands in the dashboard ("1 venue
responded"); own-messages-only thread stays Contacted; cooldown suppresses
re-checks while a newly-sent thread is picked up; disconnected state leaves every
legacy compose path untouched; 0 page errors.

## 9k. Change log — 2026-07 contact enrichment + phone-first outreach

Closes the discovery→outreach gap: Prospector/OSM venues usually arrive
phone-only while the outreach engine is email-centric. Adds a "needs email" work
queue with assisted lookup, and a call path with logged outcomes so phone-only
rooms are first-class pipeline citizens.

- **Pure helpers** (module scope, after `BLANK_VENUE`; extracted + unit-tested):
  `venueNeedsEmail`, `googleEmailSearchUrl` (quoted-name + city/state + booking
  terms deep-link), `CALL_OUTCOMES` (interested/callback/voicemail/no_answer/pass,
  each with an implied pipeline `status` and a `touch` flag — a ring-out is not a
  touch), `applyCallOutcome` (logs `{kind:'call', outcome}`, stamps
  `lastContactDate` on touches, advances but **never regresses** status; booked
  rooms are immune to `pass`), `buildCallScript` (personalized from EPK + venue +
  the venue-tailored pitch; includes an email-capture branch and a 15-second
  voicemail version; safe fallbacks on empty input).
- **"📇 No email" work-queue chip** in the venue toolbar (live count, filters the
  list) + a per-row **"🔎 Find email"** button that expands an inline enrich panel:
  Website ↗ (https-normalized), "Google it ↗" (booking-email search), and a
  paste-and-save input (validated; saves via `onUpdateVenue`, Enter submits).
- **"📞 Call" row button** (any venue with a phone) opens a call overlay:
  tap-to-dial `tel:` link, copyable personalized script, mid-call email capture
  (same save-back), and one-tap outcome buttons driving `applyCallOutcome`
  through `onUpdateVenue` (so status transitions auto-log for the dashboard).
- **Touch timeline** renders `kind:'call'` entries ("📞 call — 📼 Left
  voicemail"); the row touch counter counts sends + call touches (not ring-outs).

Verification: Babel compile clean; `npm test` → 53/53 (10 new); headless drive →
18/18 (chip count/filtering, https-normalized website link, Google deep-link
content, junk-email rejection + save-back + live queue-count drop, phone-less
rows get no Call button, personalized script + tel: digits, voicemail →
contacted + touch + auto status event, interested → responded, no_answer
log-only, timeline entries, touch-count semantics); Gmail drive re-run → 32/32
(no regression); 0 page errors.

## 9l. Change log — 2026-07 outreach sequences ("Today's Outreach")

Turns the pipeline into a daily operating system. The passive follow-up chip
relied on the user noticing it; now every venue resolves to *today's next
action* and the whole day runs in one pass.

- **Sequence brain** (module scope, after `buildCallScript`; pure, extracted,
  unit-tested): `nextActionFor(venue, {today, rebookDue})` →
  `{action, template}` or null. Routing: prospect → first outreach (email) /
  call (phone-only) / find_email (neither); contacted → follow-up when
  `SEQUENCE_STEP_DAYS` (=`FOLLOWUP_DUE_DAYS`) have passed, `exhausted` after
  `MAX_SEQUENCE_SENDS` (4) sends with no reply, falling back to call/find_email
  if the address is missing; rebook-due rooms outrank everything but only
  re-queue once per step interval. **Halts on reply**: responded /
  call_scheduled / booked / pass all return null — so §9j's automatic reply
  detection silences a sequence the moment the buyer answers. `snoozedUntil`
  (stamped via `addDaysISO`) hides a venue until the date passes.
  `sendsToday` counts today's sends across the pipeline (calls excluded) for
  the `DAILY_OUTREACH_CAP` (25/day — Gmail deliverability + focus).
- **"📆 Today" toolbar button** (live due-count badge) opens the queue overlay:
  cap meter (sent today / 25), groups for ✉ Ready to send (warmest-first:
  rebook → follow-ups → fresh, each row naming its auto template), 📞 Calls to
  make (opens the §9k call overlay), 🔎 Needs a contact (jumps to the §9k
  enrich panel), and ⛔ Sequence complete (suggests the call path). Every row
  snoozes 7 days with one tap.
- **"▶ Start send run (N)"** — capped to the day's remaining sends — feeds the
  existing bulk-compose queue in **auto-template mode** (new: `openCompose`
  with no explicit template marks the run `auto`, and `composeAdvance`
  re-resolves `defaultTemplateFor` per venue), so one pass sends a rebook ask,
  follow-ups, and first outreaches each with the right template.

Verification: Babel compile clean; `npm test` → 62/62 (9 new sequence tests:
prospect routing, step-interval due dates, exhaustion, halt-on-reply, snooze
expiry, rebook precedence + once-per-interval, sendsToday semantics, calendar
math); headless drive → 17/17 (badge count, group composition + warmest-first
ordering + per-row template labels, waiting/snoozed/responded exclusion, live
snooze drop + persisted `snoozedUntil`, a 3-venue send run stepping Post-Gig →
Follow-Up → Initial Outreach automatically, wrap-up tally, cap meter 3/25,
queue re-resolution); Gmail 32/32 + enrichment 18/18 re-runs green; 0 page
errors.

## 9m. Change log — 2026-07 EPK publish flow + per-venue tagged links

The templates referenced `[EPK Link]` but the app never helped the user get one,
and a bare link says nothing about who clicked. Closes both gaps without a
backend.

- **Per-venue link tagging** (module scope, before the sequence engine; pure,
  extracted, unit-tested): `epkVenueSlug` (url-safe, capped, `'venue'`
  fallback) + `epkLinkForVenue(epkUrl, venue)` appends `?ref=<slug>` (`&ref=`
  when a query exists; empty url → ''). `fillTemplate`'s `{{epk_link}}` now
  resolves through it, so **every outgoing pitch carries a venue-tagged EPK
  link** — any host with analytics (Netlify, GitHub Pages + counter) shows
  *which buyer clicked*: the first engagement signal, no backend required.
- **Publish block** in EPK & Templates (under the export buttons,
  `data-testid="epk-publish"`): unhosted → a 3-step walkthrough (⬇ .html →
  rename `index.html` → drag onto app.netlify.com/drop or GitHub Pages → paste
  the URL into EPK URL (hosted)); hosted → "EPK is live" with the URL, 📋 Copy,
  Open ↗, and a note that emails are ref-tagged per venue.

Verification: Babel compile clean; `npm test` → 65/65 (3 new: slug
sanitization/cap/fallback, `?ref`/`&ref` composition, empty-url + no-venue
edges); headless drive → 9/9 (hosted: link tools + tagging note render, compose
body carries `…/epk?ref=test-tavern`, no placeholder warning; unhosted: 3-step
walkthrough renders, body keeps `[EPK Link]`, composer warns); full regression
re-run → sequences 17/17, Gmail 32/32, enrichment 18/18; 0 page errors.

## 9n. Change log — 2026-07 feedback-driven scoring (the learning loop)

Completes the 2026-07 outreach roadmap (§9j → §9m). The Prospector's fit
heuristics were static guesses; the contact log is ground truth. Every send,
call, and detected reply now recalibrates targeting.

- **Outcome engine** (module scope, before the EPK helpers; pure, extracted,
  unit-tested): `venueOutcome` distills one venue's log into
  attempted/replied/type/template-attribution (replied = a logged status move
  into responded/call_scheduled/booked — or currently sitting there, for
  legacy manual bumps; the reply is attributed to the last send on/before the
  move, §9i's rule; a `no_answer` ring-out is not an attempt).
  `collectOutreachStats` aggregates by room `type` and by template.
  `smoothedRate` (Laplace) + `MIN_LEARN_SAMPLE` (3) + a 0.6–1.4 clamp in
  `typeScoreMultiplier` keep small samples honest — everything stays neutral
  (×1) until a category has real data. `bestStatInsight` picks the top
  performer in any stats map, min-sample gated.
- **Prospector re-ranking**: search results multiply their heuristic score by
  the learned type multiplier (chains stay zeroed; 0–10 preserved, one
  decimal), re-sort, and carry a `📈/📉 <type>s reply above/below your average
  (×N)` signal chip. A header note (`data-testid="learned-note"`) lists the
  active multipliers. Under-sampled pipelines see identical-to-before
  behavior.
- **"🎯 What's working" panel** (Analytics, `data-testid="whats-working"`):
  best room type and best template by smoothed reply rate with sample counts,
  plus a pointer that the Prospector now weights discoveries by these rates.
  Renders as soon as either insight clears the sample gate — with or without
  bookings.

Verification: Babel compile clean; `npm test` → 72/72 (7 new: outcome
extraction incl. ring-out/legacy-status/attribution-order, aggregation,
smoothing, multiplier gate + clamps + unseen-type neutrality, insight picker
incl. under-sample null); headless drive → 11/11 (Overpass intercepted: hot
bars + cold restaurants → What's-working shows Bar 80% + Tailored Pitch 100%,
Prospector note lists ×1.4/×0.6, a lower-heuristic bar outranks a
higher-heuristic restaurant at 4.2 vs 2.4 with 📈/📉 chips; under-sampled
pipeline → no panel, no note, heuristic order preserved); full regression →
Gmail 32/32, enrichment 18/18, sequences 17/17, EPK 9/9; 0 page errors.

## 9o. Change log — 2026-07 EPK tracking links: per-venue act + token

The EPK (`quantumq1981/chriszemba-EPK`) is now genuinely live at GitHub Pages, and
`?ref=<slug>` only identified *who* clicked — not which act was pitched or which
outreach run sent it. This pass makes the live URL the default target and layers a
richer, per-venue tag on top.

- **`EPK_LIVE_URL`** (module scope, before `EPK_SETTINGS_DEFAULT`/`BLANK_VENUE`,
  which both consume it) = `https://quantumq1981.github.io/chriszemba-EPK/`. It is
  now `EPK_SETTINGS_DEFAULT.epkUrl`'s default, so the existing empty-field backfill
  (§9h) fills it in for both fresh installs and existing ones that never set a
  custom EPK URL — the "EPK is live" state (§9m) now shows out of the box.
- **Venue schema**: `BLANK_VENUE` gains `preferredFormat` (`'solo'|'duo'|'trio'|
  'band'|'late_shift'`, `VENUE_FORMATS`/`VENUE_FORMAT_LABELS`) and `trackingToken`
  (short base36 string from `genTrackingToken()`). Every venue-creating path stamps
  a token exactly once: `addVenue`, `bulkAddVenues` (covers CSV import, the Vegas
  Directory, and the Gig Prospector, which all funnel through it), and a one-time
  load-time backfill for venues that predate this field. Tokens are never
  regenerated afterward, so a venue's link stays stable across every touch.
  "Preferred Act / Format" is a new dropdown in the Add/Edit Venue form.
- **`epkLinkForVenue` extended** (not replaced): a venue with a `trackingToken` now
  gets `?act=<format>&track=<token>` (format falls back to `band` if unset/invalid);
  a venue with no token (pre-PR-128 data, absent from a hand-built test fixture)
  keeps the original `?ref=<slug>`. Since `fillTemplate`'s `{{epk_link}}` already
  calls `epkLinkForVenue`, every template — outreach, follow-up, tailored pitch,
  post-gig, Gmail sends — picks up the new tag with no call-site changes.
- **"🔗 Preview link" toggle** on each venue row (`VenueModal`, next to Compose/
  Call/Find email): expands an inline panel showing the format label, the raw
  token, the full tagged URL, and a Copy button — so the exact link a venue's
  emails will carry is visible before hitting send. The EPK & Templates publish
  block's copy was updated to describe the new tag shape.

Verification: Babel compile clean; `npm test` → 77/77 (5 new: token shape/
variance, `?act=&track=` composition incl. existing-query `&`, default-to-band
on blank/invalid format, legacy `?ref=` fallback with no token, URL-encoding);
headless drive (vendored libs): added a venue with format "Late Shift Band",
🔗 Preview link showed `…chriszemba-EPK/?act=late_shift&track=<token>`; a second
drive confirmed the Compose Email draft for a "Trio" venue ends with
`…chriszemba-EPK/?act=trio&track=<token>`; EPK & Templates tab shows "EPK is
live" against the real URL with no user action; 0 page errors.

## 9y. Change log — 2026-09 venue toolbar "Find rooms ▾" consolidation (PR 3b)

The venue subsystem is the highest-regression-risk area, so PR 3b delivers only the one
contained, high-visibility IA win the approved nav mockup already promised: the overloaded
7-item `.venue-toolbar` is folded so the four *discovery/import* actions no longer crowd the
daily workflow.

- **Toolbar now four top-level controls:** Search, **🔎 Find rooms ▾**, 📆 Today, + Add Venue.
  Search and the daily action stay one click; adding a venue by hand stays primary.
- **"🔎 Find rooms ▾"** is a native `<details className="findrooms-menu">` + `<summary>` (no new
  React state or click-outside machinery — the lowest-risk implementation). Its `.findrooms-menu-list`
  holds the four moved actions as labelled rows (icon + title + one-line description): **Vegas
  Directory** (`openDirectory`), **Prospector** (`openProspector`), **Import CSV**
  (`venueCsvRef.click`), **Sample CSV** (`downloadSampleVenueCSV`). Each item runs its **existing
  handler unchanged** and closes the menu (`e.currentTarget.closest('details').open = false`).
- New CSS `.findrooms-menu` / `.findrooms-menu-list` next to `.venue-toolbar` (index.html L681),
  built entirely on the PR-2 design tokens (`--secondary` surface, `--border`, `--accent` summary,
  `--accent-soft` open state); absolutely positioned dropdown, `::-webkit-details-marker` hidden.
- **No behavior change** — the directory, prospector, and both CSV paths are byte-identical; only
  their entry point moved. `data-testid="find-rooms"` added for the drive; `today-btn` preserved.

Deferred (explicitly out of PR-3b scope, higher risk): flattening the Today→Compose overlay
stack, splitting the `SetConfiguration` wall, and extending the `InfoTrigger`/`featureHelp` help
system into the venue/EPK area.

Verification: `npm test` → 149/149 (no logic touched — pure UI markup/CSS); Babel compile clean
(index.html + 3 companion files); headless Playwright drive — the venue toolbar shows Search +
Find rooms ▾ + Today + Add Venue with **0** discovery buttons left inline, the menu is closed by
default, opens to exactly 4 items, clicking Vegas Directory opens the directory overlay and closes
the menu; 0 JS page errors.

---

## 9ar. Change log — 2026-10 Gig Prospector v2 (vetting pass)

The Prospector (§9g) had never been run for real outreach. A code audit + fixture probe of the
lifted engine found it silently hid good rooms. The sandbox can't reach Overpass (proxy blocks it),
so everything was verified against fixtures shaped like real OSM tags + a mocked-network drive.

- **Result cap 400 → `PROSPECT_RESULT_CAP` (2000).** Overpass returns elements in **id order, not
  by fit**, so `out … 400` dropped most of a dense 5–10 mi Vegas area *before* scoring saw it (a
  fixture with 199 live-music rooms at high ids → 0 survived). `prospectsTruncated` now surfaces a
  warning when the cap is hit instead of hiding it.
- **Timeouts are errors, not "no places found".** Overpass reports a server abort as HTTP 200 with a
  `remark` + empty `elements`; the old code rendered that as an empty area. `overpassResponseIssue`
  detects it so the loop falls through to the next mirror. Each endpoint gets an `AbortController`
  timeout (`PROSPECT_FETCH_TIMEOUT_MS`, 45 s) so a hung mirror can't spin forever. A third public
  instance (`overpass.private.coffee`) sits between the main and kumi.systems endpoints.
- **Dual-format scoring.** `scoreProspect` now returns `{ score, signals, fit: { soloDuo, band },
  format }` — each place is scored as a solo/duo room (patio, wine/tap-room name, dinner cuisine,
  modest capacity) and as a full-band room (clubs/casinos, `opensLate` from `opening_hours`,
  capacity ≥ 150, bar-room name); `score` is the better fit. `prospectToVenue` writes `format` to
  `preferredFormat`, so the tagged EPK link (`?act=`) opens the matching act — previously every
  prospect fell back to `band`, sending solo/duo rooms to the full-band page.
- **Scoring corrections.** A `brand` + `live_music=yes` place is kept at −2 (chains book acts at the
  location level) instead of zeroed; `takeaway=only` / `drive_through=yes` / `fast_food` are zeroed;
  the name cues "grill" and "social" were dropped (they matched takeout counters and coffee shops) —
  "bar & grill" still counts. Cues live in the `PROSPECT_NAME_CUES` table.
- **Casinos default on** (the owner's actual room history). Areas carry `state`; prospects keep
  `lat`/`lon` + `distanceMi` (haversine) and flag `cityGuessed` when the city came from the search
  area rather than `addr:city`. Venues gain additive `lat`/`lon` fields (not in `BLANK_VENUE`; old
  venues unaffected). `overpassToProspects(json, area)` still accepts the old city-string argument.
- **UI:** fit chip (🎸 solo/duo / 🥁 band, hover shows both scores), distance, a best-fit / nearest
  sort (`data-testid="prospect-sort"`; nearest keeps score-0 rows at the bottom), the truncation
  warning, and the ODbL-required "Map data © OpenStreetMap contributors" credit
  (`data-testid="osm-attribution"`). Overlay copy states OSM coverage is patchy — a supplement to
  the Vegas Directory, not a census.
- **CAN-SPAM footer.** `appendOutreachFooter(body, templateKey, mailingAddress)` runs at the end of
  `fillTemplate`: every template except the transactional `OUTREACH_FOOTER_EXEMPT`
  (`callRequest`, `bookingConfirmation`) ends with a "reply 'no thanks' and I won't follow up" line
  plus the new EPK field **`mailingAddress`** (blank default; a P.O. box is fine). Idempotent —
  skipped when the body already has no-thanks / unsubscribe / opt-out wording, so user templates with
  their own opt-out are respected. Compose shows `data-testid="address-warn"` while the address is
  blank. Marking a "no thanks" venue **Pass** halts its sequence (existing §9l behavior).

**Email context (owner setup, not code):** the owner's `booking@zembamusicco.com` is an **IONOS**
mailbox, not Google, so the §9j Gmail integration can't send from it. The supported path is the
compose overlay's **Email App** button (mailto → the device's mail app with the IONOS account as
default), with replies marked Responded by hand. Automatic reply detection for IMAP providers needs
a small backend — deferred to the marketplace/hosting phase. IONOS DNS: root A records → GitHub
Pages, `www` CNAME → `quantumq1981.github.io`; IONOS auto-creates MX/SPF/DKIM per subdomain. Root
SPF/DKIM/DMARC were not yet confirmed — a `_dmarc` TXT (`v=DMARC1; p=none; …`) is the likely gap.

Verification: `npm test` → **255/255** (+12 in `test/prospector.test.js`: query cap, defaults,
remark/malformed detection, truncation, haversine, `opensLate`, chain/takeout/name-cue scoring,
dual-format fit, coords/state/city-guess mapping incl. the legacy string signature, format → `?act=`
link, footer exemptions + idempotency + address flattening); Babel compile clean (index.html + 3
companions); headless Playwright drive (vendored libs; Overpass mocked — endpoint 1 returns an
HTTP-200 timeout remark, endpoint 2 the fixture) → **23/23**, 0 page errors: fall-through to the
second mirror, casino ranks first with a band fit, wine bar gets solo/duo, takeout last,
chain-with-live-music kept, distance + nearest sort, attribution, 5 venues added with
`preferredFormat`/coords/state/token, compose body ends with the opt-out line and shows the address
warning, and with an address set the footer prints it and a duo venue's link reads
`?act=duo&track=…`. Live Overpass behaviour (real Vegas tag density, mirror availability) still needs
one real-browser run.

---

## 9au. Change log — 2026-10 Vegas venue directory expansion (Oct 2026 booking-leads research)

Cross-checked the owner's "Las Vegas Live-Entertainment Booking Leads for Solo, Duo and Trio
Acts (October 2026)" report against `VENUE_DIRECTORY` (§9f) and added everything missing.
Data-only change: no schema, localStorage, or UI logic touched (the browser already groups by
`region` and counts via `VENUE_DIRECTORY.length`).

- **49 → 230 entries** (+181). Two new regions: `Southwest & Spring Valley` (Orleans, Silverton,
  M Resort, Durango, Gold Coast, Palace Station, UnCommons…) and `Private Events: Country & Golf
  Clubs` (25 clubs, type `Event Space`, notes point at the coordinator's preferred-vendor list).
  Multi-room properties under one entertainment office are **one entry naming the rooms** (e.g.
  "ARIA Lounges: Lift Bar, Lobby Bar, Easy's"), because one contact books them all; unrelated
  venues the report grouped on one row are split.
- **`verified` semantics kept strict:** `true` only where the report gives a *published booking
  channel* (new: Category 10, Gold Mine Tavern; existing Sand Dollar Lounge flipped to true with
  `booking@thesanddollarlv.com`). Corporate casino rooms are CONFIRMED music rooms but publish no
  booking channel, so they stay `false` (the "⚠ verify" prefix fits). Every new entry's `extra`
  carries the report's status: `Oct 2026 research: CONFIRMED | LIKELY | SPECULATIVE | NEW …`.
  Addresses the report didn't give are left at district level rather than guessed.
- **Dedup:** 19 report rooms were already present (Vic's, Sand Dollar, Maxan, Dispensary, Piazza,
  Carnaval Court, Gilley's, Rí Rá, Rush, Backstage, Mob Museum Underground, Atomic Liquors,
  SoulBelly, Golden Tiki, Red Dwarf, Hammer's, Lovelady, Roxy's, Railhead); "Grape Street Café"
  is the existing **Grape Vine Cafe** (same address/phone) — alias noted, not re-added. Those
  entries were **enriched** in place (Sand Dollar email/phone/Pro Jam, Dispensary general inbox,
  Maxan manager inbox, Piazza piano-bar night, schedules for Gilley's/Rí Rá/Rush/Roxy's/Railhead,
  Backstage talent-application link + phone discrepancy, Red Dwarf/Grey Witch Fat Cat move).
- **Deliberately excluded:** closed rooms (Fat Cat, Mama Rabbit, Skyfall, The Mirage, Vino Del
  Lago), Double Down Saloon ("no singer-songwriters, no country"), Hard Rock (2027, no room yet),
  and the agencies/union (§9 of the report — not venues). Vinyl Room is listed but flagged
  private-events-only.
- **New guard test** `test/venue-directory.test.js` (VENUE_TYPES / VENUE_DIRECTORY /
  directoryEntryToVenue added to the extract whitelist): case/accent-insensitive unique names
  (the browser and `bulkAddVenues` both dedup by lowercase name, so a duplicate would hide an
  entry), valid types/emails/state, closed rooms absent, the six direct-booking channels present,
  and the unverified-notes mapping.

Verification: `npm test` → 282/282 (+5); Babel compile clean (index.html + 3 companions);
headless Playwright drive → 8/8, 0 page errors (directory renders 230 rows in 9 regions with no
duplicate names, "+ Add 230 venues" lands all of them in the pipeline with tracking tokens and the
Sand Dollar booking email, re-opening shows every row "✓ in your list").

---

## 9av. Change log — 2026-10 directory contact research + Prospector ↔ directory contacts

Follow-up to §9au. The 181 rooms added there carried only the report's few emails, so this
pass researched published contacts for the **independent** rooms (bars, taverns, breweries,
restaurants — the ones likely to publish an inbox; corporate casino lounges publish none) via
the Firecrawl connector (search + scrape) with WebSearch as a fallback when Firecrawl
rate-limited. Only contacts actually published by the venue (its site/contact page, its
own social profile, or a listing quoting it) were recorded; every touched entry's `extra`
ends with `Contact research (Oct 18 2026): <source>`. Nothing was guessed.

- **Emails 20 → 37** (e.g. Red Dwarf `Natalie@reddwarflv.com` — its own band-booking page;
  Taverna Costera `booking@tavernacostera.com`; Jazzy Blu, Frankie's Tiki Room, Glitter Gulch
  Tiki, Mickie Finnz, Chinitas/Sonrisa, Lovelady, LVBC, Tenaya Creek, The Coffee Class, Jive
  Turkey, The Speakeasy). Phones/addresses/websites filled for ~30 more. `verified` flipped to
  true only for Taverna Costera (a stated booking inbox); general/events inboxes stay false and
  say so in `contactName`.
- **Removed 6 rooms confirmed closed:** E-String Grill, Don't Tell Mama, The Pepper Club,
  Artifice, Beauty Bar, Joseph James Brewing (225 entries now). **Corrected:** Grey Witch is in
  Henderson (722 W Sunset Rd), Luckley Tavern is inside the Rio, Wax Rabbit is a DJ room at
  Durango, Tenaya Creek moved to W Bonanza Rd, La Casa is in Summerlin, Hogs & Heifers is at the
  Plaza. **Added** Water Street District (Henderson), which has publicly asked for musicians.
- **Prospector ↔ directory** (pure, tested): `directoryNameKey` / `findDirectoryMatch` /
  `enrichProspectFromDirectory`. Each OpenStreetMap result is matched to a directory room
  (exact normalized key, or a map name that extends a ≥6-char directory key, e.g. "Mickie
  Finnz Fish House & Bar"); a match fills only the email/phone/website the map lacks, adds a
  `📇 booking contact on file (Vegas Directory)` signal, and `prospectToVenue` carries the
  `contactName` plus a provenance line into the venue's notes. Result rows now show the email.
  Score is unchanged. No two directory names share a key (checked).

Verification: `npm test` → 283/283 (directory guard extended: closed rooms, new booking
emails; new matcher test incl. accent/"The"/suffix handling, prefix guard, no-match cases,
map-data-wins, venue mapping); Babel compile clean; headless drives — directory 8/8 (225 rows,
no dups, bulk add, 0 page errors) and Prospector 5/5 with a mocked Overpass response (Red Dwarf
and "Mickie Finnz Fish House & Bar" rows show their directory emails, an unlisted place is
untouched, the added venue keeps email + contact + provenance note, 0 page errors).

---

## 9aw. Change log — 2026-10 club + speculative-room research pass

Second research pass after §9av, covering the 25 country/golf clubs and the ~56 rooms the
report marked SPECULATIVE / ANNOUNCED / NEW / STALE. Data-only (77 entries patched, 3
removed, 222 total); the same rules as §9av — only venue-published contacts, each touched
entry's `extra` ends with `Contact research (Oct 18 2026): <source>`, nothing guessed. Tools:
Firecrawl search/scrape for emails, the **Yelp connector** for open/closed status + phone +
address (it reports `is_closed` directly and doesn't rate-limit like Firecrawl), WebSearch as
fallback. Log: `docs/venue-contact-research-2026-10.md` (pass 2 section).

- **Clubs:** 11 of 25 now carry an events email (Red Rock CC, Las Vegas CC, Las Vegas Golf
  Club, Angel Park, Cascata, Revere, DragonRidge, Painted Desert, The Stirling Club, Firelight
  Barn, Atomic Golf) and 19 a phone. For clubs the catering/events director *is* the booking
  route for event entertainment, so `verified: true` where that email is on the club's own
  site (7). Arcis Golf clubs share an events team (Megan Scholl / Sahar Panahizadeh). Serket
  is in Henderson, not Las Vegas. Firelight Barn turned out to be a live-music dinner theater.
- **Speculative rooms:** almost all confirmed open with a phone; **removed 3 closed** —
  Downtown Cocktail Room (closed Nov 2024), Andiron Steak & Sea (replaced by Harlo), Public
  School 702. **Corrected:** "Aces & Ales (Arts District)" → `Aces & Ales` (no Arts District
  location; the report's 1327 S Main is Nevada Brew Works, which is in the Arts District, not
  Henderson). Rampart Casino is now **The Resort at Summerlin** (noted on Round Bar / Summerlin
  Room; names kept so existing pipelines still dedup). Still not open: Sip Sip Wok (delayed),
  Neon Fork, Girograno, EDO Gastropub, Stix Asia, The Corner Store; Bäco Grill couldn't be
  found anywhere and is flagged. UnCommons runs a Fri/Sat local-artist slot.
- Guard test extended (3 more closed rooms, club emails, count ≥ 220).

Verification: `npm test` → 283/283; Babel compile clean; headless drives — directory 8/8 (222
rows, 9 regions, no dups, bulk add, 0 page errors), Prospector 5/5 (directory contacts still
flow into map results), 0 page errors; no two directory names share a match key.

---

## 9ax. Change log — 2026-11 venue list merge, per-room act fit, solo/duo EPK routing

Implements the owner-confirmed "ActFit" handoff (Nov 5 2026 list, 102 rows) with corrections found
in review: the handoff's prospector edit was a no-op, its duplicate check missed rooms inside
multi-room property entries, and it listed Don't Tell Mama (dead-listed) as an add.

- **`preferredFormat` on directory entries** (`solo|duo|band|late_shift`, same values as the venue
  field). Mapping: Solo/Duo → `duo`, Duo/Full Band → `band`, Full Band → `late_shift` (Late Shift Band),
  Low Fit → none. `directoryEntryToVenue` carries it into the pipeline, so `epkLinkForVenue` tags the
  right `?act=`. Commonwealth (Low Fit) has a note and **no** format. Do not fold act fit into
  `styles`/`extra` text — nothing reads it there.
- **Prospector**: `prospectToVenue` reads **`p.format`** (set by `scoreProspect`), not
  `p.preferredFormat`. `enrichProspectFromDirectory` now sets `format` from the directory's curated fit
  when present (curated beats heuristic), and the "Best fit" note names `late_shift`.
- **Matcher tightened** (`findDirectoryMatch`): keys made only of `DIRECTORY_GENERIC_WORDS`
  ("The Lounge (Excalibur)" → `lounge`, "Piano Bar (Harrah's)", "The Tavern (Summerlin)") never match;
  a prefix match whose extra words are a `DIRECTORY_PLACE_WORDS` town not in the entry's name/city is
  rejected ("Juan's … Cantina Henderson" no longer inherits the North Las Vegas entry).
- **Solo/duo EPK routing**: new EPK setting `soloDuoUrl` (blank default; demo profile =
  `https://zembamusicco.com/solo-duo/`; "Sync from EPK" fills it from `epk.json` `soloDuoCut`; input
  `data-testid="epk-solo-duo-url"`). Pure `epkBaseForFormat` / `SOLO_DUO_FORMATS`: `solo`/`duo` venues
  link to it, every other format to `epkUrl`. Both call sites pass `{ soloDuoUrl }`. The EPK's
  `/solo-duo/` page already captures `?act`/`?track`. Existing installs: click Sync (or type it).
- **Per-venue EPK page (hand-picked)**: venue field `epkPage` (`''` = Auto | `main` | `solo_duo` |
  `agent`; `VENUE_EPK_PAGES` / `VENUE_EPK_PAGE_LABELS`, "EPK page" select in the venue form,
  `data-testid="venue-epk-page"`) and EPK setting `agentUrl` (demo profile `https://zembamusicco.com/agents/`,
  synced from `epk.json` `agentsCut`, input `data-testid="epk-agent-url"`). Pure `epkBaseForVenue`
  resolves it: a picked page wins when its URL is set, otherwise Auto (`epkBaseForFormat`). **Owner
  decision 2026-11-05: the agent page is chosen by hand per venue — no automatic casino/corporate
  routing.** The `/agents/` page captures `?act`/`?track` and stamps its mailto links (EPK repo).
- **Data: 222 → 257 entries.** 35 adds; 54 in-place updates (25 same-name, 19 suffixed-name, 9 rooms
  inside property entries — Alexxa's, Cannery The Club, Aliante ETA, Pass Casino Silver Bar, GVR Hank's,
  Caesars Caspian's, Red Rock Rocks Lounge, House of Blues hall, Gold Coast lounge — plus Commonwealth).
  Updates fill **blank** email/phone/website only; conflicts keep the directory value and add a
  "confirm which is current" note (Backstage, Atomic Liquors, Stoney's, Orleans, Red Rock). Existing
  `verified: true` was never downgraded — the list's "prospect" is a pipeline status. Every touched
  entry's `extra` ends `LastVerified: 2026-11-05.` Excluded per the list: 9 Low Fit rooms, Double Down
  (dead list), Hawthorne (unopened), Blue Martini (relocating), SAHARA Theatre (touring only), Don't
  Tell Mama (closed — dead list). New-room regions follow the property's existing entry where one exists.

Verification: `npm test` → 288/288 (+5: hand-picked EPK page incl. no-URL fallback and legacy
venues; solo/duo routing incl. utm + blank-URL fallback; act-fit
validity, pipeline carry-through, no property duplicates, no `verified` downgrade; curated fit beats
heuristic incl. `late_shift` note; matcher generic/wrong-town rejection with prefix behaviour kept);
Babel compile clean; headless Playwright drive of the real app → 12/12, 0 page errors (Sync from
`epk.json` fills + persists `soloDuoUrl` and `agentUrl`, Grey Witch set to Agent by hand links to
`…/agents/?act=late_shift&track=…` while untouched venues stay on Auto, directory shows 257 rows, ECHO/Dustland/Grey Witch add
with `duo`/`late_shift`/`late_shift`, ECHO previews `…/solo-duo/?act=duo&track=…`, Dustland
`…/venues/?act=late_shift&track=…`).

---

## 10. Gmail API integration (BUILT 2026-07 — see §9j; spec kept for reference)

**Goal.** Close the outreach loop: replace fire-and-forget `mailto:` with real sends
through the user's Gmail, and detect replies automatically so the pipeline advances
itself (contacted → responded) and follow-up nagging stops the moment a buyer answers.
This is the top-priority unbuilt item from the 2026-07 recommendations pass (§9i built
the measurement half; this builds the sending/detection half).

### Architecture (respect the app's constraints)
- **No backend.** Everything runs client-side in the single file (one build step since §9bh).
- **Auth**: Google Identity Services (GIS) token client —
  `https://accounts.google.com/gsi/client`, `google.accounts.oauth2.initTokenClient`.
  Load this script **lazily** (inject the tag only when the user clicks "Connect
  Gmail") so the app keeps working fully offline/unconnected.
- **API**: plain `fetch` against the Gmail REST API with the Bearer token — do NOT
  pull in the heavy `gapi` client library.
- **Scopes** (least privilege): `gmail.send` + `gmail.readonly`.
- **User setup**: each user supplies their own OAuth **Client ID** (they create a free
  Google Cloud project, enable the Gmail API, add an OAuth consent screen + a Web
  client with their hosting origin). Ship a step-by-step help block in the UI.
  Store `{ clientId, connectedEmail }` in a new LS key `setlist_gmail_v3`.
- **Tokens**: keep the access token **in memory only** (≈1 h expiry); re-acquire via
  `tokenClient.requestAccessToken({ prompt: '' })` for silent refresh. Never persist
  tokens to localStorage.

### Sending
- Build an RFC 2822 message (To/Subject/body from the compose overlay state), UTF-8,
  base64url-encode, `POST /gmail/v1/users/me/messages/send` with `{ raw }`.
  Start with `text/plain`; HTML multipart is a later nicety.
- On success, extend the venue's `contactLog` sent entry with `{ threadId, messageId }`
  (schema is additive — older entries without these still work everywhere).
- Compose overlay (`composeSend` in `VenueModal`): when connected, add a primary
  "Send via Gmail" action; keep mailto/Gmail-web/Copy/Mark-sent as fallbacks.
  The existing `recordOutreach` already handles status bump + logging — reuse it.

### Reply detection
- On venue-modal open (and/or app mount), for venues whose log has sent entries with
  `threadId` and whose status is still `contacted`:
  `GET /gmail/v1/users/me/threads/{threadId}?format=metadata&metadataHeaders=From`.
  If the thread contains a message whose `From` is not the connected user → call
  `onUpdateVenue` with `status: 'responded'`. The §9i status-event logging then feeds
  the Outreach Performance dashboard automatically — no extra wiring.
- Throttle: check at most ~50 threads per open, sequentially; skip venues checked in
  the last few hours (stamp `lastReplyCheckAt` on the venue).

### Where things live (current code map)
- Compose machinery: `VenueModal` in `index.src.html` — `fillTemplate`, `openCompose`,
  `composeSend`, `recordOutreach` (all near the top of the component).
- Status-transition logging: `updateVenue` in the App component (search
  `kind: 'status'`).
- Dashboard that consumes the data: `renderAnalyticsTab` → `outreachSection`
  (search `Outreach Performance`).
- Settings UI candidates: the EPK & Templates tab (`renderSettingsTab`) or a small
  "Gmail" block inside the compose overlay footer.

### Verification recipe (sandbox cannot reach Google)
The agent proxy 403s `accounts.google.com` / `googleapis.com`, so live OAuth cannot
run here. Follow the established pattern (§2 + the 2026-07 passes): Babel
compile-check, `npm test`, then the headless Playwright drive with
`page.route('**/gmail/v1/**', …)` fixtures — assert (1) send POST carries a base64url
`raw` and logs `threadId`, (2) a fixture thread containing a foreign `From` flips the
venue to Responded and shows up in the dashboard, (3) disconnected state leaves every
existing compose path untouched, 0 page errors. Screenshot the connected compose
overlay for the PR.

### Out of scope for the first PR
Open/click tracking, HTML templates, attachments (link the EPK instead), scheduled
sends, and multi-account support. Keep the first PR: connect → send → detect → done.


---
