import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { assertPublicSafe, findBlocked, sanitizeText } from '../scripts/privacy.mjs';

describe('sanitizeText', () => {
  it('strips queue-reason and staff notes but keeps allowed Apply wording', () => {
    const cleaned = sanitizeText(
      'Queued Fri Dec 4, 2026 at Kaelen\'s request (talking with women / dating communication); especially talking with women and first dates.',
    );
    assert.doesNotMatch(cleaned, /talking with women/i);
    assert.doesNotMatch(cleaned, /dating communication/i);
    assert.doesNotMatch(cleaned, /first dates/i);
    assert.doesNotMatch(cleaned, /Kaelen's request/i);
    assert.match(cleaned, /Queued Fri Dec 4, 2026/);

    const apply = sanitizeText('He shows up or skips a workout, a coding session, or a dating follow-through.');
    assert.match(apply, /dating follow-through/);
    assert.equal(findBlocked(apply).length, 0);
  });

  it('keeps the queue event without the swap commentary', () => {
    assert.equal(
      sanitizeText('swapped Die With Zero for How to Win Friends and Influence People (re-verified on Spotify Dec 4). Die With Zero returned to the top of the queue.'),
      'Die With Zero returned to the top of the queue.',
    );
  });

  it('strips Recap sent, asked again, store paths, and hours language', () => {
    const cleaned = sanitizeText(
      'Finished The Mom Test. Rating pending (asked Oct 30; asked again Nov 5). Recap sent Oct 30. Path /cursor/stores/store-8c0902db-6f64-4dac-a26f-ac19f769fa9a/book-notes/ and 15/15h used after hours reset Nov 19; hit Spotify audiobook hour limit mid-listen.',
    );
    assert.doesNotMatch(cleaned, /Recap sent/i);
    assert.doesNotMatch(cleaned, /asked again/i);
    assert.doesNotMatch(cleaned, /\/cursor\/stores\//);
    assert.doesNotMatch(cleaned, /15\/15h used/i);
    assert.doesNotMatch(cleaned, /hours reset/i);
    assert.doesNotMatch(cleaned, /hour limit/i);
    assert.match(cleaned, /Rating pending/);
  });

  it('strips Spotify-hours prose but keeps the check-in entry wording', () => {
    const chapter = sanitizeText('7 (7 minutes left; listening paused — Spotify hours used up until the 19th)');
    assert.equal(chapter, '7 (7 minutes left; listening paused)');
    assert.doesNotMatch(chapter, /hours used up|Spotify hours/i);

    const progress = sanitizeText(
      "Your Spotify hours are used up until the 19th, so I'm guessing *The Mom Test* is paused. I can pause these 11 AM check-ins until your hours come back on the 19th. Conversation then moved to Spotify hour limits; My audio book limit hit while listening. Your Spotify audiobook hours should be back today, and the weekday check-ins are on again. I'll send you a heads-up that your hours are back. none sent (check-in only; once hours were back).",
    );
    assert.doesNotMatch(progress, /hour limit/i);
    assert.doesNotMatch(progress, /hours used up/i);
    assert.doesNotMatch(progress, /hours are back/i);
    assert.doesNotMatch(progress, /hours come back/i);
    assert.match(progress, /The Mom Test/);
    assert.match(progress, /weekday check-ins are on again/);
    assert.equal(findBlocked(progress).length, 0);

    const labor = sanitizeText("what's the repeatable system you'd be selling, as opposed to just your hours writing C#?");
    assert.match(labor, /hours writing C#/);
  });
});

describe('assertPublicSafe', () => {
  it('fails the build check when a blocked pattern is present', () => {
    assert.throws(
      () => assertPublicSafe({ books: [{ rest: 'talking with women / dating communication' }] }),
      /blocked patterns/,
    );
    assert.throws(
      () => assertPublicSafe({ notes: 'Recap sent Dec 3' }),
      /recap-sent|blocked patterns/i,
    );
    assert.doesNotThrow(() => assertPublicSafe({
      books: [{ apply: 'Take one vote today after a dating follow-through.' }],
    }));
  });
});
