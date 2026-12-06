import assert from 'node:assert/strict';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  parseBookLine,
  parseNotes,
  parseReadingLog,
  parseReflections,
  parseSnapshot,
  pickBookId,
  slugify,
} from '../scripts/parse.mjs';
import { findBlockedIn } from '../scripts/privacy.mjs';

const fixtures = (name) => join(fileURLToPath(new URL('./fixtures', import.meta.url)), name);

describe('slugify and ids', () => {
  it('splits comma titles from the right and slugs $100M and F*ck', () => {
    assert.equal(slugify('$100M Offers'), '100m-offers');
    assert.equal(slugify('The Subtle Art of Not Giving a F*ck'), 'the-subtle-art-of-not-giving-a-fck');
  });

  it('uses Page slugs when the title has a subtitle', () => {
    assert.equal(
      pickBookId('Co-Intelligence: Living and Working with AI', ['co-intelligence']),
      'co-intelligence',
    );
    assert.equal(
      pickBookId('How to Win Friends and Influence People', ['how-to-win-friends-and-influence-people']),
      'how-to-win-friends-and-influence-people',
    );
  });
});

describe('parseBookLine edge cases', () => {
  it('keeps The Money Book title intact and attributes Suze Orman', () => {
    const parsed = parseBookLine(
      '3. The Money Book for the Young, Fabulous & Broke, Suze Orman (personal finance, 5h53m, narr. Suze Orman) - https://open.spotify.com/show/4jTCTOPQxvOjsEGiEBKBT6',
      { status: 'queue', order: 3 },
    );
    assert.equal(parsed.title, 'The Money Book for the Young, Fabulous & Broke');
    assert.equal(parsed.author, 'Suze Orman');
    assert.equal(parsed.duration, '5h53m');
    assert.equal(parsed.narrator, 'Suze Orman');
    assert.equal(parsed.category, 'personal finance');
    assert.equal(parsed.queueOrder, 3);
  });

  it('parses a 7.5/10 rating without truncating at the decimal', () => {
    const parsed = parseBookLine(
      '- Atomic Habits, James Clear (5h35m, narr. James Clear). Assigned Nov 16, finished Thu Dec 3, 2026. Rating: 7.5/10. Recap sent Dec 3.',
      { status: 'finished' },
    );
    assert.equal(parsed.rating.value, 7.5);
    assert.equal(parsed.rating.scale, 10);
    assert.equal(parsed.rating.pending, false);
    assert.equal(parsed.assigned, '2026-11-16');
    assert.equal(parsed.finished, '2026-12-03');
  });

  it('parses weekday dates and a year that only appears on the later date', () => {
    const parsed = parseBookLine(
      '- The Mom Test, Rob Fitzpatrick (3h50m). Started Nov 9, finished Fri Nov 20, 2026. Rating: pending.',
      { status: 'finished' },
    );
    assert.equal(parsed.started, '2026-11-09');
    assert.equal(parsed.finished, '2026-11-20');
    assert.equal(parsed.rating.pending, true);
    assert.equal(parsed.rating.value, null);
    assert.equal(parsed.narrator, null);
  });

  it('reads Communication skills from trailing prose when the parenthetical has no topic', () => {
    const parsed = parseBookLine(
      '- How to Win Friends and Influence People, Dale Carnegie (7h18m, narr. Andrew Macmillan) - https://open.spotify.com/show/3UfAQ6yAJQqHjifKaQ2Nm5. Assigned Fri Dec 4, 2026. Communication skills, swapped in at Kaelen\'s request.',
      { status: 'current' },
    );
    assert.equal(parsed.category, 'communication');
    assert.equal(parsed.assigned, '2026-12-04');
    assert.equal(parsed.narrator, 'Andrew Macmillan');
  });

  it('allows missing Spotify links and narrators', () => {
    const parsed = parseBookLine(
      '- Co-Intelligence: Living and Working with AI, Ethan Mollick (4h38m). Started Nov 2, finished Fri Nov 6, 2026.',
      { status: 'finished' },
    );
    assert.equal(parsed.spotifyUrl, null);
    assert.equal(parsed.narrator, null);
    assert.equal(parsed.duration, '4h38m');
    assert.equal(parsed.started, '2026-11-02');
    assert.equal(parsed.finished, '2026-11-06');
  });

  it('treats a stray dated bench bullet as progress, not a book', () => {
    const parsed = parseBookLine(
      '- Mon Oct 19, 2026 6:58 AM: Kaelen started The E-Myth Revisited.',
      { status: 'bench' },
    );
    assert.equal(parsed.skipped, true);
    assert.equal(parsed.reason, 'date-bullet');
  });
});

