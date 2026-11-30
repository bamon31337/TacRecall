# TacRecall

A study app for memorizing the BSSA (Buckeye State Sheriffs Association) radio signals and codes: 53 signals and 68 codes, practiced both ways (number to meaning and meaning to number).

It runs entirely in the browser and works offline once installed. All progress is stored only on the device it's used on. Nothing is sent anywhere, and each person who opens the app has their own separate progress.

## How the pages split up

- **Learn** is the first meeting only. The app picks the next unread set in a fixed order (letter variants stay together; signals and codes take turns). You see the items, write a memory hook, then get a short quiz both ways. There is no category picker — choosing a small category yourself makes those few feel easy without making them last. Letter families are a number grid: tap one, then read that group. Look-alikes stay on the item and in Lookup. The odd/even rules are tucked at the bottom.
- **Review** is the schedule. It brings back what you have already started, shows the answer right away, and sets the next time. Weak spots are an extra pass on what you miss. Flashcards shuffle the whole deck, including items you have not learned yet, and never touch the schedule. Swipe or the buttons move between cards.
- **Test** is a score you choose: a 25-question mix, write the meaning, write the number, a saved custom setup, and the final exam. The short tests show the answer after each question. The exam is every item, typed, and the score only at the end. It saves after each answer, so an interrupted exam can be resumed. Misses from the last exam can be practiced from this page. Radio ear training and the speed drill live here too. Speed is always available; if the set is not solid yet, the page warns that a miss or a timeout still counts as a review. Hear it follows Settings: clear (this phone's voice) or radio (a dispatcher through a handheld speaker), plus female or male and the speed. Radio ear training starts from that choice and can use the other sound for one round. The radio voice downloads once, about 30 MB, and then stays on the phone.
- **Lookup** is the dictionary. Rows show a colored mastery dot, not a text label. Opening an item shows each direction separately, and related family / look-alike items are links. Back retraces those jumps, and the search is kept while the app is open.

Home's two big numbers are today's queue, not a score:

- **Review, "waiting now"** — questions the scheduler says are due right now. One item is two questions (number→meaning and meaning→number). "Later today" is usually today's new or missed cards coming back after a short gap, not you falling behind.
- **Learn, "new left of 10"** — how many first-time items remain in today's cap (default 10, changeable in Settings). The next set is just the next unread chunk so you do not have to choose. It is not a special "today-only" lesson.

## How memory and mastery work

Each item is two cards: number→meaning (forward) and meaning→number (reverse). The scheduler is [FSRS](https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-Algorithm) via `ts-fsrs`, the same family of algorithm Anki uses. It tracks how stable a memory is and asks again just before you would likely forget.

### What an answer does

Answers are graded automatically. There are no Again / Hard / Good / Easy buttons.

| What happened | FSRS rating | Typical effect |
|---|---|---|
| Wrong | Again | Comes back in minutes |
| Close (small typo), "I was right" / "I mis-tapped", or you peeked at your hook | Hard | Short interval |
| Correct, at a normal pace | Good | Normal interval |
| Correct and fast, typed only | Easy | Slightly longer interval |

Multiple choice and matching never earn Easy — recognition is easier than recall, so they should not push a card far out. Time only decides Good vs Easy on a clean typed hit. Near the exam (last 14 days) the target retention rises from 90% to 95%, and no due date is allowed to land after the morning before the exam.

### What updates the schedule

- **Learn, Review, speed, and radio** all write to the same cards. A miss is real evidence.
- **Practice tests and the final exam** update cards you have already started. Unlearned items are scored only, so a test never silently introduces a card.
- **Flashcards** never write to the schedule. The family list on Learn is a reference, so it does not write either.

### Mastery levels (the colored dots)

An item is only as strong as its weaker direction. That is why Lookup can say **Learning** for the item while one side still says **New**.

| Level | What it means |
|---|---|
| New | Not practiced yet (or a card exists but has never been answered) |
| Learning | Started, but not yet remembered after a gap of days |
| Familiar | Remembered after a gap. FSRS stability ≥ 5 days, both ways |
| Strong | Remembered over several weeks. Stability ≥ 21 days, both ways |

"Remembered both ways" (the Home category counts) means Familiar or Strong. One Learn sitting is never enough: the first pass leaves a card around two days of stability, which is still Learning. A successful review after that gap is what makes it Familiar.

The "if you took the test right now" bar is different: it is FSRS's predicted chance of recalling each card at that moment, averaged, with unseen items counting as zero. It is a forecast, not a second grading system.

### Daily new-item cap

Default 10 new items a day (20 questions). That is a cap, not a quota you must hit, and it is why Home shows "9 left of 10". Spreading 121 items over about two weeks beats cramming one category. You can raise or lower it in Settings if the exam is close or if reviews are piling up.

Pictures and memory hooks can each be turned off (**Settings**, also on the Learn and Review pages). Hooks can show after you answer, as a hint you can peek at (which counts as a harder recall), or not at all. Pictures are never shown on "what does this number mean?" questions, since they would give the answer away.

## Using it on an iPhone

1. Open the site in **Safari**.
2. Tap the **Share** button, then **Add to Home Screen**.
3. Open TacRecall from the home-screen icon. This gives it full-screen mode, offline use, and the most durable storage.

Progress lives in that home-screen app. To move it to another device, or keep a copy, use **Settings → Export backup**, then **Import backup** on the other device. **Settings → Delete all my data** erases everything on the device.

The app sends no notifications.

## Development

Requires Node 22+.

```sh
npm install
npm run dev      # local dev server
npm test         # unit tests
npm run build    # type check and production build into dist/
npm run preview  # serve the production build
```

Project docs:

- `docs/PLAN.md`: the plan and architecture.
- `docs/PROJECT_STATUS.md`: current phase, checklists, decision log and session log. Read this first when resuming work.
- `AGENTS.md`: conventions for AI-assisted sessions.

Each agency is a self-contained folder under `src/agencies/<id>/` with its data file (`signals_codes.json`), its pictures (`images/`) and an adapter (`index.ts`) registered in `src/agencies/registry.ts`. Only BSSA ships today.

### Pictures

The pictures are AI-generated, compressed to 480×360 WebP (about 14 KB each, 1.7 MB for all 121). They aren't bundled into the offline install; each one downloads the first time it's shown and is then cached. **Settings → Save all pictures for offline** fetches them all at once.

To use your own pictures, name each file after its item (`signal-7A.jpg`, `code-28B.png`; jpg, png, webp, avif and tiff all work), put them in a folder, and run:

```sh
npm run images -- bssa ~/path/to/folder
```

Each file is cropped, resized and compressed, and replaces the picture for that item. You can replace just a few; items without a new file keep their current picture. The deck test (`npm test`) checks that every item still has a picture.

## Deploying

Pushing to `main` runs `.github/workflows/deploy.yml`, which tests, builds and publishes to GitHub Pages. One-time setup: in the repository on GitHub, go to **Settings → Pages** and set **Source** to **GitHub Actions**. The site will be at `https://<user>.github.io/TacRecall/`.
