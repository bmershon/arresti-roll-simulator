// Judges a recorded roll. Pure: the same recording always gives the same marks.
//
// From the IAC Contest Rules 2024: one point per 5 degrees at every stop (28.20.2, 28.21.2), taken
// here in the half-point steps of the IAC judge's quick reference; one point for every roll rate and
// every pause that does not match the first (28.21.3, 28.21.4); a pause that is not seen, or an error
// of 90 degrees, is a hard zero. "Match" has no number in the rules: RATE_OFF and PAUSE_OFF are ours.
// Movement during a pause is marked like an angle error, which is also ours.
const SEEN = 2;          // degrees a judge would start to notice
const RATE_OFF = 0.15;   // roll rates more than 15% apart do not match
const PAUSE_OFF = 0.25;  // pauses more than 25% apart (and 0.1 s) do not match
const HOLD = 0.8;        // the last stop must be held this long

export const deduct = e => (e < SEEN ? 0 : Math.ceil(e / 2.5 - 1e-9) * 0.5);

/** Stretches of real rolling: { i0, i1, dir, peak, slowed, open }. s: [{ t, a, p }] */
export function motions(s, rate) {
  const lo = Math.max(6, 0.02 * rate), hi = 0.08 * rate, dip = 0.15 * rate, again = 0.25 * rate, out = [];
  let m = null;
  const close = (i, open = false) => {
    m.i1 = i; m.open = open;
    if (m.peak > hi) out.push(m);
    m = null;
  };
  const start = i => ({ i0: i, dir: Math.sign(s[i].p), peak: 0, slow: null, min: Infinity, iMin: i, soft: null, slowed: 0, top: 0 });
  for (let i = 0; i < s.length; i++) {
    const v = Math.abs(s[i].p), dir = Math.sign(s[i].p);
    if (m && (v < lo || dir !== m.dir)) close(i);
    if (!m) { if (v >= lo) m = start(i); else continue; }
    // Creeping along after a roll is a stop with drift, not more roll.
    if (m.peak > hi && v < hi) {
      m.soft ??= i;
      if (s[i].t - s[m.soft].t > 0.12) { const from = m.soft; close(from); while (i < s.length - 1 && Math.abs(s[i + 1].p) < hi && Math.sign(s[i + 1].p) === dir) i++; continue; }
    } else m.soft = null;
    // Nearly stopping and going again is a very short pause.
    if (m.peak > again) {
      if (v < m.min) { m.min = v; m.iMin = i; }
      if (m.min < dip && v > again) {
        const at = m.iMin; close(at); m = start(at + 1); m.peak = v;
      }
    }
    // Slowing down and speeding up within one roll.
    if (v > m.top) { if (m.slow !== null && m.slow < 0.75 * m.top && v > m.slow * 1.25) { m.slowed++; m.slow = null; m.top = v; } else if (m.slow === null) m.top = v; }
    if (v < m.top) m.slow = Math.min(m.slow ?? v, v);
    if (m.slow !== null && m.slow < 0.75 * m.top && v > m.slow * 1.25 && v > 0.3 * rate) { m.slowed++; m.slow = null; m.top = v; }
    if (v >= m.peak) { m.peak = v; m.min = Infinity; }
  }
  if (m) close(s.length - 1, true);
  return out;
}

