import test from 'node:test';
import assert from 'node:assert/strict';
import { Roller, Snap, STEP } from '../src/airplane.js';
import { parse, stopsFor } from '../src/rolls.js';
import { judge } from '../src/judge.js';
import { story, caption } from '../src/replay.js';

/** Holds a key until each angle, then lets go for a while, as input.js moves the stick. dir: 1 right, -1 left. */
function fly(call, holds, { rate = 420, on = true, key = true } = {}) {
  const r = new Roller(rate, 0.02), snap = new Snap(), stops = stopsFor(parse(call)), side = Math.sign(holds[0][1] ?? 1), s = []; let t = 0, hand = 0;
  const step = w => {
    hand += Math.max(-STEP / .05, Math.min(STEP / .05, w - hand)); if (Math.abs(hand) < 1e-9) hand = 0; let eased = null;
    if (on) eased = snap.step(r, hand, stops.map(x => x.at * side), key ? w !== 0 : null); else r.step(hand);
    s.push({ t: t += STEP, a: r.angle, p: r.p, ail: r.ail, snap: eased });
  };
  for (let i = 0; i < 100; i++) step(0);
  for (const [until, dir = 1] of holds) { while ((until - r.angle) * dir > 0) step(dir); for (let i = 0; i < 600; i++) step(0); }
  return { s, end: r.angle, result: judge(s, stops, { rate }) };
}

test('letting go near the point stops on it, early or late', () => {
  for (const rate of [90, 180, 420, 500]) for (const at of [76, 85, 90, 97, 104]) for (const dir of [1, -1]) {
    const { end, result } = fly('1/4', [[at * dir, dir]], { rate });
    assert.ok(Math.abs(end - 90 * dir) < 1e-6, `${rate} at ${at * dir}: ${end}`);
    assert.equal(result.state, 'done'); assert.equal(result.wrong, null); assert.equal(result.lost, 0, `${rate} at ${at * dir}: ${JSON.stringify(result.marks)}`);
  }
});
test('too far off, it stops where it would have', () => {
  for (const at of [30, 122]) assert.ok(Math.abs(fly('1/4', [[at]]).end - fly('1/4', [[at]], { on: false }).end) < 1e-6);
});
test('it forgives 20 degrees on every airplane', () => {
  for (const rate of [90, 180, 450]) { assert.ok(Math.abs(fly('1/4', [[108]], { rate }).end - 90) < 1e-6, `${rate}`); assert.ok(fly('1/4', [[113]], { rate }).end > 105, `${rate}`); }
});
test('on eighths it always goes to the one you were heading for', () => {
  for (const rate of [180, 360, 420, 450]) for (const slip of [-8, -4, 0, 4, 8]) { const coast = rate * .045, { end } = fly('2x8', [[45 - coast + slip], [90 - coast + slip]], { rate }); assert.ok(Math.abs(end - 90) < 1e-6, `${rate} ${slip}: ${end}`); }
  assert.ok(Math.abs(fly('4x8', [[60]]).end - 45) < 1e-6, 'a late one comes back');
});
test('it only snaps to points of the call', () => {
  assert.ok(Math.abs(fly('1/2', [[90]]).end - 90) > 10);
});
test('hesitations and opposite rolls snap to every point', () => {
  const eight = fly('4x8', [[30], [72], [125], [168]]); assert.ok(Math.abs(eight.end - 180) < 1e-6); assert.equal(eight.result.stops.length, 4); assert.ok(eight.result.stops.every(x => Math.abs(x.error) < .5));
  assert.ok(Math.abs(fly('2x8', [[45], [59]]).end - 90) < 1e-6, 'a short tap goes on to the next eighth');
  const back = fly('1/2, 1/4', [[175], [95, -1]]); assert.ok(Math.abs(back.end - 90) < 1e-6); assert.equal(back.result.wrong, null); assert.equal(back.result.lost, 0);
});
test('it works from a radio stick too, and the next press takes over', () => {
  assert.ok(Math.abs(fly('1/4', [[80]], { key: false }).end - 90) < 1e-6);
  const r = new Roller(420, 0.02), s = new Snap(); while (r.angle < 80) s.step(r, 1, [90, 180], true);
  s.step(r, .9, [90, 180], false); const a = r.angle; for (let i = 0; i < 48; i++) s.step(r, 1, [90, 180], true); assert.ok(r.angle > a + 35);
});
test('the replay still says how your timing was', () => {
  const { s, result } = fly('1/4', [[90]]), parts = story(s, result);
  assert.match(caption(parts, parts[0].t1 + .1), /let go \d+ ms late, snapped on \(20° over without\)/);
});
