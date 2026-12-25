// Where a pilot looks, and how the head gets there. An experiment: open the page with ?tune to try other numbers.
// The usual ones come from a camera on an unlimited pilot's head in an Extra 330SC, youtube.com/watch?v=HJ-Rq58oWGw:
// about 30 degrees aside in a quarter roll on a 45 up with the eyes free to go
// further, and up well before an inverted stop, with hardly a glance aside when the roll there is short. That neck does 350 degrees a second; on a screen, slower is easier to watch.
// Everything is [right, up] in degrees from straight ahead.
const sin = a => Math.sin(a * Math.PI / 180), cos = a => Math.cos(a * Math.PI / 180), DEG = 180 / Math.PI;
const WING = 67; // degrees to a wingtip, as in TURN in world.js
export const TUNE = { headSpeed: 220, headEarly: .35, headGround: 8, headWing: 84, headShare: .5, headStop: .9 }; // the most your head turns, degrees a second; seconds at a stop before you look to the next; then on a line up: degrees past the horizon, out along a wing, and how much of the way there from the nose, and to stop inverted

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
 *  goes round the nose: right wing, up, left wing. When it is under the cowling you look toward a wing at it instead.
 *  You look only part of the way there, so the nose, which everything turns round, stays in view too, but nearly all
 *  the way to stop inverted, when the airplane hides the rest.
 *  now: how far right you look already, which settles the wing when you are close to upright. */
function ground(pitch, roll, way, now, { headGround, headWing, headShare: k, headStop }) {
  const off = pitch + headGround, s = sin(roll), c = cos(roll);
  if (c <= 0) return round([0, (k + (headStop - k) * c * c) * off], 180 - roll);
  const side = Math.abs(s) > .3 ? Math.sign(s) : Math.abs(now) > 5 ? Math.sign(now) : way;
  return [k * side * (off + (headWing - off) * c), -k * headGround * c * Math.abs(side)];
}
/** This look turned round the nose, clockwise as you see it: where a place in the world is before a right roll of so many degrees. */
export function round([right, up], by) {
  const x = sin(right) * cos(up), y = sin(up), z = cos(right) * cos(up); return [Math.atan2(x * cos(by) + y * sin(by), z) * DEG, Math.asin(Math.max(-1, Math.min(1, y * cos(by) - x * sin(by)))) * DEG];
}
/** Where to look now: at the next stop, before the airplane gets there, so you can stop it to match what you see.
 *  p: how fast you roll, degrees a second. way: from turning(). from, stop: the roll angles you last stopped at and will
 *  stop at next, stop null when there is none. first: no stop made yet. rested: seconds since the last one.
 *  now: how far right you look. The answer has a lead while your eyes are on one place in the world, for Neck.follow(). */
export function aim({ pitch, roll, p, way, from = 0, stop = null, first = false, rested = 0, now = 0 }, tune = TUNE) {
  if (pitch < 10) return [0, 0]; // level and going down: straight ahead
  const wing = pitch > 70, dir = stop === null ? 0 : Math.sign(stop - from), under = p * dir >= 25, on = dir && (under || (!first && rested >= tune.headEarly));
  if (wing) { // straight up, both wings show as much horizon, so always the left one. Ahead is only sky, so before the roll and once it is over, halfway there
    const over = stop === null && !first && rested >= tune.headEarly; return [(first && !way) || over ? -tune.headShare * (pitch + tune.headGround) : -WING, 0];
  }
  if (!on || (!under && cos(from) < -.9)) return ground(pitch, roll, way, now, tune); // you see where you stopped, and inverted you keep the horizon until you roll
  // One place for the whole roll, so your head has settled before you stop.
  const full = Math.abs(stop - from) >= 360;
  if (cos(stop) > .01 || full) return ground(pitch, stop, dir, full ? 99 * dir : -99 * dir, tune); // to stop above knife edge, or all the way round: that picture, on the side with more horizon on the way there
  // To stop below it: the place on the ground under the nose. It comes out from under the cowling on the side you roll to, and
  // from there your eyes stay on it as you go round. past: how far past that knife edge you are; soft: they take it up gradually.
  const knife = stop * dir - (((stop * dir - 90) % 360) + 360) % 360, past = roll * dir - knife, soft = Math.max(0, Math.min(20, knife - from * dir));
  const gone = past >= soft ? past : past <= -soft ? 0 : (past + soft) ** 2 / (4 * soft), lead = dir * (90 - gone), far = cos(stop) ** 2;
  return Object.assign(round([0, (tune.headShare + (tune.headStop - tune.headShare) * far) * (pitch + tune.headGround)], lead), { lead, stop });
}

const STEP = 1 / 240, cap = ([a, b], most) => { const k = Math.min(1, most / (Math.hypot(a, b) || 1)); return [a * k, b * k]; };
/** Neck and eyes as one: what you see speeds up and slows down smoothly, never jumps, and never goes past. */
export class Neck {
  constructor() { this.set([0, 0]); }
  set(at) { this.at = [...at]; this.goal = [...at]; this.v = [0, 0]; this.left = this.hold = 0; this.stop = undefined; }
  /** Your eyes stay on a place in the world while the airplane rolls: turns with it, with nothing to catch up. */
  follow({ lead, stop }, dt) {
    const same = stop !== undefined && stop === this.stop; this.hold = same ? Math.min(1, this.hold + dt / .1) : 0; // gradually, if you are rolling already
    if (same && lead !== this.lead) {
      const by = (lead - this.lead) * this.hold, was = round(this.at, by), then = this.at.map((a, i) => a - this.v[i] * .001); this.v = round(then, by).map((a, i) => (was[i] - a) / .001); this.at = was; this.goal = round(this.goal, by);
    }
    this.stop = stop; this.lead = lead;
  }
  step(to, dt, { headSpeed } = TUNE) {
    this.follow(to, dt);
    const w = headSpeed / 14; // quicker necks also start and stop quicker
    for (this.left += Math.min(dt, .1); this.left >= STEP; this.left -= STEP) {
      this.goal = this.goal.map((g, i) => g + (to[i] - g) * (1 - Math.exp(-STEP / .025))); // you do not start all at once
      this.v = cap(this.v.map((v, i) => v + ((this.goal[i] - this.at[i]) * w * w - 2 * w * v) * STEP), headSpeed);
      this.at = this.at.map((a, i) => a + this.v[i] * STEP);
    }
    return this.at;
  }
}
