// Stick, keyboard and touch. Every aileron change is kept with its time, so the airplane can be
// flown at 480 steps a second no matter how fast the screen draws.
import { STEP } from './airplane.js';
import { applyProfile, loadProfile, starterProfile, readRoles, findPad } from './radio.js';

const KEY_TRAVEL = 0.05; // seconds for a key to move the stick from centre to full

/** Turns keys and stick into aileron. A key moves the stick at KEY_TRAVEL; whichever asks for more wins. */
export class Hands {
  constructor(hand = 0) { this.hand = hand; this.key = false; }
  /** One STEP: aileron, right positive. */
  step(want, stick) {
    this.hand += Math.max(-STEP / KEY_TRAVEL, Math.min(STEP / KEY_TRAVEL, want - this.hand)); if (Math.abs(this.hand) < 1e-9) this.hand = 0;
    this.key = want ? true : Math.abs(stick) > Math.abs(this.hand) || (!this.hand && this.key === null) ? null : false; // held, let go, or null while the radio flies
    return Math.abs(this.hand) > Math.abs(stick) ? this.hand : stick;
  }
}

export class Input {
  /** on: { next, again, look(where) } called when a radio switch is flipped */
  constructor(on) {
    this.on = on; this.pad = null; this.profile = null; this.was = {}; this.stick = 0; this.gaps = []; this.stamp = 0; this.queue = [];
    this.keys = new Set(); this.touch = 0;
    const key = (e, down) => {
      if (e.code !== 'ArrowLeft' && e.code !== 'ArrowRight') return;
      if (down && (e.metaKey || e.ctrlKey || e.altKey || /INPUT|SELECT/.test(e.target.tagName))) return;
      e.preventDefault(); if (e.repeat) return;
      this.keys[down ? 'add' : 'delete'](e.code); this.push(e.timeStamp / 1000);
    };
    addEventListener('keydown', e => key(e, true));
    addEventListener('keyup', e => key(e, false));
    addEventListener('blur', () => { this.keys.clear(); this.touch = 0; this.push(performance.now() / 1000); });
    setInterval(() => this.poll(), 4);
  }
  get ready() { return !!(this.pad && this.profile); }
  /** Radio updates a second, once the stick has moved enough to tell. */
  get updates() { const g = [...this.gaps].sort((a, b) => a - b); return g.length > 15 ? Math.round(1000 / g[g.length >> 1]) : 0; }

  setTouch(v) { this.touch = v; this.push(performance.now() / 1000); }
  push(t) { this.queue.push({ t, v: this.keys.has('ArrowRight') - this.keys.has('ArrowLeft') || this.touch }); }

  poll() {
    let p = null;
    try { p = findPad(this.pad); } catch { /* the browser blocks controllers here */ }
    if (p && (!this.pad || p.id !== this.pad.id || p.index !== this.pad.index)) {
      this.profile = loadProfile(p.id); this.was = {}; this.gaps = [];
      if (this.profile && this.profile.axes !== p.axes.length) this.profile = null;
      this.own = !!this.profile; this.profile ||= starterProfile(p); this.sticks = null;
    }
    this.pad = p;
    if (!this.ready) return;
    const axes = [...p.axes];
    this.sticks = applyProfile(this.profile, axes);
    const v = this.sticks.ail, t = performance.now();
    if (v !== this.stick) { // the radio only reports changes
      const gap = t - this.stamp; this.stamp = t;
      if (gap < 80) { this.gaps.push(gap); if (this.gaps.length > 60) this.gaps.shift(); }
      this.stick = v; this.queue.push({ t: t / 1000, stick: v });
    }
    const now = readRoles(this.profile, axes, p.buttons.map(b => b.pressed));
    for (const [id, v] of Object.entries(now)) {
      if (!v || v === this.was[id]) continue;
      const first = this.was[id] === undefined; this.was[id] = v;
      if (first) continue;
      if (id === 'look') this.on.look(v); else if (v === 'on') this.on[id]();
    }
  }

  /** What the hands are doing at time t (seconds, never going backwards): key from the arrow keys or touch, stick from the radio. */
  at(t) {
    while (this.queue.length && this.queue[0].t <= t) { const e = this.queue.shift(); if ('stick' in e) this.radio = e.stick; else this.want = e.v; }
    const v = this.ready ? Math.round((this.radio || 0) * 500) / 500 : 0; // in steps a link can carry
    return { key: this.want || 0, stick: Math.abs(v) < 0.015 ? 0 : v };
  }
}
