# me

Self improvement, entertainment and opinions in one app.

| Tab | URL | What it is |
| --- | --- | --- |
| Self Improvement | `/self-improvement` (`/` opens its Daily page) | **Ascend** (from [solo-leveling](https://github.com/suadpllana/solo-leveling) @ `6c987b1`) |
| Entertainment | `/entertainment` | **Vault** (from [all-in-one](https://github.com/suadpllana/all-in-one) @ `fbd4237`) |
| My Opinions | `/opinions` | Sub-tabs: **Religion** (The Case Against God, prebuilt copy of disprovinggod.netlify.app) plus written topics (Geopolitics, Kosovo, Balkans, Economy, Society) |

## How it fits together

```
src/              the shell: top tab bar + sync page (React + Vite)
apps/ascend/      Self Improvement app, built to dist/app/ascend/
apps/vault/       Entertainment app,    built to dist/app/vault/
apps/opinions/    My Opinions, prebuilt static files -> dist/app/opinions/
scripts/build.mjs builds all of the above into dist/
netlify/functions sync relays to the original sites
netlify.toml      build settings, functions, optional SPA fallbacks
```

Each tab shows its app in a same-origin frame that stays alive while you
switch tabs. The app's own route is mirrored into the address bar's hash, so
`/entertainment#/books` or `/self-improvement#/daily` can be bookmarked and
refreshed. Every tab has a real `index.html`, so the site works on any static
host without rewrite rules.

Changes made to the copied apps:

- Vite `base` set to `/app/<name>/` (and `BrowserRouter basename` for Vault).
- Sync endpoint changed to `/.netlify/functions/ascend-sync` / `vault-sync`.
- Ascend's "Media tracker" link is gone: the Entertainment tab does that.
- Ascend has a cozy Christmas skin on top of its dark cartoon look: falling snow, a snowdrift,
  fairy lights, snow-capped cards, Christmas trees and a "days till New Year" chip
  (`apps/ascend/src/components/xmas/`). Daily tasks reset at 12 AM Kosovo time
  (Europe/Belgrade) whatever the device's time zone.
- Ascend checklist items can have subtasks of their own ("Game" → "Build mission one"):
  **⋯ → Add subtasks** on any item. They stay ticked through the daily reset, and
  ticking the last one ticks the item (logic in `apps/ascend/src/data/subtasks.js`).
- **Hunt side hustles** is an *ongoing* daily checklist (`ongoing: true` in
  `apps/ascend/src/data/tasks.js`): nothing in it is ever unticked by the daily reset, and
  ticking any item or subtask makes the task done for that day, streak included.
- Ascend has a dark cartoon look (night-purple page, black outlines, hard shadows, Fredoka /
  Nunito / Luckiest Guy fonts) and a **Daily** page (`/self-improvement#/daily`)
  that the app opens on (it has no Home or Stats page): every daily habit in one list, each tagged
  with its path. Daily tasks are added, edited (including moving to another
  path) and deleted only there (the list folds away like an accordion); path
  pages list one-time quests. Plus monthly goals for the months left before
  1 July 2027: every month starts empty and you fill it with **Edit plan →
  Add goals**, which only lists goals that are in no month yet. A goal stays in
  its month until you remove it. A month that is over stays as history with the
  goals finished in it; open ones carry into the current month. Placements are synced (stored in the notes map
  under `__month::` keys; logic in `apps/ascend/src/data/plan.js`).

## Writing opinions

The written topics live in `src/opinions/topics.js`. Each post is a title, date,
summary and a list of paragraphs (`## ` heading, `- ` bullet, `> ` quote). The
current posts are placeholders marked `draft: true`; replace them, and delete
`draft` once a post is real. Links look like `/opinions#/topic/kosovo/elections`.

## Data

All data stays in the browser's `localStorage`. Because every tab is served
from this one site, the shell can read the sync codes the apps use.

Sync and safety (the shield icon in the top bar, `/sync`):

- The apps sync through `netlify/functions/{ascend,vault}-sync`, which relay to
  the original sites. Every document that passes through is also backed up in
  this site's own Netlify Blobs store `sync-backups` (`netlify/lib/backup.mjs`):
  the latest copy, the first copy of each day (kept 6 months), and a copy from
  before any sudden big drop or restore (kept forever). For Ascend also the
  copy before any item, subtask or quest goes missing without having been
  deleted (last 40). `sync-backup-daily`
  backs up every known document once a day even when nobody visits.
- `sync-backup` lists, downloads and restores backups; the sync code is the
  auth, as for syncing itself.
- A recovery password (`src/lib/recovery.js`) encrypts both sync codes in the
  browser (PBKDF2 + AES-GCM) and stores only the ciphertext
  (`sync-recovery`, store `sync-recovery`). The same password restores the codes
  on any browser. Sync codes are never committed: this repository is public.
- The shell asks the browser to keep its storage (`navigator.storage.persist()`).

Ascend merges devices item by item (`apps/ascend/src/data/merge.js`, tests in
`merge.test.js`, run with `npm test` in `apps/ascend`). Something you added only
disappears if it was deleted: deletions are recorded, and a device that merely
lacks an item (offline, old version, old copy) can't remove it.

The upstream function doesn't notice two devices saving at the same moment: it
answers "saved" to both and keeps one. So every save has an id, listed in the
document's `log`, and a device whose id is missing merges and saves again
(`apps/ascend/src/data/syncEngine.js`; `syncEngine.test.js` simulates devices on
a bad network). Restoring a backup adds to that log too.

Device sync: the `ascend-sync` and `vault-sync` functions relay to the sync
functions of **ascendpath.netlify.app** and **all-in-one-media.netlify.app**.
Entering a sync code from an old app here opens the same data, and the old app
and this one keep syncing with each other.

## Develop

```bash
npm install
npm run build      # installs each app's deps on first run, builds everything into dist/
npm run dev        # shell only (the tabs need a build in dist/ to show the apps)
```

Entertainment discovery (movies, TV, documentaries, games, YouTube) needs the
same build-time keys as the original Vault site: set `VITE_TMDB_API_KEY`,
`VITE_RAWG_API_KEY`, `VITE_YOUTUBE_API_KEY` (optional `VITE_GOOGLE_BOOKS_API_KEY`)
in the Netlify site's environment variables. Anime and books work without keys.
