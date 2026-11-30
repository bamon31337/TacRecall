# TacRecall: Project History

The full record: every phase checklist, every decision with its reasons and alternatives, and every session. Earlier entries are never edited; a changed decision gets a new row that names the one it replaces.

Agents do not need to read this file at the start of a session; [PROJECT_STATUS.md](PROJECT_STATUS.md) has the short version. Open it when you need the reasoning behind a decision, and append new decision rows and session lines to the end of their sections.

Decisions 1–55, the checklists, and the session log up to the deploy were moved here from `PROJECT_STATUS.md` on 2026-11-29.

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
- [x] Speed drill (warning when the set is not solid yet; not gated)
- [x] Audio mode (text-to-speech, optional static)

### Phase 6: Polish and ship
- [x] Offline PWA and persistent storage request
- [x] Export/import and delete-all-data
- [x] iOS home-screen icon and safe-area layout
- [x] Phone-width testing in a desktop browser
- [ ] Testing on a real iPhone (Safari and home-screen app), including read-aloud and static audio
- [x] Deploy workflow (`.github/workflows/deploy.yml`)
- [x] Commit, push, and set GitHub **Settings → Pages → Source** to **GitHub Actions**

### Round 2: feedback changes
- [x] Agency data, pictures and adapter in one folder (`src/agencies/bssa/`)
- [x] Pictures for all 121 items (AI-generated WebP), show/hide setting, script for supplying your own
- [x] Hand-crafted restyle: design tokens, light/dark, SVG icons, no emoji
- [x] Learn hub: next set in fixed order (no category picker), flashcards, rules tucked at the bottom
- [x] Review hub: ready now vs later today, practice run, custom test, final exam
- [x] Matching question type; tests with per-category results and history
- [x] Memory hook Save button; hook display after answering / as a hint / hidden
- [x] Signal/Code label hidden in questions; pace estimate removed
- [x] Clearer mastery communication (item / category / overall), both directions required for “remembered both ways”
- [ ] Look at the pictures on the iPhone and replace any that don't work

### Round 3: IA and copy
- [x] Home: no inverted study card; left accent bar for “up next”; drop solid/recall pairing
- [x] Learn vs Review split: Learn introduces, Review schedules and tests, final exam is not a tab
- [x] Lookup: dots only in the list, each-direction explainer, clickable family / look-alikes
- [x] Drills: type-it-out, letter families, weak spots stay on Drills; look-alikes no longer introduce cards
- [x] Mastery algorithm reviewed and documented in README

### Round 4: settings, flashcards, tests
- [x] Theme setting: light, dark, or follow the system
- [x] Final exam removed from Home
- [x] Flashcards shuffle the full deck and follow picture / hook settings
- [x] Pictures and hooks live only in Settings
- [x] Review presets differ from the final exam; custom tests can be saved

### Round 5: flashcard controls
- [x] Next and Previous stay with the card; family, look-alikes, and the memory hook sit below them
- [x] Swipe left or right to change cards; the buttons stay

