import test from 'node:test';
import assert from 'node:assert/strict';
import { Calibrator, RoleLearner, ROLES, readRoles, applyProfile, assess, readReport, starterProfile } from '../src/radio.js';

// Simulated radio: odd axis order, reversed axes, 80% travel, offset centre, noise.
const WIRE = { thr: [2, -0.8, 0], ail: [0, 0.8, 0.02], ele: [3, -0.8, -0.01], rud: [1, 0.8, 0] };
function rig(mix = false) {
  const cal = new Calibrator(6);
  let t = 0;
  const raw = s => {
    const a = Array(6).fill(0);
    for (const [c, [i, g, o]] of Object.entries(WIRE)) a[i] = s[c] * g + o + 0.003 * Math.sin(t * i + i);
    if (mix) a[4] = s.ail * 0.8;
    return a;
  };
  const rest = { thr: -1, ail: 0, ele: 0, rud: 0 };
  const hold = (s, ms) => { for (const end = t + ms; t < end; t += 4) cal.sample(raw({ ...rest, ...s }), t); };
  const sweep = () => { for (let k = 0; k < 500; k++, t += 4) { const p = k / 40; cal.sample(raw({ thr: Math.sin(p), ail: Math.cos(p), ele: Math.sin(p), rud: Math.cos(p) }), t); } };
  return { cal, raw, hold, sweep, rest };
}
function run(mix) {
  const r = rig(mix), { cal, hold, sweep } = r;
  hold({}, 300); assert.equal(cal.step, 'wiggle');
  sweep(); assert.equal(cal.step, 'neutral');
  hold({}, 300); cal.confirm();
  for (const c of ['thr', 'ail', 'ele', 'rud']) {
    assert.equal(cal.step, c);
    hold({ [c]: 1 }, 600); assert.equal(cal.step, 'home');
    hold({}, 100);
  }
  assert.equal(cal.step, 'sweep');
  assert.equal(cal.sweepReady, false);
  cal.confirm(); assert.equal(cal.step, 'sweep');
  sweep(); cal.confirm(); assert.equal(cal.step, 'settle');
  hold({ ail: 1 }, 2000); assert.equal(cal.step, 'settle', 'a held stick is not accepted as centre');
  hold({}, 3200); assert.equal(cal.step, 'done');
  return r;
}

test('finds axes and directions regardless of order or reversal', () => {
  const { cal, raw, rest } = run();
  for (const [c, [i, g]] of Object.entries(WIRE)) {
    assert.equal(cal.profile.controls[c].axis, i);
    assert.equal(cal.profile.controls[c].sign, Math.sign(g));
  }
  const near = (a, b) => assert.ok(Math.abs(a - b) < 0.02, `${a} vs ${b}`);
  const at = s => applyProfile(cal.profile, raw({ ...rest, ...s }));
  near(at({}).thr, 0); near(at({ thr: 1 }).thr, 1); near(at({ thr: 0 }).thr, 0.5);
  near(at({ ail: 1 }).ail, 1); near(at({ ail: -1 }).ail, -1); near(at({}).ail, 0);
  near(at({ ele: 1 }).ele, 1); near(at({ ele: -0.5 }).ele, -0.5); near(at({ rud: 1 }).rud, 1);
  assert.ok(assess(cal.profile).every(x => x.level === 'ok'));
});

test('flags a mix that moves two channels together', () => {
  const { cal } = run(true);
  assert.deepEqual(cal.profile.controls.ail.also, [4]);
  assert.equal(assess(cal.profile)[0].level, 'warn');
});

const PROFILE = { controls: { thr: { axis: 1 }, ail: { axis: 3 }, ele: { axis: 4 }, rud: { axis: 0 } } };
const role = id => ROLES.find(r => r.id === id);
function teach(id, profile, start, moves, buttons = false) {
  const a = Array(8).fill(0), b = Array(32).fill(false), put = ([i, v]) => { if (buttons) b[i] = v; else a[i] = v; };
  start.forEach(put);
  const l = new RoleLearner(role(id), profile, a, b);
  let t = 0;
  for (const m of moves) { put(m); for (let k = 0; k < 200; k++, t += 4) { a[1] = Math.sin(t); l.sample(a, b, t); } }
  return l;
}

