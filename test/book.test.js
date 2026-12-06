import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { backHashFor, buildBook, parseBookHash } from '../src/book.js';

const catalog = JSON.parse(readFileSync(new URL('../data/catalog.json', import.meta.url)));

test('Atomic Habits exposes its rating, key points, credited quotes, and reflections', () => {
  const book = buildBook(catalog, 'atomic-habits');
  assert.equal(book.rating, '7.5/10');
  assert.equal(book.points.length, 15);
  assert.equal(book.quotes.length, 23);
  assert.equal(book.reflections.length, 6);
  assert.ok(book.points.some(({ when, who, apply }) => when && who.length && apply));
  assert.equal(book.quotes[0].attribution, 'From Atomic Habits by James Clear');
});

test('finished books retain pending ratings and any available sections', () => {
  const book = buildBook(catalog, 'the-e-myth-revisited');
  assert.deepEqual(book.points, []);
  assert.deepEqual(book.quotes, []);
  assert.ok(book.progress.length);
  assert.equal(book.reflections.length, 11);
  assert.equal(book.rating, null);
  assert.equal(book.pending, true);
  assert.equal(buildBook(catalog, 'co-intelligence').pending, true);

  const mom = buildBook(catalog, 'the-mom-test');
  assert.equal(mom.pending, true);
  assert.equal(mom.points.length, 5);
  assert.equal(mom.quotes.length, 3);
});

test('a book with no entries retains metadata and has no rating', () => {
  const book = buildBook(catalog, '100m-offers');
  assert.equal(book.title, '$100M Offers');
  assert.ok(book.spotifyUrl);
  for (const field of ['points', 'quotes', 'progress', 'reflections']) {
    assert.deepEqual(book[field], []);
  }
  assert.equal(book.rating, null);
  assert.equal(book.pending, false);
});

test('the current book retains the Dec 4 none-sent reflection and its progress', () => {
  const book = buildBook(catalog, catalog.currentId);
  assert.equal(book.title, 'How to Win Friends and Influence People');
  assert.equal(book.status, 'current');
  assert.equal(book.progress.length, 1);
  assert.equal(book.reflections.length, 1);
  assert.equal(book.reflections[0].date, '2026-12-04');
  assert.match(book.reflections[0].reflection, /^none sent/);
});

test('progress reads oldest first and reflections newest first without changing the catalog', () => {
  const source = catalog.books.find(({ id }) => id === 'atomic-habits');
  const original = JSON.stringify(source);
  const book = buildBook(catalog, source.id);
  const progressDates = book.progress.map(({ date }) => date);
  const reflectionDates = book.reflections.map(({ date }) => date);
  assert.deepEqual(progressDates, [...progressDates].sort());
  assert.deepEqual(reflectionDates, [...reflectionDates].sort().reverse());
  assert.equal(JSON.stringify(source), original);
});

test('book routes require a single id segment', () => {
  assert.equal(parseBookHash('#book/atomic-habits'), 'atomic-habits');
  for (const hash of ['#now', '#up-next', '#shelf', '#book/', '#book/atomic-habits/chapter']) {
    assert.equal(parseBookHash(hash), null);
  }
});

test('Back prefers the originating tab and uses status for a cold route', () => {
  for (const [status, hash] of [
    ['current', '#now'], ['queue', '#up-next'], ['bench', '#up-next'], ['finished', '#shelf'],
  ]) {
    assert.equal(backHashFor({ status }), hash);
  }
  assert.equal(backHashFor({ status: 'finished' }, '#up-next'), '#up-next');
  assert.equal(backHashFor(null), '#now');
});

test('an unknown id returns null', () => {
  assert.equal(buildBook(catalog, 'unknown'), null);
});

test('private source fields are excluded from the detail model at every level', () => {
  const source = structuredClone(catalog.books.find(({ id }) => id === 'atomic-habits'));
  const privatePath = '/cursor/stores/private';
  source.queueReason = privatePath;
  source.rating.source = privatePath;
  for (const field of ['points', 'quotes', 'progress', 'reflections']) {
    source[field][0].source = privatePath;
  }
  const json = JSON.stringify(buildBook({ books: [source] }, source.id));
  for (const excluded of ['queueReason', privatePath, '"source"', '"bookId"']) {
    assert.ok(!json.includes(excluded));
  }
});

test('a book hash resolves to a book and Back keeps the tab that opened it', () => {
  const book = buildBook(catalog, parseBookHash('#book/atomic-habits'));
  assert.equal(book.id, 'atomic-habits');
  assert.equal(backHashFor(book, '#now'), '#now');
  assert.equal(backHashFor(book), '#shelf');
  assert.equal(parseBookHash('#content'), null);
});
