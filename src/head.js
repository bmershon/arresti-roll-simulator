// Where a pilot looks, and how a neck and eyes get there. An experiment: open the page with ?tune to try other numbers.
// The usual ones come from a camera on an unlimited pilot's head in an Extra 330SC, youtube.com/watch?v=HJ-Rq58oWGw:
// about 350 degrees a second at most, about 30 degrees aside in a quarter roll on a 45 up with the eyes free to go
// further, and up well before an inverted stop, with hardly a glance aside when the roll there is short.
// Everything is [right, up] in degrees from straight ahead.
const sin = a => Math.sin(a * Math.PI / 180), cos = a => Math.cos(a * Math.PI / 180), DEG = 180 / Math.PI;
const WING = 67; // to a wingtip, as in TURN in world.js
export const TUNE = { headSpeed: 350, headLead: .15, headGround: 8, headWing: 84, headShare: .5, headStop: .9 }; // neck, degrees a second; then on a 45 up: seconds you look ahead of the roll, degrees past the horizon, out along a wing, and how much of the way there from the nose, rolling or at knife edge, and stopped upright or inverted

/** Which way you are rolling, 1 right, -1 left, 0 not yet. It turns round only when an opposite roll is next and you are
 *  under way with it, never for a small correction. was: the last answer. a, p: angle and speed of the roll.
 *  side: the way the figure went first. last, next: the stops from stopsFor() on either side of you. */
export function turning(was, { a, p, side, last, next }) {
  if (!last && Math.abs(a) < 1 && Math.abs(p) < 25) return 0;
  if (!was) return Math.abs(p) > 25 ? Math.sign(p) : 0;
  const to = next ? next.dir * side : was;
  return to !== was && p * to > 25 && (a - (last?.at ?? 0) * side) * to > 10 ? to : was;
}
/** On a line up, where the nearest horizon is, and a little past it so there is more ground than sky. As you roll, that
 *  goes round the nose: right wing, up, left wing. When it is under the cowling you look along a wing at it instead.
 *  You look only part of the way there, so the nose, which everything turns round, stays in view too;
 *  but further to stop upright or inverted (stopping), when the horizon tells you more than the nose.
 *  now: how far right you look already, which settles the wing when you are close to upright. */
function ground(pitch, roll, way, now, stopping, { headGround, headWing, headShare, headStop }) {
  const off = pitch + headGround, s = sin(roll), c = cos(roll), k = headShare + (stopping ? (headStop - headShare) * c * c : 0);
  if (c <= 0) return [k * Math.atan2(sin(off) * s, cos(off)) * DEG, k * Math.asin(-sin(off) * c) * DEG];
  const side = Math.abs(s) > .3 ? Math.sign(s) : Math.abs(now) > 5 ? Math.sign(now) : way;
  return [k * side * (off + (headWing - off) * c), -k * headGround * c * Math.abs(side)];
}
/** Where to look now. p: how fast you roll, degrees a second. way: from turning(). from, stop: the roll angles you last
 *  stopped at and will stop at next, stop null when there is none. rate: full roll rate. now: how far right you look. */
export function aim({ pitch, roll, p, way, from = 0, stop = null, rate = 400, now = 0 }, tune = TUNE) {
  if (pitch > 70) return [-WING, 0]; // straight up: the left wing
  if (pitch < 10) return [0, 0]; // level and going down: straight ahead
  const aside = tune.headShare * (pitch + tune.headGround), at = (r, stopping = true) => ground(pitch, r, way, now, stopping, tune);
  if (Math.abs(p) < 25 || stop === null) return at(roll);
  const dir = Math.sign(p), left = (stop - roll) * dir, size = Math.abs(stop - from);
  if (size >= 360 && (left > 270 || cos(stop) > .5)) return [aside * way, 0]; // all the way round without a stop: out to the side you roll to
  if (cos(from) > .5 && cos(stop) < -.5 && size < 200) { // a half roll to inverted: a glance aside, then up
    const early = .35, spare = Math.max(0, Math.min(1, (size / rate - early) / .4));
    return left / Math.max(Math.abs(p), 100) < early ? at(stop) : [aside * way * spare, 0];
  }
  const ahead = Math.abs(p) * tune.headLead;
  return at(roll + dir * Math.max(0, Math.min(left, ahead)), left <= ahead); // with the horizon, a little ahead of it, as far as the stop
}

const EYES = 25, SACCADE = 500, STEP = 1 / 240; // how far eyes turn in the head, and how fast
const cap = ([a, b], most) => { const k = Math.min(1, most / (Math.hypot(a, b) || 1)); return [a * k, b * k]; };
/** Eyes jump first, the neck follows and speeds up and slows down smoothly, and the eyes come back to center as it arrives. */
export class Neck {
  constructor() { this.set([0, 0]); }
  set(at) { this.head = [...at]; this.eye = [0, 0]; this.v = [0, 0]; this.left = 0; }
  get at() { return this.head.map((h, i) => h + this.eye[i]); }
  step(to, dt, { headSpeed } = TUNE) {
    const w = headSpeed / 20; // quicker necks also start and stop quicker
    for (this.left += Math.min(dt, .1); this.left >= STEP; this.left -= STEP) {
      this.v = cap(this.v.map((v, i) => v + ((to[i] - this.head[i]) * w * w - 2 * w * v) * STEP), headSpeed);
      this.head = this.head.map((h, i) => h + this.v[i] * STEP);
      const off = to.map((t, i) => t - this.head[i]), want = cap(off, EYES), hold = Math.hypot(...off) < EYES; // near enough, eyes turn back as the neck turns, so what you see holds still
      const move = cap(want.map((e, i) => (e - this.eye[i]) * 30 - (hold ? this.v[i] : 0)), SACCADE);
      this.eye = this.eye.map((e, i) => e + move[i] * STEP);
    }
    return this.at;
  }
}
