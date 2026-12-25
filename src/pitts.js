// The red Pitts S-1S: a sunburst biplane, seen from its cockpit and by the judges.
// Metres: x right, y up, nose toward -z, with your eye at z = 0 and the roll axis at y = 0.
// Both wings span 17 ft 4 in, the real top wing's; the rest is shaped by eye from a photo.
import * as THREE from 'three';
import { body, canvas, DARK, material, plate, propeller, rod, stinger, station, STEEL, tailplane, WHITE, wing } from './airframe.js';

export const RED = '#c4161c';
const DEEP = '#8e1016', BLACK = '#14171c', BLUE = '#1b3f9c';
const UPPER = { half: 2.64, root: 0, le: -1.5, chord: .915, sweep: .31, y: .66, rise: 0, round: .5, flap: [.95, 2.12] };
const LOWER = { half: 2.64, root: .3, le: -.86, chord: .915, sweep: 0, y: -.42, rise: .1, round: .5, flap: [.95, 2.12] };

/** One stripe with an edge, white in black unless told otherwise: along one line of [x, y, x, y, ...] curves, back along the other. */
export function stripe(g, out, back, edge, fill = WHITE, line = BLACK) {
  const [[x, y], ...on] = out, [[u, v], ...home] = back; g.beginPath(); g.moveTo(x, y);
  for (const c of on) c.length > 2 ? g.bezierCurveTo(...c) : g.lineTo(...c); g.lineTo(u, v);
  for (const c of home) c.length > 2 ? g.bezierCurveTo(...c) : g.lineTo(...c); g.closePath();
  g.lineJoin = 'round'; g.lineWidth = 2 * edge; g.strokeStyle = line; g.stroke(); g.fillStyle = fill; g.fill();
}
/** Under the lower wing: wide stripes from front to back, blue in the middle, then white and blue by turns. The top wing is plain red underneath. */
const under = ({ half }) => canvas(2048, 8, g => {
  const mid = .38, wide = (half - mid) / 6, at = x => 1024 * x / half; g.fillStyle = BLUE; g.fillRect(0, 0, 2048, 8); g.fillStyle = WHITE;
  for (const side of [-1, 1]) for (const k of [0, 2, 4]) { const a = at(mid + k * wide), w = at(wide); g.fillRect(1024 + (side > 0 ? a : -a - w), 0, w, 8); }
});
/** The struts and wires between two wings, for the cockpit and the outside view alike. strut(lower, upper): the corners of the one near the tip. */
const broad = (l, u) => [[l.front + .2, l.y], [l.front + .68, l.y], [(l.front + u.front) / 2 + .55, .12], [u.front + .68, u.y], [u.front + .2, u.y], [(l.front + u.front) / 2 + .33, .12]];
export function rigging(group, upper, lower, color, wire, strut = broad) {
  // The struts over the nose make triangles, not posts: they meet on the centerline under the top wing and
  // spread to both sides of the body. Four from a dark fairing in front, two more behind it.
  const FRONT = -1.2, REAR = -.74, cup = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), material(null, DARK)); cup.position.set(0, .635, FRONT); cup.scale.set(.05, .05, .13); group.add(cup);
  for (const side of [-1, 1]) {
    const x = 1.95, u = station(upper, x), l = station(lower, x);
    plate(group, strut(l, u), side * x, color);
    for (const [z0, z1] of [[-1.52, FRONT], [-.98, FRONT], [-.68, REAR]]) rod(group, [side * .4, 0, z0], [0, .63, z1], .014, color); // down to the body, where the feet are hidden
    for (const dz of [0, .06]) rod(group, [side * .34, -.4, -.5 + dz], [side * x, u.y - .03, u.front + .4 + dz], wire, STEEL);
    rod(group, [0, .62, FRONT], [side * x, l.y + .03, l.front + .4], wire, STEEL);
  }
}
/** Both wings with their struts and wires. */
export function pittsWings(group, ailerons, wire = .005, root = .4) {
  wing({ ...UPPER, under: canvas(8, 8, g => { g.fillStyle = RED; g.fillRect(0, 0, 8, 8); }) }, RED, group, ailerons); wing({ ...LOWER, root, under: under(LOWER) }, RED, group, ailerons);
  rigging(group, UPPER, LOWER, RED, wire);
}