describe('edge-cases fixture', () => {
  it('skips Spotify hours, parses numbered queue lines, and keeps the bench stray as progress', async () => {
    const { catalog, counts, progress } = await parseSnapshot(fixtures('edge-cases'));
    assert.equal(counts.current, 1);
    assert.equal(counts.queue, 3);
    assert.equal(counts.finished, 3);
    assert.equal(counts.bench, 1);
    assert.equal(counts.books, 8);
    assert.equal(counts.notesFiles, 1);
    assert.equal(counts.points, 2);
    assert.equal(counts.quotes, 3);
    assert.equal(counts.dailyProgressBullets, 5);
    assert.equal(counts.progressRecords, 6);
    assert.equal(counts.skippedSpotifyHours, true);
    assert.equal(counts.reflections, 0);

    const money = catalog.books.find((book) => book.id === 'the-money-book-for-the-young-fabulous-broke');
    assert.equal(money.title, 'The Money Book for the Young, Fabulous & Broke');
    assert.equal(money.author, 'Suze Orman');
    assert.equal(money.queueOrder, 3);

    const atomic = catalog.books.find((book) => book.id === 'atomic-habits');
    assert.equal(atomic.rating.value, 7.5);
    assert.equal(atomic.points.length, 2);
    assert.ok(atomic.points[1].apply.includes('identity'));
    assert.ok(atomic.points[1].when.includes('dating follow-through'));
    assert.deepEqual(atomic.points[0].who, ['Titan', 'Forge']);
    assert.equal(atomic.quotes[2].chapter, '16');
    assert.match(atomic.quotes[0].attribution, /James Clear/);

    const current = catalog.books.find((book) => book.status === 'current');
    assert.equal(current.category, 'communication');
    assert.equal(current.id, 'how-to-win-friends-and-influence-people');

    const co = catalog.books.find((book) => book.id === 'co-intelligence' || book.title.startsWith('Co-Intelligence'));
    assert.equal(co.spotifyUrl, null);
    assert.equal(co.narrator, null);

    assert.ok(progress.some((item) => /started The E-Myth Revisited/i.test(item.text) && item.time === '6:58 AM'));
    assert.ok(!catalog.books.some((book) => /Oct 19/.test(book.title)));
    assert.equal(findBlockedIn(catalog).length, 0);
  });
});

describe('zero reflections fixture', () => {
  it('supports a snapshot with no reflection files', async () => {
    const { catalog, counts } = await parseSnapshot(fixtures('zero-reflections'));
    assert.equal(counts.reflectionFiles, 0);
    assert.equal(counts.reflections, 0);
    assert.equal(catalog.books[0].reflections.length, 0);
    assert.equal(counts.notesFiles, 1);
    assert.equal(counts.points, 1);
    assert.equal(counts.quotes, 1);
    assert.equal(findBlockedIn(catalog).length, 0);
  });
});

describe('reflections format', () => {
  it('parses the agreed markdown shape, including multiline reflections and none entries', async () => {
    const { catalog, counts } = await parseSnapshot(fixtures('reflections-format'));
    assert.equal(counts.reflectionFiles, 1);
    assert.equal(counts.reflections, 2);
    const [first, second] = catalog.books[0].reflections;
    const dec1 = catalog.books[0].reflections.find((entry) => entry.date === '2026-12-01');
    const nov30 = catalog.books[0].reflections.find((entry) => entry.date === '2026-11-30');
    assert.equal(dec1.chapter, '16');
    assert.match(dec1.reflection, /Two-Minute Rule/);
    assert.equal(dec1.apply.length, 2);
    assert.equal(dec1.quotes.length, 2);
    assert.equal(dec1.source, 'chat');
    assert.equal(dec1.id, 'atomic-habits-2026-12-01');
    assert.equal(nov30.apply.length, 0);
    assert.equal(nov30.quotes.length, 0);
    assert.match(nov30.reflection, /not recoverable/i);
    void first;
    void second;
  });

  it('parses a standalone reflections file', () => {
    const markdown = `## The Mom Test — Rob Fitzpatrick\n\n### 2026-11-09\n\n- Chapter: 2 (almost done)\n- Progress: Almost done with chapter 2.\n- Reflection: not recoverable\n- Apply: not recoverable\n- Quotes: none recovered\n`;
    const parsed = parseReflections(markdown, 'the-mom-test');
    assert.equal(parsed.title, 'The Mom Test');
    assert.equal(parsed.entries.length, 1);
    assert.equal(parsed.entries[0].chapter, '2');
    assert.deepEqual(parsed.entries[0].apply, ['not recoverable']);
    assert.deepEqual(parsed.entries[0].quotes, []);
  });
});

describe('notes parser', () => {
  it('reads When, Who, Apply, and attributed quotes with chapters', () => {
    const parsed = parseNotes(`# The Mom Test — Rob Fitzpatrick

From *The Mom Test* by Rob Fitzpatrick:

## Key points

1. **Ask about their life.**
   - When: Validating a side project.
   - Who: Sterling, Forge
   - Apply: Ask what they already do today.

## Verified quotes

- "The world's most deadly fluff is: 'I would definitely buy that.'"
`);
    assert.equal(parsed.points[0].who.join(', '), 'Sterling, Forge');
    assert.match(parsed.quotes[0].attribution, /The Mom Test by Rob Fitzpatrick/);
  });
});

describe('reading log hours section', () => {
  it('does not turn the hours section into books', () => {
    const parsed = parseReadingLog(`# Log

## Current book
- The Mom Test, Rob Fitzpatrick (3h50m). Assigned Mon Nov 9, 2026.

## Spotify hours
- Plan renews on the 19th (billing date per account page). 15/15h used.

## Up next (queue)

## Finished (title, date, rating, notes)

## Daily progress

## Bench (verified backups)
`);
    assert.equal(parsed.books.length, 1);
    assert.equal(parsed.skippedHours, true);
  });
});
