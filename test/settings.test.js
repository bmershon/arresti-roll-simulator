import test from 'node:test';
import assert from 'node:assert/strict';
import { clean, toLink, fromLink, DEFAULTS } from '../src/settings.js';

test('a link carries the airplane and rolls to a teammate', () => {
  const mine = clean({ plane: '330sc', rate: 420, on: ['up.four', 'down.part'], one: '1 3/4, 3x4', skyLines: true, hills: 0 });
  const url = toLink(mine, 'https://example.com/x/'), got = fromLink(new URL(url).hash, clean({ rate: 300, eye: 2 }));
  assert.equal(got.rate, 420); assert.equal(got.plane, '330sc'); assert.deepEqual(got.on, ['up.four', 'down.part']);
  assert.equal(got.one, '1 3/4, 3x4'); assert.equal(got.skyLines, true); assert.equal(got.hills, 0); assert.equal(got.eye, 2, 'personal settings stay');
});
test('nonsense is ignored', () => {
  assert.deepEqual(clean(null), DEFAULTS);
  assert.deepEqual(clean({ rate: 'fast', on: [], kinds: 'x', one: '<b>', plane: 'ufo', auto: 'yes' }), DEFAULTS);
  assert.equal(clean({ rate: 9999 }).rate, 500);
  assert.equal(fromLink('#foo=1', DEFAULTS), DEFAULTS);
});

test('each line has its own rolls, and older links still work', () => {
  assert.deepEqual(clean({ lines: ['up'], kinds: ['four', 'part'] }).on, ['up.part', 'up.four']);
  assert.deepEqual(fromLink('#lines=down&kinds=eight', DEFAULTS).on, ['down.eight']);
  assert.deepEqual(fromLink('#on=up.four,level.full,up.bogus', DEFAULTS).on, ['level.full', 'up.four']);
});
