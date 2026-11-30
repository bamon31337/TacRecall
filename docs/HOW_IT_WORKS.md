# How TacRecall works

This is the reference for what the app does and why. It is written for both learners who want to know why the app behaves the way it does, and developers who need to change it. Each section says what happens, why, and where it lives in the code.

For setup and deployment see [DEPLOY.md](DEPLOY.md). For decisions and their history see [PROJECT_STATUS.md](PROJECT_STATUS.md) and [HISTORY.md](HISTORY.md).

## 1. What is being learned

The BSSA list has 53 signals and 68 codes: **121 items**. The exam can ask either way, so each item is studied as **two cards**:

- **Forward**: see the number, produce the meaning (`7A` → "Stolen file check").
- **Reverse**: see the meaning, produce the number.

That is 242 cards. An item is only as strong as its weaker card, because knowing one direction does not mean you know the other.

Three facts about the list shape the whole design:

- **Odd numbers are signals, even numbers are codes.** It is taught first, and it settles Signal 53 vs Code 76, which both mean "Mental".
- **Letters are variants.** Code 28 is Fire; 28A–28D are kinds of fire. A base and its letters form a **family** and are always taught together.
- **Some items are easy to confuse** (7 / 7A / 11 / 11A, 33 / 35 / 37, 12 / 12A, and so on). These are **look-alikes**. They are used as the wrong answers in multiple choice and shown next to each other in Lookup.

Every ID is namespaced by agency: `bssa:signal:7A` is an item, `bssa:signal:7A:forward` is a card.

## 2. The daily loop

```mermaid
flowchart LR
    Learn["Learn: meet the next set"] --> Check["Quick check, both ways"]
    Check --> Sched["FSRS schedules each card"]
    Sched --> Review["Review: cards come back when due"]
    Review --> Sched
    Sched --> Test["Test: a score when you want one"]
```

| Tab | Job | Changes the schedule? |
|---|---|---|
| **Home** | Today's queue (ready now, later today, new left) and mastery by category | No |
| **Learn** | First meeting with new items, in a fixed order | Yes: creates the cards |
| **Review** | Brings back cards when they are due; weak spots; exam-miss practice; flashcards | Yes, except flashcards |
| **Test** | Short tests, saved custom tests, the final exam, radio ear training, speed drill | Yes, but only for items already learned |
| **Lookup** | Searchable dictionary with each item's mastery in both directions | No |

The intended day: do what Review has ready, then one or two Learn sets until the daily goal is met. Test whenever you want a number.

## 3. Learn: meeting new items

**What happens**

1. The app picks the **next set**. You don't choose it. Sets are at most 5 items and never split a family; a family larger than 5 becomes its own set.
2. If a rule applies, it is shown first: odd/even before the very first set, "letters are variants" with the first set that has a lettered item, and the "Mental" warning with the set containing 53 or 76.
3. **Intro cards** show each item with its picture, and you can write a memory hook (your own mnemonic).
4. A **quick check** asks every card in the set, both directions, shuffled so an item's two cards aren't back to back.
5. A miss comes back a few questions later in the same check. A correct answer is due again in about 10 minutes, so it waits for Review later today rather than repeating now.

**The fixed order.** Categories alternate between signals and codes: Unit Status, Traffic, Priority, Violent crimes, Contact, Property, Records, Fires, Assistance, People, Assignments. Inside a category, families go in number order.

**Daily goal.** 10 new items a day by default (Settings). It is a soft cap: after the goal, Learn says so and offers "Learn N more anyway".

**Why**

- *No category picker.* Picking a small category makes those few items feel easy in one sitting, which inflates short-term scores without making them last. A fixed order also takes away "what should I study?"
- *Alternating signals and codes* (interleaving) forces you to tell the two lists apart, which is what the exam asks.
- *Families together* (chunking): 28A–D are easier as "kinds of 28" than as four unrelated numbers.
- *Writing your own hook* (generation and elaboration): a mnemonic you make yourself is remembered better than one you are given.
- *A capped number of new items per day:* new cards create future reviews. Spreading 121 items over about two weeks keeps the review load manageable and gives memories time between sessions, which is where spacing helps.

Code: `src/data/buildDeck.ts` (`buildChunks`), `src/agencies/bssa/index.ts` (category order, look-alike groups, lessons), `src/srs/queue.ts` (`nextChunk`), `src/modes/LearnPage.tsx`.

## 4. Questions and grading

Answers are graded by the app, not by you. There are no Again / Hard / Good / Easy buttons.

