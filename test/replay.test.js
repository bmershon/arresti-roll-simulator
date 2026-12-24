import test from 'node:test';
import assert from 'node:assert/strict';
import { story, span, caption } from '../src/replay.js';
import { parse, stopsFor } from '../src/rolls.js';
import { Roller, STEP } from '../src/airplane.js';
import { judge } from '../src/judge.js';

/** Flies [seconds, stick] pairs and judges it. */
function fly(call, hand) {
  const r = new Roller(420, 0.064), s = [], stops = stopsFor(parse(call)); let t = 0;
  for (const [secs, ail] of hand) for (const end = t + secs; t < end - 1e-9; t += STEP) { r.step(ail); s.push({ t, a: r.angle, p: r.p, ail: r.ail }); }
  return { s, result: judge(s, stops, { rate: 420 }) };
}

test('the replay ties each stop to the moment you let go', () => {
  const { s, result } = fly('2x4', [[1, 0], [90 / 420 + 0.02, 1], [0.6, 0], [90 / 420 - 0.03, 1], [1.2, 0]]), parts = story(s, result);
  assert.equal(parts.length, 2); assert.ok(Math.abs(parts[0].go - (1 + 90 / 420 + 0.02)) < 0.006);
  assert.ok(Math.abs(parts[0].go - parts[0].perfect - 0.02) < 0.004, 'late by 20 ms');
  assert.match(caption(parts, parts[0].t1 + 0.1), /Stop 1: let go \d+ ms late, stopped .* over/);
  assert.match(caption(parts, parts[1].t1 + 0.1), /Stop 2: let go \d+ ms early, stopped .* short/);
  assert.match(caption(parts, parts[0].t0 + 0.05), /stick right, rolling/);
  const { from, to } = span(s, parts); assert.ok(from < 1 && from >= 0.25 && to > parts[1].t1 && to <= s.at(-1).t);
});
test('a flight with no stops still replays', () => {
  const { s, result } = fly('1/2', [[1, 0], [0.02, 1], [1, 0]]), parts = story(s, result), { from, to } = span(s, parts);
  assert.equal(parts.length, 0); assert.ok(from < to); assert.equal(typeof caption(parts, from), 'string');
});
