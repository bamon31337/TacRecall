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
- [x] BSSA adapter: normalize `src/agencies/bssa/signals_codes.json` into namespaced items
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

### Round 2: feedback changes
- [x] Agency data, pictures and adapter in one folder (`src/agencies/bssa/`)
- [x] Pictures for all 121 items (AI-generated WebP), show/hide setting, script for supplying your own
- [x] Hand-crafted restyle: design tokens, light/dark, SVG icons, no emoji
- [x] Learn hub: next set, pick a category, flashcards, full and custom tests
- [x] Review hub: ready now vs later today, weak spots, custom test builder (scope, direction, type, length)
- [x] Matching question type; tests with per-category results and history
- [x] Memory hook Save button; hook display after answering / as a hint / hidden
- [x] Signal/Code label hidden in questions; pace estimate removed
- [ ] Look at the pictures on the iPhone and replace any that don't work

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
| 15 | 2026-10-07 | Each agency is one folder: `src/agencies/<id>/` holds `signals_codes.json`, `images/` and `index.ts` (moved from `bssa/`) | Adding an agency means adding one folder and one registry line | Shared top-level data folder |
| 16 | 2026-10-07 | Memory hooks use an explicit Save button (with Cancel; unsaved text still saves on leave). Replaces #11 | User asked for a Save button; clear saved / not-saved state | Debounced autosave (#11) |
| 17 | 2026-10-07 | One AI-generated realistic picture per item, 480×360 WebP q58 (~1.7 MB total), loaded on demand and runtime-cached, not precached; on by default, can be turned off; never shown on number-to-meaning questions | Helps visual learners without bloating the install; the picture would give away forward answers | Precaching all pictures; icons only; user-supplied only |
| 18 | 2026-10-07 | Users can replace any picture with `npm run images -- <agency> <folder>` (files named `signal-7A.jpg` etc.) | Easy to swap pictures that don't work | Hand-editing assets |
| 19 | 2026-10-07 | Questions don't show "Signal"/"Code", except for items whose meaning exists in both lists (53 / 76 "Mental") | The label is a clue; the exception keeps those answerable | Always showing the kind |
| 20 | 2026-10-07 | Tests update FSRS only for items already learned; unlearned items count toward the score only. Tests don't re-queue misses | Tests measure; they shouldn't silently introduce cards | Practice-only tests; tests that introduce cards |
| 21 | 2026-10-07 | Removed the pace / projected-finish estimate; dashboard shows "ready now" and "later today" instead of "due" | Pace was just remaining ÷ new-per-day and ignored real behavior; "due" grew through the day and confused the learner | Keeping a refined estimate |
| 22 | 2026-10-07 | Matching boards of 5, recorded on the forward card, first try counts, rated Good or Again (never Easy) | Matching is easier than recall, so it shouldn't push intervals far | Not scheduling matching answers |
| 23 | 2026-10-07 | Hook display setting: after answering (default), as a hint, or hidden. Peeking at a hint caps the rating at Hard | Hooks help early but should fade for self-testing | Always shown |
| 24 | 2026-10-07 | Restyle: paper/ink tokens with one safety-orange accent, hairline borders, mono numerals, SVG icons, no emoji; category icons dropped | User wanted it to look hand-crafted rather than AI-generated | Keeping the gradient/emoji look |

## Open questions
- Exam date: unknown; the learner sets it in the app.
- Should unanswered speed-drill timeouts count as lapses (current behavior) or be ignored for scheduling? Revisit after real use.
- Are any AI pictures misleading or unclear? Replace them with `npm run images` after reviewing on the phone.
- The main JS bundle is just over Vite's 500 kB warning (165 kB gzipped). Fine for now; code-split if it grows.

## Known data issues
- Signal 53 and Code 76 both mean "Mental". The app flags them as confusable and shows the odd/even rule as the tiebreaker.

## Session log
- 2026-10-07: Planned the app and created tracking docs.
- 2026-10-07: Built the full app (phases 1–6): data layer, FSRS scheduling with exam-date clamping, grading, Learn/Review, dashboard, lookup, look-alike / speed / audio drills, settings with backup and delete-all, PWA icons and manifest, and the GitHub Pages workflow. Tested at phone width in a desktop browser. Fixed during testing: memory hooks not saving, feedback buttons below the fold, stem matching ("patroling"), speed-drill timer never firing and round never ending, and overlapping numbers in Lookup. 35 unit tests pass and the production build works under `/TacRecall/`. Next: push, enable Pages, test on the iPhone.
- 2026-10-07: Round 2 from user feedback (decisions 15–24): moved agency data into `src/agencies/bssa/`, added 121 AI pictures plus the `npm run images` script, restyled the whole app (light/dark, SVG icons), rebuilt Learn and Review as hubs with flashcards, a custom test builder (scope, direction, choice/typing/matching/audio, length), test history and per-category results, memory hook Save button and display modes, hid the Signal/Code label in questions, and replaced the pace estimate and "due" count with "ready now" / "later today". Checked at 390 px in light and dark. 43 tests pass; the build works and pictures are not precached. Next: push, enable Pages, test on the iPhone.
- 2026-10-07: Layout fix: centered the phone-width column on larger screens and rebuilt the shell so the bottom tab bar (Home / Learn / Review / Drills / Lookup) stays in a grid row instead of a fragile fixed overlay—scrollable main above, always-visible nav below, active tab marked with the orange accent.
