import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VERSION } from '../src/version.js';

const read = f => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
test('the page, package.json and the top of CHANGELOG.md agree on the version', () => {
  const listed = [...read('CHANGELOG.md').matchAll(/^\| (\d+)\.(\d+)\.(\d+) \|/gm)].map(m => m.slice(1).map(Number));
  assert.equal(VERSION, listed[0].join('.')); assert.equal(JSON.parse(read('package.json')).version, VERSION);
  for (let i = 1; i < listed.length; i++) { // each is one step up from the one below it
    const [a, b, c] = listed[i]; assert.ok([[a + 1, 0, 0], [a, b + 1, 0], [a, b, c + 1]].some(v => `${v}` === `${listed[i - 1]}`), `${listed[i]} to ${listed[i - 1]}`);
  }
});
