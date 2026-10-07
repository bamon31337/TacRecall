# Agent instructions

1. Before doing anything, read [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) for the current phase, decisions, and open questions. The reference design is [docs/PLAN.md](docs/PLAN.md).
2. Before ending a session, update `docs/PROJECT_STATUS.md`: tick checklist items, add any new decisions to the decision log, update open questions, and add a dated line to the session log.
3. Do not reverse a logged decision without the user agreeing; when one changes, add a new log entry rather than editing the old one.

## Conventions
- Stack: Vite + React + TypeScript + Tailwind, `ts-fsrs`, Dexie, `vite-plugin-pwa`, Vitest.
- Never hardcode an agency in screens or logic; read the active agency from settings and the registry in `src/agencies/registry.ts`.
- All stored IDs are namespaced by agency (for example `bssa:signal:7A:forward`).
- Main target is iPhone Safari installed to the home screen; check layouts at phone width.

## Commands
- `npm run dev`: local dev server
- `npm test`: unit tests
- `npm run build`: type-check and production build
