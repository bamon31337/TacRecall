# TacRecall

A study app for memorizing the BSSA (Buckeye State Sheriffs Association) radio signals and codes: 53 signals and 68 codes, practiced both ways (number to meaning and meaning to number).

It runs entirely in the browser and works offline once installed. All progress is stored only on the device it's used on. Nothing is sent anywhere, and each person who opens the app has their own separate progress.

## How it teaches

- **Retrieval practice.** You answer questions instead of re-reading. Answers are graded automatically, with tolerance for small typos.
- **Spaced repetition.** Reviews use the FSRS algorithm. If you set an exam date, every review is scheduled to land before it, and the schedule gets stricter in the last two weeks.
- **Small chunks.** New items come in groups of up to 5, with letter variants (28, 28A, 28B, ...) kept together.
- **Look-alike training.** Easily confused items (7 / 7A / 11 / 11A, 33 / 35 / 37, 53 / 76, ...) are drilled side by side.
- **Desirable difficulty.** Multiple choice while an item is new, then typed answers once you know it.
- **Several ways in.** Memory hooks you write yourself, category icons, read-aloud, a radio ear-training drill with optional static, and a timed speed drill that unlocks once a category is solid.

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

The deck is built from `bssa/signals_codes.json`. The code is structured so other agencies could be added under `src/agencies/`, but only BSSA is supported.

## Deploying

Pushing to `main` runs `.github/workflows/deploy.yml`, which tests, builds and publishes to GitHub Pages. One-time setup: in the repository on GitHub, go to **Settings → Pages** and set **Source** to **GitHub Actions**. The site will be at `https://<user>.github.io/TacRecall/`.
