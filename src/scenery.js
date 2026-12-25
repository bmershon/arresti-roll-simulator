// Things standing on the ground: hangars and cars by the runway, silos and a wind farm in the distance.
// Places are [metres right, metres behind] of the middle of the box. Each kind keeps to its own side, like the
// painted landmarks in world.js. Drawn larger than life, like the box markers, since a screen shows less than an eye.
import * as THREE from 'three';

const SINK = 20; // how far walls and towers go into the ground, since distant ground is only roughly drawn
/** Joins shapes into one mesh: [geometry, color] each. glow: how bright it stays in its own shade, 0 to 1. */
function join(parts, glow = 0) {
  const pos = [], nor = [], col = [];
  for (const [shape, color] of parts) {
    const g = shape.index ? shape.toNonIndexed() : shape, c = new THREE.Color(color);
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b);
  }
  const g = new THREE.BufferGeometry(); for (const [name, list] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: new THREE.Color(glow, glow, glow) }));
}
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
/** An outline of [across, up] points, drawn out to a length along x, from 0. */
const long = (points, length) => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(p => new THREE.Vector2(...p))), { depth: length, bevelEnabled: false }).rotateY(Math.PI / 2);

function hangar(roof) { // its door faces the runway, toward -x
  const arch = Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI; return [15 * Math.cos(a), 6 + 9 * Math.sin(a)]; });
  return join([[long([[-15, 0], [15, 0], ...arch], 55), roof], [box(.6, 9, 20, -.4), '#dfe3e4'], [box(.8, 9, .5, -.5), '#7d868b'], [box(.8, .7, 21, -.5, 9), '#7d868b']]);
}
const car = color => join([[box(1.9, .75, 4.5, 0, .35), color], [box(1.65, .6, 2.3, 0, 1.1, .25), '#1c2429'], [box(1.6, .08, 2, 0, 1.7, .25), color],
  ...[[-.85, -1.4], [.85, -1.4], [-.85, 1.4], [.85, 1.4]].map(([x, z]) => [new THREE.CylinderGeometry(.36, .36, .25, 10).rotateZ(Math.PI / 2).translate(x, .36, z), '#111416'])]);
function farm() { // three silos and a red barn
  const silo = (x, z, h) => [[new THREE.CylinderGeometry(4, 4, h + SINK, 16, 1, true).translate(x, (h - SINK) / 2, z), '#e3e6e6'], [new THREE.SphereGeometry(4.05, 16, 6, 0, 2 * Math.PI, 0, Math.PI / 2).translate(x, h, z), '#9fabb1'], [new THREE.CylinderGeometry(4.08, 4.08, 1, 16, 1, true).translate(x, h * .7, z), '#8b979d']];
  return join([...silo(0, 0, 24), ...silo(9, 1, 19), ...silo(2, 9.5, 16), [long([[-7, -SINK], [7, -SINK], [7, 7], [4.5, 11], [0, 13], [-4.5, 11], [-7, 7]], 24).translate(-32, 0, 0), '#a3281e'],
    [long([[7.6, 6.6], [4.7, 11.4], [0, 13.6], [-4.7, 11.4], [-7.6, 6.6], [-4.5, 11], [0, 13], [4.5, 11]], 25).translate(-32.5, 0, 0), '#6d7377'], [box(.3, 6, 5, -32.2), '#ece9df']]);
}
function turbine() {
  const group = new THREE.Group(), blade = new THREE.BufferGeometry();
  const tower = join([[new THREE.CylinderGeometry(1.8, 3.2, 90 + SINK, 12).translate(0, (90 - SINK) / 2, 0), '#eef1f2'], [box(9, 3.6, 3.6, 1, 88.4), '#dfe4e6']], .4);
  const [root, wide, end] = [[0, 0, -1.2, 0, 0, 1.2], [0, 11, -3.4, 0, 11, 1.6], [0, 52, -.7, 0, 52, .3]]; // two four-sided pieces, both faces
  const flat = [root, wide, end].flatMap((a, i, all) => { const b = all[i + 1]; if (!b) return []; const [p, q, r, s] = [a.slice(0, 3), a.slice(3), b.slice(0, 3), b.slice(3)]; return [p, q, r, r, q, s, p, r, q, r, s, q].flat(); });
  blade.setAttribute('position', new THREE.Float32BufferAttribute(flat, 3)); blade.computeVertexNormals();
  const rotor = join([[new THREE.SphereGeometry(2, 12, 8), '#dfe4e6'], ...[0, 1, 2].map(i => [blade.clone().rotateX(i * 2 * Math.PI / 3), '#f6f8f8'])], .4); rotor.position.set(-4.6, 90.2, 0);
  group.add(tower, rotor); return { group, rotor };
}