/** samples: [{ t seconds, a degrees rolled right, p degrees a second }], stops from stopsFor(). */
export function judge(samples, stops, { rate, goal = 3, steady = 2 }) {
  const s = samples, moves = s.length ? motions(s, rate) : [], end = s.at(-1);
  const r = { state: 'ready', stops: [], zero: null, marks: [], score: null, side: 0 };
  const least = Math.min(40, 0.45 * Math.min(...stops.map(x => x.size)));
  let last = null, rolling = false;

  for (const m of moves) {
    const a0 = s[m.i0].a, a1 = s[m.i1].a, extent = Math.abs(a1 - a0);
    if (m.open) { rolling = extent > 3; if (extent >= least && last) last.until ??= m.i0; continue; }
    if (extent < least) continue; // a bobble or a small correction: counts against the hold
    r.side ||= m.dir;
    const k = r.stops.length, want = stops[k], at = a1 * r.side, dir = m.dir * r.side;
    if (last) last.until ??= m.i0;
    if (last && !(want && dir !== want.dir && extent >= 0.6 * want.size)) {
      const nearLast = Math.abs(at - last.at), nearThis = want ? Math.abs(at - want.at) : Infinity;
      if (nearLast < nearThis && nearLast < 45) { last.corrected = true; continue; }
    }
    if (!want) { r.zero = 'Extra roll after the last stop'; break; }
    if (dir !== want.dir) { r.zero = want.group && stops[k - 1].group !== want.group ? `The second roll has to go the ${stops[k - 1].dir === want.dir ? 'same' : 'opposite'} way` : 'Rolled the wrong way'; break; }
    const error = (at - want.at) * want.dir, next = stops[k + 1]; // positive: rolled too far
    last = { ...want, error, i0: m.i0, i1: m.i1, t0: s[m.i0].t, t1: s[m.i1].t, peak: m.peak, slowed: m.slowed, until: null, corrected: false };
    r.stops.push(last);
    if (next && next.dir === want.dir && error > want.size / 2) { r.zero = 'Rolled through a pause'; break; }
    if (Math.abs(error) >= 90) { r.zero = error > 0 ? 'More than 90° too far' : 'Stopped more than 90° short'; break; }
  }

  for (const [i, x] of r.stops.entries()) {
    const to = x.until ?? s.length - 1, after = r.stops[i + 1];
    const until = i === stops.length - 1 ? Math.min(s[to].t, x.t1 + HOLD) : s[to].t;
    let lo = Infinity, hi = -Infinity, away = 0, tAway = 0;
    const from = s[x.i1].a;
    for (let j = x.i1; j <= to && s[j].t <= until; j++) {
      lo = Math.min(lo, s[j].a); hi = Math.max(hi, s[j].a);
      if (Math.abs(s[j].a - from) > away * 1.1 + 0.02) { away = Math.abs(s[j].a - from); tAway = s[j].t - x.t1; }
    }
    x.moved = hi - lo; x.kind = tAway > 0.35 ? 'drift' : 'bobble';
    x.pause = after ? after.t0 - x.t1 : null;
    // How much sooner or later the stick should have been centred.
    x.late = x.error / x.peak * 1000;
    x.onGoal = Math.abs(x.error) <= goal; x.held = x.moved <= steady;
  }

  const lastStop = r.stops.at(-1), all = r.stops.length === stops.length;
  if (r.zero) r.state = 'done';
  else if (all && !rolling && end.t - lastStop.t1 >= HOLD) r.state = 'done';
  else if (lastStop && !all && !rolling && end.t - lastStop.t1 > 3) { r.state = 'done'; r.zero = 'Stopped before the roll was finished'; }
  else if (r.stops.length || rolling) r.state = 'rolling';
  if (r.state === 'done') mark(r);
  return r;
}

function mark(r) {
  const add = (points, text) => { if (points) r.marks.push({ points, text }); };
  if (r.zero) { r.score = 0; return; }
  r.stops.forEach((x, i) => {
    const n = r.stops.length > 1 ? `Stop ${i + 1}: ` : '';
    add(deduct(Math.abs(x.error)), `${n}${Math.abs(x.error).toFixed(0)}° ${x.error > 0 ? 'too far' : 'short'}`);
    add(deduct(x.moved), `${n}${x.moved.toFixed(0)}° of ${x.kind}`);
    add(x.slowed, `${n}roll rate changed on the way`);
    const first = r.stops.find(y => y.group === x.group);
    if (x === first) return;
    if (Math.abs(x.peak / first.peak - 1) > RATE_OFF) add(1, `${n}rolled ${x.peak < first.peak ? 'slower' : 'faster'} than the first point`);
    const before = r.stops[i - 1], ref = first.pause;
    if (before !== first && Math.abs(before.pause - ref) > Math.max(0.1, PAUSE_OFF * ref)) add(1, `Pause ${i}: ${before.pause < ref ? 'shorter' : 'longer'} than the first`);
  });
  r.score = Math.max(0, 10 - r.marks.reduce((t, m) => t + m.points, 0));
}
