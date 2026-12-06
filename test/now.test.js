import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { buildNow, dailyQuote, localDay } from '../src/now.js';

const catalog = JSON.parse(await readFile(new URL('../data/catalog.json', import.meta.url)));
const day = '2026-12-04';

test('selects the current audiobook using currentId', () => {
  const { book } = buildNow(catalog, day);
  assert.equal(book.id, catalog.currentId);
  assert.equal(book.title, 'How to Win Friends and Influence People');
  assert.equal(book.author, 'Dale Carnegie');
  assert.equal(book.spotifyUrl, 'https://open.spotify.com/show/3UfAQ6yAJQqHjifKaQ2Nm5');
});

test('the not-started reflection wins over mis-tagged finished progress', () => {
  const { book, listening } = buildNow(catalog, day);
  assert.ok(book.progress.some(({ chapter }) => chapter === 'finished'));
  assert.ok(book.reflections.some(({ chapter }) => chapter === 'not-started'));
  assert.equal(listening, 'Not started');
});

test('uses a credited Atomic Habits quote when the current book has none', () => {
  const { book, quote } = buildNow(catalog, day);
  const atomicHabits = catalog.books.find(({ id }) => id === 'atomic-habits');
  assert.equal(book.quotes.length, 0);
  assert.equal(quote.book, 'Atomic Habits');
  assert.equal(quote.author, 'James Clear');
  assert.ok(atomicHabits.quotes.some(({ text }) => text === quote.text));
});

test('prefers the Dec 4 reflection when choosing the latest update', () => {
  const { update } = buildNow(catalog, day);
  assert.equal(update.date, day);
  assert.match(update.text, /Did not read today yet/);
  assert.equal(update.excerpt, '“Did not read today yet.”');
});

test('daily rotation advances by one quote and repeats for the same day', () => {
  const quotes = ['first', 'second', 'third'];
  const quote = dailyQuote(quotes, day);
  assert.equal(dailyQuote(quotes, day), quote);
  assert.equal(dailyQuote(quotes, '2026-12-05'), quotes[(quotes.indexOf(quote) + 1) % quotes.length]);
  assert.equal(dailyQuote([], day), null);
});

test('uses the Indianapolis calendar day near midnight UTC', () => {
  assert.equal(localDay(new Date('2026-12-05T03:00:00Z')), day);
  assert.equal(localDay(new Date('2026-12-05T05:00:00Z')), '2026-12-05');
});
