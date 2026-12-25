// The red Pitts S-1S: a sunburst biplane, seen from its cockpit and by the judges.
// Metres: x right, y up, nose toward -z, with your eye at z = 0 and the roll axis at y = 0.
// Spans are the real 17 ft 4 in and 15 ft 6 in; the rest is shaped by eye from a photo.
import * as THREE from 'three';
import { body, DARK, material, plate, propeller, rod, stinger, station, STEEL, tailplane, WHITE, wing } from './airframe.js';

export const RED = '#c4161c';
const DEEP = '#8e1016';
const UPPER = { half: 2.64, root: 0, le: -1.5, chord: .915, sweep: .31, y: .66, rise: 0, round: .5, flap: [.95, 2.12] };
const LOWER = { half: 2.36, root: .3, le: -.86, chord: .915, sweep: 0, y: -.42, rise: .1, round: .45, flap: [.85, 1.89] };

/** Both wings with their struts and wires, for the cockpit and the outside view alike. */
export function pittsWings(group, ailerons, wire = .005, root = .4) {
  wing(UPPER, RED, group, ailerons); wing({ ...LOWER, root }, RED, group, ailerons);
  // The struts over the nose make triangles, not posts: they meet on the centerline under the top wing and
  // spread to both sides of the body. Four from a dark fairing in front, two more behind it.
  const FRONT = -1.2, REAR = -.74, cup = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), material(null, DARK)); cup.position.set(0, .635, FRONT); cup.scale.set(.05, .05, .13); group.add(cup);
  for (const side of [-1, 1]) {
    const x = 1.95, u = station(UPPER, x), l = station(LOWER, x);
    plate(group, [[l.front + .2, l.y], [l.front + .68, l.y], [(l.front + u.front) / 2 + .55, .12], [u.front + .68, u.y], [u.front + .2, u.y], [(l.front + u.front) / 2 + .33, .12]], side * x, RED);
    for (const [z0, z1] of [[-1.52, FRONT], [-.98, FRONT], [-.68, REAR]]) rod(group, [side * .4, 0, z0], [0, .63, z1], .014, RED); // down to the body, where the feet are hidden
    for (const dz of [0, .06]) rod(group, [side * .34, -.4, -.5 + dz], [side * x, u.y - .03, u.front + .4 + dz], wire, STEEL);
    rod(group, [0, .62, FRONT], [side * x, l.y + .03, l.front + .4], wire, STEEL);
  }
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
/** A wheel in a long pointed fairing: red, with a white sweep edged in black along each side. */
function pants(group, x, y, z) {
  const tyre = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .09, 20).rotateZ(Math.PI / 2), material(null, DARK)); tyre.position.set(x, y, z); group.add(tyre);
  const rings = [[0, .01], [.02, .32], [.07, .6], [.16, .85], [.3, 1], [.45, .97], [.62, .78], [.8, .47], [.93, .2], [1, .03]].map(([d, r]) => [z - .4 + d * 1.02, r * .115, r * .17, y + .05 + d * .05]), out = new THREE.Group();
  body(out, rings, (g, row) => {
    g.fillStyle = RED; g.fillRect(0, 0, 512, 1024);
    const at = d => row(z - .4 + d * 1.02); g.fillStyle = WHITE; g.strokeStyle = '#14171c'; g.lineWidth = 9; g.lineJoin = 'round';
    for (const c of [128, 384]) { // widest ahead, running back to a point
      const s = c > 256 ? -1 : 1; g.beginPath(); g.moveTo(c - s * 14, at(.05)); g.quadraticCurveTo(c + s * 28, at(.3), c + s * 6, at(.93)); g.quadraticCurveTo(c - s * 12, at(.45), c - s * 48, at(.12)); g.closePath(); g.stroke(); g.fill();
    }
  });
  out.position.x = x; group.add(out);
}

/** The whole airplane from outside, drawn a third larger than life so it reads as well as the bigger ones. */
export function pittsModel() {
  const group = new THREE.Group(), ailerons = [], rings = [[-2.27, .27, .25, -.12], [-2.2, .37, .34, -.13], [-2.05, .43, .39, -.13], [-1.5, .45, .42, -.13], [-.8, .39, .45, -.11], [.2, .34, .47, -.08], [1.2, .2, .32, 0], [2.15, .04, .15, .08]];
  pittsWings(group, ailerons, .008, .3);
  body(group, rings, (g, row) => {
    g.fillStyle = RED; g.fillRect(0, 0, 512, 1024); g.fillStyle = WHITE;
    g.fillRect(0, row(-1.75), 512, row(-1.95) - row(-1.75)); // band round the cowling
    g.beginPath(); g.moveTo(150, row(.35)); g.quadraticCurveTo(235, row(.75), 256, row(1.6)); g.quadraticCurveTo(277, row(.75), 362, row(.35)); g.fill(); // behind the canopy
    for (const x of [112, 126]) for (const c of [x, 512 - x]) g.fillRect(c - 3, row(1.9), 6, row(-.9) - row(1.9)); // pinstripes
  });
  propeller(group, -.1, -2.27, .97);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), new THREE.MeshPhongMaterial({ color: '#26323a', specular: '#ffffff', shininess: 80 })); glass.position.set(0, .3, .02); glass.scale.set(.27, .33, .55); group.add(glass);
  tailplane(group, [[0, 1.52], [.35, 1.58], [.7, 1.72], [.92, 1.88], [1, 2.05], [.94, 2.2], [.75, 2.28], [.3, 2.27], [0, 2.2]], .1, RED);
  plate(group, [[1.45, .12], [1.75, .5], [1.98, .78], [2.16, .86], [2.34, .78], [2.42, .5], [2.4, .1], [2.28, -.08], [2.1, -.06]], 0, DEEP);
  for (const side of [-1, 1]) {
    leg(group, side); pants(group, side * .78, -1.03, -1.13);
    rod(group, [side * .03, .7, 2], [side * .6, .11, 1.95], .008, STEEL);
  }
  stinger(group, [0, -.05, 2.1], [0, -.3, 2.6], .015);
  group.scale.setScalar(1.33); return { group, ailerons };
}