### Question format

With the default answer mode ("auto"):

- **Multiple choice** while a card is new or shaky (not yet in FSRS's Review state, or stability under 2 days).
- **Typing** once the card is stable.

Settings can force all multiple choice or all typing. Tests can also use **matching** (boards of 5) and **audio** (the prompt is spoken).

**Wrong answers in multiple choice** come from look-alikes first (at most 2), then the same category, then the same kind (signal or code). Wrong options are never another item with the same answer text. For a "Mental" reverse question, the other list's number is offered on purpose, to test the odd/even rule.

*Why:* recognizing an answer is easier than producing it, so a new card starts with recognition. Once the card is stable it moves to typing, which is what the exam asks (desirable difficulty). Look-alike wrong options make a question test real discrimination instead of process of elimination.

### Grading a typed number

Exact match after removing spaces, punctuation, and the words "signal", "code", or "sig". `7a`, `7A`, and `Signal 7A` are all right; `7` is wrong.

### Grading a typed meaning

1. Normalize: lowercase, `&` becomes "and", and common variants are unified ("hit and run" / "hit-skip", "dead on arrival" / "DOA", "hazardous materials" / "hazmat", "K-9" / "K9").
2. Split into words, drop filler words (a, the, of, or, and, …), and map synonyms (headquarters → hq, department → dept, car → vehicle, canine → k9, tech → technician, …).
3. Match the expected words against yours. Two words match if they are identical, if one is a 5+ letter stem of the other ("patrol" / "patroling"), or if they are within a small edit distance (1 typo for 5–7 letters, 2 for 8+).

| Result | When |
|---|---|
| **Correct** | Every expected word is present with no extras, spelled exactly |
| **Close** | Same, but with typos; or at least 75% of the words match both ways; or the whole answer is at least 85% similar |
| **Wrong** | Anything else, including a missing key word |

A missing or extra key word is wrong, not close: "Burglary" vs "Burglary in progress" is exactly the difference between two items. For meanings written with "/" or "or", you need the whole meaning; giving one side is wrong.

**Overrides.** After a wrong typed answer, "I was right" counts it right. After a wrong tap, "I mis-tapped" does the same. Both are scored as Hard, not Good, so they can't push a card far out.

Code: `src/srs/grading.ts`, `src/srs/questions.ts`.

### From grade to FSRS rating

| What happened | FSRS rating |
|---|---|
| Wrong | Again |
| Close, an override, or you peeked at your memory hook first | Hard |
| Correct but slow | Hard |
| Correct at a normal pace | Good |
| Correct and fast (typed only) | Easy |

"Slow" and "fast" depend on the format:

| Format | Easy if faster than | Hard if slower than |
|---|---|---|
| Multiple choice | never Easy | 10 s |
| Typed number (reverse) | 4 s | 12 s |
| Typed meaning (forward) | 8 s | 20 s |
| Matching | never Easy; first try counts, Good or Again only | — |

*Why:* people rate themselves generously, and the exam doesn't accept "I sort of knew it". Time is used only to separate Good from Easy (or Hard) on a correct answer, because hesitating is a sign the memory is weaker. Recognition (multiple choice, matching) never earns Easy, so it can't push a card further out than real recall would.

Code: `ratingFor` in `src/srs/scheduler.ts`.

## 5. Scheduling (FSRS)

The scheduler is [FSRS](https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-Algorithm), through the `ts-fsrs` library. It is the same family of algorithm Anki uses. For each card it tracks:

- **Stability**: how many days until your chance of recalling it drops to 90%.
- **Difficulty**: how hard this card has been for you.
- **Retrievability**: your predicted chance of recalling it right now.

After each answer, FSRS updates these and sets the next due date at the point where retrievability is expected to fall to the **target retention**. Roughly: one Learn sitting leaves a card at about 2 days of stability, a first successful review lifts it to about a week, and a second to several weeks. A miss shortens the interval sharply. Short-term learning steps are on, and due dates get a small random "fuzz" so cards learned together don't always come back together.

**The exam date** (set on Home or in Settings) changes two things:

- **Target retention** is 90% normally and **95% in the last 14 days** before the exam, so reviews come more often.
- **No due date lands after the exam.** A card that would come due later is pulled back to 6 AM the day before the exam, or exam morning if that time has passed. Every card is seen at least once right before the test.

**What "ready now" means.** A card is ready once it is due, or within 2 minutes of being due (the learn-ahead window). "Later today" is cards due before midnight: mostly today's new and missed cards on their short steps. That is normal, not falling behind.

**Review sessions.** Review takes the ready cards, most overdue first, and shuffles them so an item's two cards aren't back to back. A card you miss comes back 3 questions later in the same session. With more than 20 ready, Review offers "Do 20 now", which takes the 20 most overdue, plus "All".

*Why:* spaced retrieval is the strongest single technique for long-term memory. Each review is timed just before you would forget, which is when recalling strengthens the memory most, and cards you already know aren't repeated. The exam clamp turns "remember long-term" into "remember on exam day".

Code: `src/srs/scheduler.ts`, `src/srs/queue.ts`, `src/state/progress.ts` (`recordAnswer`), `src/modes/ReviewPage.tsx`.

## 6. What updates the schedule

Everything that writes to the schedule writes to the same 242 cards, so you can use any page without losing track.

| Activity | Writes to FSRS? | Notes |
|---|---|---|
| Learn quick check | Yes | The only place new cards are created |
| Review (due cards, weak spots) | Yes | |
| Exam-miss practice | Only for items already learned | Unlearned misses are scored but not scheduled |
| Short tests, custom tests, final exam | Only for items already learned | Tests don't put misses back in the queue during the test |
| Speed drill, radio ear training | Yes | Only items met in Learn. A timeout counts as a miss |
| Flashcards | No | Free browsing of the whole deck, including unlearned items |
| Lookup, family lists | No | Reference only |

*Why:* one memory model means a miss anywhere is real evidence and a hit anywhere is real practice. Tests and drills never introduce new cards on their own: a test is for measuring, and nothing should add items to your review pile without you having met them in Learn.

## 7. Mastery and progress

### Levels (the colored dots)

| Level | Rule (per card) |
|---|---|
| New | Never answered |
| Learning | Answered, but not yet in FSRS's Review state, or stability under 5 days |
| Familiar | In Review state with stability ≥ 5 days |
| Strong | Stability ≥ 21 days |

An **item's** level is its weaker card's level. Once either card has been practiced, the item is at least Learning. That is why Lookup can show an item as Learning while one direction still says New.

**"Remembered both ways"** (Home, per category) counts items that are Familiar or Strong. One Learn sitting is never enough: you have to recall it again after a gap of days.

### "If you took the test right now"

This is FSRS's predicted recall for every card at this moment, averaged across all 121 items. Items you haven't started count as zero. It is a forecast, not a second score.

### Weak spots

Learned cards ranked by `(1 − predicted recall) + 0.15 × lapses + 0.2 × misses in the last 5 answers`, keeping those scoring 0.25 or more, top 15.

### Speed drill warning

Speed is always available. It warns first unless every item in the chosen set is Familiar or Strong and average predicted recall is at least 85%, because a timeout is a real miss.

Code: `src/srs/stats.ts`.

## 8. Tests and the final exam

- **Short tests** (Quick mix, Write the meaning, Write the number): up to 25 questions from items you have met in Learn. The answer shows after each question.
- **Custom tests**: choose categories, direction (number → meaning, meaning → number, either, or both), format (auto, multiple choice, typing, matching, audio), length, and whether to include unlearned items. Setups can be saved by name.
- **Final exam**: every item once, in random order, typed, with no feedback until the end. It defaults to number → meaning, like the real test; you can choose meaning → number or mixed. Close answers count as right, and on the results screen you can mark a miss as right. It **saves after every answer**, so an interrupted exam can be resumed from Test. Your misses are kept for "Practice exam misses" on Review.

The last 20 results are kept, with a breakdown by category.

Code: `src/srs/practice.ts`, `src/srs/exam.ts`, `src/modes/TestPage.tsx`, `src/modes/ExamPage.tsx`.

## 9. Pictures, hooks, and sound

- **Pictures**: one AI-generated picture per item (480×360 WebP, about 14 KB). Each one downloads the first time it is shown and is then cached; Settings can save all of them for offline use. They are never shown on number → meaning questions, because the picture would give the answer away. They can be turned off.
- **Memory hooks**: shown after you answer (default), as a hint you can open before answering (which caps the rating at Hard), or hidden.
- **Sound** (Settings): **Clear** uses the phone's own voice. **Radio** uses a small voice model (Kitten TTS nano, about 30 MB), played through a handheld-radio filter. It downloads once from Hugging Face the first time Radio is used, then stays on the device. You can choose a female or male speaker and the speed.

*Why:* a picture paired with a word (dual coding) and a hook you wrote yourself give the memory more cues. Both should fade as you approach the exam, which is why the hint costs a rating. Radio practice gets you used to hearing codes the way you will on duty.

Code: `src/ui/ItemExtras.tsx`, `src/audio/`.

## 10. Where data lives

- Everything is stored in the browser's **IndexedDB** (via Dexie) in a database called `tacrecall` with four tables: `cards` (FSRS state per card), `reviews` (every answer), `mnemonics`, and `settings`.
- Nothing is uploaded and there are no accounts. Network requests are only for loading the app, pictures, and the radio voice model.
- Data belongs to **one browser on one device at one web address**. Two people on two phones never share progress. Moving the site to a new address would start everyone from zero, so the address must not change once people use it.
- On first launch the app asks the browser for **persistent storage**. On iPhone, Safari can clear data for websites that aren't used for a while; installing to the Home Screen avoids that.
- **Settings → Export backup / Import backup** moves progress between devices. **Delete all my data** wipes it.

Code: `src/state/db.ts`, `src/state/storage.ts`, `src/state/backup.ts`.

## 11. Code map

| Path | What's there |
|---|---|
| `src/agencies/registry.ts` | List of agencies (BSSA only). Screens read the active one from settings; nothing hardcodes BSSA |
| `src/agencies/bssa/` | `signals_codes.json` (raw list), `index.ts` (categories, curriculum order, look-alikes, lessons), `images/` |
| `src/data/` | Shared `Item` / `Card` / `Deck` types and `buildDeck.ts`, which turns raw data into items, families, look-alikes, and sets |
| `src/srs/scheduler.ts` | FSRS wrapper, exam-date logic, rating rules, answer-format choice |
| `src/srs/grading.ts` | Typed-answer grading |
| `src/srs/questions.ts` | Building questions and choosing wrong options |
| `src/srs/queue.ts` | Due cards, shuffling without back-to-back pairs, re-queueing misses, next set |
| `src/srs/stats.ts` | Mastery levels, recall forecast, weak spots, streak |
| `src/srs/practice.ts`, `exam.ts` | Test presets and builder, final exam |
| `src/state/` | Database, settings, recording answers, backup |
| `src/modes/` | One file per screen |
| `src/audio/` | Clear speech and the radio voice |
| `src/ui/` | Shared components and icons |

### Settings you are most likely to tune

| Constant | File | Value |
|---|---|---|
| `LEARN_AHEAD_MS` | `srs/scheduler.ts` | 2 minutes |
| `EXAM_CRUNCH_DAYS`, retention | `srs/scheduler.ts` | 14 days; 0.90 → 0.95 |
| Time thresholds | `thresholds()` in `srs/scheduler.ts` | see section 4 |
| `FAMILIAR_STABILITY_DAYS`, `STRONG_STABILITY_DAYS` | `srs/stats.ts` | 5, 21 |
| `maxChunkSize` | `agencies/bssa/index.ts` | 5 |
| `newItemsPerDay` default | `state/settings.ts` | 10 |
| `REVIEW_BATCH` | `modes/ReviewPage.tsx` | 20 |
| `ROUND_MS`, `MAX_STRIKES` | `modes/SpeedDrill.tsx` | 60 s, 3 |

Check the decision log before changing one; most have a recorded reason.

### Adding an agency

1. Create `src/agencies/<id>/` with `signals_codes.json` (`{ "signals": {...}, "codes": {...} }`), an `index.ts` modeled on BSSA's (categories, a category for every base number, curriculum order, look-alike groups, lessons), and optionally `images/`.
2. Add it to `src/agencies/registry.ts`.
3. Run `npm test`. The deck tests check that every item has a category and a picture.

## 12. The research behind it

- **Retrieval practice**: producing an answer strengthens memory more than rereading it (Roediger & Karpicke, 2006). Every mode except flashcards and Lookup asks before it shows.
- **Spacing**: reviews spread over days beat the same reviews crammed together (Cepeda et al., 2006). FSRS decides the spacing for each card.
- **Interleaving and discrimination**: mixing similar categories teaches you to tell them apart (Rohrer & Taylor, 2007). This is why signals and codes alternate and look-alikes are used as wrong options.
- **Generation and elaboration**: material you generate yourself, such as your own hooks, is remembered better (Slamecka & Graf, 1978).
- **Dual coding**: a picture plus a word gives two routes to the memory (Paivio, 1971).
- **No learning styles**: matching teaching to a preferred "style" has no support (Pashler et al., 2008). The different modes are for variety and for the exam's conditions, not for styles.
