// Plays a flown roll back in real time, and shows on two strips what the stick did and what the
// airplane did about it. samples: [{ t, a, p, ail, went, speed, keys }], result from judge().
import { near5 } from './judge.js';
const LEAD = 0.7, TAIL = 1;

/** Your hand and the airplane, stop by stop: when you let go, and when letting go would have been perfect. */
export function story(samples, result) {
  return result.stops.map(x => {
    let top = 0; for (let i = x.i0; i <= x.i1; i++) top = Math.max(top, Math.abs(samples[i].ail));
    let i = x.i1; while (i > x.i0 && Math.abs(samples[i].ail) < top / 2) i--;
    const go = samples[i].t;
    return { t0: x.t0, t1: x.t1, go, perfect: go - (x.snap ?? x.error) / x.peak, snap: x.snap ?? null, right: samples[i].ail > 0, error: x.error, onGoal: x.onGoal, held: x.held, moved: x.moved, kind: x.kind };
  });
}

/** When the replay starts and ends, in the recording's own time. */
export function span(samples, parts) {
  const first = samples.find(x => Math.abs(x.ail) > 0.015)?.t ?? samples[0].t, last = parts.at(-1)?.t1 ?? samples.at(-1).t;
  return { from: Math.max(samples[0].t, (parts.length ? Math.min(first, parts[0].t0) : first) - LEAD), to: Math.min(samples.at(-1).t, Math.max(last + TAIL, first + TAIL)) };
}

const miss = e => (near5(e) ? `${near5(e)}° ${e > 0 ? 'over' : 'short'}` : 'on the point');
const timing = x => { const ms = Math.round((x.go - x.perfect) * 1000); return Math.abs(ms) < 4 ? 'on time' : `${Math.abs(ms)} ms ${ms > 0 ? 'late' : 'early'}`; };
/** One sentence for this moment of the replay. */
export function caption(parts, t, wrong = null, to = Infinity) {
  const i = parts.findLastIndex(x => t >= x.t0), x = parts[i];
  if (wrong && t > to - TAIL * 0.8) return wrong;
  if (!x) return 'Watch your hands and the airplane';
  const n = parts.length > 1 ? `Stop ${i + 1}: ` : '';
  if (t < x.go) return `${n}stick ${x.right ? 'right' : 'left'}, rolling`;
  const when = `let go ${timing(x)}`;
  return `${n}${when}${t < x.t1 ? '' : `, ${x.snap === null ? `stopped ${miss(x.error)}` : `snapped on${near5(x.snap) ? ` (${miss(x.snap)} without)` : ''}`}${x.held ? '' : `, then a ${near5(x.moved)}° ${x.kind}`}`}`;
}

/** The two strips, as HTML. Returns a function that moves the playhead. */
export function tape(host, samples, parts, { from, to }) {
  const at = t => (Math.max(0, Math.min(1, (t - from) / (to - from))) * 100).toFixed(2), short = parts.length > 4;
  let d = 'M0 20'; for (const x of samples) if (x.t >= from && x.t <= to) d += `L${at(x.t)} ${(20 - x.ail * 18).toFixed(1)}`;
  host.innerHTML = `<div class="lane" title="Your stick: up is right, down is left. White mark: the perfect time to let go"><svg viewBox="0 0 100 40" preserveAspectRatio="none"><path d="M0 20H100" class="mid"/><path d="${d}L100 20Z" class="hand"/></svg>${parts.map(x => `<i class="perfect" style="left:${at(x.perfect)}%"></i>`).join('')}<i class="head"></i></div>
    <div class="lane">${parts.map(x => `<span class="${x.onGoal ? 'good' : 'off'}" title="The airplane: ${miss(x.error)}, let go ${timing(x)}" style="left:${at(x.t0)}%;width:${(at(x.t1) - at(x.t0)).toFixed(2)}%"><em>${!near5(x.error) ? '✓' : short ? `${x.error > 0 ? '+' : '−'}${near5(x.error)}°` : miss(x.error)}</em></span>`).join('')}<i class="head"></i></div>`;
  const heads = host.querySelectorAll('.head');
  return t => { for (const h of heads) h.style.left = `${at(t)}%`; };
}
