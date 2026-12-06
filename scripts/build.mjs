import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertPublicSafe } from './privacy.mjs';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const catalogPath = join(root, 'data/catalog.json');

const raw = await readFile(catalogPath, 'utf8');
const catalog = JSON.parse(raw);
if (!Array.isArray(catalog.books) || catalog.books.length === 0) {
  throw new Error('data/catalog.json has no books');
}
assertPublicSafe(catalog);
console.log(`Catalog OK: ${catalog.books.length} books, public-safe.`);

const dist = join(root, 'dist');
await rm(dist, { recursive: true, force: true });
await mkdir(dist);
for (const entry of ['index.html', 'manifest.json', 'src', 'assets', 'data']) {
  await cp(join(root, entry), join(dist, entry), { recursive: true });
}

const files = (await readdir(dist, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile())
  .map((entry) => relative(dist, join(entry.parentPath, entry.name)).split(sep).join('/'))
  .sort();
const template = await readFile(join(root, 'scripts/sw-template.js'), 'utf8');
const hash = createHash('sha256').update(template);
for (const file of files) hash.update(JSON.stringify(file)).update(await readFile(join(dist, file)));

await writeFile(join(dist, 'sw.js'), template
  .replace('__VERSION__', hash.digest('hex').slice(0, 16))
  .replace('/* SHELL_FILES */ []', JSON.stringify(files)));
console.log('Built offline shell in dist.');