test('learns the three-way look switch by asking, and ignores the sticks', () => {
  // Starts at a false 0, as the browser reports before a switch first moves.
  const l = teach('look', PROFILE, [], [[5, 0.67], [5, 0], [5, -0.67]]);
  assert.deepEqual(l.result, { type: 'axis', index: 5, at: { right: 0.67, forward: 0, left: -0.67 } });
  const p = { ...PROFILE, roles: { look: l.result } }, at = v => readRoles(p, [0, 0, 0, 0, 0, v, 0, 0], []).look;
  assert.deepEqual([at(-0.66), at(0.02), at(0.6)], ['left', 'forward', 'right']);
});

test('will not give one switch two jobs', () => {
  const p = { ...PROFILE, roles: { again: { type: 'axis', index: 5, at: { off: -0.67, on: 0.67 } } } };
  const l = teach('next', p, [[5, -0.67]], [[5, 0.67]]);
  assert.equal(l.source, null); assert.equal(l.clash, 'again');
});

test('learns a spring-loaded button', () => {
  const l = teach('next', PROFILE, [], [[9, true], [9, false]], true);
  assert.deepEqual(l.result, { type: 'button', index: 9, at: { on: 1, off: 0 } });
});

test('a plain joystick can skip the controls it does not have', () => {
  const cal = new Calibrator(2); let t = 0;
  const hold = (a, ms) => { for (const end = t + ms; t < end; t += 4) cal.sample([a[0] + 0.002 * Math.sin(t), a[1]], t); };
  const sweep = () => { for (let k = 0; k < 400; k++, t += 4) cal.sample([Math.sin(k / 30), Math.cos(k / 30)], t); };
  sweep(); assert.equal(cal.step, 'wiggle'); cal.confirm(); hold([0, 0], 100); cal.confirm();
  assert.equal(cal.step, 'thr'); cal.skip(); assert.equal(cal.step, 'ail'); cal.skip(); assert.equal(cal.step, 'ail', 'the aileron is needed');
  hold([1, 0], 600); hold([0, 0], 100); assert.equal(cal.step, 'ele'); cal.skip(); cal.skip();
  assert.equal(cal.step, 'sweep'); sweep(); cal.confirm(); hold([0, 0], 3200);
  assert.equal(cal.step, 'done');
  const v = applyProfile(cal.profile, [1, 0]);
  assert.ok(v.ail > 0.99); assert.equal(v.ele, 0); assert.ok(assess(cal.profile).length);
});

test('takes a report copied from the RC simulator, and nothing else', () => {
  const m = i => ({ axis: i, sign: 1, min: -1, max: 1, center: 0, noise: 0, also: [] });
  const profile = { version: 1, axes: 8, controls: { thr: m(1), ail: m(3), ele: m(4), rud: m(0) }, roles: { gear: { type: 'axis', index: 5, at: {} } } };
  const r = readReport(JSON.stringify({ id: 'Radio', profile, checks: [] }));
  assert.equal(r.id, 'Radio'); assert.deepEqual(r.profile.roles, {}); assert.equal(r.profile.controls.ail.axis, 3);
  for (const bad of ['', 'hello', '{}', '{"id":"x","profile":{"version":1,"controls":{"ail":{"axis":"3"}}}}']) assert.equal(readReport(bad), null);
});

test('an NX radio flies before it is set up, other radios have to be', () => {
  const axes = [0, -0.666, 0, -0.666, -0.833, 0, 0, 0], p = starterProfile({ id: 'Spektrum Radio (Vendor: 0483 Product: a338)', axes });
  const v = applyProfile(p, axes);
  assert.ok(v.ail > 0.99 && v.ele > 0.99 && v.thr < 0.01 && Math.abs(v.rud) < 0.01, 'right and back');
  assert.equal(Math.round(applyProfile(p, Array(8).fill(0)).ail * 100), -1, 'centred before the browser has heard from it');
  assert.equal(starterProfile({ id: 'Joystick (Vendor: 046d)', axes }), null);
});
