import assert from 'node:assert/strict';
import test from 'node:test';
import { formatDuration, formatDurationsInText } from '../src/duration.js';
import { shouldShowInstallHint } from '../src/pwa.js';
import { appendBoldText } from '../src/view.js';

test('book listening times have a space and two minute digits', () => {
  assert.equal(formatDuration('7h18m'), '7h 18m');
  assert.equal(formatDuration('5h35m'), '5h 35m');
  assert.equal(formatDuration('8h 05m'), '8h 05m');
  assert.equal(formatDuration(null), '—');
  assert.equal(formatDurationsInText('Next book (5h11m).'), 'Next book (5h 11m).');
});

test('install hints require an available prompt or iOS Safari', () => {
  const browser = { standalone: false, dismissed: false, canInstall: false, isiOS: false };
  assert.equal(shouldShowInstallHint(browser), false);
  assert.equal(shouldShowInstallHint({ ...browser, isiOS: true }), true);
  assert.equal(shouldShowInstallHint({ ...browser, canInstall: true }), true);
  assert.equal(shouldShowInstallHint({ ...browser, isiOS: true, standalone: true }), false);
  assert.equal(shouldShowInstallHint({ ...browser, canInstall: true, dismissed: true }), false);
});

test('bold text uses strong nodes and leaves HTML and unmatched markers as literal text', (t) => {
  const parts = [];
  const previousDocument = globalThis.document;
  globalThis.document = { createElement: (tag) => ({ tag, textContent: '' }) };
  t.after(() => {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  });

  appendBoldText({ append: (part) => parts.push(part) },
    '<i>plain</i> **<img src=x onerror=alert(1)>** and **bold** then **unmatched *');
  assert.deepEqual(parts, [
    '<i>plain</i> ',
    { tag: 'strong', textContent: '<img src=x onerror=alert(1)>' },
    ' and ',
    { tag: 'strong', textContent: 'bold' },
    ' then **unmatched *',
  ]);
});
