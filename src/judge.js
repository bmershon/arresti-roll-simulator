// Judges a recorded roll. Pure: the same recording always gives the same marks.
//
// Deductions follow the FAI Sporting Code, Section 6 Part 1 (CIVA, powered aircraft), version 2025-1:
//   one point per 5 degrees at every stop (4.4.1.4, B.9.26.4), taken to the nearest 5, which is ours;
//   one point for every change in roll rate, also from point to point (B.9.25.1, B.9.26.2);
//   half a point to one point for bumping a point (B.9.25.3); drifting off it is an angle error;
//   a hard zero for a missed pause, a stop in the middle of a roll or the wrong direction (B.9.25.1, B.9.26.3, B.9.24.4).
// The pauses must be identical (B.9.26.3) but no number is given: PAUSE_COST is ours. So is how close "the same"
// has to be: RATE_OFF and PAUSE_OFF.
const PAUSE_COST = 1;
const RATE_OFF = 0.15;   // roll rates more than 15% apart do not match
const PAUSE_OFF = 0.25;  // pauses more than 25% apart (and 0.1 s) do not match
const HOLD = 0.8;        // the last stop must be held this long

/** Errors count to the nearest 5 degrees: this practices the roll, not the last degree of key timing. */
export const near5 = e => Math.round(Math.abs(e) / 5) * 5;
export const deduct = e => near5(e) / 5;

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
  // Snapping onto a point is part of the roll that got there, even when it comes back a little.
  let done = -1;
  return out.filter(m => { if (m.i0 <= done) return false; if (!m.open) { while (m.i1 < s.length - 1 && s[m.i1 + 1].snap != null) m.i1++; done = m.i1; } return true; });
}

/** samples: [{ t seconds, a degrees rolled right, p degrees a second }], stops from stopsFor(). */
export function judge(samples, stops, { rate, goal = 3, steady = 2 }) {
  const s = samples, moves = s.length ? motions(s, rate) : [], end = s.at(-1);
  const r = { state: 'ready', stops: [], wrong: null, marks: [], lost: null, side: 0 };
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
      if (nearLast < nearThis && nearLast < 45) {
        if (last.error <= -45) { r.wrong = 'Stopped in the middle of the roll'; break; } // as far off as the smallest hesitation
        last.corrected = true; continue;
      }
    }
    if (!want) { r.wrong = 'Extra roll after the last stop'; break; }
    if (dir !== want.dir) { r.wrong = want.group && stops[k - 1].group !== want.group ? `The second roll has to go the ${stops[k - 1].dir === want.dir ? 'same' : 'opposite'} way` : 'Rolled the wrong way'; break; }
    const error = (at - want.at) * want.dir, next = stops[k + 1]; // positive: rolled too far
    last = { ...want, error, i0: m.i0, i1: m.i1, t0: s[m.i0].t, t1: s[m.i1].t, peak: m.peak, slowed: m.slowed, until: null, corrected: false, snap: s[m.i1].snap ?? null };
    r.stops.push(last);
    if (next && next.dir === want.dir && error > want.size / 2) { r.wrong = 'Rolled through a pause'; break; }
  }

  for (const [i, x] of r.stops.entries()) {
    const to = x.until ?? s.length - 1, after = r.stops[i + 1];
    const until = i === stops.length - 1 ? Math.min(s[to].t, x.t1 + HOLD) : s[to].t;
    let lo = Infinity, hi = -Infinity, away = 0, tAway = 0, rest = s[x.i1].a;
    const from = s[x.i1].a;
    for (let j = x.i1; j <= to && s[j].t <= until; j++) {
      rest = s[j].a; lo = Math.min(lo, rest); hi = Math.max(hi, s[j].a);
      if (Math.abs(s[j].a - from) > away * 1.1 + 0.02) { away = Math.abs(s[j].a - from); tAway = s[j].t - x.t1; }
    }
    x.moved = hi - lo; x.kind = Math.abs(rest - from) < x.moved / 2 ? 'bump' : tAway > 0.35 ? 'drift' : 'bobble'; // a bump goes away and comes back
    x.pause = after ? after.t0 - x.t1 : null;
    // How much sooner or later the stick should have been centred.
    x.late = (x.snap ?? x.error) / x.peak * 1000;
    x.onGoal = Math.abs(x.error) <= goal || !near5(x.error); x.held = x.moved <= steady || !near5(x.moved);
  }

  const lastStop = r.stops.at(-1), all = r.stops.length === stops.length;
  if (r.wrong) r.state = 'done';
  else if (all && !rolling && end.t - lastStop.t1 >= HOLD) r.state = 'done';
  else if (lastStop && !all && !rolling && end.t - lastStop.t1 > 3) { r.state = 'done'; r.wrong = 'Stopped before the roll was finished'; }
  else if (r.stops.length || rolling) r.state = 'rolling';
  if (r.state === 'done') mark(r);
  return r;
}

function mark(r) {
  const add = (points, text) => { if (points) r.marks.push({ points, text }); };
  if (r.wrong) return; // a hard zero: the reason is all there is to say
  r.stops.forEach((x, i) => {
    const n = r.stops.length > 1 ? `Stop ${i + 1}: ` : '';
    add(deduct(Math.abs(x.error)), `${n}${near5(x.error)}° ${x.error > 0 ? 'too far' : 'short'}`);
    add(x.kind === 'bump' ? Math.min(1, deduct(x.moved) / 2) : deduct(x.moved), `${n}${near5(x.moved)}° of ${x.kind}`);
    add(x.slowed, `${n}roll rate changed${x.slowed > 1 ? ` ${x.slowed} times` : ''} on the way`);
    const first = r.stops.find(y => y.group === x.group);
    if (x === first) return;
    if (Math.abs(x.peak / first.peak - 1) > RATE_OFF) add(1, `${n}rolled ${x.peak < first.peak ? 'slower' : 'faster'} than the first point`);
    const before = r.stops[i - 1], ref = first.pause;
    if (before !== first && Math.abs(before.pause - ref) > Math.max(0.1, PAUSE_OFF * ref)) add(PAUSE_COST, `Pause ${i}: ${before.pause < ref ? 'shorter' : 'longer'} than the first`);
  });
  r.lost = Math.min(10, r.marks.reduce((t, m) => t + m.points, 0)); // a figure starts at ten, and cannot lose more (4.4.1.11)
}
