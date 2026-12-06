# The Library

The Library is an installable, offline-first reading app for Kaelen's audiobooks, notes, quotes, and reflections. It will be a vanilla PWA, like [Habit Tracker](https://github.com/KP3005-git/habit-tracker), once the later phases land.

This repo is public. It is **not published** to GitHub Pages yet. Do not enable Pages or deploy until Kaelen explicitly says to push it live.

## Status

Phase 1 is the migration parser. There is no UI yet. A sanitized `data/catalog.json` is built from a private snapshot of Page's markdown (never from Page's live store, and never committed as raw markdown).

## Local use

Node.js 22 or newer:

```sh
npm test
npm run build
```

To rebuild the catalog from a local snapshot (Forge/Codex only, after Page drops an updated copy):

```sh
LIBRARY_SNAPSHOT=/workspace/library-migration npm run sync
```

`npm run sync` writes `data/catalog.json` and fails if blocked private patterns appear in the output. The raw snapshot stays on the box and is not part of this repo.

## Skills

The skills in `.agents/skills` and `.cursor/skills` are copies from [mattpocock/skills](https://github.com/mattpocock/skills) (commit `bbadaa631c37af594e5a05c9cefacd9956136b18`) under the MIT License. Copyright (c) 2026 Matt Pocock. See `.agents/skills/THIRD_PARTY_NOTICES.md`.
