# TacRecall

A study app for memorizing the BSSA (Buckeye State Sheriffs Association) radio signals and codes: 53 signals and 68 codes, practiced both ways (number to meaning and meaning to number).

It runs entirely in the browser and works offline once installed. All progress is stored only on the device it's used on. Nothing is sent anywhere, and each person who opens the app has their own separate progress.

## How it teaches

- **Retrieval practice.** You answer questions instead of re-reading. Answers are graded automatically, with tolerance for small typos.
- **Spaced repetition.** Reviews use the FSRS algorithm. If you set an exam date, every review is scheduled to land before it, and the schedule gets stricter in the last two weeks.
- **Small chunks.** New items come in groups of up to 5, with letter variants (28, 28A, 28B, ...) kept together.
- **Look-alike training.** Easily confused items (7 / 7A / 11 / 11A, 33 / 35 / 37, 53 / 76, ...) are drilled side by side.
- **Desirable difficulty.** Multiple choice while an item is new, then typed answers once you know it.
- **Several ways in.** Memory hooks you write yourself, a picture for every item, read-aloud, a radio ear-training drill with optional static, and a timed speed drill that unlocks once a category is solid.

## Learn, Review and tests

- **Learn** introduces items you haven't seen yet, a few at a time, then quizzes you on just those. You can take the suggested next set, pick a category, or flip through flashcards (which don't affect your schedule).
- **Review** brings back items you've already learned when the scheduler says you're about to forget them. "Ready now" is what's waiting; "later today" counts items from today's lessons that come back after a short gap, so that number grows as you learn more.
- **Tests** (from either page) check how much you know. Choose the scope (everything, signals, codes, or chosen categories), the direction (given the number or given the meaning), the question type (multiple choice, typing, matching or audio) and the length. Answers on items you've learned update your schedule. Items you haven't learned yet only count toward the score.

Pictures and memory hooks can each be turned off (**Settings → Pictures and hooks**, also shown on the Learn and Review pages). Hooks can show after you answer, as a hint you can peek at (which counts as a harder recall), or not at all. Pictures are never shown on "what does this number mean?" questions, since they would give the answer away.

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
