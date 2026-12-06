# Sync

Page's markdown is the source of truth. It lives in her store and must not be committed here. Forge/Codex sync a snapshot into the public catalog.

## Flow

1. Page writes `reading-log.md`, `book-notes/<slug>.md`, and `book-notes/<slug>-reflections.md` in her store.
2. When those change, Page copies a snapshot to `/workspace/library-migration/` and pings Forge.
3. Forge/Codex runs `LIBRARY_SNAPSHOT=/workspace/library-migration npm run sync`.
4. The script writes `data/catalog.json`, prints counts, and fails if blocked patterns appear.
5. The catalog update goes up as a PR. 390px screenshots are required once there is a UI; data-only Phase 1 PRs say so.

Never parse the live store straight into a commit. The snapshot is the input. The raw snapshot stays on the box.

## Included in the public catalog

- Title, author, narrator, length, topic, status, queue order, dates, ratings
- Public Spotify show links
- Key points, including When / Who / Apply lines
- Short credited quotes
- Reflections
- Chapter progress (sanitized)

## Excluded

- The raw snapshot and store files
- The Spotify hours / billing / hours-used section
- Internal store paths
- Teammate routing from `book-lessons.md` (that file is not copied into the catalog)
- Staff process notes such as "Recap sent" and "asked again"
- Personal queue-reason notes and swap commentary

v1 is read-only. The app does not write back to Page.
