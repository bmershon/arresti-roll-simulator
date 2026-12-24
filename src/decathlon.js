// The Super Decathlon: high wing, V struts, and a cabin framed in black tube.
// Metres: x right, y up, nose toward -z, with your eye at z = 0 and the roll axis at y = 0.
// 32 ft span and 23 ft long, as published; the cabin is shaped by eye from a photo.
import * as THREE from 'three';
import { body, DARK, plate, propeller, rod, station, STEEL, tailplane, wheel, WHITE, wing } from './airframe.js';

export const GOLD = '#f2a413';
const WING = { half: 4.875, root: 0, le: -.72, chord: 1.62, sweep: 0, y: .98, rise: .12, round: .32, flap: [2.3, 4.45] };

/** The wing with its struts, for the cockpit and the outside view alike. */
export function decathlonWings(group, ailerons) {
  wing(WING, GOLD, group, ailerons);
  for (const side of [-1, 1]) {
    const x = 2.55, y = station(WING, x).y - .05;
    for (const z of [-.33, .5]) rod(group, [side * .42, -.5, -.33], [side * x, y, z], .024, GOLD);
    rod(group, [side * 1.5, .22, -.33], [side * 1.6, y, -.33], .01, GOLD);
  }
}
/** The tubes round the windshield and doors. */
export function decathlonFrame(group) {
  const tube = (a, b, r = .012) => rod(group, a, b, r, '#14181a');
  for (const s of [-1, 1]) {
    tube([s * .4, .1, -.8], [s * .37, .9, -.42], .02); tube([s * .2, .15, -.95], [s * .05, .92, -.5]); // windshield posts, and the V in the middle
    tube([s * .37, .9, -.42], [s * .37, .9, 1.1], .016); tube([s * .4, .2, .42], [s * .37, .9, .36], .018); // over the door, and behind it
  }
  tube([-.37, .9, -.42], [.37, .9, -.42], .018);
}

export function decathlonModel() {
  const group = new THREE.Group(), plane = new THREE.Group(), ailerons = []; group.add(plane); plane.position.z = -.9; // turn about its middle
  decathlonWings(plane, ailerons);
  body(plane, [[-2.36, .3, .27, -.05], [-2.26, .42, .37, -.07], [-1.6, .46, .43, -.09], [-.98, .44, .47, -.07], [-.5, .42, .75, .19], [.75, .4, .74, .2], [1.5, .32, .5, .16], [2.8, .18, .31, .16], [4.15, .04, .16, .17]], (g, row) => {
    const box = (x0, x1, z0, z1, color) => { g.fillStyle = color; for (const [a, b] of [[x0, x1], [512 - x1, 512 - x0]]) g.fillRect(a, row(z1), b - a, row(z0) - row(z1)); };
    g.fillStyle = GOLD; g.fillRect(0, 0, 512, 1024);
    box(0, 100, -2.4, 4.2, WHITE); box(100, 107, -2.4, 4.2, DARK); // white belly under a dark stripe
    box(158, 256, -.93, -.55, '#26323a'); box(146, 206, -.47, .3, '#26323a'); box(150, 206, .38, 1.15, '#26323a'); // windshield and side windows
  });
  propeller(plane, -.05, -2.36, .95);
  tailplane(plane, [[0, 3.3], [.7, 3.42], [1.35, 3.62], [1.52, 3.8], [1.5, 4.08], [1.3, 4.18], [.2, 4.16], [0, 4.05]], .17, GOLD);
  plate(plane, [[3, .3], [3.45, .75], [3.72, 1.12], [3.95, 1.24], [4.25, 1.2], [4.45, .85], [4.48, .3], [4.35, .02], [4.1, .02]], 0, GOLD);
  for (const side of [-1, 1]) {
    rod(plane, [side * .3, -.48, -.95], [side * .95, -1.05, -1.05], .035, GOLD); wheel(plane, side * .98, -1.12, -1.05, GOLD);
    rod(plane, [0, .95, 3.85], [side * 1, .18, 3.8], .008, STEEL);
  }
  rod(plane, [0, 0, 4], [0, -.3, 4.4], .02, DARK);
  return { group, ailerons };
}
