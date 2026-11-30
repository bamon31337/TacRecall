# Deploying TacRecall

**Live site:** https://bamon31337.github.io/TacRecall/

The app is static files (HTML, JS, pictures) with no server or database. GitHub Pages hosts it, and a GitHub Actions workflow builds and publishes it on every push to `main`.

## Shipping a change

```sh
npm test          # unit tests
npm run build     # type-check and production build into dist/
npm run preview   # optional: try the production build locally
git push origin main
```

The push starts **Deploy to GitHub Pages** (`.github/workflows/deploy.yml`):

1. Install with `npm ci` on Node 22.
2. `npm test`. If a test fails, nothing is published.
3. `npm run build` with `BASE_PATH=/TacRecall/`.
4. Upload `dist/` and publish it to Pages.

It takes about a minute. Check it under the repo's **Actions** tab, or:

```sh
gh run list -L 3
gh run watch            # follow the latest run
```

To redeploy without a new commit: **Actions → Deploy to GitHub Pages → Run workflow**, or `gh workflow run deploy.yml`.

## How users get the update

The app is a PWA with an auto-updating service worker. The next time someone opens the app while online, the new version downloads in the background and is used from the next launch. An open app may need to be closed and reopened. On iPhone, swipe it away in the app switcher. Nobody has to reinstall, and progress is not affected.

Because of the service worker, a new build can look like it "didn't deploy" in a browser that already has the old version. Reload twice, or test in a private window.

## Rules that protect users' progress

- **Never change the address.** Progress is stored in the browser for this exact origin (`bamon31337.github.io`) and path. Renaming the repository, moving to another host, or adding a custom domain gives a new address with empty progress. If that ever has to happen, tell users to use **Settings → Export backup** on the old site first and **Import backup** on the new one.
- **Don't rename stored IDs.** Cards are keyed like `bssa:signal:7A:forward`. Changing an item's number or the agency ID in `src/agencies/bssa/` orphans that item's progress.
- The database schema is `version(1)` in `src/state/db.ts`. Add a Dexie version with an upgrade step rather than editing the existing one.

## One-time setup (already done)

Here for reference, or for a fork:

1. The repository must be **public** for Pages on a free GitHub plan. Private repos need a paid plan; otherwise the publish step fails with `Failed to create deployment (status: 404) ... Ensure GitHub Pages has been enabled`.
2. **Settings → Pages → Build and deployment → Source: GitHub Actions.** Or:
   `gh api -X POST repos/<owner>/<repo>/pages -f build_type=workflow`
3. Push to `main`. The site is at `https://<owner>.github.io/<repo>/`. The workflow sets the base path from the repository name, so a fork with another name still works.

## Hosting somewhere else

`npm run build` produces a self-contained `dist/` folder that any static host can serve over HTTPS (HTTPS is required for installing and offline use). Set the base path to wherever the site lives:

```sh
BASE_PATH=/ npm run build     # site at the root of a domain
```

Routing uses hash URLs (`#/learn`), so the host needs no rewrite rules. Remember the address rule above before moving existing users.

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| Publish step: "Ensure GitHub Pages has been enabled" | Pages is off or the repo is private. See one-time setup |
| Site loads but is blank, or assets 404 | Wrong `BASE_PATH`. It must match the path the site is served from, with slashes on both ends |
| Change not visible after deploy | The service worker is serving the cached version. Reopen the app or reload twice |
| `vite build` hangs in the Cursor agent sandbox | Run it with full permissions (decision 14) |
| Warnings about the JS bundle being over 500 kB | Known and fine for now (see open questions in `PROJECT_STATUS.md`) |
