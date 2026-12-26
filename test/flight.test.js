import test from 'node:test';
import assert from 'node:assert/strict';
import { BOX, climb, entry, Flight, pack, runIn, tooFar, TOP, travel, unpack } from '../src/flight.js';
import { Demo, STEP } from '../src/airplane.js';
import { FLYABLE } from '../src/figures.js';
import { parse, stopsFor } from '../src/rolls.js';
import { judge } from '../src/judge.js';
import { clean, toReplay, fromReplay, DEFAULTS } from '../src/settings.js';

/** moves: [steps, key, stick] */
function fly(settings, call, moves) {
  const f = new Flight(settings, call), samples = []; let t = 0;
  for (const [n, key, stick = 0] of moves) for (let i = 0; i < n; i++) samples.push({ t: t++ / 480, ...f.step(key, typeof stick === 'function' ? stick(i) : stick) });
  return { f, samples };
}
const marks = (samples, call, s) => { const r = judge(samples, stopsFor(call.rolls), s); return { lost: r.lost, wrong: r.wrong, stops: r.stops.map(x => +x.error.toFixed(3)) }; };

test('a try comes back from its link exactly, by key or radio, in bumps or snapping', () => {
  const radio = i => Math.round(Math.min(1, Math.floor(i / 15) * 15 / 24) * 500) / 500;
  for (const extra of [{}, { bumps: 0 }, { snap: true }, { bumps: .5 }, { snap: true, bumps: 1 }]) for (const [line, inverted] of [['level', false], ['up', false], ['down', false], ['down45', true]]) {
    const s = clean({ ...DEFAULTS, plane: 'edge', rate: 400, ...extra }), call = { line, inverted, rolls: parse('2x4, 1/2') };
    for (const moves of [[[700, 0], [100, 1], [240, 0], [98, 1], [200, 0], [205, -1], [500, 0]], [[333, 0], [110, 0, radio], [240, 0], [110, 0, radio], [200, 0], [215, 0, i => -radio(i)], [500, 0]]]) {
      const { f, samples } = fly(s, call, moves), link = toReplay(s, pack(f), 'https://example.com/'), back = fromReplay(new URL(link).hash, DEFAULTS), got = unpack(back.fly, back.s);
      assert.ok(Math.abs(got.samples.at(-1).a - samples.at(-1).a) < 1e-6, `${line} ${JSON.stringify(extra)}`); assert.ok(Math.abs(got.samples.at(-1).went - samples.at(-1).went) < 1);
      assert.deepEqual(marks(got.samples, call, s), marks(samples, call, s)); assert.ok(link.length < 1500, `${link.length}`); assert.equal(got.call.inverted, inverted);
    }
  }
});
test('waiting before the first move is left out, and the figure comes along', () => {
  const call = FLYABLE.find(c => c.line === 'level'), { f } = fly({ ...DEFAULTS, bumps: 0 }, call, [[20000, 0], [100, 1], [500, 0]]);
  assert.equal(f.record.n, 600); assert.equal(unpack(pack(f), DEFAULTS).call.figure.title, call.figure.title);
});
test('what you do after the try is not part of it', () => {
  const { f } = fly(DEFAULTS, { line: 'level', rolls: parse('1/4') }, [[100, 1], [500, 0]]), was = pack(f);
  for (let i = 0; i < 300; i++) f.step(1, 0, true); f.set({ snap: true, bumps: 0 }); assert.equal(pack(f), was);
});
test('changing a setting in the middle of a roll cannot be shared', () => {
  const { f } = fly(DEFAULTS, { line: 'level', rolls: parse('1/4') }, [[100, 1]]); assert.ok(pack(f)); f.set({ snap: true, bumps: 0 }); assert.equal(pack(f), null);
});
test('a broken link is not flown, and your own settings stay', () => {
  for (const bad of ['', '1', 'x.y', '1.level.u.1..0.0.0.0.zzzzzzz', '1.level.u.9x9..0.0.0.0.9', '1.sideways.u.1..0.0.0.0.9', '1.level.u.1..0.0.0.0.9.!*r', '1.level.u.<b>..0.0.0.0.9', '2.level.u.1..0.0.0.0.9']) assert.equal(unpack(bad, DEFAULTS), null, bad);
  const got = fromReplay('#plane=edge&rate=400&fly=x', clean({ eye: 2, clouds: 1 })); assert.equal(got.s.eye, 2); assert.equal(got.s.clouds, 1); assert.equal(got.s.rate, 400);
  assert.equal(fromReplay('#plane=edge', DEFAULTS), null);
});

test('you get ready inside the box, and a climb never leaves it', () => {
  for (const p of [0, 45, 90]) {
    let went = runIn(p, 1.5), speed = entry(p); assert.equal(went, 0);
    for (let i = 0; i < 720; i++) [went, speed] = travel(p, went, speed);
    assert.ok(went > 80 && went < 150, `${p}: ${went} m in when it is time to go`);
    if (p) { for (let i = 0; i < 480 * 120; i++) [went, speed] = travel(p, went, speed); assert.ok(went < climb(p)); } else assert.ok(!tooFar(p, went) && tooFar(p, BOX.size));
  }
  for (const p of [-45, -90]) { const up = TOP + runIn(p, 1.5) * Math.sin(p * Math.PI / 180); assert.ok(up > TOP && up < BOX.floor + BOX.size); }
});

test('after a replay the airplane carries on from where the replay ended', () => {
  for (const line of ['down45', 'down', 'up45', 'level']) {
    const flight = new Flight({ rate: 420, lag: 0.02 }, { line, inverted: false, rolls: parse('1/4') });
    let x; for (let i = 0; i < 480; i++) x = flight.step(0, 0);
    for (let i = 0; i < 960; i++) flight.step(0, 0, true); // it flies on behind the replay
    flight.back(x); const y = flight.step(0, 0, true);
    assert.ok(y.went > x.went && y.went - x.went < 0.3, `${line}: ${y.went - x.went} m in one step`);
  }
});

test('the perfect demonstration stays perfect in bumpy air', () => {
  const call = { line: 'level', rolls: parse('8x8') }, stops = stopsFor(call.rolls), f = new Flight({ rate: 180, lag: 0.02, bumps: 1 }, call), demo = new Demo(stops, 180), samples = [];
  for (let i = 0; i < 480 * 14; i++) samples.push({ t: i * STEP, ...f.step(0, 0, false, demo.next()) });
  const r = judge(samples, stops, { rate: 180, goal: 3, steady: 2.5 }); assert.equal(r.state, 'done'); assert.equal(r.lost, 0);
});
