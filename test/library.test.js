import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { buildLibrary } from '../src/library.js';

const catalog = JSON.parse(readFileSync(new URL('../data/catalog.json', import.meta.url)));
const { queue, finished, stats } = buildLibrary({ books: [...catalog.books].reverse() });

test('the queue follows queueOrder and preserves titles and authors', () => {
  assert.deepEqual(queue.map(({ title }) => title), [
    'The Like Switch',
    'Die With Zero',
    'No More Mr. Nice Guy',
    '$100M Offers',
    'The Subtle Art of Not Giving a F*ck',
    'The Money Book for the Young, Fabulous & Broke',
  ]);
  assert.equal(queue[5].author, 'Suze Orman');
});

test('future picks follow catalog order', () => {
  const { bench, benchLabel } = buildLibrary(catalog);
  assert.equal(benchLabel, 'Future picks');
  assert.deepEqual(bench.map(({ title }) => title), ['Built to Sell', 'Rework', 'The First Minute']);
});

test('finished books show newest first with ratings and note and reflection counts', () => {
  assert.deepEqual(finished.map(({ title, finished, rating, notes, reflections }) =>
    [title, finished, rating, notes, reflections]), [
    ['Atomic Habits', '2026-12-03', '7.5/10', 15, 6],
    ['The Mom Test', '2026-11-20', null, 5, 7],
    ['Co-Intelligence: Living and Working with AI', '2026-11-06', null, 0, 3],
    ['The E-Myth Revisited', '2026-10-30', null, 0, 11],
  ]);
  assert.equal(finished[0].started, null);
  assert.equal(finished[1].started, '2026-11-09');
});

test('Shelf totals are derived from the catalog', () => {
  assert.deepEqual(stats, {
    finished: 4,
    current: 1,
    queue: 6,
    bench: 3,
    finishedTime: '22h 08m',
    rated: 1,
    pending: 3,
  });
  assert.equal(buildLibrary({ books: [] }).stats.finishedTime, '0h 00m');
});

test('rows expose only display fields, including when source books contain extra data', () => {
  const privateReason = 'raw queue reason';
  const model = buildLibrary({
    books: catalog.books.map((book) => ({ ...book, queueReason: privateReason })),
  });
  for (const row of [...model.queue, ...model.bench]) {
    assert.deepEqual(Object.keys(row).sort(), ['author', 'category', 'duration', 'id', 'narrator', 'title']);
  }
  for (const row of model.finished) {
    assert.deepEqual(Object.keys(row).sort(), [
      'author', 'duration', 'finished', 'id', 'notes', 'rating', 'reflections', 'started', 'title',
    ]);
  }
  assert.ok(!JSON.stringify(model).includes(privateReason));
  const queuedBook = catalog.books.find(({ status }) => status === 'queue');
  const [first] = buildLibrary({ books: [{ ...queuedBook, narrator: null }] }).queue;
  assert.equal(first.narrator, '—');
});
