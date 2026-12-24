import test from 'node:test';
import assert from 'node:assert/strict';
import { clean, toLink, fromLink, DEFAULTS } from '../src/settings.js';

test('a link carries the airplane and rolls to a teammate', () => {
  const mine = clean({ plane: '330sc', rate: 420, lines: ['up', 'down'], kinds: ['four'], one: '1 3/4, 3x4', skyLines: true, hills: 0 });
  const url = toLink(mine, 'https://example.com/x/'), got = fromLink(new URL(url).hash, clean({ rate: 300, eye: 2 }));
  assert.equal(got.rate, 420); assert.equal(got.plane, '330sc'); assert.deepEqual(got.lines, ['level', 'up45', 'up', 'down45', 'down'].filter(l => ['up', 'down'].includes(l)));
  assert.equal(got.one, '1 3/4, 3x4'); assert.equal(got.skyLines, true); assert.equal(got.hills, 0); assert.equal(got.eye, 2, 'personal settings stay');
});
test('nonsense is ignored', () => {
  assert.deepEqual(clean(null), DEFAULTS);
  assert.deepEqual(clean({ rate: 'fast', lines: [], kinds: 'x', one: '<b>', plane: 'ufo', auto: 'yes' }), DEFAULTS);
  assert.equal(clean({ rate: 9999 }).rate, 500);
  assert.equal(fromLink('#foo=1', DEFAULTS), DEFAULTS);
});
