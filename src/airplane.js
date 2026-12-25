// Roll response. Full aileron settles at the airplane's roll rate; `lag` is how long the roll
// takes to build and to die away (the roll mode time constant).
export const AIRPLANES = [
  { id: 'decathlon', name: 'Super Decathlon', rate: 90 },
  { id: 'pitts', name: 'Pitts S-1S', rate: 180 },
  { id: 'wolf', name: 'Wolf Pitts 360', rate: 300 },
  { id: 'sukhoi', name: 'Sukhoi Su-26', rate: 360 },
  { id: 'panzl', name: 'Panzl S-330', rate: 400 },
  { id: 'edge', name: 'Edge 540', rate: 400 },
  { id: 'coats', name: 'Team Coats', rate: 400 },
  { id: '330lx', name: 'Extra 330LX', rate: 420 },
  { id: '330sc', name: 'Extra 330SC', rate: 420 },
  { id: '330sx', name: 'Extra 330SX', rate: 450 },
  { id: 'xa42', name: 'XA42', rate: 450 },
  { id: 'own', name: 'My own number', rate: 400 },
];
export const STEP = 1 / 480;
const DEAD = 0.015; // stick this close to centre counts as centred

export class Roller {
  constructor(rate, lag) { this.rate = rate; this.lag = lag; this.angle = 0; this.p = 0; this.ail = 0; }
  /** One STEP. want: aileron -1..1, right positive. gust: extra roll push in degrees a second. */
  step(want, gust = 0) {
    this.ail = Math.abs(want) < DEAD ? 0 : want;
    const target = this.ail * this.rate + gust, keep = Math.exp(-STEP / this.lag);
    // Exact answer for a steady push over the step, so timing does not depend on the step size.
    this.angle += target * STEP + (this.p - target) * this.lag * (1 - keep);
    this.p = target + (this.p - target) * keep;
  }
}

/** Snap to: let go near a point of the call and the airplane eases onto it, instead of stopping where it would have.
 *  Near means within REACH degrees of where you let go, or of where it would have stopped by itself. */
const REACH = 20, EASE = 0.05; // EASE: seconds a released key takes to center the stick
export class Snap {
  constructor() { this.held = false; this.peak = 0; this.low = 0; this.from = 0; this.go = null; }
  /** One STEP, in place of plane.step(). points: the call's stops in degrees rolled. key: true held, false let go, null for a radio's stick.
   *  Returns how far off it would have stopped while it eases onto a point, or null. */
  step(plane, want, points, key = null, gust = 0) {
    const size = Math.abs(want), was = this.held;
    if (key !== null) this.held = key;
    else if (was) { this.peak = Math.max(this.peak, size); if (size < this.peak / 2) { this.held = false; this.low = size; } }
    else { this.low = Math.min(this.low, size); if (size > Math.max(0.3, this.low + 0.2)) { this.held = true; this.peak = size; } }
    if (this.held) { this.go = null; if (!was) this.from = plane.angle; }
    else if (was) this.go = this.aim(plane, want, points);
    if (!this.go) { plane.step(want, gust); return null; }
    const g = this.go, u = Math.min(1, (g.t += STEP) / g.time);
    plane.ail = size < DEAD ? 0 : want;
    // A curve from this angle and roll rate to the point and no roll rate.
    plane.angle = g.to + (g.a - g.to) * (1 - u) ** 2 * (1 + 2 * u) + g.p * g.time * u * (1 - u) ** 2;
    plane.p = ((g.to - g.a) * 6 * u * (1 - u)) / g.time + g.p * (1 - u) * (1 - 3 * u);
    if (u < 1) return g.miss;
    plane.angle = g.to; plane.p = 0; if (size < DEAD) this.go = null; // wait there for the stick to come back
    return null;
  }
  aim(plane, want, points) {
    const { angle: a, p } = plane, dir = Math.sign(p); if (!dir) return null;
    const stop = a + p * plane.lag + want * Math.abs(want) * plane.rate * EASE / 2;
    const near = (x, list, far = () => Infinity) => list.filter(b => Math.abs(b - x) <= Math.min(REACH, far(b))).sort((b, c) => Math.abs(b - x) - Math.abs(c - x))[0];
    // Between eighths, going well past one means you are on your way to the next.
    const past = b => ((a - b) * dir > 0 ? 0.4 * Math.min(...points.map(c => (c - b) * dir).filter(d => d > 5), Infinity) : Infinity);
    // Not the point you are just leaving: a short tap from one eighth to the next is meant for the next.
    const to = near(a, points.filter(b => (b - this.from) * dir > 5), past) ?? near(stop, points); if (to === undefined) return null;
    const left = (to - a) * dir, time = left > 0 ? Math.min(0.3, 2 * left / Math.abs(p)) : 0.08 - left / 300; // 2: slows evenly, for a crisp stop
    // Past the point, it stops at once and comes straight back, never swinging further out: no bobble.
    return { a, p: left > 0 ? p : 0, to, time, t: 0, miss: (stop - to) * dir };
  }
}

/** Flies a call perfectly, for the demonstration. */
export class Demo {
  constructor(stops, rate, pause = 0.7) { this.todo = stops.map(s => ({ ...s, left: s.size })); this.rate = rate; this.pause = pause; this.wait = 1.2; }
  next() {
    if (this.wait > 0) { this.wait -= STEP; return 0; }
    const s = this.todo[0];
    if (!s) return 0;
    const full = this.rate * STEP, part = Math.min(1, s.left / full);
    s.left -= full * part;
    if (s.left < 1e-6) { this.todo.shift(); this.wait = this.pause; }
    return Math.max(part, DEAD * 1.01) * s.dir;
  }
}
