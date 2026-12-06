import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { findBlockedIn } from '../scripts/privacy.mjs';

const catalogPath = join(fileURLToPath(new URL('../data/catalog.json', import.meta.url)));

describe('committed catalog', () => {
  it('matches the Dec 6 snapshot counts and stays public-safe', async () => {
    const catalog = JSON.parse(await readFile(catalogPath, 'utf8'));
    const books = catalog.books;
    const byStatus = Object.fromEntries(['current', 'queue', 'bench', 'finished'].map((status) => [
      status,
      books.filter((book) => book.status === status).length,
    ]));
    assert.equal(books.length, 14);
    assert.equal(byStatus.current, 1);
    assert.equal(byStatus.queue, 6);
    assert.equal(byStatus.bench, 3);
    assert.equal(byStatus.finished, 4);

    const points = books.reduce((sum, book) => sum + book.points.length, 0);
    const quotes = books.reduce((sum, book) => sum + book.quotes.length, 0);
    const progress = books.reduce((sum, book) => sum + book.progress.length, 0);
    const reflections = books.reduce((sum, book) => sum + book.reflections.length, 0);
    const notesBooks = books.filter((book) => book.points.length || book.quotes.length).length;

    assert.equal(points, 20);
    assert.equal(quotes, 26);
    assert.equal(notesBooks, 2);
    assert.equal(progress, 34);
    assert.equal(reflections, 25);
    assert.equal(catalog.currentId, 'how-to-win-friends-and-influence-people');

    const money = books.find((book) => book.title === 'The Money Book for the Young, Fabulous & Broke');
    assert.equal(money.author, 'Suze Orman');
    const atomic = books.find((book) => book.id === 'atomic-habits');
    assert.equal(atomic.rating.value, 7.5);
    assert.equal(atomic.points.length, 15);
    assert.equal(atomic.quotes.length, 23);
    assert.ok(atomic.points[0].apply);
    assert.ok(atomic.reflections.some((entry) => entry.date === '2026-12-01' && entry.quotes.length === 2));

    const mom = books.find((book) => book.id === 'the-mom-test');
    assert.equal(mom.rating.pending, true);
    assert.equal(mom.quotes.length, 3);

    const like = books.find((book) => book.id === 'the-like-switch');
    assert.doesNotMatch(JSON.stringify(like), /talking with women/i);

    assert.equal(findBlockedIn(catalog).length, 0);
    assert.equal(catalog.sourceSnapshot, 'library-migration');
    assert.doesNotMatch(JSON.stringify(catalog), /\/cursor\/stores\//);
  });
});
