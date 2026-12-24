// The red Pitts S-1S: a sunburst biplane, seen from its cockpit and by the judges.
// Metres: x right, y up, nose toward -z, with your eye at z = 0 and the roll axis at y = 0.
// Spans are the real 17 ft 4 in and 15 ft 6 in; the rest is shaped by eye from a photo.
import * as THREE from 'three';
import { body, DARK, material, plate, propeller, rod, stinger, station, STEEL, tailplane, wheel, WHITE, wing } from './airframe.js';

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
    rod(group, [side * .28, -.42, -.95], [side * .72, -.98, -1.15], .035, RED); rod(group, [0, -.5, -.6], [side * .72, -.98, -1.15], .02, RED);
    wheel(group, side * .76, -1.03, -1.15, RED);
    rod(group, [side * .03, .7, 2], [side * .6, .11, 1.95], .008, STEEL);
  }
  stinger(group, [0, -.05, 2.1], [0, -.3, 2.6], .015);
  group.scale.setScalar(1.33); return { group, ailerons };
}
