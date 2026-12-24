// A soft engine and wind, and a note at every stop: high and clear on goal, low when off.
export class Sound {
  constructor() { this.on = true; }
  start() {
    if (this.ac) { this.ac.resume(); return; }
    const ac = this.ac = new AudioContext(), out = this.out = ac.createGain(); out.gain.value = this.on ? 1 : 0; out.connect(ac.destination);
    const low = ac.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 260; const eg = ac.createGain(); eg.gain.value = 0.05; low.connect(eg).connect(out);
    for (const [f, g] of [[54, 1], [81, .5], [108.6, .35]]) { const o = ac.createOscillator(), v = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; v.gain.value = g; o.connect(v).connect(low); o.start(); }
    const buf = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), d = buf.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { b = .97 * b + .03 * (Math.random() * 2 - 1); d[i] = b * 4; }
    const n = ac.createBufferSource(); n.buffer = buf; n.loop = true; const nf = ac.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 700; this.wind = ac.createGain(); this.wind.gain.value = .03; n.connect(nf).connect(this.wind).connect(out); n.start();
  }
  rest() { this.ac?.suspend(); }
  /** roll: share of the full roll rate, 0..1 */
  air(roll) { if (this.ac) this.wind.gain.setTargetAtTime(.03 + .07 * roll, this.ac.currentTime, .06); }
  stop(good) {
    if (!this.ac) return;
    const t = this.ac.currentTime, o = this.ac.createOscillator(), g = this.ac.createGain(); o.type = 'sine'; o.frequency.value = good ? 784 : 262;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + .32); o.connect(g).connect(this.out); o.start(t); o.stop(t + .35);
  }
  set(on) { this.on = on; if (this.ac) this.out.gain.setTargetAtTime(on ? 1 : 0, this.ac.currentTime, .03); }
}
