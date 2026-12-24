import test from 'node:test';
import assert from 'node:assert/strict';
import { FIGURE_LINES, FLYABLE, ghost } from '../src/figures.js';
import { callText, stopsFor, degrees, KINDS, fromCode } from '../src/rolls.js';
import { Roller, Demo, STEP } from '../src/airplane.js';
import { judge } from '../src/judge.js';
import { symbol } from '../src/symbol.js';

const digit = { up: 1, up45: 2, level: 3, down45: 4, down: 5 };

test('every roll is on the kind of line its catalog number says', () => {
  assert.equal(FIGURE_LINES.length, 250);
  for (const c of FIGURE_LINES) for (const r of c.rolls) {
    const [, , on, quarters] = r.code.split('.').map(Number);
    assert.equal((on - 1) % 5 + 1, digit[c.line], `${c.figure.id} ${r.code}`); assert.equal(degrees(r), quarters * 90, c.figure.id);
    assert.equal(Object.values(KINDS).filter(k => k.has(r)).length, r.flick ? 0 : 1, 'one kind each, none for a flick');
  }
});

test('level and 45 lines end wings level', () => {
  for (const c of FIGURE_LINES) if (!['up', 'down'].includes(c.line)) assert.equal(Math.abs(stopsFor(c.rolls).at(-1).at) % 180, 0, `${c.figure.id} ${callText(c.rolls)}`);
});

test('same way and opposite turn the way they say', () => {
  const dirs = l => stopsFor(l.map(fromCode)).map(x => x.dir);
  assert.deepEqual(dirs(['9.9.3.6', '+9.4.3.2']), [1, 1, 1]); assert.deepEqual(dirs(['9.9.3.6', '-9.4.3.2']), [1, -1, -1]);
  assert.equal(callText(['9.9.3.6', '+9.4.3.2'].map(fromCode)), 'flick 1 1/2, same way 2x4');
});

test('the demonstration scores ten on every call from a real figure', () => {
  for (const c of new Map(FLYABLE.map(c => [callText(c.rolls), c])).values()) {
    const stops = stopsFor(c.rolls), r = new Roller(420, 0.064), d = new Demo(stops, 420), s = [];
    for (let i = 0; i < 480 * 14; i++) { r.step(d.next()); s.push({ t: i * STEP, a: r.angle, p: r.p }); }
    const j = judge(s, stops, { rate: 420 }); assert.equal(j.score, 10, `${callText(c.rolls)}: ${j.wrong} ${JSON.stringify(j.marks)}`);
    assert.match(symbol(c.line, c.rolls), /^<svg/); assert.match(ghost(c.figure), /class="lit"/);
  }
});

test('no flicks are called, alone or in a combination', () => {
  assert.ok(FLYABLE.length > 100); assert.ok(FLYABLE.some(c => c.rolls[1]));
  for (const c of FLYABLE) assert.ok(!c.rolls.some(r => /^9\.(9|10)\./.test(r.code)), c.figure.id);
});

test('there are upright and inverted starts, drawn the right way up', () => {
  const flat = FLYABLE.filter(c => c.line !== 'up' && c.line !== 'down');
  for (const two of [false, true]) for (const inv of [false, true]) assert.ok(flat.some(c => c.inverted === inv && !!c.rolls[1] === two));
  const dashes = (line, text, inv) => [...symbol(line, text.split(' ').map(fromCode), inv).matchAll(/class="ink( inverted)?" d="M[^"]*L[^"]*"/g)].slice(0, text.split(' ').length + 1).map(m => !!m[1]);
  assert.deepEqual(dashes('level', '9.1.3.2', false), [false, true]);
  assert.deepEqual(dashes('level', '9.1.3.2', true), [true, false]);
  assert.deepEqual(dashes('level', '9.4.3.2 -9.1.3.6', true), [true, false, true]);
  assert.deepEqual(dashes('up', '9.1.1.2', false), [false, false]);
});
