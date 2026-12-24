// Roll response. Full aileron settles at the airplane's roll rate; `lag` is how long the roll
// takes to build and to die away (the roll mode time constant).
export const AIRPLANES = [
  { id: 'decathlon', name: 'Super Decathlon', rate: 90 },
  { id: 'pitts', name: 'Pitts S-1S', rate: 180 },
  { id: 'sukhoi', name: 'Sukhoi Su-26', rate: 360 },
  { id: 'panzl', name: 'Panzl S-330', rate: 400 },
  { id: 'edge', name: 'Edge 540', rate: 400 },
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
