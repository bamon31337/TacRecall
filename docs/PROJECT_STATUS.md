# TacRecall: Project Status

Short, current state of the project. Read this first when resuming work and update it before ending a session. How the app works is in [HOW_IT_WORKS.md](HOW_IT_WORKS.md); the full decision log and session history are in [HISTORY.md](HISTORY.md).

## Current phase
Shipped and live at https://bamon31337.github.io/TacRecall/. Every push to `main` deploys (see [DEPLOY.md](DEPLOY.md)). Now: real-device testing and fixes from real use.

## Open items
- [ ] Test on a real iPhone (Safari and the home-screen app), including read-aloud, the radio voice, and offline use
- [ ] Look at the pictures on the iPhone and replace any that don't work (`npm run images`)

## Decisions in force
One line each; the number points to the full entry (reasons and alternatives) in [HISTORY.md](HISTORY.md). Don't reverse one without the user agreeing. When one changes, append a new row to the HISTORY.md decision table and update the line here.

**Platform and data**
- Installable web app (PWA), iPhone Safari home-screen first (1, 6). No notifications (5).
- Local-only storage in IndexedDB via Dexie; JSON export/import for backup (3).
- Multi-agency architecture, BSSA only; each agency is one folder in `src/agencies/<id>/` (4, 15).
- `HashRouter` (9). Hosted on GitHub Pages from a public repo via GitHub Actions, base `/TacRecall/` (10, 56). Never change the site address once people are using it (58).
- Radio voice is Kitten TTS nano, downloaded on first use; it and its engine are not in the install download (41, 54).

**Scheduling and grading**
- FSRS via `ts-fsrs` (2). Objective auto-grading, no self-rating (7). Typos grade as close (Hard) with an "I was right" override (13); "I mis-tapped" does the same for multiple choice (52).
- "/" or "or" meanings need the full meaning when typed (49). Accepted synonyms include DOA, K9, Hazmat, tech (48).
- Speed and radio answers update FSRS like normal reviews (12).
- Tests and the exam update FSRS only for items already learned; unlearned items are scored only; tests don't re-queue misses (20, 48).
- Matching: boards of 5, forward card, first try counts, Good or Again only (22).
- Peeking at a hook caps the rating at Hard; hook display is after / hint / hidden (23).
- Learn-ahead window is 2 minutes (46). Review offers batches of 20 when more than 20 are ready, most overdue first (51).

**Mastery and copy**
- New → Learning → Familiar (stability ≥ 5 days) → Strong (≥ 21 days); an item is only as strong as its weaker direction (25).
- Home shows "ready now" / "later today", not "due"; no pace estimate (21). "Remembered both ways", not "solid / recall" (29).
- Questions hide "Signal"/"Code" except for items whose meaning exists on both lists (19).

**Pages and modes**
- Tabs: Home, Learn, Review, Test, Lookup (42).
- Learn: next curriculum chunk in a fixed order, no category picker (26). Families as a one-group-at-a-time grid; no look-alike browser (43, 44). Goal-done message with "Learn N more anyway" (55).
- Review: the schedule, weak spots, exam-miss practice, and ungraded flashcards (42). Flashcards shuffle the full deck, follow picture/hook settings, buttons under the card plus swipe (34, 37).
- Test: final exam first, short presets (learned items only), saved custom tests, recent scores, radio and speed (36, 42, 43, 47). Speed is never locked, only warned (38). The exam saves after every answer and can be resumed (50).
- Nothing outside Learn introduces new cards; speed and radio quiz only items met in Learn (30, 39).
- Lookup keeps the search while open; Back retraces item jumps (53).

**Look and settings**
- Paper/ink tokens, one orange accent, SVG icons, no emoji (24). Home "up next" uses a left accent bar (28).
- Theme: light, dark, or system (32). Pictures and hooks are set only in Settings (35). Sound: Clear or Radio, female or male, used everywhere audio plays (40, 45).
- Pictures: one AI picture per item, 480×360 WebP, loaded on demand, replaceable with `npm run images` (17, 18). Memory hooks use an explicit Save button (16).

## Open questions
- Exam date: unknown; the learner sets it in the app.
- Should speed-drill timeouts count as lapses (current behavior) or be ignored for scheduling? Revisit after real use.
- The main JS bundle is just over Vite's 500 kB warning (165 kB gzipped). Fine for now; code-split if it grows.

## Known data issues
- Signal 53 and Code 76 both mean "Mental". The app flags them as confusable and shows the odd/even rule as the tiebreaker.

## Recent sessions
Older sessions are in [HISTORY.md](HISTORY.md). Keep the last three or so here and append every session there too.

- 2026-11-29: Bug pass with a scripted phone-width walkthrough; fixes logged as decision 48.
- 2026-11-29: Built decisions 49–55 (exam resume, review batches, "I mis-tapped", Lookup Back, smaller install, polish). 55 tests pass.
- 2026-11-29: Deployed: repo made public, Pages enabled, first successful deploy (56). Workflow actions updated. Docs restructured (57): `HOW_IT_WORKS.md`, `DEPLOY.md`, short README and status, history in `HISTORY.md`.
