import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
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
