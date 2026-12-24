import test from 'node:test';
import assert from 'node:assert/strict';
import { ROLLS, LINES, label, parse, stopsFor, randomCall, catalogNumber, kFactor, degrees, callText, KINDS, legal, calls, pairs } from '../src/rolls.js';
import { Roller, Demo, STEP } from '../src/airplane.js';
import { judge, deduct } from '../src/judge.js';

const RATE = 380;
/** Fly a list of [aileron, seconds] and judge it against a call. */
function fly(call, moves, { rate = RATE, lag = 0.08, ...opt } = {}) {
  const r = new Roller(rate, lag), s = [];
  let t = 0;
  for (const [ail, sec] of moves) for (let n = Math.round(sec / STEP); n--;) { r.step(ail); t += STEP; s.push({ t, a: r.angle, p: r.p }); }
  return judge(s, stopsFor(parse(call)), { rate, ...opt });
}
const roll = (deg, dir = 1, rate = RATE) => [dir, deg / rate], rest = (s = 0.5) => [0, s], end = [0, 1.2];

test('catalog: every roll reads back, and numbers and K factors match the catalog', () => {
  assert.equal(ROLLS.length, 8 + 3 + 7 + 8);
  for (const r of ROLLS) assert.equal(parse(label(r))[0], r, label(r));
  const k = (t, l) => [catalogNumber(parse(t)[0], l), kFactor(parse(t)[0], l)];
  assert.deepEqual(k('1', 'level'), ['9.1.3.4', 8]);
  assert.deepEqual(k('1 3/4', 'up'), ['9.1.1.7', 17]);
  assert.deepEqual(k('3x4', 'up45'), ['9.4.2.3', 10]);
  assert.deepEqual(k('4x8', 'down'), ['9.8.5.2', 7]);
  assert.deepEqual(k('3x2', 'down45'), ['9.2.4.6', 12]);
  for (const bad of ['', '5', '3x7', 'roll', '1/3', '1, 1, 1']) assert.equal(parse(bad), null, bad);
});

test('stops: opposite rolls turn back', () => {
  assert.deepEqual(stopsFor(parse('1 3/4, 3x4')).map(s => s.at), [630, 540, 450, 360]);
  assert.deepEqual(stopsFor(parse('4x8')).map(s => s.at), [45, 90, 135, 180]);
});

test('Unlimited rules: what may go on each line', () => {
  const ok = (t, l) => legal(parse(t), l);
  assert.ok(ok('1 3/4, 3x4', 'level'));
  for (const l of ['up', 'up45', 'down', 'down45']) assert.ok(!ok('1 3/4, 3x4', l), l);
  assert.ok(ok('3/4, 2x4', 'up')); assert.ok(!ok('1, 1/2', 'up'), 'more than 450 degrees');
  assert.ok(!ok('1/4, 4x8', 'up'), 'more than 4 stops');
  assert.ok(ok('4x8', 'down')); assert.ok(!ok('1/4, 4x8', 'down'));
  assert.ok(ok('2x4, 1/2', 'down')); assert.ok(!ok('2x4, 2x4', 'down'));
  assert.ok(ok('4x4', 'down45')); assert.ok(!ok('4x4, 1/4', 'down45'));
  assert.ok(!ok('6x8', 'level')); assert.ok(!ok('8x8, 3x4', 'level'), 'more than 10 stops');
});

test('random calls stay inside what was asked for', () => {
  const want = { on: pairs(['up', 'down45'], ['part', 'four']), combos: 'some', rules: 'unlimited' };
  let two = 0;
  for (let i = 0; i < 3000; i++) {
    const c = randomCall(want);
    assert.ok(['up', 'down45'].includes(c.line) && legal(c.rolls, c.line));
    assert.ok(c.rolls.every(r => KINDS.part.has(r) || KINDS.four.has(r)));
    for (const r of c.rolls) assert.ok(kFactor(r, c.line) > 0);
    two += c.rolls.length === 2;
  }
  assert.ok(two > 900 && two < 1500);
  assert.equal(randomCall({ ...want, on: ['up.two'], combos: 'all' }), null, 'nothing fits: says so');
  const every = l => calls(l, { kinds: Object.keys(KINDS), rules: 'catalog' }, false).length;
  for (const l in LINES) assert.equal(every(l), ROLLS.length);
});

test('the airplane rolls at its number, and stick time times rate is the angle', () => {
  const r = new Roller(420, 0.08);
  for (let i = 0; i < 480; i++) r.step(1);
  assert.ok(Math.abs(r.p - 420) < 0.1);
  const q = new Roller(420, 0.08);
  for (let i = 0; i < 480 * 2; i++) q.step(i < 180 ? -1 : 0);
  assert.ok(Math.abs(q.angle + 420 * 180 * STEP) < 0.01);
});

test('the demonstration loses nothing on every roll, line and airplane', () => {
  for (const rate of [90, 180, 240, 380, 420, 500]) for (const a of ROLLS) for (const b of [null, parse('3x4')[0], parse('1/4')[0], parse('4x8')[0]]) {
    const stops = stopsFor(b ? [a, b] : [a]), r = new Roller(rate, 0.064), d = new Demo(stops, rate), s = [];
    let j;
    for (let i = 0; i < 480 * 32; i++) { r.step(d.next()); s.push({ t: i * STEP, a: r.angle, p: r.p }); }
    j = judge(s, stops, { rate });
    const name = `${callText(b ? [a, b] : [a])} at ${rate}`;
    assert.equal(j.wrong, null, `${name}: ${j.wrong}`);
    assert.equal(j.lost, 0, `${name}: ${JSON.stringify(j.marks)}`);
    assert.ok(j.stops.every(x => x.onGoal && x.held), name);
  }
});

