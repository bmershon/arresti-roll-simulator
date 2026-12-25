// The Wolf Pitts 360: a hot-rod Pitts in red and black, from its cockpit and from outside.
// Metres: x right, y up, nose toward -z, with your eye at z = 0 and the roll axis at y = 0. Shaped by eye from photos.
import * as THREE from 'three';
import { body, canvas, DARK, material, plate, propeller, rod, stinger, station, STEEL, tailplane, wing } from './airframe.js';
import { rigging, stripe } from './pitts.js';

export const CRIMSON = '#c4121b';
const BLACK = '#15171d', SILVER = '#dfe2e6';
const UPPER = { half: 2.64, root: 0, le: -1.5, chord: .915, sweep: .31, y: .66, rise: 0, round: .78, rake: .9, flap: [.95, 1.86] };
const LOWER = { half: 2.64, root: .3, le: -.86, chord: .915, sweep: 0, y: -.42, rise: .1, round: .78, rake: .9, flap: [.95, 1.86] };
/** Paint laid out like rays(). draw(g, at) once a side; at(x, u, ...) turns metres out and parts of the chord back into places. */
const sides = ({ half, le, chord, sweep }, color, draw) => canvas(2048, 512, g => {
  const depth = chord + sweep; g.fillStyle = color; g.fillRect(0, 0, 2048, 512); g.setTransform(1024 / half, 0, 0, 512 / depth, 1024, -le * 512 / depth);
  for (const side of [-1, 1]) draw(g, (...p) => p.flatMap((x, i) => (i % 2 ? [] : [side * x, le + sweep * x / half + p[i + 1] * chord])));
});
/** From above: a red panel each side in black, with a silver crescent in each tip. front: how much of the chord is black. size: of the tips. mid: a silver bar down the middle. */
const above = (w, { front = .16, size = 1, mid = false } = {}) => sides(w, BLACK, (g, at) => {
  const x = v => w.half - v * size, fill = (color, start, ...curves) => { g.fillStyle = color; g.beginPath(); g.moveTo(...start); for (const c of curves) c.length > 2 ? g.bezierCurveTo(...c) : g.lineTo(...c); g.fill(); }, a = mid ? .13 : 0;
  fill(CRIMSON, at(a, 1.2), at(a, front + .16), at(a, front, a, front, a + .14, front), at(x(1.2), front), at(x(.75), front, x(.46), .45, x(.35), 1.2));
  fill(SILVER, at(x(1.05), front - .01), at(x(.6), front + .05, x(.28), .5, x(.12), 1.2), at(x(.26), 1.2), at(x(.38), .55, x(.62), front + .14, x(1.05), front - .01));
  if (mid) fill(SILVER, at(0, .22), at(.09, .24, .07, .36, .045, .42), at(.045, 1.2), at(0, 1.2));
});
/** From below: red, with black checks all over if given, this many out from the middle and this many back. front: how much of the chord is a black edge. */
const below = (w, front, across = 0, back = 0) => sides(w, CRIMSON, (g, at) => {
  const quad = (x0, x1, u0, u1) => { g.beginPath(); for (const p of [[x0, u0], [x1, u0], [x1, u1], [x0, u1]]) g.lineTo(...at(...p)); g.fill(); }, d = w.half / across; g.fillStyle = BLACK;
  for (let i = 0; i < across; i++) for (let j = 0; j < back; j++) if ((i + j) % 2) quad(i * d, (i + 1) * d, j / back, (j + 1) / back);
  if (front) quad(0, w.half, -.1, front);
});

/** Wide feet and a slim waist. */
const slim = (l, u) => { const at = k => l.front + (u.front - l.front) * k + .43; return [[at(0) - .2, l.y], [at(0) + .3, l.y], [at(.2) + .11, l.y + .22], [at(.35) + .055, .02], [at(.75) + .055, .4], [at(1) + .24, u.y], [at(1) - .24, u.y], [at(.75) - .055, .4], [at(.35) - .055, .02], [at(.2) - .09, l.y + .22]]; };
/** Both wings with their struts and wires, for the cockpit and the outside view alike. */
export function wolfWings(group, ailerons, wire = .005, root = .4) {
  wing({ ...UPPER, over: above(UPPER, { mid: true }), under: below(UPPER, .07) }, CRIMSON, group, ailerons);
  wing({ ...LOWER, root, over: above(LOWER), under: below(LOWER, .015, 11, 4) }, CRIMSON, group, ailerons);
  rigging(group, UPPER, LOWER, CRIMSON, wire, slim);
  for (const side of [-1, 1]) { const x = 1.35, u = station(UPPER, x), l = station(LOWER, x); rod(group, [side * x, l.y, l.front + .75 * l.c], [side * x, u.y, u.front + .75 * u.c], .012, CRIMSON); } // joins the ailerons
}

/** A wheel almost hidden in a fat teardrop, on a single leg. */
function gear(group, side) {
  const x = side * .82, y = -1.03, z = -1.2;
  for (const dz of [-.03, 0, .03]) rod(group, [side * .24, -.42, -1.32 + dz], [x, y + .1, z + dz * .8], .032, CRIMSON);
  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .09, 20).rotateZ(Math.PI / 2), material(null, DARK)), out = new THREE.Group(); tyre.position.set(x, y - .04, z); group.add(tyre);
  body(out, [[0, .01], [.02, .34], [.07, .62], [.16, .87], [.3, 1], [.45, .95], [.62, .74], [.8, .43], [.93, .19], [1, .04]].map(([d, r]) => [z - .36 + d * .95, r * .145, r * .185, y + .04 + d * .04]), g => { g.fillStyle = CRIMSON; g.fillRect(0, 0, 512, 1024); });
  out.position.x = x; group.add(out);
}

