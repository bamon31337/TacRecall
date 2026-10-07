# TacRecall: Project Status

Living tracker for the project. Read this first when resuming work, and update it before ending a session. The reference design is in [PLAN.md](PLAN.md).

## Current phase
Phase 6: Polish and ship. All features are built. Remaining: commit and push, turn on GitHub Pages, and test on a real iPhone.

## Phase checklist

### Phase 1: Setup
- [x] Tracking docs (`docs/PLAN.md`, `docs/PROJECT_STATUS.md`, `AGENTS.md`)
- [x] Scaffold Vite + React + TypeScript + Tailwind + vite-plugin-pwa + Vitest

### Phase 2: Data layer
- [x] Agency registry with BSSA as the only entry
- [x] BSSA adapter: normalize `bssa/signals_codes.json` into namespaced items
- [x] Categories, families, confusable map
- [x] Unit tests

### Phase 3: Core loop
- [x] FSRS wrapper, queue builder, exam-date logic
- [x] Objective grading (multiple choice, exact, fuzzy)
- [x] Learn mode (family chunks, odd/even lesson, mnemonic field)
- [x] Review mode with feedback

### Phase 4: Dashboard and dictionary
- [x] Daily queue, streak, mastery by category, forecast, weak spots
- [x] Agency picker (BSSA only)
- [x] Searchable dictionary

### Phase 5: Extra modes
- [x] Confusables drill
- [x] Speed drill (gated on accuracy)
- [x] Audio mode (text-to-speech, optional static)

### Phase 6: Polish and ship
- [x] Offline PWA and persistent storage request
- [x] Export/import and delete-all-data
- [x] iOS home-screen icon and safe-area layout
- [x] Phone-width testing in a desktop browser
- [ ] Testing on a real iPhone (Safari and home-screen app), including read-aloud and static audio
- [x] Deploy workflow (`.github/workflows/deploy.yml`)
- [ ] Commit, push, and set GitHub **Settings → Pages → Source** to **GitHub Actions**

## Decision log

| # | Date | Decision | Reason | Alternatives considered |
|---|------|----------|--------|-------------------------|
| 1 | 2026-10-07 | Installable web app (PWA) | Works offline on iPhone and laptop, free hosting, no app store, fastest to build | React Native / Expo native app |
| 2 | 2026-10-07 | FSRS scheduling via `ts-fsrs` | Current state of the art, used by Anki | Hand-modified SM-2 with latency scaling |
| 3 | 2026-10-07 | Local-only storage (IndexedDB via Dexie), JSON export/import for backup | One learner, no accounts needed; each device is independent so users never conflict | Supabase / cloud sync |
| 4 | 2026-10-07 | Architecture supports multiple agencies; only BSSA ships | Keeps the door open without extra scope; picker shows BSSA only | Hardcoding BSSA; full multi-agency support with importers |
| 5 | 2026-10-07 | No notifications or pop-up questions | Real notifications on iPhone need a push server; not worth it | Web Push with a cron server; in-app pop-ups |
| 6 | 2026-10-07 | iPhone (Safari, home-screen install) is the main target | The learner uses an iPhone | Android-first, desktop-first |
| 7 | 2026-10-07 | Objective auto-grading instead of self-rating | Self-ratings tend to be generous; time only nudges Good vs Easy | Again/Hard/Good/Easy buttons |
| 8 | 2026-10-07 | Deck size is 53 signals + 68 codes = 121 items, 242 cards | Counted from `bssa/signals_codes.json`; earlier estimates were off | — |
| 9 | 2026-10-07 | `HashRouter` for routing | GitHub Pages has no server-side rewrites; hash URLs work everywhere, including the home-screen app | `BrowserRouter` with a 404.html redirect hack |
| 10 | 2026-10-07 | Host on GitHub Pages via GitHub Actions, base path `/TacRecall/` (overridable with `BASE_PATH`) | Free, repo already on GitHub | Netlify, Vercel, Cloudflare Pages |
| 11 | 2026-10-07 | Memory hooks auto-save (debounced) and save on leave | Relying only on blur lost text on iPhone when navigating away | Explicit Save button |
| 12 | 2026-10-07 | Speed, audio and look-alike drill answers update FSRS like normal reviews | One source of truth for memory strength; a missed answer is real evidence. Side effect: 3 timeouts in a speed round can re-lock that category | Practice-only drills that don't affect scheduling |
| 13 | 2026-10-07 | Typos and near-misses grade as "close" (FSRS Hard), with an "I was right" override | Rewards recall without letting sloppy spelling look perfect | Strict exact match; self-rating |
| 14 | 2026-10-07 | In the coding sandbox, run `vite build` / `vite preview` with full permissions | They hang silently inside the sandbox; `tsc -b` and `vitest` are fine | — |

## Open questions
- Exam date: unknown; the learner sets it in the app.
- Should unanswered speed-drill timeouts count as lapses (current behavior) or be ignored for scheduling? Revisit after real use.

## Known data issues
- Signal 53 and Code 76 both mean "Mental". The app flags them as confusable and shows the odd/even rule as the tiebreaker.

## Session log
- 2026-10-07: Planned the app and created tracking docs.
- 2026-10-07: Built the full app (phases 1–6): data layer, FSRS scheduling with exam-date clamping, grading, Learn/Review, dashboard, lookup, look-alike / speed / audio drills, settings with backup and delete-all, PWA icons and manifest, and the GitHub Pages workflow. Tested at phone width in a desktop browser. Fixed during testing: memory hooks not saving, feedback buttons below the fold, stem matching ("patroling"), speed-drill timer never firing and round never ending, and overlapping numbers in Lookup. 35 unit tests pass and the production build works under `/TacRecall/`. Next: push, enable Pages, test on the iPhone.
