// The airplane from outside, for the judges' view. Metres: x right, y up, nose toward -z.
// Striped underneath, so a judge can tell which side is showing.
import * as THREE from 'three';
import { body, DARK, plate, rod, stinger, STEEL, wheel, WHITE } from './airframe.js';
import { decathlonModel } from './decathlon.js';
import { monoplane } from './monoplanes.js';
import { pittsModel } from './pitts.js';
import { wolfModel } from './wolf.js';

function mesh(points, color) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3)); g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color, specular: '#4a463a', shininess: 30, side: THREE.DoubleSide }));
}
const quad = (a, b, c, d) => [a, b, c, a, c, d];

/** A flat panel through these corners [x, z], different above and below. */
function panel(corners, y, thick, above, below) {
  const g = new THREE.Group(), up = corners.map(([x, z]) => [x, y + thick / 2, z]), down = corners.map(([x, z]) => [x, y - thick / 2, z]), fan = p => p.slice(2).flatMap((c, i) => [p[0], p[i + 1], c]);
  g.add(mesh(fan(up), above), mesh(fan(down), below));
  corners.forEach((_, i) => { const j = (i + 1) % corners.length; g.add(mesh(quad(up[i], up[j], down[j], down[i]), above)); });
  return g;
}

/** Every other square of a grid on a wing, as triangles. on(metres out, part of the chord) gives a point. */
export function checks(on, [s0, s1], [u0, u1], cols, rows) {
  const p = [], s = i => s0 + (s1 - s0) * i / cols, u = k => u0 + (u1 - u0) * k / rows;
  for (let i = 0; i < cols; i++) for (let k = i % 2; k < rows; k += 2) p.push(...quad(on(s(i), u(k)), on(s(i + 1), u(k)), on(s(i + 1), u(k + 1)), on(s(i), u(k + 1))));
  return p;
}

/** A color for one side of the airplane, where a paint has two. */
export const sideColor = (color, side) => (Array.isArray(color) ? color[side > 0 ? 0 : 1] : color);
/** A four-cornered shape on a wing, as triangles that follow its curve. on as in checks(). */
export function flash(on, [a, b, c, d], n = 8) {
  const at = (k, l, r) => on(l[0] + (r[0] - l[0]) * k / n, l[1] + (r[1] - l[1]) * k / n), p = [];
  for (let k = 0; k < n; k++) p.push(...quad(at(k, a, d), at(k, b, c), at(k + 1, b, c), at(k + 1, a, d)));
  return p;
}

