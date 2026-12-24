// Roll angle over time against the goal, with the stick underneath.
const W = 600, H = 196, L = 44, R = 10, TOP = 12, MID = 138, S0 = 158, S1 = 190;

export function chart(host, samples, result, stops) {
  const first = result.stops[0], end = samples.at(-1).t;
  const from = Math.max(samples[0].t, (first ? first.t0 : samples[0].t) - 0.25), to = Math.max(from + 1, end), side = result.side || 1;
  const s = samples.filter(x => x.t >= from);
  let lo = Math.min(0, ...stops.map(x => x.at)), hi = Math.max(0, ...stops.map(x => x.at));
  for (const x of s) { lo = Math.min(lo, x.a * side); hi = Math.max(hi, x.a * side); }
  const x = t => L + (t - from) / (to - from) * (W - L - R), y = a => MID - (a - lo) / (hi - lo || 1) * (MID - TOP), v = a => (S0 + S1) / 2 - a * side * (S1 - S0) / 2;
  const thin = s.filter((_, i) => i % Math.max(1, Math.floor(s.length / 500)) === 0 || i === s.length - 1);
  const path = f => 'M' + thin.map(p => `${x(p.t).toFixed(1)} ${f(p).toFixed(1)}`).join('L');
  const span = hi - lo, step = [45, 90, 180, 360].find(n => span / n <= 5) || 720, ticks = [];
  for (let a = Math.ceil(lo / step) * step; a <= hi; a += step) ticks.push(a);
  const goals = result.stops.map((p, i) => { const until = result.stops[i + 1]?.t0 ?? to; return `<line class="goal" x1="${x(Math.max(from, p.t1 - 0.12)).toFixed(1)}" x2="${x(until).toFixed(1)}" y1="${y(p.at).toFixed(1)}" y2="${y(p.at).toFixed(1)}"/>`; }).join('');
  host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Roll angle over time with the goal at each stop, and the aileron stick below. The table has the same numbers.">
    ${ticks.map(a => `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(a)}" y2="${y(a)}"/><text x="${L - 7}" y="${y(a) + 4}" text-anchor="end">${a}°</text>`).join('')}
    ${goals}<path class="you" d="${path(p => y(p.a * side))}"/>
    <line class="grid" x1="${L}" x2="${W - R}" y1="${v(0)}" y2="${v(0)}"/><text x="${L - 7}" y="${v(0) + 4}" text-anchor="end">Stick</text>
    <path class="fill" d="${path(p => v(p.ail))}L${x(s.at(-1).t)} ${v(0)}L${x(s[0].t)} ${v(0)}Z"/><path class="you" d="${path(p => v(p.ail))}"/>
    <g visibility="hidden"><line class="cross" y1="${TOP}" y2="${S1}"/><circle r="5"/></g></svg><div id="tip" hidden></div>`;
  const svg = host.firstElementChild, g = svg.querySelector('g'), tip = host.lastElementChild;
  svg.onpointermove = e => {
    const b = svg.getBoundingClientRect(), t = from + ((e.clientX - b.left) / b.width * W - L) / (W - L - R) * (to - from);
    const p = s.reduce((a, c) => (Math.abs(c.t - t) < Math.abs(a.t - t) ? c : a)), px = x(p.t), goal = result.stops.findLast(q => q.t1 - 0.12 <= p.t && (q.until === null || samples[q.until].t >= p.t));
    g.setAttribute('visibility', 'visible'); g.children[0].setAttribute('x1', px); g.children[0].setAttribute('x2', px); g.children[1].setAttribute('cx', px); g.children[1].setAttribute('cy', y(p.a * side));
    tip.hidden = false; tip.textContent = `${(p.t - (first?.t0 ?? from)).toFixed(2)} s   ${(p.a * side).toFixed(0)}°${goal ? ` (goal ${goal.at}°)` : ''}   stick ${Math.round(Math.abs(p.ail) * 100)}%`;
    tip.style.left = `${Math.min(b.width - tip.offsetWidth, Math.max(0, px / W * b.width - tip.offsetWidth / 2))}px`; tip.style.top = '-30px';
  };
  svg.onpointerleave = () => { tip.hidden = true; g.setAttribute('visibility', 'hidden'); };
}
