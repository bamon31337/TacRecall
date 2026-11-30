# TacRecall

A study app for memorizing the BSSA (Buckeye State Sheriffs Association) radio signals and codes: 53 signals and 68 codes, practiced both ways (number to meaning and meaning to number), with spaced repetition timed to your exam date.

**Open it:** https://bamon31337.github.io/TacRecall/

It runs in the browser, works offline once installed, and keeps all progress on your own device. There are no accounts, nothing you type is sent anywhere, and everyone who uses it has separate progress.

## Getting started

### iPhone (recommended)

1. Open the link above in **Safari**. Other browsers on iPhone can't install it.
2. Tap **Share**, then **Add to Home Screen**, then **Add**.
3. From now on, open **TacRecall from the home-screen icon**, not from Safari. Your progress lives in the home-screen app; the Safari tab keeps a separate copy. The icon also gives you full screen and offline use, and iPhone won't clear its data.

### Android

Open the link in **Chrome**, tap the **⋮** menu, then **Add to Home screen** (or **Install app**), and open it from the icon.

### Computer

Open the link in Chrome, Edge, or Safari. You can study in the tab, or install it with the install icon in the address bar.

### Your first session

1. **Set your exam date** (the prompt at the top of Home). Reviews are timed so everything comes up again just before it.
2. Go to **Learn** and do the first set: a rule, a few items to meet (write a memory hook if one comes to mind), then a quick check both ways.
3. Come back later in the day and do whatever **Review** has ready. That's the habit: **Review first, then Learn** until the day's goal (10 new items) is done.
4. Use **Test** whenever you want a score. The **final exam** is every item, typed, with the score at the end.

Spread it out: about two weeks of short daily sessions beats one long night. Home shows what's waiting; the big numbers there are today's to-do list, not a grade.

### Keeping your progress safe

Progress is stored only on the device and browser you use. To keep a copy or switch phones, use **Settings → Export backup**, then **Import backup** on the other device. **Settings → Delete all my data** erases everything. The app sends no notifications, so it's up to you to come back each day.

## How it works

[docs/HOW_IT_WORKS.md](docs/HOW_IT_WORKS.md) explains each page, how answers are graded, how the scheduling (FSRS) and the exam date work, what the mastery levels mean, and the research behind each choice.

## Development

Requires Node 22+.

```sh
npm install
npm run dev      # local dev server
npm test         # unit tests
npm run build    # type-check and production build into dist/
npm run preview  # serve the production build
```

Pushing to `main` deploys automatically. See [docs/DEPLOY.md](docs/DEPLOY.md).

| Doc | Purpose |
|---|---|
| [docs/HOW_IT_WORKS.md](docs/HOW_IT_WORKS.md) | How the app and its study logic work, with a code map. The reference |
| [docs/DEPLOY.md](docs/DEPLOY.md) | Shipping, updates, hosting, troubleshooting |
| [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) | Current state, open items, decisions in force. Read first when resuming work |
| [docs/HISTORY.md](docs/HISTORY.md) | Full decision log and session history |
| [docs/PLAN.md](docs/PLAN.md) | The original design (October 2026), kept for history |
| [AGENTS.md](AGENTS.md) | Conventions for AI-assisted sessions |

### Pictures

Each item has an AI-generated picture (480×360 WebP, about 14 KB). Pictures aren't in the install download; each one is cached the first time it's shown. To replace some, name files after their items (`signal-7A.jpg`, `code-28B.png`; jpg, png, webp, avif, and tiff work), put them in a folder, and run:

```sh
npm run images -- bssa ~/path/to/folder
```

Each file is cropped, resized, and compressed, replacing that item's picture. `npm test` checks that every item still has one.
