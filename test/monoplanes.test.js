import test from 'node:test';
import assert from 'node:assert/strict';
import { AIRPLANES } from '../src/airplane.js';
import { MONOPLANES, monoplane } from '../src/monoplanes.js';

test('every airplane you can pick has its own shape', () => {
  const elsewhere = ['pitts', 'wolf', 'decathlon', 'own'];
  assert.deepEqual(AIRPLANES.map(a => a.id).filter(id => !elsewhere.includes(id)).sort(), Object.keys(MONOPLANES).sort());
  assert.equal(monoplane('own'), MONOPLANES['330sc']);
});
test('spans are the published ones, and bodies run nose to tail', () => {
  const span = { sukhoi: 7.8, panzl: 7.42, edge: 7.42, coats: 7.42, '330lx': 8, '330sc': 7.5, '330sx': 7.8, xa42: 7.5 };
  for (const [id, m] of Object.entries(MONOPLANES)) {
    assert.equal(m.wing.half * 2, span[id], id);
    for (const list of [m.rings, m.nose]) list.slice(1).forEach((r, i) => assert.ok(r[0] > list[i][0], `${id}: out of order`));
    assert.equal(m.nose.length, 9, id);
  }
});
test("the Sukhoi's round cowling is centered on the roll axis, inside and out", () => {
  const { rings, nose } = MONOPLANES.sukhoi;
  for (const [z, w, h, y] of rings.filter(r => r[0] <= -1)) { assert.equal(y, 0, `at ${z}`); assert.equal(w, h); }
  for (const [, top, half] of nose.filter(r => r[0] <= -1.5)) assert.equal(top, half);
});
