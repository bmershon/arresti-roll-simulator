import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
registerHooks({ resolve: (name, context, next) => next(name === 'three' ? new URL('../vendor/three/three.module.js', import.meta.url).href : name, context) });
const { drive, height, Scenery, TURBINES } = await import('../src/scenery.js');
const WRAP = 16 * 1609.344;

test('the car keeps beside the runway and faces the way it goes', () => {
  for (let t = 0; t < 200; t += .5) { const [z, turn] = drive(t), [next, after] = drive(t + .01); assert.ok(z >= -270 && z <= 290); if (turn === after) assert.equal(next > z, turn === Math.PI); }
});
test('the box is level, and the ground repeats', () => {
  assert.equal(height(300, -400, 900, 260, WRAP), 0);
  assert.ok(Math.abs(height(4000, 3000, 225, 52, WRAP) - height(4000 - WRAP, 3000 + WRAP, 225, 52, WRAP)) < 1e-6);
});
test('everything stands on the ground, and only the car moves over it', () => {
  const s = new Scenery(WRAP); s.set(225, 52); s.move(0, 0, 0); const before = s.things.map(t => t.o.position.clone()); s.move(0, 100, 5);
  s.things.forEach((t, i) => { assert.equal(t.o.position.y, height(t.x, t.z, 225, 52, WRAP)); if (t !== s.car) assert.ok(Math.abs(before[i].z - t.o.position.z - 100) < 1e-6); });
});
test('the wind farm is on the right only, well clear of the box', () => assert.ok(TURBINES.every(([x]) => x > 2000)));
