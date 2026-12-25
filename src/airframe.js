// Parts shared by the airplanes with a paint scheme: wings, bodies, tails, struts and wheels.
// Metres: x right, y up, nose toward -z.
import * as THREE from 'three';

export const WHITE = '#f6f4ee', STEEL = '#aeb6ba', DARK = '#1d2226';
export const material = (map, color = '#ffffff') => new THREE.MeshPhongMaterial({ map, color, specular: '#4a463a', shininess: 34, side: THREE.DoubleSide });
export function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}

/** Paint for a surface seen from above, in this color. White rays fan out from the middle of the back edge. */
export function rays({ half, le, chord, sweep }, color, back = .22, edges = [0, 7, 12.5, 18.5, 27, 41, 62, 90]) {
  const depth = chord + sweep;
  return canvas(2048, 512, g => {
    g.fillStyle = color; g.fillRect(0, 0, 2048, 512);
    g.setTransform(1024 / half, 0, 0, 512 / depth, 1024, -le * 512 / depth);
    const from = le + chord + back, far = 6 * half;
    for (const side of [-1, 1]) for (let i = 0; i < edges.length - 1; i += 2) {
      const at = d => { const a = d * Math.PI / 180, x = far * Math.cos(a); return [side * x, from - far * Math.sin(a) + sweep * x / half]; };
      g.beginPath(); g.moveTo(0, from); g.lineTo(...at(edges[i])); g.lineTo(...at(edges[i + 1])); g.closePath();
      g.fillStyle = WHITE; g.fill(); g.strokeStyle = '#2a1a12'; g.lineWidth = .008; g.stroke();
    }
    g.beginPath(); g.moveTo(-half, le + sweep); g.lineTo(0, le); g.lineTo(half, le + sweep); g.strokeStyle = color; g.lineWidth = .09; g.stroke(); // plain front edge
  });
}
/** Underneath: plain with two white bands a side, so the judges can tell which way up it is. */
const bands = color => canvas(1024, 8, g => { g.fillStyle = color; g.fillRect(0, 0, 1024, 8); g.fillStyle = WHITE; for (const s of [-1, 1]) for (const [a, b] of [[.4, .54], [.68, .82]]) g.fillRect(512 + 512 * (s > 0 ? a : -b), 0, 512 * (b - a), 8); });

const thick = u => .55 * (.2969 * Math.sqrt(u) - .126 * u - .3516 * u * u + .2843 * u ** 3 - .1036 * u ** 4);
/** Where a wing is at x: its front edge, chord and height. w.rake: the tip sweeps back by this much of the chord, its back edge straight. Otherwise both corners are round. */
export function station(w, x) {
  const f = x / w.half, d = Math.min(1, (w.half - x) / w.round), e = Math.sqrt(1 - (1 - d) ** 2), front = w.le + w.sweep * f + (1 - e) * (w.rake ?? .45) * w.chord;
  return { front, c: w.chord * (w.rake ? 1 - w.rake * (1 - e) : .15 + .85 * e), y: w.y + w.rise * f };
}
/** A wing in two halves with ailerons. w.over and w.under: its own paint above and below, canvases laid out like rays(), in place of the rays and bands. */
export function wing(w, color, group, ailerons) {
  const paint = [material(w.over ?? rays(w, color)), material(w.under ?? bands(color), new THREE.Color(1.5, 1.5, 1.5))], depth = w.chord + w.sweep, span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
  const part = (side, xs, u0, u1) => {
    const out = new THREE.Group(), n = 10;
    for (const up of [1, -1]) {
      const pos = [], uv = [], index = [];
      xs.forEach((x, i) => { const { front, c, y } = station(w, x); for (let j = 0; j <= n; j++) {
        const u = u0 + (u1 - u0) * (j / n) ** (u0 ? 1 : 1.7), z = front + u * c; pos.push(side * x, y + up * thick(u) * c, z); uv.push(.5 + side * x / w.half / 2, 1 - (z - w.le) / depth);
        if (i && j) { const k = i * (n + 1) + j; index.push(k, k - 1, k - n - 2, k, k - n - 2, k - n - 1); }
      } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals();
      out.add(new THREE.Mesh(g, paint[up > 0 ? 0 : 1]));
    }
    return out;
  };
  const [a, b] = w.flap, tip = Array.from({ length: 13 }, (_, i) => w.half - (w.half - b) * (1 - i / 12) ** 2);
  for (const side of [-1, 1]) {
    group.add(part(side, span(w.root, a, 4), 0, 1), part(side, span(a, b, 6), 0, .75), part(side, tip, 0, 1));
    const at = x => { const s = station(w, x); return new THREE.Vector3(side * x, s.y, s.front + .75 * s.c); }, p = at(a), hinge = new THREE.Group(), flap = part(side, span(a, b, 6), .75, 1);
    hinge.position.copy(p); flap.position.copy(p).negate(); hinge.add(flap); group.add(hinge);
    ailerons.push({ hinge, side, axis: at(b).sub(p).normalize().multiplyScalar(side) });
  }
}
export function rod(group, a, b, r, color) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, from.distanceTo(to), 8), new THREE.MeshLambertMaterial({ color }));
  m.position.copy(from).add(to).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize()); group.add(m);
}
/** A flat plate through these corners, a little thick. */
export function plate(group, points, x, color) { // points [z, y], standing up along the airplane
  const s = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y))), g = new THREE.ExtrudeGeometry(s, { depth: .03, bevelEnabled: false }).rotateY(-Math.PI / 2);
  const m = new THREE.Mesh(g, material(null, color)); m.position.x = x + .015; group.add(m); return m;
}