### Round 6: bug pass and finishing touches
- [x] Bug pass with a scripted phone-width walkthrough
- [x] Resume an interrupted final exam
- [x] Review in batches of 20 when a lot is waiting
- [x] "I mis-tapped" on wrong multiple-choice answers
- [x] Lookup keeps the search and Back retraces item-to-item jumps
- [x] Speed drill end screen says why the round ended and lists misses
- [x] Home prompts once the exam date has passed
- [x] Radio voice code kept out of the install download
- [x] Polish: Learn goal message on the tab, letters rule timing, sticky Start in the custom test, steady flashcard height, Match disables direction, no duplicate family lists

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
| 25 | 2026-10-07 | Mastery is New → Learning → Familiar → Strong; Familiar/Strong require both directions graduated. UI shows solid counts and stacked mastery bars instead of calling “introduced” “learned” | One Learn pass ≠ mastered; both number↔meaning matter | Keeping the old “X/121 learned” counter |
| 26 | 2026-10-10 | Learn has no category picker. Next set is always the next unread curriculum chunk. Flashcards also have no category filter. | Small categories are easy to memorize in a sitting and inflate short-term scores without lasting. A fixed order interleaves signals/codes and keeps families together. | Category picker; user-chosen Learn path |
| 27 | 2026-10-10 | Tests and the final exam live only on Review (plus a quiet Home shortcut). Final exam is not a tab. Learn does not offer a full test. | Learn vs Review were overlapping; the real test is typed, all items, score at the end. | Tests on both hubs; exam as a sixth tab |
| 28 | 2026-10-10 | Home “up next” card uses the same paper/surface colors as other cards, plus a left accent bar. No inverted ink fill and no accent-soft wash. | Inverted contrast was too dark in light mode and too light in dark mode. | Inverted `bg-ink`; accent-soft fill |
| 29 | 2026-10-10 | User-facing copy says “remembered both ways” instead of pairing “solid” with “recall” on category rows. Predicted recall is phrased as “if you took the test right now”. | “Solid vs recall” read as two competing scores. | Keeping “solid / recall” |
| 30 | 2026-10-10 | Look-alike and family drills quiz only items already started in Learn. They no longer call `introduceItems`. | Drills were skipping the first meeting and mnemonic for the rest of a set. | Practice-only drills; introducing from drills |
| 31 | 2026-10-10 | Drills add “Type it out” (exam-like production) and “Letter families” (discrimination within 28 / 28A–D etc.). Weak spots and exam misses stay under Drills. | Production and family discrimination are the two highest-value extras beyond spaced review. | More category pickers; making exam its own tab |
| 32 | 2026-10-11 | Theme is a setting: light, dark, or system. System stays the default. | The app only followed the phone, with no way to override it. | Always dark; a toggle with no system option |
| 33 | 2026-10-11 | Final exam is only on Review, not Home. | Home should stay the daily queue. The exam was competing with Learn and Review. | Keeping the quiet Home shortcut |
| 34 | 2026-10-11 | Flashcards always shuffle the full deck. The “ones I’ve started” filter is gone. Pictures and hooks follow the global settings: pictures only with the meaning, hook hidden / as a hint / after the flip. | A started-only deck was a handful of cards and felt like a category quiz. Flashcards were ignoring the hook setting. | Keeping a started-only option |
| 35 | 2026-10-11 | Pictures and memory hooks are edited only in Settings. Learn, Review, and the custom test no longer repeat those controls. | They are one global setting. Repeating them at the bottom of two pages looked like per-page options and was easy to miss. | Leaving a copy on each page |
| 36 | 2026-10-11 | Review’s tests are short presets (quick mix, write the meaning, write the number) plus saved custom setups. The final exam is last and unhighlighted. The full “practice run” is removed. The builder remembers the last setup. | The practice run was a 121-question near-copy of the exam. Presets show the answer after each question; the exam waits until the end. | Caching only the last run, with no named saves |
| 37 | 2026-10-11 | Flashcard Next and Previous sit directly under the card. Family, look-alikes, and the memory hook render below those controls. A horizontal swipe also changes the card. | A long family list was pushing the buttons below the fold, which slowed a confident pass. | Buttons pinned to the bottom of the screen; dropping the buttons and using swipe only |
| 38 | 2026-10-11 | Drills keep letter families, look-alikes, radio, and speed, and stay their own tab. Type-it-out is removed. Weak spots and exam misses move to Review. Speed is never locked; a warning shows when the set is not solid both ways at about 85% predicted recall. | Typing is already the Review presets and the final exam. Weak spots and exam misses are more review, not a different skill. The four that remain train discrimination and answering under worse conditions, which would clutter the Review page. A lock kept speed unused until a category was already strong. | Folding every drill into Review; keeping type-it-out; adding another drill (odd/even, or a per-category sprint — both already exist as the Learn rule and the custom test) |
| 39 | 2026-10-11 | Letter-family and look-alike lists show every set. The quiz still only asks items already started in Learn. | Hiding unstarted sets made the list look like those were the only groups. | Quizzing items that have not been through Learn |
| 40 | 2026-10-11 | Speaker (female or male) is a setting and applies to clear speech. Radio ear training can be Clear (the phone's voice) or Radio. Radio synthesizes the call with eSpeak and plays it through a narrowband channel, because a webpage cannot reshape the phone's built-in voice. | Static behind an untouched voice still sounded like plain text-to-speech. | A large neural voice model; shipping recordings of the Mac's system voice |
| 41 | 2026-10-11 | Radio calls use Kitten TTS nano (about 30 MB, downloaded on first use and kept on the device). Male is Bruno, female is Luna, played through a handheld-speaker channel. | eSpeak through the earlier channel sounded like a store intercom. | Keeping eSpeak; an 80 MB higher-quality model |
| 42 | 2026-10-11 | The Drills tab becomes Test. Learn introduces the next set and shows letter families and look-alikes as reading lists, not quizzes. Review is only the schedule, plus weak spots and ungraded flashcards. Test is the presets, saved custom tests, the final exam, recent scores, radio, and speed. Category mastery stays on Home. | A two-choice family quiz does not match a typed exam. Review and testing were the same page, so a score and the daily queue competed. Flashcards are retrieval of a known deck, including unlearned cards, so they sit with Review. Category bars are a progress picture; putting them on Learn would look like the category picker we removed. | Keeping family and look-alike quizzes; leaving tests on Review; moving category bars onto Learn |
| 43 | 2026-10-11 | Side by side shows one group at a time (a number index, then that group's meanings). Test leads with the final exam, puts the short presets in a grid, and puts radio and speed in one split panel. | Opening every family at once was a wall of text. A second stack of the same cards did not read as a different kind of practice. | Keeping the disclosure lists; leaving radio and speed as more list rows |
| 44 | 2026-10-11 | Learn drops the look-alike browser. Families are an equal-width grid, one group at a time, with every row in the same weight. The daily goal is the bar and the count, at the top, and it disappears once every item has been met. | Look-alikes already appear on the item you are meeting and in Lookup. A second list on Learn was a concept the curriculum does not use. The goal bar is about new items, so it has nothing to show when the deck is introduced. | Keeping look-alikes beside families; leaving the goal explanation under the bar |
| 45 | 2026-10-11 | Settings has a Clear or Radio sound choice. Hear it, questions read aloud, and audio tests use it, along with the speaker and speed. Radio ear training starts from that choice and can still switch for one round. | Hear it was always the phone's clear voice, so picking a sound never reached learning, review, tests, flashcards, or lookup. | A separate voice for each page; leaving radio only on ear training |
| 46 | 2026-10-11 | The learn-ahead window is 2 minutes, not 20. A correct first answer (due in about 10 minutes) waits for Review later today. A miss (due in about a minute) still comes back before the quiz ends. | A 20-minute window treated that 10-minute step as ready now, so a 10-question check became more than 20 and "later today" almost never appeared. | Keeping the 20-minute window |
| 47 | 2026-10-11 | The short tests (quick mix, write the meaning, write the number) only include items already met in Learn. The final exam is still the full list. A custom test can still include unlearned items. | A new learner opening Quick mix was scored on the whole 121, including material the curriculum had not introduced. | Leaving the presets on the full deck |
| 48 | 2026-11-29 | Practicing exam misses scores items not yet met in Learn but does not schedule them, like every other test. Typed answers also accept "dead on arrival", "canine", "K-9", "hazardous materials", and "tech". | The misses drill was adding unlearned items to Review behind the learner's back (against #20). Those answers are correct and were being marked wrong. | Letting the misses drill introduce items |
| 49 | 2026-11-29 | Typed answers for "/" or "or" meanings need the full meaning; one side is still wrong (user's call). | The real test may require the whole meaning; "I was right" covers genuine edge cases. | Accepting either side |
| 50 | 2026-11-29 | The final exam saves after every answer and offers Resume on the exam screen and the Test tile. Finishing, quitting, or starting a new exam clears it. | A 121-question exam on a phone gets interrupted; losing progress meant starting over. | Not saving; saving on every tab of the app |
| 51 | 2026-11-29 | When more than 20 reviews are ready, Review offers "Do 20 now" (most overdue first) next to "All". The done screen offers the next batch. | A long backlog after time away is discouraging as one unbroken session. | A hard daily review cap (would let cards fade) |
| 52 | 2026-11-29 | Any wrong multiple-choice answer offers "I mis-tapped", which counts it right, like "I was right" for typing. | Small phone targets cause honest mis-taps that otherwise lapse a card. | No override for choice questions |
| 53 | 2026-11-29 | Lookup remembers the search and filters while the app is open, and Back on an item page goes to the previous page. "signal" or "code" in a number search narrows the kind. | Jumping through look-alikes and pressing Back used to dump the learner at an empty Lookup. | Encoding the search in the URL |
| 54 | 2026-11-29 | The radio voice script and engine are cached the first time Radio is used, not during install (install download about 570 KB instead of about 2 MB). | Most installs never use Radio; the first open on cellular should be light. | Precaching everything |
| 55 | 2026-11-29 | The Learn tab shows the "goal done" message with a "Learn N more anyway" link, so the in-session gate is skipped. The letters lesson appears with the first set that has a lettered item. Family members are not repeated as look-alikes. | Learners hit the same gate twice, met the letters rule before any lettered item, and saw the same items listed twice. | Leaving the gate inside the session |
| 56 | 2026-11-29 | The repository is public so GitHub Pages works on the free plan. Deploys stay on the existing GitHub Actions workflow (confirms #10). Live at https://bamon31337.github.io/TacRecall/ | Every earlier run built and tested fine, then failed at publishing because Pages was never enabled, and a private repo can't enable it without a paid plan. The history was checked for secrets first. | Cloudflare Pages or Netlify from the command line (new account, manual deploys); GitHub Pro |
| 57 | 2026-11-29 | Docs split: `README.md` (what it is, getting started, links), `docs/HOW_IT_WORKS.md` (study logic and code map, now the reference), `docs/DEPLOY.md`, a short `PROJECT_STATUS.md`, and this file for the full history. `PLAN.md` is frozen as the original design. | The status file was read in full every session and kept growing; the plan had drifted from the app. | Keeping everything in `PROJECT_STATUS.md`; rewriting `PLAN.md` |
| 58 | 2026-11-29 | Never change the site's address once people are using it | Progress is stored per web address (origin). A new address starts everyone at zero unless they export and import a backup. | — |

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
- 2026-10-07: Mastery UX (decision 25): replaced “learned” counts with New/Learning/Familiar/Strong, stacked bars on Home and Learn, Lookup badges plus both-direction detail. Solid = Familiar or Strong (both ways). 45 tests pass.
- 2026-10-07: Made mastery colors more obvious: Lookup shows colored dots + labels (gray/red/amber/green), thicker proficiency bars on Home, legend text tinted to match.
- 2026-10-07: Lookup filter for mastery level (Any / New / Learning / Familiar / Strong), combines with kind + search.
- 2026-10-10: Round 3 UX: Home contrast and daily-number copy; Learn is first-meeting only (no category pick, rules at the bottom); Review owns tests and the final exam; Lookup list is dots-only with a weaker-side explainer and clickable families; Drills add type-it-out and letter families, and no longer introduce unlearned items. FSRS/mastery reviewed and documented in the README. No scheduling thresholds changed — the algorithm was already sound; the confusing part was the UI.
- 2026-10-11: Theme setting (light / dark / system). Final exam off Home. Flashcards shuffle all 121 and follow picture and hook settings. Pictures and hooks only in Settings. Review uses short presets plus saved custom tests; the final exam is last and holds the score until the end.
- 2026-10-11: Flashcard Next and Previous stay under the card. Family, look-alikes, and the memory hook sit below them. Swipe left or right also changes the card.
- 2026-10-11: Trimmed Drills to letter families, look-alikes, radio, and speed (decision 38). Type-it-out is gone. Weak spots and exam misses moved onto Review. Speed no longer locks categories; it warns when the set is not solid, and still only quizzes items already met in Learn.
- 2026-10-11: Letter families and look-alikes list every set, with unstarted ones marked; the quiz still skips items not met in Learn (decision 39). Radio ear training is Clear or Radio, and Settings chooses a female or male speaker (decision 40). Radio runs eSpeak through a narrowband channel because the browser will not filter the phone's own voice. The engine file is Latin-1, so Vite rewrites it to UTF-8 when the config loads.
- 2026-10-11: Replaced the radio voice with Kitten TTS nano (Bruno / Luna) through a handheld speaker, because eSpeak sounded like a store intercom (decision 41). The model downloads once, about 30 MB, and stays on the device.
- 2026-10-11: Radio calls keep the last syllable of a number (the voice model was cutting off the end of "twenty-three"), and the first question in radio ear training speaks once.
- 2026-10-11: Voice speed Fast is clearly quicker than Normal. The menu step of 1.2 was too close, and through the radio voice it sounded the same.
- 2026-10-11: Replaced the Drills tab with Test (decision 42). Learn keeps the next set and adds letter families and look-alikes as reading lists. Review keeps the schedule, weak spots, and flashcards. Test holds the presets, custom tests, the final exam, recent scores, radio, and speed. Category mastery stays on Home.
- 2026-10-11: Side by side shows one group at a time. Test leads with the final exam, uses a grid for the short tests, and puts radio and speed in one panel (decision 43).
- 2026-10-11: Learn drops look-alikes, shows families as an even grid, and puts the daily-goal bar at the top with only the count. The next-set card says what a set is: up to 5 items, then the next one (decision 44).
- 2026-10-11: Hear it follows the Clear or Radio choice in Settings, with that page's speaker and speed. The same choice is used for read-aloud questions and audio tests. Flashcards and the final exam gained a Hear it button (decision 45).
- 2026-10-11: Walked a new learner through Home, Settings, Learn (rule, intro, quiz), Review, Test, flashcards, and Lookup at phone width. A 5-item "quick check" was asking 23 questions because every correct answer was due again inside the 20-minute learn-ahead window; that window is now 2 minutes, so a miss still returns in the quiz and a correct answer waits until later today (decision 46). Short tests now cover learned items only (decision 47). Also fixed: Next and Quiz me sitting under the tab bar on intro cards, Continue hidden after a wrong answer, the memory-hook placeholder cut off, Home telling a new learner to review first, study cards wrapping the description into the big number, and Lookup explaining a New item as if one side were already Learning. 54 tests pass.
- 2026-11-29: Bug pass with a scripted phone-width walkthrough of every page (no console errors). Fixed: exam-miss practice adding unlearned items to Review (decision 48); correct typed answers marked wrong (DOA, K9, Hazmat, technician); Home/Learn/Review counts frozen while the app sat open or in the background (now refresh each minute and on return); matching boards reshuffling on save, finished boards showing rows that weren't pairs, and the first-try count lagging a board; "Learn another set anyway" hitting the goal gate a second time; "signal 7" in Lookup also listing codes; the Lookup mastery filter clipped at 390 px; backup file named with the UTC date and no confirmation; exam results promising Review for unlearned items; short tests labeled "All items"; "Close enough" after "I was right" (now "Marked right"); damaged backups giving a raw error. 54 tests pass; production build works. Next: user picks which suggested improvements to build, then deploy.
- 2026-11-29: Built the approved improvements (decisions 49–55): exam resume, review batches of 20, "I mis-tapped", Lookup memory and real Back, Speed end screen, passed-exam prompt on Home, smaller install, and polish. Each was checked in the browser at 390 px. 55 tests pass; production build works (precache 573 KB). Next: deploy so a friend can use it.
- 2026-11-29: Deployed. Pushed the improvements, made the repo public, enabled Pages (source: GitHub Actions), and the first successful deploy went out; the site, service worker, and pictures load under `/TacRecall/` (decision 56). Updated the workflow's actions to current versions (Node 20 deprecation). Docs restructure (decision 57): new `HOW_IT_WORKS.md` and `DEPLOY.md`, shorter README and `PROJECT_STATUS.md`, history moved here, `PLAN.md` frozen.
