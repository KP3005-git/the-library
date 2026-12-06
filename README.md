# The Library

The Library is an installable, offline-first reading app for Kaelen's audiobooks, notes, quotes, and reflections. It uses vanilla HTML, CSS, and JavaScript.

This repo is public. It is **not published** to GitHub Pages yet. Do not enable Pages or deploy until Kaelen explicitly says to push it live.

## Status

Now shows the current audiobook, listening state, daily quote, and latest update. Up Next shows the numbered queue and future picks. Shelf lists finished books with ratings, notes and reflection counts, and reading stats. Books open to their metadata, ratings, notes, quotes, progress, and reflections. The service worker caches the shell and catalog for offline use after the first load.

A sanitized `data/catalog.json` comes from a private snapshot of Page's Markdown. The raw snapshot stays outside this repo.

## Local use

Node.js 22 or newer:

```sh
npm run dev
```

Open [http://127.0.0.1:4173/the-library/](http://127.0.0.1:4173/the-library/). The dev command runs the privacy check, builds into `dist/`, and starts the local server. Use `npm start` to serve a previous build and `npm test` to run the unit tests.

To rebuild the catalog from a local snapshot (Forge/Codex only, after Page drops an updated copy):

```sh
LIBRARY_SNAPSHOT=/workspace/library-migration npm run sync
```

`npm run sync` writes `data/catalog.json` and fails if blocked private patterns appear in the output. The raw snapshot stays on the box and is not part of this repo.

## Skills

The skills in `.agents/skills` and `.cursor/skills` are copies from [mattpocock/skills](https://github.com/mattpocock/skills) (commit `bbadaa631c37af594e5a05c9cefacd9956136b18`) under the MIT License. Copyright (c) 2026 Matt Pocock. See `.agents/skills/THIRD_PARTY_NOTICES.md`.
