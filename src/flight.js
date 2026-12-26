// One try at a roll: from the stick to the airplane, a step at a time. The same moves always give the same
// flight, so a link only has to carry the moves for anyone to watch it again.
import { Roller, Snap, STEP } from './airplane.js';
import { Hands } from './input.js';
import { LINES, label, parse, stopsFor } from './rolls.js';
import { FLYABLE } from './figures.js';
import { HEADINGS } from './heading.js';

/** The aerobatic box: a 1 km cube, its floor 200 m above the ground. */
export const BOX = { floor: 200, size: 1000 }, KNOT = 0.514444, TOP = 2500 * 0.3048, LEVEL = 88;
const sin = p => Math.sin(p * Math.PI / 180);
export const climb = p => BOX.size / sin(p); // metres along the line, floor to top of the box
export const entry = p => (p > 0 ? 160 : p < 0 ? 100 : LEVEL / KNOT) * KNOT;
/** Down at the floor of the box, going down. */
export const tooLow = (p, went) => p < 0 && TOP + went * sin(p) <= BOX.floor;
/** Out of the far side of the box on a level line. The other lines never get there. */
export const tooFar = (p, went) => !p && went >= BOX.size;
/** Where you get ready, this many seconds before the roll may start: just inside the box. Descents have room above 2,500 ft. */
export const runIn = (p, seconds) => (p < 0 ? -seconds * entry(p) : 0);
/** One STEP along the line: [went, speed]. Climbs start at 160 knots and slow all the way, never leaving the box.
 *  Descents start at 100 knots and speed up, until the roll is over or the box floor is behind. */
export function travel(p, went, speed, over) {
  if (p > 0) speed *= Math.exp(-STEP * entry(p) / climb(p));
  else if (p < 0 && over) speed = Math.min(speed, Math.max(0, TOP + went * sin(p) - 50) / 1.8); // keeps moving, never reaches the ground
  else if (p < 0) speed += 9.81 * sin(-p) * (1 - (speed / 130) ** 2) * STEP;
  return [went + speed * STEP, speed];
}

const MOST = 480 * 120, PAUSE = 480; // the longest try a link holds, and how long a replay waits before the first move

export class Flight {
  constructor({ rate, lag, snap = false, bumps = 0 }, call, { seed = Math.floor(Math.random() * 2 ** 31), hand = 0, went = 0, speed = entry(LINES[call.line].pitch) } = {}) {
    this.call = call; this.stops = stopsFor(call.rolls); this.pitch = LINES[call.line].pitch;
    this.plane = new Roller(rate, lag); this.snapper = new Snap(); this.hands = new Hands(hand); this.snap = snap; this.bumps = bumps;
    this.went = went; this.speed = speed; this.gust = 0; this.side = 0; this.dice = this.seed = seed;
    this.least = Math.min(40, 0.45 * Math.min(...this.stops.map(x => x.size))); // as in judge.js: enough to say which way you went
    this.mixed = this.over = false; this.mark();
  }
  /** Starts the record here. */
  mark() { this.record = { went: this.went, speed: this.speed, hand: this.hands.hand, n: 0, moves: [] }; this.key = this.stick = 0; }
  /** Settings changed while you fly. A link cannot carry that. */
  set({ snap, bumps }) { if (snap !== this.snap || bumps !== this.bumps) { this.snap = snap; this.bumps = bumps; if (!this.over) this.mixed = true; } }
  /** Carries on from an earlier moment, x from step(): where a replay ends, so the airplane does not jump ahead. */
  back(x) { this.went = x.went; this.speed = x.speed; this.plane.angle = x.a; this.plane.p = x.p; this.gust = 0; }
  random() { this.dice = this.dice + 0x6D2B79F5 | 0; let t = Math.imul(this.dice ^ this.dice >>> 15, 1 | this.dice); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32; }

