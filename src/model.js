// The airplane from outside, for the judges' view. Metres: x right, y up, nose toward -z.
// Yellow on top and dark stripes below, so a judge can tell which side is showing.
import * as THREE from 'three';

const TOP = '#f7cf0a', DARK = '#1d2226', WHITE = '#f4f4ee', RED = '#d8231c';
// wings: [height, leading edge, root chord, tip chord, half span, sweep]. rings: [z, half width, half height, middle].
// The monoplane is an Extra 330SC, measured from a three-view.
const SHAPES = {
  mono: { wings: [[-.246, -1.16, 1.807, .82, 3.75, .23]], spinner: -2.85, canopy: [.42, .6, .3, .27, .6],
    rings: [[-2.3, .47, .24, -.02], [-2.1, .54, .34, -.05], [-1.3, .54, .43, -.11], [.07, .38, .43, -.02], [1.17, .3, .44, .12], [2.6, .12, .29, .13], [3.45, .04, .16, .1]],
    tail: [[0, 2.65], [1.32, 2.77], [1.32, 3.43], [0, 3.56]], tailY: .27, fin: [[.4, 2.7], [1.32, 3.04], [1.32, 3.6], [-.05, 4]], wheel: [.79, -1.1, -1.15] },
  biplane: { wings: [[.95, -1.35, 1.05, .95, 2.7], [-.4, -.75, 1.05, .95, 2.6]], body: .52, struts: [[2, -.4, .95, -.6], [.35, .3, .95, -.8]], gear: true },
  highwing: { wings: [[.72, -1.2, 1.6, 1.6, 4.85]], body: .55, struts: [[2.6, -.35, .72, -.7, .5]], gear: true },
};
const KIND = { pitts: 'biplane', decathlon: 'highwing' };

function mesh(points, color) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3)); g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color, specular: '#4a463a', shininess: 30, side: THREE.DoubleSide }));
}
const quad = (a, b, c, d) => [a, b, c, a, c, d];

/** A flat panel with four corners [x, z], different above and below. */
function panel(corners, y, thick, above, below) {
  const g = new THREE.Group(), up = corners.map(([x, z]) => [x, y + thick / 2, z]), down = corners.map(([x, z]) => [x, y - thick / 2, z]);
  g.add(mesh(quad(...up), above), mesh(quad(...down), below));
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.add(mesh(quad(up[i], up[j], down[j], down[i]), above)); }
  return g;
}
function rod(a, b, r, color) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, from.distanceTo(to), 6), new THREE.MeshLambertMaterial({ color }));
  m.position.copy(from).add(to).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize()); return m;
}

export function buildModel(plane) {
  const kind = KIND[plane] || 'mono', shape = SHAPES[kind], group = new THREE.Group(), ailerons = [];
  // Body: ovals from the nose to the tail.
  const w = shape.body, tip = shape.spinner || -2.95, rings = shape.rings || [[-2.75, .16, .16, 0], [-2.6, .4, .4, 0], [-1.6, w, .5, 0], [0, w, .6, .05], [1.4, .36, .42, .06], [3.6, .07, .16, .1]];
  const point = ([z, rx, ry, y], i) => { const a = i * Math.PI / 8; return [rx * Math.cos(a), y + ry * Math.sin(a), z]; }, skin = [], nose = [];
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < 16; j++) skin.push(...quad(point(rings[i], j), point(rings[i], j + 1), point(rings[i + 1], j + 1), point(rings[i + 1], j)));
  for (let j = 0; j < 16; j++) nose.push([0, 0, tip], point([rings[0][0], .2, .2, 0], j), point([rings[0][0], .2, .2, 0], j + 1)), skin.push([0, 0, rings[0][0]], point(rings[0], j), point(rings[0], j + 1));
  group.add(mesh(skin, TOP), mesh(nose, RED));
  const glass = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshLambertMaterial({ color: '#26323a' })); const [gy, gz, ...size] = shape.canopy || [.5, kind === 'highwing' ? -.6 : .35, .36, .42, .95];
  glass.position.set(0, gy, gz); glass.scale.set(...size); group.add(glass);
  for (const [y, le, root, tip, span, sweep = (root - tip) * .4] of shape.wings) for (const side of [-1, 1]) {
    // Ailerons take the outer trailing edge.
    const front = f => le + sweep * f, chord = f => root + (tip - root) * f, x = f => side * span * f;
    const strip = (f0, f1, u0, u1, above, below) => panel([[x(f0), front(f0) + u0 * chord(f0)], [x(f1), front(f1) + u0 * chord(f1)], [x(f1), front(f1) + u1 * chord(f1)], [x(f0), front(f0) + u1 * chord(f0)]], y, .1, above, below);
    [[0, .3], [.3, .5], [.5, .7], [.7, .88], [.88, 1]].forEach(([a, b], i) => group.add(strip(a, b, 0, a < .3 ? 1 : .74, i === 3 ? DARK : TOP, i % 2 ? WHITE : DARK)));
    const hinge = new THREE.Group(), z = front(.3) + .75 * chord(.3), flap = strip(.3, .98, .75, 1, TOP, WHITE);
    const axis = new THREE.Vector3(x(.98) - x(.3), 0, front(.98) + .75 * chord(.98) - z).normalize().multiplyScalar(side);
    hinge.position.set(x(.3), y, z); flap.position.set(-x(.3), -y, -z); hinge.add(flap); group.add(hinge); ailerons.push({ hinge, axis, side });
  }
  for (const side of [-1, 1]) {
    group.add(panel((shape.tail || [[0, 2.75], [1.45, 3.05], [1.45, 3.7], [0, 3.8]]).map(([x, z]) => [side * x, z]), shape.tailY || .15, .06, TOP, DARK));
    for (const [sx, y0, y1, z, foot = sx] of shape.struts || []) group.add(rod([side * foot, y0, z], [side * sx, y1, z], .04, DARK));
    if (shape.gear) group.add(rod([side * .3, -.4, -1.5], [side * .85, -1.15, -1.5], .05, DARK));
    else group.add(rod([side * .3, -.45, -1.05], [side * .77, -1, -1.15], .05, TOP));
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .14, 14), new THREE.MeshLambertMaterial({ color: DARK })); wheel.rotation.z = Math.PI / 2; const [wx, wy, wz] = shape.wheel || [.85, -1.15, -1.5]; wheel.position.set(side * wx, wy, wz); group.add(wheel);
  }
  group.add(mesh(quad(...(shape.fin || [[.2, 2.7], [1.45, 3.25], [1.4, 3.9], [-.05, 3.85]]).map(([y, z]) => [0, y, z])), DARK));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.25, 32), new THREE.MeshBasicMaterial({ color: '#20262a', transparent: true, opacity: .18, side: THREE.DoubleSide, depthWrite: false })); disc.position.z = (rings[0][0] + tip) / 2; group.add(disc);
  return { group, ailerons };
}
