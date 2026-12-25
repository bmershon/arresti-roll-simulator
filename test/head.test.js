import test from 'node:test';
import assert from 'node:assert/strict';
import { aim, Neck, TUNE, turning } from '../src/head.js';

const near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-6, `${a} is not ${b}`)), still = { p: 0, way: 0 }, going = way => ({ p: 400 * way, way });
test('straight ahead when level, 45 down and straight down', () => {
  for (const pitch of [0, -45, -90]) for (let roll = 0; roll < 360; roll += 30) near(aim({ pitch, roll, ...going(1), stop: 360 }), [0, 0]);
});
test('straight up: left, halfway to the horizon until you roll, then the wingtip whichever way you roll, and halfway again when it is over', () => {
  const half = [-TUNE.headShare * (90 + TUNE.headGround), 0], tip = [-67, 0]; near(aim({ pitch: 90, roll: 0, ...still, stop: 0, first: true }), half);
  for (const way of [1, -1]) {
    const held = { pitch: 90, roll: 90 * way, p: 0, way, from: 90 * way };
    near(aim({ pitch: 90, roll: 50 * way, ...going(way), stop: 90 * way, first: true }), tip); for (const rested of [0, 1]) for (const stop of [180 * way, 0]) near(aim({ ...held, stop, rested }), tip);
    near(aim({ ...held, rested: 0 }), tip); near(aim({ ...held, rested: 1 }), half);
  }
});
const cos = a => Math.cos(a * Math.PI / 180), UP = TUNE.headStop * (45 + TUNE.headGround), G = TUNE.headShare * (45 + TUNE.headGround), OUT = TUNE.headShare * TUNE.headWing, LOW = -TUNE.headShare * TUNE.headGround, height = (roll, [r, u]) => { const d = Math.PI / 180, k = Math.SQRT1_2; return Math.asin(Math.cos(u * d) * (-Math.sin(r * d) * k * Math.sin(roll * d) + Math.cos(r * d) * k) + Math.sin(u * d) * k * Math.cos(roll * d)) / d; };
test('a full roll on a 45 up without stops: one place all the way, on the side you roll to, or up from inverted', () => {
  for (const way of [1, -1]) for (const roll of [20, 100, 200, 350]) { near(aim({ pitch: 45, roll: roll * way, ...going(way), stop: 360 * way, first: true, now: OUT * way }), [way * OUT, LOW]); near(aim({ pitch: 45, roll: 180 + roll * way, ...going(way), from: 180, stop: 180 + 360 * way, first: true }), [0, UP]); }
});
test('held on a 45 up: halfway to the low wing side at knife edge, up to the horizon when inverted, halfway toward the wing you were looking to when upright, ahead before the roll', () => {
  near(aim({ pitch: 45, roll: 90, p: 0, way: 1 }), [G, 0]); near(aim({ pitch: 45, roll: 270, p: 0, way: 1 }), [-G, 0]); near(aim({ pitch: 45, roll: 180, ...still }), [0, UP]);
  near(aim({ pitch: 45, roll: 360, p: 0, way: 1, now: -30 }), [-OUT, LOW]); assert.equal(Math.abs(aim({ pitch: 45, roll: 0, ...still })[0]), 0);
});
test('on a 45 up you never look all the way to a wingtip', () => {
  for (const way of [1, -1]) for (const base of [0, 180]) for (const size of [45, 90, 180, 270, 360]) for (let from = 0; from < 360; from += 45) for (let a = 0; a <= size; a += 5) for (const [p, rested] of [[0, 0], [0, 1], [400 * way, 1]])
    assert.ok(Math.abs(aim({ pitch: 45, roll: base + way * (from + a), p, way, rested, from: base + way * from, stop: base + way * (from + size) })[0]) < 50);
});
/** Where in the world a look goes, whatever the roll. */
const world = (roll, [r, u]) => { const d = Math.PI / 180, x = Math.sin(r * d) * Math.cos(u * d), y = Math.sin(u * d), c = Math.cos(roll * d), s = Math.sin(roll * d); return [x * c + y * s, y * c - x * s]; };
test('your head goes to the next stop first and waits there', () => {
  for (const way of [1, -1]) for (const next of [45, 90, 180]) near(aim({ pitch: 45, roll: 180 * way, p: 0, way, from: 180 * way, stop: (180 + next) * way, rested: 1 }), [0, UP]); // but inverted, you keep the horizon until you roll
  for (const way of [1, -1]) for (const [from, stop] of [[45, 90], [270, 315], [270, 360], [0, 45]]) {
    const held = { pitch: 45, roll: from * way, p: 0, way, from: from * way, stop: stop * way, now: (from > 180 ? -30 : 30) * way }, there = aim({ ...held, roll: stop * way, from: stop * way, stop: null });
    near(aim({ ...held, rested: 0 }), aim({ ...held, stop: null })); near(aim({ ...held, rested: 1 }), there); near(aim({ ...held, rested: 1, p: -60 * way }), there); near(aim({ ...held, p: 400 * way, roll: (from + 20) * way }), there);
  }
});
test('below knife edge your eyes stay on one place on the ground however fast you roll', () => {
  for (const way of [1, -1]) { const n = new Neck(), look = (roll, p) => aim({ pitch: 45, way, from: 90 * way, stop: 270 * way, rested: 1, roll: roll * way, p: p * way }); n.set(look(90, 0)); for (let i = 0; i < 12; i++) n.step(look(90, 0), 1 / 60);
    const place = world(90 * way, n.at); for (let roll = 90; roll <= 270; roll += 7) { const [x, y] = world(roll * way, n.step(look(roll, 420), 1 / 60)); assert.ok(Math.hypot(x - place[0], y - place[1]) < .01, `${roll * way}`); } }
});
test('on 4 points up a 45, either way and from inverted, the horizon and the nose are in view at each stop', () => {
  for (const way of [1, -1]) for (const base of [0, 180]) { let now = 0; for (let n = 0; n < 4; n++) for (let a = 0; a <= 90; a += 5) {
    const roll = base + way * (n * 90 + a), last = a === 90, look = aim({ pitch: 45, roll, p: last ? 0 : 400 * way, way, from: base + way * n * 90, stop: base + way * (n + 1) * 90, now }); now = look[0];
    if (last) { const h = height(roll, look); assert.ok((roll % 180 ? Math.abs(h) < 34 : Math.abs(h) < (cos(roll) < 0 ? 5 : 30)) && Math.abs(look[0]) < 45, `${way} ${base} ${roll}: ${h} ${look}`); }
  } }
});
test('3/4 on a 45 up goes over the top with the horizon, and never jumps across', () => {
  for (const way of [1, -1]) { let was = null; for (let a = 5; a <= 270; a++) { const look = aim({ pitch: 45, roll: a * way, p: 400 * way, way, stop: 270 * way, now: was?.[0] ?? 0 }); if (was) assert.ok(Math.hypot(look[0] - was[0], look[1] - was[1]) < 4, `${a}: ${was} to ${look}`); was = look; } near(was, [-G * way, 0]); }
});
test('the head keeps to its speed, starts and stops gently, and arrives without going past', () => {
  for (const to of [[0, 45], [-76, -7], [150, 0]]) {
    const n = new Neck(), size = Math.hypot(...to); let was = [0, 0], fast = 0, there = null;
    for (let t = 0; t < 1.5; t += 1 / 60) {
      const old = n.at; n.step(to, 1 / 60); const v = n.at.map((a, i) => (a - old[i]) * 60), off = Math.hypot(n.at[0] - to[0], n.at[1] - to[1]);
      fast = Math.max(fast, Math.hypot(...v)); assert.ok(Math.hypot(v[0] - was[0], v[1] - was[1]) < 150, 'no jolt'); was = v;
      assert.ok(Math.hypot(...n.at) < size + .5); if (there === null && off < size / 10) there = t;
    }
    assert.ok(fast <= TUNE.headSpeed + 1); assert.ok(there > .15 && there < .2 + size / 200, `${to} there after ${there} s`);
  }
});
test('on a 45 up nothing jumps in the middle of a roll, whichever it is', () => {
  for (const way of [1, -1]) for (const from of [0, 45, 90, 135, 180, 225, 270, 315]) for (const size of [45, 90, 180, 270, 360]) { let was = null;
    for (let a = 1; a <= size; a++) { const look = aim({ pitch: 45, roll: (from + a) * way, p: 400 * way, way, from: from * way, stop: (from + size) * way, rested: 1, now: -40 * way }); if (was) assert.ok(Math.hypot(look[0] - was[0], look[1] - was[1]) < 2, `${from * way} ${size} ${a}: ${was} ${look}`); was = look; } }
});
test('the same moves at any frame rate', () => { const a = new Neck(), b = new Neck(); for (let i = 0; i < 30; i++) a.step([60, 0], 1 / 60); for (let i = 0; i < 60; i++) b.step([60, 0], 1 / 120); assert.ok(Math.abs(a.at[0] - b.at[0]) < 1); });
test('a correction does not turn your head round, but an opposite roll does', () => {
  const left = { side: -1, next: { at: 180, dir: 1 } }, done = { at: 180, dir: 1 };
  assert.equal(turning(0, { a: 0, p: 0, ...left }), 0); assert.equal(turning(0, { a: -2, p: -90, ...left }), -1);
  assert.equal(turning(-1, { a: -195, p: 200, ...left }), -1); assert.equal(turning(-1, { a: -170, p: 200, side: -1, last: done }), -1);
  const back = { side: -1, last: done, next: { at: 90, dir: -1 } };
  assert.equal(turning(-1, { a: -185, p: 100, ...back }), -1); assert.equal(turning(-1, { a: -165, p: 200, ...back }), 1);
});
test('on a 45 up you look to the side with more horizon: right to set off to the right, left to come upright from inverted that way', () => {
  for (const way of [1, -1]) {
    assert.ok(aim({ pitch: 45, roll: 10 * way, ...going(way), stop: 90 * way, first: true })[0] * way > 0);
    for (const from of [180, 270]) for (const now of [-30, 0, 30]) near(aim({ pitch: 45, roll: (from + 10) * way, ...going(way), from: from * way, stop: 360 * way, now }), [-OUT * way, LOW]);
  }
});
