# TacRecall: Plan of Action

> **Frozen: the original design from October 2026.** The app has moved on (for example: no confusables drill, Drills became Test, Learn has no category picker). For how the app works today, read [HOW_IT_WORKS.md](HOW_IT_WORKS.md); for decisions, [PROJECT_STATUS.md](PROJECT_STATUS.md) and [HISTORY.md](HISTORY.md). Where they disagree with this file, they win. Don't update this file.

## 1. Scope
- Users: one learner, possibly shared with a few classmates. No accounts and no backend.
- Content: BSSA (Buckeye State Sheriffs Association) signals and codes from `src/agencies/bssa/signals_codes.json`.
- Test format: the test may ask in either direction (number to meaning, or meaning to number), so the app trains both.
- Exam date: set by the learner in the app. The scheduler uses it.
- Platform: an installable web app (PWA) that works offline on phones and laptops. The main target is an iPhone, using Safari and installed to the home screen, so design and testing focus on iOS Safari first.
- Out of scope: notifications and pop-up questions. Real notifications on iPhone would need a push server, and we chose not to include them.
- Agencies: the app is built so more agencies can be added, but only BSSA ships. The agency picker shows BSSA as its only option.

## 2. Content facts that shape the design
- There are 53 signals and 68 codes. That makes 121 items, or 242 cards counting both directions.
- Every BSSA signal is an odd number and every code is even. The app teaches this rule first.
- Letter suffixes mark variants of a base meaning. For example, 28 is Fire, and 28A through 28D are Vehicle fire, Structure fire, Person possibly inside, and Explosion. Each family is taught together as one chunk.
- Confusable items to drill:
  - Signal 53 and Code 76 both mean "Mental".
  - Base items and their "in progress" variants: 12/12A, 36/36A, 50/50A.
  - 56A vs 56B.
  - The record checks: 7, 7A, 11, 11A.
  - Service status: 33, 35, 37.

## 3. Learning principles the app implements
1. **Retrieval practice:** the learner always produces an answer before seeing it. There is no passive card flipping.
2. **Spaced repetition** with FSRS, using the `ts-fsrs` library.
3. **Interleaving and discrimination:** signals and codes are mixed together, and confusable items are drilled side by side.
4. **Elaboration and generation:** each card has a mnemonic field the learner writes himself. Items are chunked by family and category.
5. **Immediate corrective feedback** after every miss.
6. **Desirable difficulty:** new cards use multiple choice (recognition). Cards move to typed answers (production) as they stabilize.
7. **Dual coding:** each item can show a picture of what it means (toggleable), and prompts can optionally be spoken with text-to-speech.

All modes write to the same memory model, so the learner can use whichever modes he likes without losing progress tracking. The modes give variety. They are not meant to match a "learning style", because research does not support style matching (Pashler et al., 2008).

## 4. Study loop

```mermaid
flowchart TD
    Home[Dashboard] --> Daily[Daily Session]
    Daily --> Due{Due reviews?}
    Due -->|yes| Review[Retrieval prompt]
    Due -->|no| NewChunk[Learn new family chunk]
    NewChunk --> Intro[Intro card plus mnemonic]
    Intro --> Review
    Review --> Grade[Auto-grade: correctness plus time]
    Grade --> Feedback[Immediate feedback]
    Feedback --> FSRS[ts-fsrs reschedule]
    FSRS --> Due
    Grade -->|repeated misses| Confuse[Confusable pair drill]
```

- **Grading:** answers are graded automatically, not by self-rating.
  - Multiple choice uses 4 options. The wrong options come from the same category or family.
  - Meaning-to-number answers must match exactly.
  - Number-to-meaning answers use fuzzy matching (normalized words plus edit distance). An "I was right" override is available.
  - Response time only decides between the Good and Easy ratings for a correct answer.
- **Exam mode:** when the exam is close, intervals are capped so every card comes up again before the exam date. Target retention rises to about 0.95.
- **Speed drill:** a timed, three-strike mode. It is always available. If the set is not yet solid, the page warns that a miss or a timeout still counts as a review.
- **Audio mode:** text-to-speech prompts with optional radio static and speed levels.

## 5. Architecture

### Agency extensibility
- `src/agencies/registry.ts` exports a list of `AgencyConfig` entries. Today the list has one entry, `bssa`.
- `AgencyConfig` holds:
  - `id` and `shortName` ("BSSA")
  - `fullName` ("Buckeye State Sheriffs Association") and `state` ("OH")
  - `decks` (the signals and codes sources, each with its `kind`)
  - optional agency-specific lessons, such as the odd/even rule
  - optional manual overrides for categories, families, and confusables
- Each agency is one self-contained folder, `src/agencies/<id>/`, holding its raw data (`signals_codes.json`), its adapter (`index.ts`), and its images (`images/`). The adapter normalizes the data into a shared `Item` shape. Adding an agency means adding a folder and one line in the registry.
- Every ID is namespaced by agency, for example `bssa:signal:7A` for an item and `bssa:signal:7A:forward` for a card. Progress data from two agencies can never collide.
- Settings store `activeAgencyId`, which defaults to `bssa`. All screens read from the active agency. None of them hardcode BSSA.

### Local-only storage
- All progress lives in the browser's IndexedDB, managed through Dexie. Each person's progress stays on his own device and browser, so two people never conflict.
- Two people sharing the same browser profile would share progress. That is not a goal and needs no support.
- On first launch the app calls `navigator.storage.persist()` and prompts the learner to install it to the home screen. On iOS, Safari can delete storage for sites that are used rarely and not installed.
- The settings screen has a JSON export/import for progress. It serves as backup and lets the learner move to a new device.
- The settings screen also has a "Delete all my data" button with a confirmation step. It clears the Dexie database and settings. The learner can also remove data through browser settings, or by uninstalling the home-screen app. Persistent storage only blocks automatic cleanup by the browser. It never blocks the user.

### Stack
- Vite, React, TypeScript, and Tailwind.
- `ts-fsrs` for scheduling.
- Dexie (IndexedDB) for storage.
- `vite-plugin-pwa` for offline use.
- Web Speech API for text-to-speech, and Web Audio API for static.
- Vitest for tests.
- Deploy to GitHub Pages.

### Layout
- `src/agencies/`: the registry, plus `bssa/` with the raw data, the adapter, category, family, and confusable overrides, lessons, and images.
- `src/data/`: shared `Item` and `Card` types and the normalization helpers.
- `src/srs/`: the FSRS wrapper, queue builder, exam-date logic, and grading.
- `src/modes/`: Learn, Review, Confusables, SpeedDrill, Audio, and Dictionary.
- `src/state/`: the Dexie database, settings (including `activeAgencyId`), export/import, and delete-all-data.

## 6. Phases
1. **Setup:** create the tracking docs and scaffold the app.
2. **Data layer:** build the agency registry and the BSSA adapter. Normalize items with namespaced IDs, then assign categories, families, and the confusable map. Add unit tests.
3. **Core loop:** build Learn mode (family chunks of about 5 items, plus the odd/even lesson) and Review mode (FSRS, auto-grading, feedback).
4. **Dashboard and dictionary:** daily queue and streak, mastery by category, forecast toward the exam date, weak spots, agency picker (BSSA only), search.
5. **Extra modes:** confusables drill, speed drill, and audio mode.
6. **Polish and ship:** offline PWA support and persistent storage, export/import and delete-all-data, iOS home-screen icon and safe-area layout, testing in iPhone Safari, deployment.
