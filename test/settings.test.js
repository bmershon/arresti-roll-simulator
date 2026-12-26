import test from 'node:test';
import assert from 'node:assert/strict';
import { clean, toLink, fromLink, load, save, DEFAULTS } from '../src/settings.js';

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
  assert.equal(clean({ fov: 500 }).fov, 110);
  assert.equal(fromLink('#foo=1', DEFAULTS), DEFAULTS);
});

test('each line has its own rolls, and older links still work', () => {
  assert.deepEqual(clean({ lines: ['up'], kinds: ['four', 'part'] }).on, ['up.part', 'up.four']);
  assert.deepEqual(fromLink('#lines=down&kinds=eight', DEFAULTS).on, ['down.eight']);
  assert.deepEqual(fromLink('#on=up.four,level.full,up.bogus', DEFAULTS).on, ['level.full', 'up.four']);
});

test('a Pitts or Sukhoi saved or shared at its old rate gets the new one', () => {
  assert.equal(clean({ plane: 'pitts', rate: 240 }).rate, 180);
  assert.equal(fromLink('#plane=pitts&rate=240', clean({})).rate, 180);
  assert.equal(clean({ plane: 'sukhoi', rate: 380 }).rate, 360);
  assert.equal(clean({ plane: 'own', rate: 240 }).rate, 240);
});

test('a link spells out the airplane, even at the starting values', () => {
  const url = toLink(DEFAULTS, 'https://example.com/x/');
  assert.equal(url, 'https://example.com/x/#plane=pitts&rate=180&lag=0.02');
  const got = fromLink(new URL(url).hash, clean({ plane: '330sc', rate: 420, lag: 0.1, clouds: 1 }));
  assert.deepEqual(got, DEFAULTS);
});

test('a save at the old starting lag moves to 20 ms, but a chosen 64 ms is kept', t => {
  let kept = ''; globalThis.localStorage = { getItem: () => kept, setItem: (k, v) => { kept = v; } }; t.after(() => delete globalThis.localStorage);
  kept = JSON.stringify({ ...DEFAULTS, lag: 0.064, seat: 15 }); assert.equal(load().lag, 0.02);
  kept = JSON.stringify({ ...DEFAULTS, lag: 0.1, seat: 15 }); assert.equal(load().lag, 0.1);
  save(clean({ lag: 0.064 })); assert.equal(load().lag, 0.064);
});

test('a save at the old starting airplane moves to the Pitts, but any other choice is kept', t => {
  let kept = ''; globalThis.localStorage = { getItem: () => kept, setItem: (k, v) => { kept = v; } }; t.after(() => delete globalThis.localStorage);
  const at = (plane, rate, seat) => { kept = JSON.stringify({ ...DEFAULTS, plane, rate, seat }); const s = load(); return [s.plane, s.rate]; };
  assert.deepEqual(at('330sc', 420, 16), ['pitts', 180]); assert.deepEqual(at('edge', 400, 16), ['edge', 400]);
  save(clean({ plane: '330sc', rate: 420 })); assert.equal(load().plane, '330sc');
});

test('a save in the old smooth air gets the starting turbulence, but smooth air chosen since is kept', t => {
  let kept = ''; globalThis.localStorage = { getItem: () => kept, setItem: (k, v) => { kept = v; } }; t.after(() => delete globalThis.localStorage);
  const at = (bumps, seat) => { kept = JSON.stringify({ ...DEFAULTS, bumps, seat }); return load().bumps; };
  assert.equal(DEFAULTS.bumps, 0.03); assert.equal(at(0, 17), 0.03); assert.equal(at(0.5, 17), 0.5);
  save(clean({ bumps: 0 })); assert.equal(load().bumps, 0); assert.equal(fromLink(new URL(toLink(clean({ bumps: 0 }), 'https://example.com/')).hash, DEFAULTS).bumps, 0);
});