const HANGARS = [[-135, -390], [-135, -348], [-135, -306]], FARMS = [[-1500, -2300], [-2300, 300], [-3300, -3600], [-1200, 2500], [-4300, -900], [500, 3900]];
export const TURBINES = [[2500, -4300], [3300, -3300], [2400, -2300], [3200, -1300], [2300, -400], [3100, 600], [2400, 1600], [4300, -2500], [4400, -400], [2100, -5900]];
/** One car drives up and down beside the runway: metres behind the middle, and which way it faces, at a time in seconds. */
export function drive(t, from = -270, to = 290, speed = 14) {
  const length = to - from, at = (t * speed) % (2 * length);
  return at < length ? [from + at, Math.PI] : [to - (at - length), 0];
}
/** The ground's height, as in GROUND_V in world.js. wrap: how far before the ground repeats. */
export function height(x, z, hills, rough, wrap) {
  const s = Math.sin, k = 2 * Math.PI / wrap, a = x * k, b = z * k, near = v => ((v + wrap / 2) % wrap + wrap) % wrap - wrap / 2;
  const big = .45 * s(3 * a + 1.3 + 1.1 * s(2 * b)) + .35 * s(4 * b + 2.1 + s(3 * a)) + .2 * s(5 * a + 6 * b), mid = .5 * s(11 * a + 9 * b + .7) + .3 * s(17 * b - 7 * a) + .2 * s(23 * a + 4 * b + 2);
  return THREE.MathUtils.smoothstep(Math.hypot(near(x), near(z)), 1000, 5000) * (hills * (.5 + .5 * big) ** 2.2 * (1 + .25 * mid) + rough * (.5 + .5 * mid));
}

export class Scenery {
  constructor(wrap) {
    this.wrap = wrap; this.group = new THREE.Group(); this.things = []; this.rotors = [];
    const put = (o, [x, z], size = 1, turn = 0) => { o.scale.setScalar(size); o.rotation.y = turn; this.group.add(o); const thing = { o, x, z, y: 0 }; this.things.push(thing); return thing; };
    HANGARS.forEach((at, i) => put(hangar(['#c03526', '#a92c20', '#c03526'][i]), at));
    put(car('#2f6fd0'), [-168, -352], 3.2, Math.PI / 2); put(car('#f0f2f2'), [-168, -388], 3.2, Math.PI / 2 + .12); this.car = put(car('#e8b41c'), [-182, 0], 3.2);
    const one = farm(); FARMS.forEach((at, i) => put(one.clone(), at, 2.6, i * 1.3));
    TURBINES.forEach((at, i) => { const { group, rotor } = turbine(); put(group, at, 2.4, .6); this.rotors.push([rotor, i * .7]); });
    this.still = globalThis.matchMedia?.('(prefers-reduced-motion:reduce)');
  }
  set(hills, rough) { for (const t of this.things) t.y = height(t.x, t.z, hills, rough, this.wrap); }
  /** right and behind: the ground's place under you, as uAt in world.js. t: seconds. */
  move(right, behind, t) {
    if (this.still?.matches) t = 0;
    [this.car.z, this.car.o.rotation.y] = drive(t);
    const { wrap } = this, near = v => ((v + wrap / 2) % wrap + wrap) % wrap - wrap / 2; for (const { o, x, y, z } of this.things) o.position.set(near(x - right), y, near(z - behind));
    for (const [rotor, off] of this.rotors) rotor.rotation.x = t * 1.1 + off;
  }
}