export function buildModel(plane) {
  if (plane === 'pitts') return pittsModel(); if (plane === 'wolf') return wolfModel(); if (plane === 'decathlon') return decathlonModel();
  const { rings: hull, spinner, wing: w, canopy, tail, tailY, fin, rudder, round, wheels, legs, spring, cheeks, paint: c } = monoplane(plane), group = new THREE.Group(), ailerons = [], hub = hull[0][3];
  const rings = round ? hull : [[hull[0][0] - .07, .2, .19, hub], ...hull], front = rings[0][0]; // a flat engine's cowling closes in round the spinner
  const draw = (g, row) => {
    const band = (color, from, to) => { g.fillStyle = color; g.fillRect(from, 0, to - from, 1024); g.fillRect(512 - to, 0, to - from, 1024); };
    band(c.main, 0, 256); if (c.belly) band(c.belly, 0, c.trim[0][1]); for (const t of c.trim ?? []) band(...t);
    if (c.checks) { const [[z0, z1], [x0, x1], light, dark] = c.checks, n = 7, m = 6; for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) for (const at of [x => x, x => 512 - x]) {
      const a = at(x0 + (x1 - x0) * k / m), b = at(x0 + (x1 - x0) * (k + 1) / m), top = row(z0 + (z1 - z0) * (i + 1) / n); g.fillStyle = (i + k) % 2 ? dark : light; g.fillRect(Math.min(a, b), top, Math.abs(b - a), row(z0 + (z1 - z0) * i / n) - top); } }
    for (const shape of c.bolts?.slice(1) ?? []) for (const at of [x => x, x => 512 - x]) { g.fillStyle = c.bolts[0]; g.beginPath(); for (const [z, x] of shape) g.lineTo(at(x), row(z)); g.fill(); }
    for (const [color, ...shape] of c.flashes ?? []) for (const side of [1, -1]) { g.fillStyle = sideColor(color, side); g.beginPath(); for (const [z, x] of shape) g.lineTo(side > 0 ? x : 512 - x, row(z)); g.fill(); }
    if (c.text) for (const side of [1, -1]) { // reads left to right from either side
      const [words, z0, z1, x, color] = c.text; g.save(); g.translate(side > 0 ? x : 512 - x, row((z0 + z1) / 2)); g.rotate(side * Math.PI / 2);
      g.font = 'italic 900 26px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(words, 0, 0, Math.abs(row(z0) - row(z1))); g.restore();
    }
    if (c.aft) { g.fillStyle = c.aft[1]; g.fillRect(0, 0, 512, row(c.aft[0])); }
  };
  body(group, rings, draw);
  if (cheeks) {
    body(group, cheeks, draw);
    const ball = (color, at, size) => { const o = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshPhongMaterial({ color, specular: '#4a463a' })); o.position.set(...at); o.scale.set(...size); group.add(o); };
    for (const s of [-1, 1]) ball(DARK, [s * .31, 0, cheeks[1][0] + .02], [.085, .034, .05]); // inlets
    ball(c.main, [0, -.36, -2.08], [.15, .15, .2]); ball(DARK, [0, -.36, -2.25], [.07, .07, .045]); ball(DARK, [0, -.6, -1.98], [.12, .05, .1]); // the chin's intake, and its outlet
  }
  const cone = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), new THREE.MeshPhongMaterial({ color: c.spinner, specular: '#4a463a' })); cone.position.set(0, hub, front); cone.scale.set(.2, .2, front - spinner); group.add(cone);
  if (round) { // the open front of the cowling: a metal lip, and nine cylinders round the hub
    for (let i = 0; i < 9; i++) { const a = i * 2 * Math.PI / 9 + Math.PI / 2, at = r => [r * Math.cos(a), hub + r * Math.sin(a), front - .02]; rod(group, at(.16), at(.36), .04, '#7d868a'); }
    const lip = new THREE.Mesh(new THREE.TorusGeometry(rings[0][1], .03, 10, 40), new THREE.MeshPhongMaterial({ color: c.lip })); lip.position.set(0, hub, front); group.add(lip);
    for (const s of [-1, 1]) rod(group, [s * .2, -.42, -1.65], [s * .27, -.62, -1.4], .05, STEEL); // exhausts
  }
  const [gy, gz, ...size] = canopy, glass = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), new THREE.MeshPhongMaterial({ color: '#26323a', specular: '#ffffff', shininess: 80 })); glass.position.set(0, gy, gz); glass.scale.set(...size); group.add(glass);
  for (const side of [-1, 1]) {
    // Ailerons take the outer trailing edge.
    const skin = c.wing ?? c.main;
    const front = f => w.le + w.sweep * f, chord = f => w.root + (w.tip - w.root) * f, x = f => side * w.half * f;
    const strip = (f0, f1, u0, u1, above, below) => panel([[x(f0), front(f0) + u0 * chord(f0)], [x(f1), front(f1) + u0 * chord(f1)], [x(f1), front(f1) + u1 * chord(f1)], [x(f0), front(f0) + u1 * chord(f0)]], w.y, .1, above, below);
    // Bars are all .14 of the wing wide, from the body out: black, white, black, white, black, white. The cut at .94 is for the tip on top.
    const own = Array.isArray(c.bars), cuts = own ? c.bars : c.bars ? [0, .3, .44, .58, .72, .86, .94, 1] : [0, .3, .5, .7, .88, 1], last = cuts.length - 2, pale = i => own ? i % 2 === 0 : i % 2 || i === 6;
    cuts.slice(1).map((b, i) => [cuts[i], b]).forEach(([a, b], i) => {
      const back = b <= .3 ? 1 : c.bars ? .75 : .74, across = c.chord ?? [[0, 1, i === last && c.tip || i === 3 && c.stripe || skin]];
      for (const [u0, u1, color] of across) if (u0 < back) group.add(strip(a, b, u0, Math.min(u1, back), color, pale(i) ? WHITE : c.under));
      if (a < .3 && b > .3) group.add(strip(a, .3, back, 1, skin, pale(i) ? WHITE : c.under)); // up to where the aileron starts
    });
    const hinge = new THREE.Group(), z = front(.3) + .75 * chord(.3), flap = new THREE.Group(), top = c.chord?.at(-1)[2] ?? skin;
    if (c.bars) for (let i = 1; i <= last; i++) { if (cuts[i + 1] > .3) flap.add(strip(Math.max(.3, cuts[i]), Math.min(.98, cuts[i + 1]), .75, 1, top, pale(i) ? WHITE : c.under)); } else flap.add(strip(.3, .98, .75, 1, top, WHITE));
    const axis = new THREE.Vector3(x(.98) - x(.3), 0, front(.98) + .75 * chord(.98) - z).normalize().multiplyScalar(side);
    hinge.position.set(x(.3), w.y, z); flap.position.set(-x(.3), -w.y, -z); hinge.add(flap); group.add(hinge); ailerons.push({ hinge, axis, side });
    for (let i = 1; i < (c.root?.length ?? 0); i++) { // the jagged root, just above the wing
      const [[u0, s0], [u1, s1]] = [c.root[i - 1], c.root[i]], at = (u, s) => [side * s, w.y + .054, front(s / w.half) + u * chord(s / w.half)]; if (u1 > u0) group.add(mesh(quad(at(u0, .2), at(u0, s0), at(u1, s1), at(u1, .2)), c.rootColor ?? c.tip));
      if (u1 > u0 && c.rootColor) group.add(mesh(quad(at(u0, s0), at(u0, s0 + .035), at(u1, s1 + .035), at(u1, s1)), DARK));
    }
    for (const [color, ...shape] of c.wingFlashes ?? []) group.add(mesh(flash((s, u) => [side * s, w.y + .054, front(s / w.half) + u * chord(s / w.half)], shape), sideColor(color, side)));
    for (const [color, ...shape] of c.tailFlashes ?? []) { const [[, z0], [half, z1], [, z2], [, z3]] = tail; group.add(mesh(flash((s, u) => { const f = s / half, le = z0 + (z1 - z0) * f; return [side * s, tailY + .034, le + u * (z3 + (z2 - z3) * f - le)]; }, shape), sideColor(color, side))); }
    if (c.tips) for (const [to, u0, u1, out] of [[group, 0, .75, w.half], [flap, .75, 1, w.half * .98]]) to.add(mesh(flash((s, u) => [side * s, w.y + .054, front(s / w.half) + u * chord(s / w.half)], [[c.tips[1], u0], [out, u0], [out, u1], [c.tips[1], u1]]), sideColor(c.tips[0], side)));
    if (c.topChecks) { // see-through gray over the white, in one mesh, then the tail to match
      const [u0, u1, rows, cols, color] = c.topChecks, gray = new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: .4, depthWrite: false }), on = (s, u) => [side * s, w.y + .053, front(s / w.half) + u * chord(s / w.half)];
      group.add(new THREE.Mesh(mesh(checks(on, [.97, w.half - .04], [u0, u1], cols, rows), DARK).geometry, gray));
      const [[, z0], [half, z1], [, z2], [, z3]] = tail, at = (s, u) => { const f = s / half, le = z0 + (z1 - z0) * f, te = z3 + (z2 - z3) * f; return [side * s, tailY + .034, le + u * (te - le)]; }, up = ([x, y, z]) => [x, y + .003, z];
      for (const [a, b, m] of [[.55, .58, DARK], [.58, 1, WHITE]]) group.add(mesh(quad(at(.08, a), at(half, a), at(half, b), at(.08, b)), m));
      group.add(new THREE.Mesh(mesh(checks((s, u) => up(at(s, u)), [.1, half - .02], [.62, .96], 10, 3), DARK).geometry, gray));
    }
    if (c.lead) { // a colored leading edge and a thin line, just under the wing and the tail, and one bar on the tail
      const [color, u1, u2, line] = c.lead, wing = (a, b, m) => group.add(mesh(quad(...[[.06, a], [1, a], [1, b], [.06, b]].map(([f, u]) => [x(f), w.y - .054, front(f) + u * chord(f)])), m)); wing(0, u1, color); wing(u1, u2, line);
      const [[, z0], [half, z1], [, z2], [, z3]] = tail, stab = (f0, f1, a, b, m) => group.add(mesh(quad(...[[f0, a], [f1, a], [f1, b], [f0, b]].map(([f, u]) => { const le = z0 + (z1 - z0) * f, te = z3 + (z2 - z3) * f; return [side * half * f, tailY - .034, le + u * (te - le)]; })), m)); stab(0, 1, 0, .42, color); stab(0, 1, .42, .46, line); stab(.42, .74, .46, 1, c.under);
    }
    if (c.tip) { const half = tail[1][0], x = half * .87, z = i => tail[i ? 3 : 0][1] + (tail[i ? 2 : 1][1] - tail[i ? 3 : 0][1]) * .87; group.add(mesh(quad([side * x, tailY + .034, z(0)], [side * half, tailY + .034, tail[1][1]], [side * half, tailY + .034, tail[2][1]], [side * x, tailY + .034, z(1)]), c.tip)); }
    group.add(panel(tail.map(([x, z]) => [side * x, z]), tailY, .06, c.tailTop ?? c.main, c.tailUnder));
    if (wheels) { // a sprung arch, and no fairings
      const [wx, wy, wz] = wheels, arch = [[.22, -.45, -.89], [.6, -.72, -.94], [.88, -1.05, -1.01], [wx - .06, wy, wz]]; for (let i = 0; i < 3; i++) rod(group, arch[i].map((v, k) => k ? v : side * v), arch[i + 1].map((v, k) => k ? v : side * v), .035, c.gear);
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(.19, .19, .12, 18).rotateZ(Math.PI / 2), new THREE.MeshLambertMaterial({ color: DARK })); tire.position.set(side * wx, wy, wz); group.add(tire);
    } else { const [lx, ly, lz] = legs ?? [.79, -1.08, -1.15]; rod(group, [side * .3, -.45, -1.05], [side * (lx - .02), ly + .08, lz], .05, c.gear); wheel(group, side * lx, ly, lz, c.gear, legs ? 1.25 : 1); }
  }
  plate(group, fin, 0, c.fin);
  for (const [y0, y1, color] of c.bands ?? []) { // straight across the fin, from edge to edge
    const ends = y => { const zs = fin.flatMap(([z, h], i) => { const [z2, h2] = fin[(i + 1) % fin.length]; return h !== h2 && (y - h) * (y - h2) <= 0 ? [z + (z2 - z) * (y - h) / (h2 - h)] : []; }); return [Math.min(...zs), Math.max(...zs)]; };
    const [a, b] = ends(y0), [d, e] = ends(y1); for (const s of [-.02, .02]) group.add(mesh(quad([s, y0, a], [s, y0, b], [s, y1, e], [s, y1, d]), sideColor(color, s)));
  }
  if (rudder) { // black and yellow checks behind the hinge
    const edge = (y, i) => { const [a, b] = i ? [fin[2], fin[3]] : [[rudder, 0], [rudder, 1]]; return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); };
    for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) for (const s of [-1, 1]) {
      const y = k => -.03 + (fin[2][1] + .01) * k / 8, at = (k, m) => [s * .02, y(k), edge(y(k), 0) + (edge(y(k), 1) - edge(y(k), 0)) * m / 3];
      group.add(mesh(quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)), (i + j) % 2 ? '#f5d21b' : DARK));
    }
  }
  stinger(group, [0, -.05, 3.3], spring ?? [0, -.3, 3.85], .018);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.25, 32), new THREE.MeshBasicMaterial({ color: '#20262a', transparent: true, opacity: .18, side: THREE.DoubleSide, depthWrite: false })); disc.position.set(0, hub, front - .15); group.add(disc);
  return { group, ailerons };
}
