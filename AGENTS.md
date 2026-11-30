# Agent instructions

1. Before doing anything, read [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) for the current phase, open items, and the decisions in force. Read [docs/HOW_IT_WORKS.md](docs/HOW_IT_WORKS.md) only for the sections your task touches. [docs/HISTORY.md](docs/HISTORY.md) (full decision reasoning and past sessions) and [docs/PLAN.md](docs/PLAN.md) (frozen original design) are for looking things up, not for reading up front.
2. Before ending a session:
   - Update `docs/PROJECT_STATUS.md`: open items, decisions in force, open questions, and a dated line under recent sessions (keep about three).
   - Append the same session line, and any new decision rows, to the end of the matching sections in `docs/HISTORY.md`. You don't need to read that whole file to append.
   - If behavior described in `docs/HOW_IT_WORKS.md` changed (grading, scheduling, thresholds, what writes to FSRS, pages), update it.
3. Do not reverse a logged decision without the user agreeing. When one changes, add a new row in `HISTORY.md` that names the one it replaces, rather than editing the old row.

## Conventions
- Stack: Vite + React + TypeScript + Tailwind, `ts-fsrs`, Dexie, `vite-plugin-pwa`, Vitest.
- Never hardcode an agency in screens or logic; read the active agency from settings and the registry in `src/agencies/registry.ts`.
- All stored IDs are namespaced by agency (for example `bssa:signal:7A:forward`). Don't rename existing ones; that orphans users' progress.
- Main target is iPhone Safari installed to the home screen; check layouts at phone width.
- Pushing to `main` deploys to the live site (https://bamon31337.github.io/TacRecall/). Run `npm test` and `npm run build` before pushing. Never change the site's address (see `docs/DEPLOY.md`).

## Commands
- `npm run dev`: local dev server
- `npm test`: unit tests
- `npm run build`: type-check and production build
