import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '');

test('backdrop filters have matching Safari declarations in the same rule', () => {
  for (const [, block] of css.matchAll(/\{([^{}]*)\}/g)) {
    const declarations = (property) => [...block.matchAll(
      new RegExp(`(?:^|;)\\s*${property}\\s*:\\s*([^;]+)`, 'g')
    )].map(([, value]) => value.trim());
    assert.deepEqual(declarations('backdrop-filter'), declarations('-webkit-backdrop-filter'), block);
  }
});

test('glass has a reduced transparency media block', () => {
  assert.match(css, /@media\s*\(\s*prefers-reduced-transparency\s*:\s*reduce\s*\)\s*\{/);
});
