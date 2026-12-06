import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSnapshot } from './parse.mjs';
import { assertPublicSafe } from './privacy.mjs';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const defaultSnapshot = process.env.LIBRARY_SNAPSHOT || '/workspace/library-migration';
const outPath = process.env.LIBRARY_CATALOG || join(root, 'data/catalog.json');

export async function sync(snapshotDir = defaultSnapshot, catalogPath = outPath) {
  const { catalog, counts } = await parseSnapshot(snapshotDir);
  assertPublicSafe(catalog);
  await mkdir(dirname(catalogPath), { recursive: true });
  await writeFile(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);
  return { catalog, counts, catalogPath, snapshotDir };
}

function printCounts(counts) {
  console.log('The Library sync');
  console.log(`  books: ${counts.books} (current ${counts.current}, queue ${counts.queue}, bench ${counts.bench}, finished ${counts.finished})`);
  console.log(`  notes files: ${counts.notesFiles}`);
  console.log(`  key points: ${counts.points}`);
  console.log(`  verified quotes: ${counts.quotes}`);
  console.log(`  daily progress bullets: ${counts.dailyProgressBullets}`);
  console.log(`  progress records (including bench stray): ${counts.progressRecords}`);
  console.log(`  reflection files: ${counts.reflectionFiles}`);
  console.log(`  reflection entries: ${counts.reflections}`);
  console.log(`  skipped Spotify hours section: ${counts.skippedSpotifyHours}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const snapshotDir = process.argv[2] || defaultSnapshot;
  sync(snapshotDir)
    .then(({ counts, catalogPath, snapshotDir: dir }) => {
      printCounts(counts);
      console.log(`  wrote ${catalogPath}`);
      console.log(`  snapshot ${dir}`);
    })
    .catch((error) => {
      console.error(error.message || error);
      process.exitCode = 1;
    });
}