/** A body lofted through ovals [z, half width, half height, middle], painted by draw(g, row): row(z) is
 *  the picture row for a place along it. Across the picture: 0 bottom, 128 right side, 256 top, 384 left side. */
export function body(group, rings, draw) {
  const pos = [], uv = [], index = [], n = 32, z0 = rings[0][0], long = rings.at(-1)[0] - z0;
  rings.forEach(([z, rx, ry, y], i) => { for (let j = 0; j <= n; j++) {
    const a = j / n * 2 * Math.PI - Math.PI / 2; pos.push(rx * Math.cos(a), y + ry * Math.sin(a), z); uv.push(j / n, (z - z0) / long);
    if (i && j) { const k = i * (n + 1) + j; index.push(k, k - 1, k - n - 2, k, k - n - 2, k - n - 1); }
  } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals();
  group.add(new THREE.Mesh(g, material(canvas(1024, 2048, c => { c.scale(2, 2); draw(c, z => 1024 * (1 - (z - z0) / long)); }))));
  const [z, r, , y] = rings[0], face = new THREE.Mesh(new THREE.CircleGeometry(r, 24), material(null, DARK)); face.rotation.y = Math.PI; face.position.set(0, y, z - .002); group.add(face);
}
/** The level tail. points: [x, z] round the right half, front to back. map(half) and under(half): its own paint above and below, in place of the rays. */
export function tailplane(group, points, y, color, map = null, under = map) {
  const half = Math.max(...points.map(p => p[0])), zs = points.map(p => p[1]), le = Math.min(...zs), chord = Math.max(...zs) - le;
  const top = new THREE.ShapeGeometry(new THREE.Shape([...points, ...points.slice(1, -1).reverse().map(([x, z]) => [-x, z])].map(p => new THREE.Vector2(...p)))), p = top.attributes.position, t = top.attributes.uv;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getY(i); t.setXY(i, .5 + x / half / 2, 1 - (z - le) / chord); p.setXYZ(i, x, y, z); }
  top.computeVertexNormals();
  group.add(new THREE.Mesh(top, material(map ? map(half) : rays({ half, le, chord, sweep: 0 }, color, .1, [0, 15, 32, 50, 68, 80, 90]))), new THREE.Mesh(top.clone().translate(0, -.03, 0), under ? material(under(half)) : material(null, color)));
}
export function wheel(group, x, y, z, color, pants = 1) {
  const w = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .1, 16).rotateZ(Math.PI / 2), material(null, DARK)); w.position.set(x, y, z); group.add(w);
  const pant = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), material(null, color)); pant.position.set(x, y + .06, z + .07); pant.scale.set(.09 * pants, .15, .36 * pants); group.add(pant);
}
/** The spring under the tail, from a to b, with a small wheel at its end. */
export function stinger(group, a, b, r) {
  rod(group, a, b, r, DARK);
  const w = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .03, 14).rotateZ(Math.PI / 2), material(null, DARK)); w.position.set(b[0], b[1] - .03, b[2]); group.add(w);
}
export function propeller(group, y, z, r) {
  const cone = new THREE.Mesh(new THREE.ConeGeometry(.16, .36, 20).rotateX(-Math.PI / 2), material(null, STEEL)); cone.position.set(0, y, z - .17); group.add(cone);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshBasicMaterial({ color: '#20262a', transparent: true, opacity: .18, side: THREE.DoubleSide, depthWrite: false })); disc.position.set(0, y, z - .15); group.add(disc);
}