  /** One STEP. key: -1, 0 or 1. stick: the radio's, -1..1. demo: the aileron to use instead, in smooth air. Returns what to keep of this moment. */
  step(key, stick, over = false, demo = null) {
    const { plane, record: r } = this;
    // Nothing has happened yet: forget the waiting.
    if (!this.side && !key && !stick && !plane.angle && !plane.p && !this.hands.hand && !this.bumps && !over) { this.mark(); this.mixed = false; }
    if (over) this.over = true; // the record ends with the try
    else if (key !== this.key || stick !== this.stick) { r.moves.push([r.n, key, stick]); this.key = key; this.stick = stick; }
    if (!over) r.n++;
    [this.went, this.speed] = travel(this.pitch, this.went, this.speed, over || tooLow(this.pitch, this.went));
    const ail = demo ?? this.hands.step(key, stick); let eased = null;
    if (this.bumps && demo === null) this.gust += (-this.gust / 0.35) * STEP + this.bumps * 70 * Math.sqrt(STEP) * (this.random() + this.random() + this.random() - 1.5) * 2;
    if (this.snap && demo === null) { const side = this.side || Math.sign(plane.angle); eased = this.snapper.step(plane, ail, this.stops.map(x => x.at * side), this.hands.key, this.gust); }
    else plane.step(ail, this.gust);
    if (Math.abs(plane.angle) >= this.least) this.side ||= Math.sign(plane.angle);
    return { a: plane.angle, p: plane.p, ail: plane.ail, went: this.went, speed: this.speed, keys: key ? [key > 0 ? 'ArrowRight' : 'ArrowLeft'] : [], snap: eased };
  }
}

// ---------- a try as text, for a link ----------
const b36 = v => Math.round(v).toString(36);
/** Only letters, digits, dots, dashes, stars and underscores, so a chat window keeps the link whole. */
export function pack(flight) {
  const { call, record: r, seed } = flight; if (flight.mixed || r.n > MOST) return null;
  const rolls = call.rolls.map(x => (x.same ? 's' : '') + (x.of ? `${x.n}x${x.of}` : x.n)).join('_'); let at = 0;
  const moves = r.moves.map(([n, key, stick]) => { const gap = b36(n - at); at = n; return `${gap}*${key === 0 ? '' : key > 0 ? 'r' : 'l'}${stick ? `*${b36(stick * 500)}` : ''}`; });
  return ['1', call.line, (call.inverted ? 'i' : 'u') + (Math.max(0, HEADINGS.indexOf(call.heading)) || ''), rolls, call.figure?.id ?? '', b36(seed), b36(r.went * 100), b36(r.speed * 100), b36(r.hand * 1e6), b36(r.n), ...moves].join('.');
}

/** Flies a packed try again: { call, flight, samples }, or null if the text is not one. */
export function unpack(text, settings) {
  try {
    const [version, line, wayText, rollText, id, ...rest] = text.split('.'), nums = rest.slice(0, 5).map(x => (/^-?[0-9a-z]+$/.test(x) ? parseInt(x, 36) : NaN)), [seed, went, speed, hand, n] = nums;
    const [, way, turned = '0'] = wayText.match(/^([iu])([0-3])?$/), heading = HEADINGS[turned];
    if (version !== '1' || !LINES[line] || !nums.every(Number.isFinite) || !(n > 0 && n <= MOST) || Math.abs(hand) > 1e6 || !(speed >= 0 && speed < 5e4) || Math.abs(went) > 1e8) return null;
    const rolls = rollText.split('_').map(t => { const m = t.match(/^(s?)(\d+)(?:x(\d))?$/), r = parse(label({ n: +m[2], of: +(m[3] || 0) }))[0]; return m[1] ? { ...r, same: true } : r; });
    if (!rolls.length || rolls.length > 4) return null;
    const same = c => c.line === line && c.inverted === (way === 'i') && c.figure.id === id && c.rolls.length === rolls.length && c.rolls.every((r, i) => r.n === rolls[i].n && r.of === rolls[i].of && !!r.same === !!rolls[i].same);
    const call = { ...(FLYABLE.find(same) ?? { line, inverted: way === 'i', rolls }), heading };
    let at = 0; const moves = rest.slice(5).map(x => { const [gap, key, stick = '0'] = x.split('*'); at += parseInt(gap, 36); const v = parseInt(stick, 36) / 500; if (!Number.isFinite(at + v) || Math.abs(v) > 1) throw 0; return [at, key === 'r' ? 1 : key === 'l' ? -1 : 0, v]; });
    const flight = new Flight(settings, call, { seed, hand: hand / 1e6, went: went / 100, speed: speed / 100 }), samples = [], still = { a: 0, p: 0, ail: 0, keys: [], snap: null, speed: speed / 100 };
    for (let i = PAUSE; i > 0; i--) samples.push({ ...still, t: -i * STEP, went: went / 100 - i * STEP * speed / 100 }); // a moment to look before the first move
    for (let i = 0, k = 0, key = 0, stick = 0; i < n; i++) { while (k < moves.length && moves[k][0] <= i) [, key, stick] = moves[k++]; samples.push({ ...flight.step(key, stick), t: i * STEP }); }
    return { call, flight, samples };
  } catch { return null; }
}
