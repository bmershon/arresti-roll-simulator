import test from 'node:test';
import assert from 'node:assert/strict';
import { anyHeading, HEADINGS, judgesSide, onGround } from '../src/heading.js';
import { Flight, pack, unpack } from '../src/flight.js';
import { DEFAULTS } from '../src/settings.js';
import { parse } from '../src/rolls.js';

const near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${a} is not ${b}`));
test('each way goes the way it says, with the judges at +x', () => {
  near(onGround(0, 100), [0, -100]); near(onGround(180, 100), [0, 100]); near(onGround(-90, 100), [100, 0]); near(onGround(90, 100), [-100, 0]); near(onGround(0, 0, 5), [5, 0]); near(onGround(180, 0, 5), [-5, 0]);
});
test('which way the judges are as you fly in', () => {
  const RIGHT = { right: 1, left: -1 }, AHEAD = { front: 1, behind: -1 };
  for (const heading of HEADINGS) for (const inverted of [false, true]) { // a step that way, on the ground, is a step toward the judges at +x
    const side = judgesSide(heading, inverted), [x] = onGround(heading, AHEAD[side] ?? 0, (RIGHT[side] ?? 0) * (inverted ? -1 : 1)); assert.ok(Math.abs(x - 1) < 1e-9, `${heading} ${inverted}: ${side}`);
  }
});
test('all four ways come up', () => assert.equal(new Set(Array.from({ length: 400 }, anyHeading)).size, 4));
test('a link keeps the way it was flown, and older links still play', () => {
  for (const heading of HEADINGS) {
    const f = new Flight(DEFAULTS, { line: 'level', rolls: parse('1/4'), inverted: true, heading }); for (let i = 0; i < 100; i++) f.step(1, 0);
    const got = unpack(pack(f), DEFAULTS); assert.equal(got.call.heading, heading); assert.equal(got.call.inverted, true);
    assert.equal(unpack(pack(f).replace(/\.i\d?\./, '.i.'), DEFAULTS).call.heading, 0);
  }
  assert.equal(unpack('1.level.u9.1..0.0.0.0.9', DEFAULTS), null);
});