test('left is as good as right', () => assert.equal(fly('1/2', [rest(), roll(180, -1), end]).lost, 0));

test('one point for five degrees, to the nearest five', () => {
  assert.deepEqual([1, 2.4, 2.6, 5, 7.4, 7.6, 10].map(deduct), [0, 0, 1, 1, 1, 2, 2]);
  const far = fly('1/2', [rest(), roll(188), end]);
  assert.ok(Math.abs(far.stops[0].error - 8) < 1.2); assert.equal(far.lost, 1);
  assert.ok(Math.abs(far.stops[0].late - 20) < 4, 'about 20 ms late');
  assert.equal(far.stops[0].onGoal, false);
  assert.ok(fly('1/2', [rest(), roll(172), end]).stops[0].error < -7);
});

test('an error at one point does not carry into the next', () => {
  const r = fly('2x4', [rest(), roll(97), rest(), roll(83), end]);
  assert.ok(Math.abs(r.stops[1].error) < 1.2);
});

test('bobble and drift are told apart', () => {
  const b = fly('1/2', [rest(), roll(180), rest(0.22), [-0.4, 0.03], end]).stops[0];
  assert.equal(b.kind, 'bobble'); assert.equal(b.held, false);
  const d = fly('2x4', [rest(), roll(90), [0.02, 0.9], roll(84), end]).stops[0];
  assert.equal(d.kind, 'drift'); assert.ok(d.moved > 4 && !d.held, `${d.moved}`);
});

test('a bump costs half a point, or one if it is bigger', () => {
  for (const [push, cost] of [[.03, .5], [.06, 1]]) { const r = fly('1/2', [rest(), roll(180), rest(.6), [-1, push], [1, push], end]); assert.equal(r.stops[0].kind, 'bump'); assert.equal(r.lost, cost, JSON.stringify(r.marks)); }
});

test('the wrong roll gets a reason and no mark', () => {
  assert.match(fly('4x4', [rest(), roll(180), rest(), roll(90), rest(), roll(90), end]).wrong, /through a pause/);
  assert.match(fly('1/2, 1/4', [rest(), roll(180), rest(), roll(90), end]).wrong, /opposite/);
  assert.match(fly('1/2', [rest(), roll(180), rest(0.3), roll(180), end]).wrong, /Extra/);
  assert.equal(fly('1/2', [rest(), roll(180), rest(0.3), roll(180), end]).lost, null);
  const far = fly('1', [rest(), roll(250), end]); assert.equal(far.wrong, null); assert.equal(far.lost, 10); assert.match(far.marks[0].text, /short/);
  assert.match(fly('3x4', [rest(), roll(90), rest(4)]).wrong, /before/);
});

test('stopping early and finishing the roll is still marked at the first stop', () => {
  const r = fly('1/2', [rest(), roll(150), rest(0.2), roll(30), end]);
  assert.equal(r.wrong, null); assert.equal(r.stops[0].corrected || r.lost >= 6, true); assert.ok(r.lost >= 6);
  assert.match(fly('1/2', [rest(), roll(110), rest(0.2), roll(70), end]).wrong, /middle of the roll/, 'a stop that far off is a hesitation: hard zero');
});

test('uneven pauses and rates cost a point each', () => {
  const p = fly('4x4', [rest(), roll(90), rest(0.5), roll(90), rest(1), roll(90), rest(0.5), roll(90), end]);
  assert.equal(p.lost, 1); assert.match(p.marks[0].text, /longer/);
  const q = fly('2x4', [rest(), roll(90), rest(0.5), [0.6, 90 / RATE / 0.6], end]);
  assert.equal(q.lost, 1); assert.match(q.marks[0].text, /slower/);
  const s = fly('1', [rest(), [1, 0.4], [0.4, 0.4], [1, (360 / RATE) - 0.56], end]);
  assert.match(s.marks[0].text, /rate changed/); assert.equal(s.marks.length, 1);
});

test('two rolls in opposite directions may have different rates', () =>
  assert.equal(fly('1/2, 1/2', [rest(), roll(180), rest(0.3), [-0.6, 180 / RATE / 0.6], end]).lost, 0));

test('a very short pause is still a pause', () => {
  const r = fly('2x4', [rest(), roll(90), rest(0.2), roll(90), end]);
  assert.equal(r.wrong, null); assert.equal(r.stops.length, 2);
});

test('nothing is judged until the roll starts, or while it is going on', () => {
  assert.equal(fly('1', [rest(3)]).state, 'ready');
  assert.equal(fly('1', [rest(), [1, 0.5]]).state, 'rolling');
  assert.equal(fly('2x4', [rest(), roll(90), rest(1)]).state, 'rolling');
});

test('a radio that reports 31 times a second can still stop within about a degree', () => {
  // The stick takes 50 ms each way; the reports fall at every possible moment.
  const T = 1 / 31;
  for (const hold of [0.24, 0.31, 0.47, 0.95]) {
    const ends = [];
    for (let k = 0; k < 30; k++) {
      const r = new Roller(380, 0.08); let next = -0.1 + T * k / 30, held = 0;
      for (let t = -0.1; t < 2; t += STEP) {
        if (t >= next) { held = Math.max(0, Math.min(1, next / 0.05, (hold - next) / 0.05)); next += T; }
        r.step(held);
      }
      ends.push(r.angle);
    }
    const spread = (Math.max(...ends) - Math.min(...ends)) / 2;
    assert.ok(spread < 1.7, `${hold}: ${spread}`);
  }
});
