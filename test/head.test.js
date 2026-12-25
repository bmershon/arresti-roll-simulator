import test from 'node:test';
import assert from 'node:assert/strict';
import { aim, Neck, TUNE, turning } from '../src/head.js';

const near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-6, `${a} is not ${b}`)), still = { p: 0, way: 0 }, going = way => ({ p: 400 * way, way });
test('straight ahead when level, 45 down and straight down, and left going straight up', () => {
  for (const pitch of [0, -45, -90]) for (let roll = 0; roll < 360; roll += 30) near(aim({ pitch, roll, ...going(1), stop: 360 }), [0, 0]);
  for (const way of [1, -1]) near(aim({ pitch: 90, roll: 50, ...going(way), stop: 360 * way }), [-67, 0]);
});
const K = TUNE.headShare, UP = TUNE.headStop * (45 + TUNE.headGround), G = K * (45 + TUNE.headGround), height = (roll, [r, u]) => { const d = Math.PI / 180, k = Math.SQRT1_2; return Math.asin(Math.cos(u * d) * (-Math.sin(r * d) * k * Math.sin(roll * d) + Math.cos(r * d) * k) + Math.sin(u * d) * k * Math.cos(roll * d)) / d; };
test('a full roll on a 45 up without stops, out to the side you roll to', () => { for (const way of [1, -1]) near(aim({ pitch: 45, roll: 200 * way, ...going(way), stop: 360 * way }), [G * way, 0]); });
test('held on a 45 up: the low wing side at knife edge, up when inverted, along the wing you were looking at when upright, ahead before the roll', () => {
  near(aim({ pitch: 45, roll: 90, p: 0, way: 1 }), [G, 0]); near(aim({ pitch: 45, roll: 270, p: 0, way: 1 }), [-G, 0]); near(aim({ pitch: 45, roll: 180, ...still }), [0, UP]);
  near(aim({ pitch: 45, roll: 360, p: 0, way: 1, now: -30 }), [-TUNE.headStop * TUNE.headWing, -TUNE.headStop * TUNE.headGround]); assert.equal(Math.abs(aim({ pitch: 45, roll: 0, ...still })[0]), 0);
});
test('a half roll to inverted: only a glance aside, then up early', () => {
  const [glance] = aim({ pitch: 45, roll: 20, ...going(1), stop: 180 }); assert.ok(glance > 0 && glance < 25); near(aim({ pitch: 45, roll: 80, ...going(1), stop: 180 }), [0, UP]);
});
test('on 4 points up a 45, either way and from inverted, the horizon is in view at each stop, near the middle upright and inverted, and with the nose at knife edge', () => {
  for (const way of [1, -1]) for (const base of [0, 180]) { let now = 0; for (let n = 0; n < 4; n++) for (let a = 0; a <= 90; a += 5) {
    const roll = base + way * (n * 90 + a), last = a === 90, look = aim({ pitch: 45, roll, p: last ? 0 : 400 * way, way, from: base + way * n * 90, stop: base + way * (n + 1) * 90, now }); now = look[0];
    if (last) { const h = height(roll, look); assert.ok((roll % 180 ? Math.abs(h) < 34 && Math.hypot(...look) < 45 : Math.abs(h) < 12), `${way} ${base} ${roll}: ${h} ${look}`); }
  } }
});
test('3/4 on a 45 up goes over the top with the horizon, and never jumps across', () => {
  for (const way of [1, -1]) { let was = null; for (let a = 5; a <= 270; a++) { const look = aim({ pitch: 45, roll: a * way, p: 400 * way, way, stop: 270 * way, now: was?.[0] ?? 0 }); if (was) assert.ok(Math.hypot(look[0] - was[0], look[1] - was[1]) < 4, `${a}: ${was} to ${look}`); was = look; } near(was, [-G * way, 0]); }
});
test('eyes lead, the neck keeps to its speed, and they arrive together without going past', () => {
  const n = new Neck(), to = [0, 45]; let t = 0, most = 0, there = null, led = false;
  while (t < 1) { const was = n.head[1]; n.step(to, 1 / 60); t += 1 / 60; most = Math.max(most, (n.head[1] - was) * 60); if (n.eye[1] > n.head[1] && n.eye[1] > 5) led = true; if (there === null && Math.abs(n.at[1] - 45) < 3) there = t; assert.ok(n.at[1] < 46.5); }
  assert.ok(led); assert.ok(most <= TUNE.headSpeed + 1); assert.ok(there > .08 && there < .35, `there after ${there} s`); assert.ok(Math.abs(n.eye[1]) < 1);
});
test('the same moves at any frame rate', () => { const a = new Neck(), b = new Neck(); for (let i = 0; i < 30; i++) a.step([60, 0], 1 / 60); for (let i = 0; i < 60; i++) b.step([60, 0], 1 / 120); assert.ok(Math.abs(a.at[0] - b.at[0]) < 1); });
test('a correction does not turn your head round, but an opposite roll does', () => {
  const left = { side: -1, next: { at: 180, dir: 1 } }, done = { at: 180, dir: 1 };
  assert.equal(turning(0, { a: 0, p: 0, ...left }), 0); assert.equal(turning(0, { a: -2, p: -90, ...left }), -1);
  assert.equal(turning(-1, { a: -195, p: 200, ...left }), -1); assert.equal(turning(-1, { a: -170, p: 200, side: -1, last: done }), -1);
  const back = { side: -1, last: done, next: { at: 90, dir: -1 } };
  assert.equal(turning(-1, { a: -185, p: 100, ...back }), -1); assert.equal(turning(-1, { a: -165, p: 200, ...back }), 1);
});
