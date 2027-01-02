# Band Maverick Pro

(Formerly BandLeaderHQ, and Setlist Generator Pro before that. The repository keeps its old name.)

Leading a working band can mean doing five jobs in a day: bandleader, composer, arranger, musical director and
manager. Band Maverick Pro brings those roles together in one app that runs in the browser, online and offline.

- **Plan the gig:** gig profiles, player and sub profiles, and setlists built around energy, key and variety.
- **Write for your lineup:** rehearsal marks and notes per song, charts attached to it, and an arrangement guide to print.
- **Take the set onstage:** Stage Mode shows each song's chart, cues and notes, with foot-pedal page turns.
- **Find your next gig:** venue prospecting, outreach emails that fill in the venue's details, bookings and a press kit.

Charts, scores and recordings open in three companion apps: Chord Sheet Maker Pro, Chord Sheet Maker and Tab Translator Pro.

**Open the app: [bandmaverickpro.com/app](https://bandmaverickpro.com/app/)** (also at
[quantumq1981.github.io](https://quantumq1981.github.io/Setlist-Generator-v3.0.1-bandmgtpro/); songs saved at one address stay there until you use
"Move my songs"). [Opinions, not permission](https://bandmaverickpro.com/app/about.html) tells the story behind the name.

## Build and test

```bash
npm test                        # all tests, no install needed
npm install && npm run build    # compiles index.src.html into index.html; commit both
```

- Edit `index.src.html`. `index.html` is generated, and the tests fail if the two don't match.
- GitHub Pages serves this folder from `main` as it is, so a merge is live at once and every file here is public.
- `CLAUDE.md` is the engineering guide; `docs/history/` holds the change log. `DEPLOY.md` covers hosting. Older reports are in `docs/archive/`.