/** Fabric over tubes: one smooth red panel from a to b, each { x, y, z0, z1 }: where it is, and its front and back edges. */
function covered(group, a, b, fat) {
  const n = 12, pos = [], index = [], long = Math.hypot(b.x - a.x, b.y - a.y), out = [(a.y - b.y) / long, (b.x - a.x) / long]; // out: square to the panel
  for (const e of [a, b]) for (let j = 0; j < 2 * n; j++) { // round the edge: along the outside, then back along the inside
    const t = j / n * Math.PI, d = Math.sin(t) * fat; pos.push(e.x + out[0] * d, e.y + out[1] * d, (e.z0 + e.z1) / 2 - Math.cos(t) * (e.z1 - e.z0) / 2);
  }
  for (let j = 0; j < 2 * n; j++) { const k = (j + 1) % (2 * n); index.push(j, k, 2 * n + j, k, 2 * n + k, 2 * n + j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); group.add(new THREE.Mesh(g, material(null, RED)));
}
/** One side of the V gear, all of it covered: a broad leg tapering from the body to the wheel, and inside it
 *  a narrower one from the wheel up to the V under the belly. */
function leg(group, side) {
  covered(group, { x: side * .3, y: -.38, z0: -1.46, z1: -.66 }, { x: side * .75, y: -1, z0: -1.3, z1: -.94 }, .035);
  covered(group, { x: side * .72, y: -.97, z0: -1.22, z1: -1.02 }, { x: 0, y: -.74, z0: -1.2, z1: -.94 }, .022);
  covered(group, { x: side * .2, y: -.42, z0: -1.4, z1: -.74 }, { x: 0, y: -.75, z0: -1.2, z1: -.94 }, .022);
}
/** A wheel in a long pointed fairing: red, with the stripes of the body. */
function pants(group, x, y, z) {
  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .09, 20).rotateZ(Math.PI / 2), material(null, DARK)); tyre.position.set(x, y, z); group.add(tyre);
  const rings = [[0, .01], [.02, .32], [.07, .6], [.16, .85], [.3, 1], [.45, .97], [.62, .78], [.8, .47], [.93, .2], [1, .03]].map(([d, r]) => [z - .4 + d * 1.02, r * .115, r * .17, y + .05 + d * .05]), out = new THREE.Group();
  body(out, rings, (g, row) => {
    g.fillStyle = RED; g.fillRect(0, 0, 512, 1024);
    for (const side of [-1, 1]) { // as on the body: a stripe that flares up over the nose, and a thin one below it
      const at = (...p) => p.map((v, i) => (i % 2 ? row(z - .4 + v * 1.02) : side > 0 ? v : 512 - v));
      stripe(g, [at(128, .92), at(150, .4), at(156, .28, 200, .2, 256, .17)], [at(256, .06), at(170, .07, 118, .2, 118, .4), at(118, .92)], 6);
      stripe(g, [at(98, .88), at(100, .4)], [at(84, .22), at(86, .4)], 5);
    }
  });
  out.position.x = x; group.add(out);
}

/** Everything below was drawn 10% too long. This takes it out of the cowling and the body behind the cockpit: wings and tail keep their size. */
const fit = z => (z < -1.5 ? -1.5 + (z + 1.5) * .85 : z < .2 ? z : z < 1.4 ? .2 + (z - .2) * .69 : z - .372);
/** The whole airplane from outside, drawn a third larger than life so it reads as well as the bigger ones. */
export function pittsModel() {
  const group = new THREE.Group(), ailerons = [], rings = [[-2.27, .27, .25, -.12], [-2.2, .37, .34, -.13], [-2.05, .43, .39, -.13], [-1.5, .45, .42, -.13], [-.8, .39, .45, -.11], [.2, .34, .47, -.08], [1.2, .2, .32, 0], [2.15, .04, .15, .08]].map(([z, ...r]) => [fit(z), ...r]);
  pittsWings(group, ailerons, .008, .3);
  body(group, rings, (g, along) => {
    const row = z => along(fit(z));
    g.fillStyle = RED; g.fillRect(0, 0, 512, 1024); g.fillStyle = WHITE;
    g.beginPath(); g.moveTo(150, row(.35)); g.quadraticCurveTo(235, row(.75), 256, row(1.6)); g.quadraticCurveTo(277, row(.75), 362, row(.35)); g.fill(); // behind the canopy
    for (const side of [-1, 1]) { // two stripes along each side: one flares up over the cowling, the other down under it
      const at = (...p) => p.map((v, i) => (i % 2 ? row(v) : side > 0 ? v : 512 - v));
      stripe(g, [at(136, 1.95), at(141, -.7), at(146, -1.25, 170, -1.45, 256, -1.62)], [at(256, -1.98), at(165, -1.85, 134, -1.5, 133, -.7), at(132, 1.95)], 2.5);
      stripe(g, [at(118, 1.95), at(117, -.7), at(114, -1.25, 80, -1.35, 0, -1.5)], [at(0, -1.98), at(80, -1.9, 122, -1.6, 125, -.7), at(122, 1.95)], 2.5);
    }
  });
  propeller(group, -.1, fit(-2.27), .97);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), new THREE.MeshPhongMaterial({ color: '#26323a', specular: '#ffffff', shininess: 80 })); glass.position.set(0, .3, .02); glass.scale.set(.27, .33, .55); group.add(glass);
  tailplane(group, [[0, 1.52], [.35, 1.58], [.7, 1.72], [.92, 1.88], [1, 2.05], [.94, 2.2], [.75, 2.28], [.3, 2.27], [0, 2.2]].map(([x, z]) => [x, fit(z)]), .1, RED);
  plate(group, [[1.45, .12], [1.75, .5], [1.98, .78], [2.16, .86], [2.34, .78], [2.42, .5], [2.4, .1], [2.28, -.08], [2.1, -.06]].map(([z, y]) => [fit(z), y]), 0, DEEP);
  for (const side of [-1, 1]) {
    leg(group, side); pants(group, side * .78, -1.03, -1.13);
    rod(group, [side * .03, .7, fit(2)], [side * .6, .11, fit(1.95)], .008, STEEL);
  }
  stinger(group, [0, -.05, fit(2.1)], [0, -.3, fit(2.6)], .015);
  group.scale.setScalar(1.33); return { group, ailerons };
}