/** One side of the cowling: a full round cheek over the cylinders, with a big air inlet beside the spinner, tall there and running out to a point. */
function cheek(group, side) {
  const [cx, cy, cz, rx, ry, rz] = [.2, -.03, -1.7, .28, .25, .5], bulge = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), material(null, CRIMSON)); bulge.position.set(side * cx, cy, cz); bulge.scale.set(rx, ry, rz); group.add(bulge);
  const n = 10, on = (x, y, out) => [side * x, y, cz - rz * Math.sqrt(1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2) - out]; // a place on its front
  for (const [grow, out, color] of [[.012, .003, '#7d0c12'], [0, .006, '#07080a']]) { // the rim, then the hole
    const pos = [], index = [], x0 = .19 - grow, x1 = .425 + grow; for (let i = 0; i <= n; i++) for (let j = 0; j <= 4; j++) {
      const k = i / n, x = x0 + (x1 - x0) * k, top = .115 - .05 * k + grow, low = -.045 + .1 * k ** 1.3 - grow; pos.push(...on(x, low + (top - low) * j / 4, out)); if (i && j) { const q = i * 5 + j; index.push(q, q - 1, q - 6, q, q - 6, q - 5); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(index); group.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })));
  }
}

/** The whole airplane from outside, drawn a third larger than life like the Pitts. */
export function wolfModel() {
  const group = new THREE.Group(), ailerons = [];
  // A tight cowling with a cheek either side, and a back that stays high behind the canopy and slopes down to the fin.
  const rings = [[-2.14, .21, .2, -.06], [-2.1, .26, .24, -.07], [-1.98, .33, .29, -.09], [-1.8, .39, .35, -.11], [-1.5, .43, .41, -.12], [-.8, .38, .46, -.1], [0, .36, .5, -.07], [.45, .33, .54, -.02], [.8, .27, .47, .01], [1.3, .17, .33, .05], [1.75, .08, .2, .07], [2, .03, .13, .07]];
  wolfWings(group, ailerons, .008, .3);
  body(group, rings, (g, row) => {
    g.fillStyle = CRIMSON; g.fillRect(0, 0, 512, 1024);
    for (const side of [-1, 1]) { // a line down each side from the tail, opening into a band right round the cowling
      const at = (...p) => p.map((v, i) => (i % 2 ? row(v) : side > 0 ? v : 512 - v));
      stripe(g, [at(134, 2.1), at(150, 0, 156, -.6, 160, -1), at(168, -1.35, 200, -1.42, 266, -1.45), at(266, -1.72), at(200, -1.74, 165, -1.82, 128, -1.88), at(70, -1.95, 40, -1.98, -9, -1.98)], [at(-9, -1.3), at(70, -1.4, 128, -1.35, 137, -1), at(139, -.6, 136, 0, 126, 2.1)], 2, BLACK, SILVER);
    }
    stripe(g, [[248, row(.4)], [253, row(1.9)]], [[259, row(1.9)], [264, row(.4)]], 3, BLACK, SILVER); // along its back
  });
  propeller(group, -.06, -2.2, .97);
  const shiny = (color, x, y, z, a, b, c) => { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14), new THREE.MeshPhongMaterial({ color, specular: '#ffffff', shininess: 90 })); m.position.set(x, y, z); m.scale.set(a, b, c); group.add(m); };
  shiny(BLACK, 0, -.06, -2.15, .215, .215, .5); // the spinner
  for (const side of [-1, 1]) cheek(group, side);
  shiny('#3a4850', 0, .34, -.02, .27, .32, .6); // the canopy
  // Black and red checks under the tail, as under the lower wing.
  const flat = { le: 0, chord: 1, sweep: 0 };
  tailplane(group, [[0, 1.02], [.2, 1.07], [.84, 1.42], [.97, 1.51], [1.05, 1.62], [1.1, 1.78], [1.15, 2.04], [.2, 2.12], [0, 2.08]], .1, CRIMSON, half => above({ ...flat, half }, { front: .04, size: .5 }), half => below({ ...flat, half }, 0, 8, 7));
  // The fin: tall and swept, with the tips' colors across its top and the body's line across the rudder.
  const [Z, Y, W, H] = [1, -.25, 1.7, 1.6], fin = plate(group, [[1.05, .33], [1.5, .82], [1.68, 1.02], [1.84, 1.13], [2, 1.17], [2.24, 1.17], [2.56, -.06], [2.52, -.13], [1.8, -.12]], 0, '#ffffff');
  const map = canvas(1024, 1024, g => {
    g.setTransform(1024 / W, 0, 0, -1024 / H, -Z * 1024 / W, 1024 + Y * 1024 / H); g.fillStyle = CRIMSON; g.fillRect(Z, Y, W, H);
    const band = (y, color) => { g.fillStyle = color; g.beginPath(); g.moveTo(1.3, y - .3); g.quadraticCurveTo(1.75, y + .06, 2.7, y - .03); g.lineTo(2.7, 1.4); g.lineTo(1.3, 1.4); g.fill(); };
    band(.86, BLACK); band(.95, SILVER); band(1.06, BLACK); stripe(g, [[1, .2], [2.7, .1]], [[2.7, .06], [1, .12]], .012, BLACK, SILVER);
  });
  map.repeat.set(1 / W, 1 / H); map.offset.set(-Z / W, -Y / H); fin.material.map = map;
  for (const side of [-1, 1]) { gear(group, side); rod(group, [side * .03, .72, 1.85], [side * .62, .11, 1.75], .008, STEEL); }
  stinger(group, [0, -.06, 1.85], [0, -.34, 2.4], .015);
  group.scale.setScalar(1.33); return { group, ailerons };
}
