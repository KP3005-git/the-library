# The Library

The Library is an installable, offline-first reading app for Kaelen's audiobooks, notes, quotes, and reflections. It uses vanilla HTML, CSS, and JavaScript.

This repo is public. It is **not published** to GitHub Pages yet. Do not enable Pages or deploy until Kaelen explicitly says to push it live.

## Status

Now shows the current audiobook, listening state, daily quote, and latest update. Up Next shows the numbered queue and future picks. Shelf lists finished books with ratings, notes and reflection counts, and reading stats. Books open to their metadata, ratings, notes, quotes, progress, and reflections. The service worker caches the shell and catalog for offline use after the first load.

## Local use

Use Node.js 22 or newer.

```sh
npm test
npm run dev
```

Open [http://127.0.0.1:4173/the-library/](http://127.0.0.1:4173/the-library/). The dev command builds and serves the app. To build separately, run `npm run build`, then `npm start` to serve the build. Both build paths run the catalog privacy check.

## Install on a phone once published

The app is not live. After Kaelen says “push it live” and the app is published, its address will be `https://kp3005-git.github.io/the-library/`.

- On iPhone, open that address in Safari, tap Share, then **Add to Home Screen**.
- On Android, open it in Chrome and use **Install app** or **Add to Home Screen**.

After the first load, the app works offline. It appears as **Library** on the home screen. The full name is **The Library**.

## Sync the catalog

Page’s Markdown stays in her private store. When it changes, she drops a snapshot on the box, currently at `/workspace/library-migration`. Forge/Codex runs the sync command.

```sh
LIBRARY_SNAPSHOT=/workspace/library-migration npm run sync
```

The script writes the sanitized `data/catalog.json` and fails if blocked patterns appear. Catalog changes go up as a PR. The raw snapshot is never committed. See [Sync](docs/SYNC.md) for what the public catalog includes and excludes.

## Skills

The Matt Pocock skills in `.agents/skills` and `.cursor/skills` are copies from [mattpocock/skills](https://github.com/mattpocock/skills) (commit `61703f8f71d668e40369940cc95e0d758d02e67b`) under the MIT License. Copyright (c) 2026 Matt Pocock. See `.agents/skills/THIRD_PARTY_NOTICES.md`.
