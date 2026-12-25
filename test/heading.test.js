import test from 'node:test';
import assert from 'node:assert/strict';
import { anyHeading, HEADINGS, judgesAre, onGround, toJudges } from '../src/heading.js';
import { Flight, pack, unpack } from '../src/flight.js';
import { DEFAULTS } from '../src/settings.js';
import { parse } from '../src/rolls.js';

const are = (...a) => judgesAre(toJudges(...a)), near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, `${a} is not ${b}`));
test('each way goes the way it says, with the judges at +x', () => {
  near(onGround(0, 100), [0, -100]); near(onGround(180, 100), [0, 100]); near(onGround(-90, 100), [100, 0]); near(onGround(90, 100), [-100, 0]); near(onGround(0, 0, 5), [5, 0]); near(onGround(180, 0, 5), [-5, 0]);
});
test('where the judges are from the seat', () => {
  assert.equal(are(0, 0, 0, [0, 500, 0]), 'Judges right, below'); assert.equal(are(180, 0, 0, [0, 500, 0]), 'Judges left, below');
  assert.equal(are(0, 0, 180, [0, 500, 0]), 'Judges left, overhead', 'inverted, they change sides'); assert.equal(are(180, 0, 180, [0, 500, 0]), 'Judges right, overhead');
  assert.equal(are(-90, 0, 0, [-500, 800, 0]), 'Judges ahead, below'); assert.equal(are(90, 0, 0, [-500, 800, 0]), 'Judges behind, below'); assert.equal(are(90, 0, 0, [690, 800, 0]), 'Judges below');
  assert.equal(are(-90, 90, 0, [0, 200, 0]), 'Judges below'); assert.equal(are(90, 90, 0, [0, 200, 0]), 'Judges overhead');
  assert.equal(are(-90, -90, 0, [0, 700, 0]), 'Judges ahead, overhead'); assert.equal(are(0, 90, 0, [0, 200, 0]), 'Judges right');
});
test('a level pass goes by the judges the way its name says', () => { // what is on their right is behind you on the way to their left
  for (const [heading, side] of [[0, 1], [180, -1]]) { const at = along => { const [x, z] = onGround(heading, along); return toJudges(heading, 0, 0, [x, 800, z]); };
    assert.ok(at(-400)[2] > 0 && at(400)[2] < 0); assert.ok([-400, 0, 400].every(a => at(a)[0] * side > 0)); }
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
