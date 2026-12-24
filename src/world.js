// Everything seen from the cockpit: sky, ground, sun glare, and the airplane around you.
// World: x right, y up, the flight line runs toward -z. The camera stays at the middle and the
// ground slides past, repeating every 16 miles, so long flights stay precise.
import * as THREE from 'three';

THREE.ColorManagement.enabled = false; // colours are picked by eye, as shown
const MILE = 1609.344, WRAP = 16 * MILE, DEG = Math.PI / 180;
export const TURN = { left: 67, forward: 0, right: -67 }; // degrees to the left: how far a pilot's head turns
const INSET_FOV = 66;
const HAZE = new THREE.Color('#bcd2e3');

const NOISE = `
float hash(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }`;

const GROUND_V = `
uniform vec2 uAt; uniform float uHills,uRough; varying vec3 vP; varying vec2 vG;
#define W ${(2 * Math.PI / WRAP).toFixed(10)}
float height(vec2 g){ vec2 a=g*W;
  float big=.45*sin(3.*a.x+1.3+1.1*sin(2.*a.y))+.35*sin(4.*a.y+2.1+sin(3.*a.x))+.2*sin(5.*a.x+6.*a.y);
  float mid=.5*sin(11.*a.x+9.*a.y+.7)+.3*sin(17.*a.y-7.*a.x)+.2*sin(23.*a.x+4.*a.y+2.);
  return uHills*pow(.5+.5*big,2.2)*(1.+.25*mid)+uRough*(.5+.5*mid); }
void main(){ vec2 r=position.xz; vG=r+uAt; vP=vec3(r.x,height(vG),r.y); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const GROUND_F = `
uniform vec3 uSun,uHaze; uniform float uSections,uAxes,uAlt; varying vec3 vP; varying vec2 vG; ${NOISE}
// A line every whole number of c, half-width w (same units), never thinner than about a pixel.
float line(float c,float w){ float f=fwidth(c),d=abs(fract(c-.5)-.5); return (1.-smoothstep(w,w+f*1.3,d))*(1.-smoothstep(.05,.3,f)); }
float at0(float c,float w){ float f=fwidth(c); return 1.-smoothstep(w,w+f*1.5,abs(c)); }
void main(){
  vec3 n=normalize(cross(dFdx(vP),dFdy(vP))); if(n.y<0.) n=-n;
  vec2 q=vG/${(MILE / 2).toFixed(3)}; vec2 id=mod(floor(q),32.); float h=hash(id),far=length(fwidth(q));
  vec3 field=mix(vec3(.33,.47,.22),vec3(.50,.55,.29),smoothstep(.15,.85,h)); if(h>.84) field=vec3(.62,.55,.36);
  field=mix(field,vec3(.42,.51,.26),smoothstep(.3,1.2,far));
  field*=.94+.12*vnoise(vG/60.)*(1.-smoothstep(.02,.2,far));
  vec3 c=field*(.55+.6*max(0.,dot(n,uSun)));
  c=mix(c,c*.72+vec3(.05),clamp(line(q.x,.003)+line(q.y,.003),0.,1.)*.45*uSections);
  c=mix(c,vec3(.90,.88,.80),clamp(line(q.x*.5,.0045)+line(q.y*.5,.0045),0.,1.)*uSections);
  float wrap=${WRAP.toFixed(3)}; vec2 g=mod(vG+wrap*.5,wrap)-wrap*.5;
  // The aerobatic box, 1000 m square, with its two axes.
  if(uAxes>.5){
    float box=max(abs(g.x),abs(g.y)); c=mix(c,vec3(1.),at0(box-500.,7.));
    c=mix(c,vec3(.16,.47,.92),at0(g.y,11.)); c=mix(c,vec3(1.,.38,.12),at0(g.x,11.)); }
  float d=length(vP-vec3(0.,uAlt,0.)); c=mix(uHaze,c,exp(-d/38000.));
  gl_FragColor=vec4(c,1.); }`;
const SKY_V = `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }`;
const SKY_F = `
uniform vec3 uHaze; uniform float uLines,uClouds; varying vec3 vD; ${NOISE}
float ln(float v,float px){ return 1.-smoothstep(px*.5,px*.5+1.,abs(v)/max(fwidth(v),1e-6)); }
void main(){ vec3 d=normalize(vD); float y=max(d.y,0.);
  vec3 c=mix(uHaze,vec3(.36,.58,.84),smoothstep(0.,.28,y)); c=mix(c,vec3(.13,.30,.62),smoothstep(.2,1.,y));
  if(d.y>.01&&uClouds>0.){ vec2 p=d.xz/(d.y+.12)*vec2(1.1,1.6); float f=0.,a=.5; for(int i=0;i<5;i++){ f+=a*vnoise(p); p=p*2.07+7.3; a*=.5; }
    c=mix(c,vec3(.97),smoothstep(.72-.45*uClouds,1.05-.3*uClouds,f)*smoothstep(.01,.16,d.y)*.85); }
  if(uLines>.5){ float el=degrees(asin(clamp(d.y,-1.,1.)));
    c=mix(c,vec3(1.),.5*max(max(ln(el-45.,1.2),ln(el+45.,1.2)),max(ln(d.x-d.z,1.),ln(d.x+d.z,1.))*.6));
    c=mix(c,vec3(.10,.38,.85),ln(d.z,2.)*.85); c=mix(c,vec3(1.,.38,.12),ln(d.x,2.)*.9); c=mix(c,vec3(1.),ln(el,2.)*.9); }
  gl_FragColor=vec4(c,1.); }`;
const GLARE_F = `
uniform vec3 uSunCam; uniform vec2 uTan; uniform float uGlare; varying vec2 vN;
void main(){ vec3 r=normalize(vec3(vN*uTan,-1.)); float a=acos(clamp(dot(r,uSunCam),-1.,1.)),look=acos(clamp(-uSunCam.z,-1.,1.));
  float g=uGlare*(6.*exp(-a*26.)+1.5*exp(-a*5.)+.5*exp(-look*1.6)*step(.0,1.6-look));
  float disc=1.-smoothstep(.012,.018,a); gl_FragColor=vec4(1.,.965,.86,clamp(max(disc*.98*step(a,1.),1.-exp(-g)),0.,.985)); }`;

function skin(sections, stations, color, smooth = false, ends = true) { // joins matching outlines into a closed surface
  const pos = [], n = sections[0].length;
  for (let i = 0; i < stations.length - 1; i++) for (let j = 0; j < n; j++) {
    const k = (j + 1) % n, a = stations[i](sections[i][j]), b = stations[i](sections[i][k]), c = stations[i + 1](sections[i + 1][j]), d = stations[i + 1](sections[i + 1][k]);
    pos.push(...a, ...b, ...c, ...b, ...d, ...c);
  }
  if (ends) for (const i of [0, stations.length - 1]) for (let j = 1; j < n - 1; j++) pos.push(...stations[i](sections[i][0]), ...stations[i](sections[i][j]), ...stations[i](sections[i][j + 1]));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  if (smooth) { // share normals where corners meet, so curved metal has no facets
    const at = new Map(), n = g.attributes.normal, key = i => [0, 1, 2].map(k => pos[i * 3 + k].toFixed(4)).join();
    for (let i = 0; i < n.count; i++) { const k = key(i), v = at.get(k) || new THREE.Vector3(); at.set(k, v.add(new THREE.Vector3().fromBufferAttribute(n, i))); }
    for (let i = 0; i < n.count; i++) { const v = at.get(key(i)).clone().normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  }
  return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
}

/** The view out of an Extra 330SC. Metres; the origin is the wing's upper surface below your eye. */
function buildCockpit() {
  const group = new THREE.Group(), yellow = '#f7cf0a', dark = '#1d2226', ailerons = [];
  const thick = (u, t) => 5 * t * (.2969 * Math.sqrt(u) - .126 * u - .3516 * u * u + .2843 * u ** 3 - .1036 * u ** 4);
  const wing = s => { const f = s / 3.75, le = -2.05 + .33 * f, c = 1.76 - .9 * f, t = .15 - .03 * f; return { le, c, t, y: -.165 + .12 * f }; };
  const outline = (s, a, b) => { const w = wing(s), up = [], n = 9; for (let i = 0; i <= n; i++) { const u = a + (b - a) * (i / n) ** (a ? 1 : 1.7); up.push([w.le + u * w.c, thick(u, w.t) * w.c]); } return [...up, ...up.slice().reverse().map(([z, y]) => [z, -y])]; };
  for (const side of [-1, 1]) {
    const put = s => ([z, y]) => [side * s, wing(s).y + y, z];
    const part = (list, a, b, color) => skin(list.map(s => outline(s, a, b)), list.map(put), color);
    group.add(part([.3, 2.75], 0, .72, yellow), part([2.75, 3.3], 0, .72, dark), part([3.3, 3.75], 0, .72, yellow), part([.3, .5], .72, 1, yellow));
    const hinge = new THREE.Group(), z = wing(2).le + .72 * wing(2).c, y = wing(2).y; hinge.position.set(0, y, z);
    // The hinge line runs slightly forward toward the tip; turning about it keeps the aileron on the wing.
    const p = wing(.5), q = wing(3.72), axis = new THREE.Vector3(side * 3.22, q.y - p.y, (q.le + .72 * q.c) - (p.le + .72 * p.c)).normalize().multiplyScalar(side);
    for (const [a, b, color] of [[.5, 2.75, yellow], [2.75, 3.3, dark], [3.3, 3.72, yellow]]) { const m = part([a, b], .725, 1, color); m.position.set(0, -y, -z); hinge.add(m); }
    group.add(hinge); ailerons.push({ hinge, axis, side });
    // Wingtip sight: a rod along the flight path with a triangle on its tail, abeam your eye.
    const metal = new THREE.MeshLambertMaterial({ color: '#15181b' }), x = side * 3.79, y0 = wing(3.75).y + .01;
    const rod = (y1, z1, y2, z2, w = .007) => { const len = Math.hypot(y2 - y1, z2 - z1), m = new THREE.Mesh(new THREE.BoxGeometry(w, w, len), metal); m.position.set(x, y0 + (y1 + y2) / 2, (z1 + z2) / 2); m.rotation.x = -Math.atan2(y2 - y1, z2 - z1); group.add(m); };
    rod(0, -1.95, 0, .1, .016); rod(0, -.08, .36, -.08); rod(.36, -.08, 0, -.44); rod(0, -.08, .18, -.26);
  }
  // An Extra 330SC from the seat: no canopy frame in front, a wide cowling falling away behind the
  // dark hood of the instrument panel. Shaped by eye from cockpit photos.
  const front = new THREE.Group(); group.add(front);
  const LOW = .05, ring = ([, top, half]) => Array.from({ length: 33 }, (_, i) => { const a = Math.PI * i / 32, c = Math.cos(a); return [half * Math.sign(c) * Math.abs(c) ** .82, LOW + (top - LOW) * Math.sin(a) ** .82]; });
  const nose = [[-2.74, .4, .2], [-2.72, .49, .32], [-2.66, .56, .41], [-2.5, .6, .47], [-2.2, .628, .515], [-1.8, .65, .54], [-1.4, .668, .555], [-1.05, .682, .562], [-.62, .69, .565]];
  const flat = nose.map(([z]) => ([x, y]) => [x, y, z]);
  front.add(skin(nose.map(ring), flat, yellow, true, false));
  const rim = [-.62, .69, .565], edge = ring(rim), black = color => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
  // The hood: a dark lip that follows the cowling, then the cockpit sides running back past you.
  const lip = (grow, z) => edge.map(([x, y]) => new THREE.Vector3(x * grow, LOW + (y - LOW) * grow, z));
  const strip = (a, b, color) => { const p = []; for (let i = 0; i < a.length - 1; i++) p.push(...a[i], ...b[i], ...a[i + 1], ...a[i + 1], ...b[i], ...b[i + 1]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); front.add(new THREE.Mesh(g, black(color))); };
  strip(lip(1.006, -.68), lip(1.01, -.59), '#101314'); strip(lip(1.01, -.59), lip(.955, -.575), '#23292d'); strip(lip(.955, -.575), lip(.94, -.73), '#08090a');
  for (const side of [-1, 1]) {
    const run = [[-.6, .1], [-.35, .2], [0, .25], [.5, .28], [1.1, .34]], wall = (x, dy) => run.map(([z, y]) => new THREE.Vector3(side * x, y + dy, z));
    strip(wall(.575, 0), wall(.52, .012), '#23282b'); strip(wall(.52, .012), wall(.5, -.5), '#101314'); strip(wall(.575, 0), wall(.575, -.45), yellow);
  }
  const face = new THREE.Shape(lip(.94, 0).map(v => new THREE.Vector2(v.x, v.y))), board = new THREE.Mesh(new THREE.ShapeGeometry(face), black('#15191b')); board.position.z = -.725; front.add(board);
  const plate = (w, h, x, y, map) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map })); m.position.set(x, y, -.72); front.add(m); return m; };
  const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); return new THREE.CanvasTexture(c); };
  const dial = (numbers, hand) => paint(256, 256, g => {
    g.fillStyle = '#15191b'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#050607'; g.strokeStyle = '#4a5358'; g.lineWidth = 8; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.fill(); g.stroke();
    g.translate(128, 128); g.strokeStyle = g.fillStyle = '#e9eded'; g.font = '600 32px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 40; i++) { g.save(); g.rotate(i * Math.PI / 20); g.lineWidth = i % 4 ? 3 : 6; g.beginPath(); g.moveTo(0, -108); g.lineTo(0, i % 4 ? -98 : -90); g.stroke(); g.restore(); }
    numbers.forEach((n, i) => { const a = i * 2 * Math.PI / numbers.length - Math.PI / 2; g.fillText(n, 70 * Math.cos(a), 70 * Math.sin(a)); });
    g.rotate(hand); g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 18); g.lineTo(0, -80); g.stroke();
  });
  const speed = dial([0, 5, 10, 15, 20], 3.4), height = dial([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 1.2), load = dial([0, 2, 4, 6, 8, 10], .8), power = dial([5, 10, 15, 20, 25, 30], 2.2);
  plate(.115, .115, -.21, .5, height); plate(.115, .115, -.34, .46, speed); plate(.115, .115, .21, .5, load); plate(.115, .115, .34, .46, power); plate(.09, .09, -.27, .375, power); plate(.09, .09, .27, .375, speed);
  // The sighting post on the nose.
  const post = new THREE.Mesh(new THREE.BoxGeometry(.009, .16, .009), black('#0c0e0f')); post.position.set(0, .745, -1.0); front.add(post);
  // The sequence card, showing the roll you are flying.
  const paper = document.createElement('canvas'); paper.width = 512; paper.height = 384; const cardMap = new THREE.CanvasTexture(paper); cardMap.colorSpace = THREE.NoColorSpace; plate(.21, .1575, 0, .55, cardMap);
  const card = svg => {
    const g = paper.getContext('2d'), blank = () => { g.fillStyle = '#f7f7f3'; g.fillRect(0, 0, 512, 384); cardMap.needsUpdate = true; }; blank();
    const box = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number), k = Math.min(440 / box[2], 320 / box[3]), img = new Image(); card.last = img;
    img.onload = () => { if (card.last !== img) return; blank(); g.drawImage(img, 256 - box[2] * k / 2, 192 - box[3] * k / 2, box[2] * k, box[3] * k); };
    const css = '<style>.ink{fill:none;stroke:#14181a;stroke-width:2.4}.tip,text{fill:#14181a}text{font:700 16px Arial;text-anchor:middle}</style>';
    img.src = `data:image/svg+xml,${encodeURIComponent(svg.replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${box[2] * k}" height="${box[3] * k}" `).replace(/(<svg[^>]*>)/, `$1${css}`))}`;
  };
  return { group, front, ailerons, card };
}

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.gl.autoClear = false; this.gl.outputColorSpace = THREE.LinearSRGBColorSpace; // colours are picked by eye, as shown
    this.outside = new THREE.Scene(); this.inside = new THREE.Scene(); this.front = new THREE.Scene();
    this.far = new THREE.PerspectiveCamera(60, 1, 4, 160000); this.near = new THREE.PerspectiveCamera(60, 1, .05, 30); this.flat = new THREE.Camera();
    this.u = { uAt: { value: new THREE.Vector2() }, uHills: { value: 0 }, uRough: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uHaze: { value: new THREE.Vector3(HAZE.r, HAZE.g, HAZE.b) },
      uSections: { value: 1 }, uAxes: { value: 1 }, uAlt: { value: 500 }, uLines: { value: 0 }, uClouds: { value: .4 }, uSunCam: { value: new THREE.Vector3() }, uTan: { value: new THREE.Vector2() }, uGlare: { value: 0 } };
    this.u.uHaze.value.set(.737, .824, .89);
    const ground = new THREE.PlaneGeometry(2, 2, 340, 340).rotateX(-Math.PI / 2), p = ground.attributes.position, wide = v => Math.sign(v) * (3000 * Math.abs(v) + 87000 * Math.abs(v) ** 3.4);
    for (let i = 0; i < p.count; i++) p.setXYZ(i, wide(p.getX(i)), 0, wide(p.getZ(i)));
    const land = new THREE.Mesh(ground, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: GROUND_V, fragmentShader: GROUND_F, side: THREE.DoubleSide }));
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 32), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: SKY_V, fragmentShader: SKY_F, side: THREE.BackSide, depthWrite: false, depthTest: false }));
    land.frustumCulled = sky.frustumCulled = false; sky.renderOrder = -1; this.outside.add(sky, land);
    this.sun = new THREE.DirectionalLight('#fff6e4', 1.7); this.inside.add(this.sun, new THREE.AmbientLight('#ffffff', 1.1), new THREE.HemisphereLight('#dbe9ff', '#8a9468', 1.1));
    this.cockpit = buildCockpit(); this.inside.add(this.cockpit.group);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vN; void main(){ vN=position.xy; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: GLARE_F }));
    quad.frustumCulled = false; this.front.add(quad);
    this.turn = 0; this.body = new THREE.Quaternion(); this.m = new THREE.Matrix4();
  }

  /** s: settings, see main.js */
  set(s) {
    const u = this.u, e = s.sunHeight * DEG, a = s.sunSide * DEG;
    u.uHills.value = s.hills * 900; u.uRough.value = s.rough * 260; u.uGlare.value = s.glare; u.uClouds.value = s.clouds;
    u.uSections.value = +s.sections; u.uAxes.value = +s.axes; u.uLines.value = +s.skyLines;
    u.uSun.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); this.sun.position.copy(u.uSun.value);
    this.eye = s.eye * .3048; this.fov = s.fov;
    // The nose goes with your seat: the far edge of the cowling sits s.nose degrees below straight ahead.
    this.cockpit.front.position.y = this.eye - 2.66 * Math.tan(s.nose * DEG) - .56;
  }

  /** pitch and roll in degrees; look: 'left' | 'forward' | 'right'; along and alt in metres.
   *  insets: small extra views, [{ x, y, w, h, look }] in page pixels. */
  draw({ pitch, roll, along, across, alt, aileron, look, dt, insets = [] }) {
    const p = pitch * DEG, r = roll * DEG, f = new THREE.Vector3(0, Math.sin(p), -Math.cos(p)), up0 = new THREE.Vector3(0, Math.cos(p), Math.sin(p)), right0 = new THREE.Vector3(1, 0, 0);
    const right = right0.clone().multiplyScalar(Math.cos(r)).addScaledVector(up0, -Math.sin(r)), up = up0.multiplyScalar(Math.cos(r)).addScaledVector(right0, Math.sin(r));
    this.body.setFromRotationMatrix(this.m.makeBasis(right, up, f.clone().negate()));
    const want = TURN[look]; this.turn += (want - this.turn) * (dt ? 1 - Math.exp(-dt * 11) : 1);
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, ratio = Math.min(devicePixelRatio, 2);
    if (this.w !== w || this.h !== h || this.ratio !== ratio) { this.w = w; this.h = h; this.ratio = ratio; this.gl.setPixelRatio(ratio); this.gl.setSize(w, h, false); }
    this.far.position.set(0, alt, 0); this.near.position.set(0, this.eye, 0).applyQuaternion(this.body);
    this.cockpit.group.quaternion.copy(this.body);
    // Right stick: right trailing edge up, left one down.
    for (const { hinge, axis, side: s } of this.cockpit.ailerons) hinge.quaternion.setFromAxisAngle(axis, -s * aileron * 25 * DEG);
    const u = this.u, wrap = v => ((v + WRAP / 2) % WRAP + WRAP) % WRAP - WRAP / 2;
    u.uAt.value.set(across, wrap(-along)); u.uAlt.value = alt;
    this.gl.setScissorTest(false); this.gl.setViewport(0, 0, w, h); this.view(this.turn, this.fov, w / h);
    this.gl.setScissorTest(true);
    for (const { x, y, w: iw, h: ih, look: l } of insets) { // y down from the top of the page
      this.gl.setViewport(x, h - y - ih, iw, ih); this.gl.setScissor(x, h - y - ih, iw, ih); this.view(TURN[l], INSET_FOV, iw / ih);
    }
    this.gl.setScissorTest(false);
  }

  /** Draws what you see with your head turned this many degrees to the left. */
  view(turn, fov, aspect) {
    const side = Math.abs(turn) / TURN.left, head = new THREE.Quaternion().setFromEuler(new THREE.Euler(-13 * side * DEG, turn * DEG, 0, 'YXZ')), u = this.u, t = Math.tan(fov * DEG / 2);
    for (const c of [this.far, this.near]) { c.aspect = aspect; c.fov = fov; c.updateProjectionMatrix(); c.quaternion.copy(this.body).multiply(head); }
    u.uTan.value.set(t * aspect, t); u.uSunCam.value.copy(u.uSun.value).applyQuaternion(this.far.quaternion.clone().invert());
    this.gl.clear(); this.gl.render(this.outside, this.far); this.gl.clearDepth(); this.gl.render(this.inside, this.near); this.gl.render(this.front, this.flat);
  }
}
