// Everything seen from the cockpit: sky, ground, sun glare, and the airplane around you.
// World: x right, y up, the flight line runs toward -z. The camera stays at the middle and the
// ground slides past, repeating every 16 miles, so long flights stay precise.
import * as THREE from 'three';
import { buildModel } from './model.js';
import { decathlonFrame, decathlonWings, GOLD } from './decathlon.js';
import { pittsWings, RED } from './pitts.js';

THREE.ColorManagement.enabled = false; // colours are picked by eye, as shown
const MILE = 1609.344, WRAP = 16 * MILE, DEG = Math.PI / 180;
export const TURN = { left: 67, forward: 0, right: -67 }; // degrees to the left: how far a pilot's head turns
const INSET_FOV = 66, SEAT = 19 / 12 * .3048;
/** Leaning to the side to look down behind the wing: degrees to the left, degrees down, metres to the right. */
const OVER = { 'over-left': [106, 41, -.5], 'over-right': [-106, 41, .5] };
/** The chief judge's eye: seated, 3 ft up, level with the middle of the box and back from its edge. The
 *  airplane flies past from left to right. */
const JUDGE = { back: 200, eye: 3 * .3048 }, BOX_HALF = 500;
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
  // The box sits on level ground at height 0, so heights in it are true; hills rise around it.
  vec2 b=mod(g+${(WRAP / 2).toFixed(3)},${WRAP.toFixed(3)})-${(WRAP / 2).toFixed(3)}; float out_=smoothstep(1000.,5000.,length(b));
  return out_*(uHills*pow(.5+.5*big,2.2)*(1.+.25*mid)+uRough*(.5+.5*mid)); }
void main(){ vec2 r=position.xz; vG=r+uAt; vP=vec3(r.x,height(vG),r.y); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`;
const GROUND_F = `
uniform vec3 uSun,uHaze; uniform float uSections,uAxes,uAlt; varying vec3 vP; varying vec2 vG; ${NOISE}
// A line every whole number of c, half-width w (same units), never thinner than about a pixel.
float line(float c,float w){ float f=fwidth(c),d=abs(fract(c-.5)-.5); return (1.-smoothstep(w,w+f*1.3,d))*(1.-smoothstep(.05,.3,f)); }
float bar(vec2 p,vec2 a,vec2 b,float px){ vec2 d=abs(p-(a+b)*.5)-(b-a)*.5; return 1.-smoothstep(0.,px*1.3,max(d.x,d.y)); }
// Box markers in one quarter, p = distance from the centre: corner L, side T, half of the centre cross.
// Real panels are 9 by 2 m; these are five times that, since a screen shows far less than an eye does.
float marks(vec2 p,float px){ return max(max(bar(p,vec2(455.,490.),vec2(500.),px),bar(p,vec2(-45.,490.),vec2(45.,500.),px)),max(bar(p,vec2(-5.,455.),vec2(5.,500.),px),bar(p,vec2(-45.,-5.),vec2(45.,5.),px))); }
// The airfield under the box. Each side has its own landmark, so a quarter turn never looks like another:
// left a runway, ahead hangars and a wood, right a pond, behind a yellow field. g: right, behind; metres.
vec3 airfield(vec3 c,vec2 g,float px,float lit){
  if(max(abs(g.x),abs(g.y))>700.) return c;
  float n=vnoise(g/22.)+.5*vnoise(g/9.);
  c=mix(c,vec3(.86,.76,.16)*lit*(.94+.08*n),bar(g,vec2(-120.,190.),vec2(170.,440.),px));
  float wood=1.-smoothstep(.92,.92+px*.02+.03,length((g-vec2(290.,-330.))/vec2(125.,105.))+.22*(n-.75)); c=mix(c,vec3(.10,.22,.10)*lit*(.7+.5*n),wood);
  float pond=length((g-vec2(300.,70.))/vec2(80.,105.))+.12*(vnoise(g/45.)-.5); c=mix(c,vec3(.72,.68,.52)*lit,1.-smoothstep(1.06,1.06+px*.015,pond)); c=mix(c,vec3(.16,.36,.52),1.-smoothstep(.97,.97+px*.015,pond));
  c=mix(c,vec3(.52,.52,.50)*lit,max(bar(g,vec2(-215.,-430.),vec2(-60.,-300.),px),bar(g,vec2(-215.,-20.),vec2(-150.,0.),px)));
  c=mix(c,vec3(.25,.26,.27)*lit,bar(g,vec2(-235.,-470.),vec2(-195.,470.),px));
  vec2 r=vec2(g.x+215.,g.y); float dash=step(.45,fract(r.y/60.))*step(abs(r.y),400.);
  float keys=step(.5,fract(r.x/8.))*(bar(r,vec2(-17.,-460.),vec2(17.,-425.),px)+bar(r,vec2(-17.,425.),vec2(17.,460.),px));
  c=mix(c,vec3(.93),clamp(dash*bar(r,vec2(-1.3,-400.),vec2(1.3,400.),px)+keys,0.,1.));
  for(int i=0;i<3;i++){ vec2 h=g-vec2(-135.,-405.+float(i)*42.); c=mix(c,(h.x<27.?vec3(.78,.20,.14):vec3(.60,.13,.10))*lit,bar(h,vec2(0.),vec2(55.,30.),px)); }
  return c; }
float at0(float c,float w){ float f=fwidth(c); return 1.-smoothstep(w,w+f*1.5,abs(c)); }
void main(){
  vec3 n=normalize(cross(dFdx(vP),dFdy(vP))); if(n.y<0.) n=-n;
  vec2 q=vG/${(MILE / 2).toFixed(3)}; vec2 id=mod(floor(q),32.); float h=hash(id),far=length(fwidth(q));
  vec3 field=mix(vec3(.33,.47,.22),vec3(.50,.55,.29),smoothstep(.15,.85,h)); if(h>.84) field=vec3(.62,.55,.36);
  field=mix(field,vec3(.42,.51,.26),smoothstep(.3,1.2,far));
  // Each half mile is split into a few fields with their own crop, rows and hedges, and some have a wood.
  float near=1.-smoothstep(.012,.12,far); vec2 cut=vec2(2.+floor(h*3.),2.+floor(fract(h*7.)*2.)),s=fract(q)*cut; float h2=hash(id*7.+floor(s)+3.);
  vec3 crop=h2<.3?vec3(.36,.50,.22):h2<.55?vec3(.47,.55,.27):h2<.75?vec3(.29,.42,.20):h2<.9?vec3(.64,.58,.35):vec3(.52,.44,.31);
  field=mix(field,crop,.75*near);
  float dir=fract(h2*9.)>.5?vG.x:vG.y; field*=1.+.03*near*sin(dir*.32)*(1.-smoothstep(.3,1.5,fwidth(dir)*.32));
  vec2 e=min(fract(s),1.-fract(s))/cut*${(MILE / 2).toFixed(1)}; field=mix(field,vec3(.20,.31,.15),.7*near*(1.-smoothstep(5.,9.+length(fwidth(vG)),min(e.x,e.y)))*step(.35,vnoise(vG/70.)));
  float wild=vnoise(vG/210.)*.7+vnoise(vG/52.)*.3; field=mix(field,vec3(.15,.27,.13)*(.8+.5*vnoise(vG/9.)),near*smoothstep(.70,.735,wild)*smoothstep(520.,640.,length(mod(vG+${(WRAP / 2).toFixed(3)},${WRAP.toFixed(3)})-${(WRAP / 2).toFixed(3)}))); // none in the box, where the landmarks are

  field*=.92+.16*vnoise(vG/60.)*near+.06*vnoise(vG/700.);
  vec3 c=field*(.55+.6*max(0.,dot(n,uSun)));
  float wrap=${WRAP.toFixed(3)}; vec2 g=mod(vG+wrap*.5,wrap)-wrap*.5,b=abs(g); float roads=uSections*(uAxes>.5?step(560.,max(b.x,b.y)):1.);
  c=mix(c,c*.72+vec3(.05),clamp(line(q.x,.003)+line(q.y,.003),0.,1.)*.45*roads);
  c=mix(c,vec3(.80,.77,.67),clamp(line(q.x*.5,.0034)+line(q.y*.5,.0034),0.,1.)*.8*roads);
  c=airfield(c,g,length(fwidth(vG))*.7,.55+.6*max(0.,dot(n,uSun)));
  // The aerobatic box, 1000 m square: white markers, and its two axes except on the way down (2).
  if(uAxes>.5){
    if(uAxes<1.5){ c=mix(c,vec3(.16,.47,.92),at0(g.y,11.)*step(70.,abs(g.x-700.))); c=mix(c,vec3(1.,.38,.12),at0(g.x,11.)); }
    float px=length(fwidth(vG))*.7; c=mix(c,vec3(1.),max(marks(b,px),marks(b.yx,px))); }
  float d=length(vP-vec3(0.,uAlt,0.)); c=mix(uHaze,c,exp(-d/27000.));
  gl_FragColor=vec4(c,1.); }`;
const SKY_V = `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }`;
const SKY_F = `
uniform vec3 uHaze,uSun; uniform float uLines,uClouds; varying vec3 vD; ${NOISE}
float puff(vec2 p){ float f=0.,a=.5; for(int i=0;i<5;i++){ f+=a*vnoise(p); p=p*2.07+7.3; a*=.5; } return f; }
float ln(float v,float px){ return 1.-smoothstep(px*.5,px*.5+1.,abs(v)/max(fwidth(v),1e-6)); }
void main(){ vec3 d=normalize(vD); float y=max(d.y,0.);
  vec3 c=mix(uHaze,vec3(.36,.58,.84),smoothstep(0.,.28,y)); c=mix(c,vec3(.12,.29,.63),smoothstep(.2,1.,y));
  float toSun=max(0.,dot(d,uSun)); c+=vec3(1.,.88,.62)*(.10*pow(toSun,5.)+.16*pow(toSun,40.));
  if(d.y>.01&&uClouds>0.){ vec2 p=d.xz/(d.y+.12)*vec2(1.1,1.6); float f=puff(p),shade=clamp((f-puff(p+uSun.xz*.16))*3.2+.72,0.,1.);
    c=mix(c,mix(vec3(.70,.76,.84),vec3(1.,.99,.965),shade),smoothstep(.72-.45*uClouds,1.05-.3*uClouds,f)*smoothstep(.01,.16,d.y)*.85); }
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
  return new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color, specular: '#5a5648', shininess: 38, side: THREE.DoubleSide }));
}
/** Paints soft shade onto a surface: shade(x, y, z) is 1 for full colour, less for darker. */
function shaded(mesh, shade) {
  const p = mesh.geometry.attributes.position, tint = []; for (let i = 0; i < p.count; i++) { const v = shade(p.getX(i), p.getY(i), p.getZ(i)); tint.push(v, v, v); }
  mesh.geometry.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3)); mesh.material.vertexColors = true; return mesh;
}

/** The view out of an Extra 330SC, the red Pitts or the Super Decathlon. Metres; the origin is the wing's upper surface below your eye. */
function buildCockpit(kind) {
  const pitts = kind === 'pitts', cabin = kind === 'decathlon';
  const group = new THREE.Group(), yellow = pitts ? RED : cabin ? GOLD : '#f7cf0a', dark = '#1d2226', ailerons = [];
  const thick = (u, t) => 5 * t * (.2969 * Math.sqrt(u) - .126 * u - .3516 * u * u + .2843 * u ** 3 - .1036 * u ** 4);
  // Measured from a 330SC three-view, scaled to its 7.5 m span: nearly no sweep, and flat across the top.
  const wing = s => { const f = s / 3.75, le = -1.93 + .23 * f, c = 1.807 - .987 * f, t = .15 - .026 * f; return { le, c, t, y: -.211 + .085 * f }; }; // 3 in lower than drawn, with the eye, below the roll axis
  const outline = (s, a, b) => { const w = wing(s), up = [], n = 9; for (let i = 0; i <= n; i++) { const u = a + (b - a) * (i / n) ** (a ? 1 : 1.7); up.push([w.le + u * w.c, thick(u, w.t) * w.c]); } return [...up, ...up.slice().reverse().map(([z, y]) => [z, -y])]; };
  if (pitts) pittsWings(group, ailerons); else if (cabin) { decathlonWings(group, ailerons); decathlonFrame(group); } else for (const side of [-1, 1]) {
    const put = s => ([z, y]) => [side * s, wing(s).y + y, z];
    const part = (list, a, b, color) => shaded(skin(list.map(s => outline(s, a, b)), list.map(put), color), (x, y, z) => { const w = wing(Math.abs(x)), u = (z - w.le) / w.c; return (1 - .3 * (1 - THREE.MathUtils.smoothstep(Math.abs(x), .5, 1.25))) * (1 - .14 * THREE.MathUtils.smoothstep(u, .3, 1)); }); // darker by the body and toward the back
    group.add(part([.56, 2.75], 0, .72, yellow), part([2.75, 3.3], 0, .72, dark), part([3.3, 3.75], 0, .72, yellow), part([.56, 1], .72, 1, yellow));
    const hinge = new THREE.Group(), z = wing(2).le + .72 * wing(2).c, y = wing(2).y; hinge.position.set(0, y, z);
    // The hinge line runs slightly forward toward the tip; turning about it keeps the aileron on the wing.
    const p = wing(1), q = wing(3.72), axis = new THREE.Vector3(side * 2.72, q.y - p.y, (q.le + .72 * q.c) - (p.le + .72 * p.c)).normalize().multiplyScalar(side);
    for (const [a, b, color] of [[1, 2.75, yellow], [2.75, 3.3, dark], [3.3, 3.72, yellow]]) { const m = part([a, b], .725, 1, color); m.position.set(0, -y, -z); hinge.add(m); }
    group.add(hinge); ailerons.push({ hinge, axis, side });
  }
  for (const side of [-1, 1]) {
    // Wingtip sight: a rod along the flight path with a triangle on its tail, abeam your eye.
    const metal = new THREE.MeshLambertMaterial({ color: '#15181b' }), x = side * (pitts ? 2.02 : cabin ? 1.75 : 3.79), y0 = pitts ? .1 : cabin ? .38 : wing(3.75).y + .01; // with struts, it hangs on one
    const rod = (y1, z1, y2, z2, w = .007) => { const len = Math.hypot(y2 - y1, z2 - z1), m = new THREE.Mesh(new THREE.BoxGeometry(w, w, len), metal); m.position.set(x, y0 + (y1 + y2) / 2, (z1 + z2) / 2); m.rotation.x = -Math.atan2(y2 - y1, z2 - z1); group.add(m); };
    rod(0, -1.95, 0, .1, .016); rod(0, -.08, .36, -.08); rod(.36, -.08, 0, -.44); rod(0, -.08, .18, -.26);
  }
  // An Extra 330SC from the seat: no canopy frame in front, a wide cowling falling away behind the
  // dark hood of the instrument panel. Shaped by eye from cockpit photos.
  const front = new THREE.Group(); group.add(front);
  // Each ring is a rounded box, squarer toward the front, where the cowling has shoulders over the cylinders.
  const LOW = .05, ring = ([z, top, half], e = .82 - .11 * Math.min(1, (-.62 - z) / 1.6)) => Array.from({ length: 33 }, (_, i) => { const a = Math.PI * i / 32, c = Math.cos(a); return [half * Math.sign(c) * Math.abs(c) ** e, LOW + (top - LOW) * Math.sin(a) ** e]; });
  const nose = cabin ? [[-2.38, .34, .3], [-2.36, .42, .4], [-2.28, .47, .44], [-2.1, .5, .455], [-1.75, .52, .455], [-1.4, .53, .45], [-1.15, .535, .445], [-.9, .54, .43], [-.76, .54, .4]] : pitts ? [[-2.28, .34, .3], [-2.26, .42, .4], [-2.2, .47, .45], [-2.05, .5, .475], [-1.7, .53, .475], [-1.35, .56, .462], [-1.1, .58, .45], [-.85, .597, .438], [-.62, .605, .43]] : [[-2.74, .4, .38], [-2.72, .485, .49], [-2.66, .555, .555], [-2.5, .6, .592], [-2.2, .628, .612], [-1.8, .65, .612], [-1.4, .668, .598], [-1.05, .682, .562], [-.62, .69, .565]];
  const flat = nose.map(([z]) => ([x, y]) => [x, y, z]);
  const soft = THREE.MathUtils.smoothstep; // a little shade down the sides, round the front edge and under the hood
  front.add(shaded(skin(nose.map(r => ring(r)), flat, yellow, true, false), (x, y, z) => (.64 + .36 * soft(y, .22, .62)) * (.8 + .2 * soft(z, nose[0][0], nose[0][0] + .32)) * (1 - .22 * soft(z, -1.1, -.62))));
  const rim = cabin ? [-.62, .56, .43] : nose[8], wide = rim[2] / .565, edge = ring(rim, cabin ? .3 : undefined), black = color => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
  // The hood: a dark lip that follows the cowling, then the cockpit sides running back past you.
  const lip = (grow, z) => edge.map(([x, y]) => new THREE.Vector3(x * grow, LOW + (y - LOW) * grow, z));
  const strip = (a, b, color, to = front) => { const p = []; for (let i = 0; i < a.length - 1; i++) p.push(...a[i], ...b[i], ...a[i + 1], ...a[i + 1], ...b[i], ...b[i + 1]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); to.add(new THREE.Mesh(g, black(color))); };
  strip(lip(1.006, -.68), lip(1.01, -.59), '#101314'); strip(lip(1.01, -.59), lip(.955, -.575), '#23292d'); strip(lip(.955, -.575), lip(.94, -.73), '#08090a');
  // The sides belong to the airplane, not to your seat: they stay above the wing however low you sit.
  for (const side of [-1, 1]) {
    const run = [[-.78, .04], [-.6, .1], [-.35, .2], [0, .25], [.5, .28], [1.1, .34]], wall = (x, dy) => run.map(([z, y]) => new THREE.Vector3(side * x * wide, y + dy, z));
    strip(wall(.575, 0), wall(.52, .012), '#23282b', group); strip(wall(.52, .012), wall(.5, -.8), '#101314', group); strip(wall(.575, 0), wall(.575, pitts ? -.7 : -.45), yellow, group);
  }
  const face = new THREE.Shape(lip(.94, 0).map(v => new THREE.Vector2(v.x, v.y))), board = new THREE.Mesh(new THREE.ShapeGeometry(face), black('#15191b')); board.position.z = -.725; front.add(board);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(1.14 * wide, 1.2), black('#0b0d0e')); under.position.set(0, LOW - .59, -.727); front.add(under); // the dark below the panel
  const shelf = new THREE.Mesh(new THREE.PlaneGeometry(1.14 * wide, .17).rotateX(-Math.PI / 2), black('#0b0d0e')); shelf.position.set(0, LOW + .003, -.645); front.add(shelf);
  const plate = (w, h, x, y, map) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w * wide, h * wide), new THREE.MeshBasicMaterial({ map })); m.position.set(x * wide, rim[1] - (.69 - y) * wide, -.72); front.add(m); return m; };
  const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); return new THREE.CanvasTexture(c); };
  const dial = (numbers, hand) => paint(256, 256, g => {
    g.fillStyle = '#15191b'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#050607'; g.strokeStyle = '#4a5358'; g.lineWidth = 8; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.fill(); g.stroke();
    g.translate(128, 128); g.strokeStyle = g.fillStyle = '#e9eded'; g.font = '600 32px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 40; i++) { g.save(); g.rotate(i * Math.PI / 20); g.lineWidth = i % 4 ? 3 : 6; g.beginPath(); g.moveTo(0, -108); g.lineTo(0, i % 4 ? -98 : -90); g.stroke(); g.restore(); }
    numbers.forEach((n, i) => { const a = i * 2 * Math.PI / numbers.length - Math.PI / 2; g.fillText(n, 70 * Math.cos(a), 70 * Math.sin(a)); });
    g.rotate(hand); g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 18); g.lineTo(0, -80); g.stroke();
  });
  const speed = dial([0, 5, 10, 15, 20], 3.4), height = dial([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 1.2), load = dial([0, 2, 4, 6, 8, 10], .8), power = dial([5, 10, 15, 20, 25, 30], 2.2);
  if (cabin) { // two rows of dials with the radios on the right
    const radios = paint(128, 160, g => { g.fillStyle = '#07090a'; g.fillRect(0, 0, 128, 160); g.font = '600 20px Arial'; [['118.300', '#f4b52a'], ['121.500', '#f4b52a'], ['1200', '#7be08a']].forEach(([t, c], i) => { g.fillStyle = '#1b2023'; g.fillRect(4, 5 + i * 52, 120, 46); g.fillStyle = c; g.fillText(t, 14, 35 + i * 52); }); });
    [speed, height, load, power].forEach((d, i) => plate(.115, .115, -.4 + i * .135, .59, d)); [power, speed, height].forEach((d, i) => plate(.115, .115, -.33 + i * .135, .455, d)); plate(.2, .25, .32, .53, radios);
    const compass = new THREE.Mesh(new THREE.BoxGeometry(.075, .06, .06), black('#0c0e0f')); compass.position.set(0, .59, -.66); front.add(compass);
    const card = new THREE.Mesh(new THREE.PlaneGeometry(.055, .03), new THREE.MeshBasicMaterial({ map: paint(110, 60, g => { g.fillStyle = '#050607'; g.fillRect(0, 0, 110, 60); g.fillStyle = g.strokeStyle = '#e9eded'; g.font = '600 30px Arial'; g.textAlign = 'center'; g.fillText('N', 55, 50); g.lineWidth = 3; for (let x = 7; x < 110; x += 16) { g.beginPath(); g.moveTo(x, 4); g.lineTo(x, 18); g.stroke(); } }) })); card.position.set(0, .6, -.629); front.add(card);
  } else { plate(.115, .115, -.21, .5, height); plate(.115, .115, -.34, .46, speed); plate(.115, .115, .21, .5, load); plate(.115, .115, .34, .46, power); plate(.09, .09, -.27, .375, power); plate(.09, .09, .27, .375, speed); }
  // Seams where the cowling comes off, and the propeller, a blur you look through.
  const over = (z, [i, k]) => { const [, top, half] = nose[i], [, top2, half2] = nose[i + 1]; return ring([z, top + (top2 - top) * k, half + (half2 - half) * k]).map(([x, y]) => new THREE.Vector3(x * 1.004, y + .003, z)); };
  const seam = k => over(nose[6][0] + (nose[7][0] - nose[6][0]) * k, [6, k]); strip(seam(.497), seam(.531), pitts ? '#5e0a0e' : cabin ? '#8a5a06' : '#8d7407');
  const blur = (r0, r1, color, opacity) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 72), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })); m.position.set(0, .1, nose[0][0] - .12); front.add(m); };
  blur(.1, 1, '#20262a', .045); blur(1, 1.02, '#ffffff', .05);
  // The sighting post on the nose.
  const post = new THREE.Mesh(new THREE.BoxGeometry(.009, .16, .009), black('#0c0e0f')); post.position.set(0, pitts ? .65 : cabin ? .62 : .745, -1.0); front.add(post);
  return { group, front, ailerons, edge: pitts || cabin ? [2.15, .5] : [2.66, .56] }; // edge: how far ahead and how high the far end of the cowling is
}

/** Five blue tents in a line where the judges sit. Five times real size, like the box markers. */
function buildTents() {
  const group = new THREE.Group(), SIZE = 15, tint = (color, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide });
  const walls = [.8, .8, 1, .5, .65, .65].map(k => tint('#1b6dff', k));
  const roof = new THREE.ConeGeometry(SIZE * .78, 6, 4, 1, true).rotateY(Math.PI / 4).toNonIndexed(); roof.clearGroups();
  for (let i = 0; i < 4; i++) roof.addGroup(i * 6, 6, i); // one shade a side, so the shape reads
  for (let i = -2; i <= 2; i++) {
    const tent = new THREE.Group(), box = new THREE.Mesh(new THREE.BoxGeometry(SIZE, 9, SIZE), walls), top = new THREE.Mesh(roof, [1.1, .9, .75, .95].map(k => tint('#3f8cff', k)));
    box.position.y = 4.5; top.position.y = 12; tent.add(box, top); tent.position.z = i * 30; group.add(tent);
  }
  return group;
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
    const land = this.land = new THREE.Mesh(ground, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: GROUND_V, fragmentShader: GROUND_F, side: THREE.DoubleSide }));
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 32), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: SKY_V, fragmentShader: SKY_F, side: THREE.BackSide, depthWrite: false, depthTest: false }));
    land.frustumCulled = sky.frustumCulled = false; sky.renderOrder = -1; this.tents = buildTents(); this.outside.add(sky, land, this.tents);
    this.sun = new THREE.DirectionalLight('#fff6e4', 1.7); this.inside.add(this.sun, new THREE.AmbientLight('#ffffff', 1.1), new THREE.HemisphereLight('#dbe9ff', '#8a9468', 1.1));
    this.show = new THREE.Scene(); this.tele = new THREE.PerspectiveCamera(1, 1, 50, 100000); this.models = {};
    this.showSun = new THREE.DirectionalLight('#fff6e4', 2.1); this.show.add(this.showSun, new THREE.AmbientLight('#ffffff', 1.5));
    this.cockpits = {};
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vN; void main(){ vN=position.xy; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: GLARE_F }));
    quad.frustumCulled = false; this.front.add(quad);
    this.turn = 0; this.body = new THREE.Quaternion(); this.m = new THREE.Matrix4();
  }

  /** s: settings, see main.js */
  set(s) {
    const u = this.u, e = s.sunHeight * DEG, a = s.sunSide * DEG;
    u.uHills.value = s.hills * 900; u.uRough.value = s.rough * 260; u.uGlare.value = s.glare; u.uClouds.value = s.clouds;
    u.uSections.value = +s.sections; this.axes = s.axes; u.uLines.value = +s.skyLines;
    u.uSun.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); this.sun.position.copy(u.uSun.value); this.showSun.position.copy(u.uSun.value);
    if (this.model) this.show.remove(this.model.group); this.model = this.models[s.plane] ||= buildModel(s.plane); this.show.add(this.model.group);
    const kind = ['pitts', 'decathlon'].includes(s.plane) ? s.plane : 'extra'; if (this.cockpit) this.inside.remove(this.cockpit.group); this.cockpit = this.cockpits[kind] ||= buildCockpit(kind); this.inside.add(this.cockpit.group);
    this.eye = s.eye * .3048; this.fov = s.fov;
    // The airplane stays put whatever your height. From 1 ft 7 in up, the far edge of the cowling sits s.nose degrees below straight ahead.
    this.cockpit.front.position.y = SEAT - this.cockpit.edge[0] * Math.tan(s.nose * DEG) - this.cockpit.edge[1];
  }

  /** pitch and roll in degrees; look: 'left' | 'forward' | 'right'; along and alt in metres.
   *  insets: small extra views, [{ x, y, w, h, look }] in page pixels. */
  draw({ pitch, roll, along, across, alt, aileron, look, dt, insets = [], judge = null }) {
    const p = pitch * DEG, r = roll * DEG, f = new THREE.Vector3(0, Math.sin(p), -Math.cos(p)), up0 = new THREE.Vector3(0, Math.cos(p), Math.sin(p)), right0 = new THREE.Vector3(1, 0, 0);
    const right = right0.clone().multiplyScalar(Math.cos(r)).addScaledVector(up0, -Math.sin(r)), up = up0.multiplyScalar(Math.cos(r)).addScaledVector(right0, Math.sin(r));
    this.body.setFromRotationMatrix(this.m.makeBasis(right, up, f.clone().negate()));
    this.u.uAxes.value = this.axes ? (pitch < 0 ? 2 : 1) : 0;
    const want = TURN[look]; this.turn += (want - this.turn) * (dt ? 1 - Math.exp(-dt * 11) : 1);
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, ratio = Math.min(devicePixelRatio, 2);
    if (this.w !== w || this.h !== h || this.ratio !== ratio) { this.w = w; this.h = h; this.ratio = ratio; this.gl.setPixelRatio(ratio); this.gl.setSize(w, h, false); }
    this.far.position.set(0, alt, 0); this.near.position.set(0, this.eye, 0).applyQuaternion(this.body); this.far.position.add(this.near.position); // the roll axis is at 0; you sit above it
    this.cockpit.group.quaternion.copy(this.body);
    // Right stick: right trailing edge up, left one down.
    for (const { hinge, axis, side: s } of this.cockpit.ailerons) hinge.quaternion.setFromAxisAngle(axis, -s * aileron * 25 * DEG);
    const u = this.u, wrap = v => ((v + WRAP / 2) % WRAP + WRAP) % WRAP - WRAP / 2;
    u.uAt.value.set(across, wrap(-along)); u.uAlt.value = alt;
    this.tents.position.set(BOX_HALF + JUDGE.back - across, 0, -wrap(-along)); this.tents.visible = this.axes;
    this.gl.setScissorTest(false); this.gl.setViewport(0, 0, w, h); this.view(this.turn, this.fov, w / h);
    this.gl.setScissorTest(true);
    for (const { x, y, w: iw, h: ih, look: l } of insets) { // y down from the top of the page
      this.gl.setViewport(x, h - y - ih, iw, ih); this.gl.setScissor(x, h - y - ih, iw, ih);
      if (OVER[l]) { const [turn, down, lean] = OVER[l]; this.near.position.set(lean, this.eye, 0).applyQuaternion(this.body); this.view(turn, 74, iw / ih, down); this.near.position.set(0, this.eye, 0).applyQuaternion(this.body); continue; }
      this.view(TURN[l], 2 * Math.atan(Math.tan(INSET_FOV * DEG / 2) * Math.max(1, 1.5 * ih / iw)) / DEG, iw / ih); // a tall window sees more up and down, not less to the sides
    }
    if (judge) { const { x, y, w: iw, h: ih } = judge; this.gl.setViewport(x, h - y - ih, iw, ih); this.gl.setScissor(x, h - y - ih, iw, ih); this.fromJudge(along, across, alt, aileron, iw / ih); }
    this.gl.setScissorTest(false);
  }

  /** The airplane as the judges see it. The angle is true; a long lens keeps the airplane the same size. */
  fromJudge(along, across, alt, aileron, aspect) {
    const c = this.tele, { group, ailerons } = this.model;
    c.position.set(BOX_HALF + JUDGE.back - across, JUDGE.eye, along); // the airplane is at 0, alt, 0
    const far = Math.hypot(c.position.x, alt - JUDGE.eye, along);
    c.up.set(0, 1, 0); c.lookAt(0, alt, 0); c.fov = 2 * Math.atan(4.6 / far) / DEG; c.aspect = aspect; c.near = 50; c.far = 100000; c.updateProjectionMatrix();
    group.position.set(0, alt, 0); group.quaternion.copy(this.body);
    for (const { hinge, axis, side } of ailerons) hinge.quaternion.setFromAxisAngle(axis, -side * aileron * 25 * DEG);
    this.land.visible = this.tents.visible = false; this.gl.clear(); this.gl.render(this.outside, c); this.land.visible = true; // only sky behind it, from down here
    c.near = far - 20; c.far = far + 20; c.updateProjectionMatrix(); this.gl.clearDepth(); this.gl.render(this.show, c);
  }

  /** Draws what you see with your head turned this many degrees to the left. */
  view(turn, fov, aspect, down = 13 * Math.abs(turn) / TURN.left) {
    const head = new THREE.Quaternion().setFromEuler(new THREE.Euler(-down * DEG, turn * DEG, 0, 'YXZ')), u = this.u, t = Math.tan(fov * DEG / 2);
    for (const c of [this.far, this.near]) { c.aspect = aspect; c.fov = fov; c.updateProjectionMatrix(); c.quaternion.copy(this.body).multiply(head); }
    u.uTan.value.set(t * aspect, t); u.uSunCam.value.copy(u.uSun.value).applyQuaternion(this.far.quaternion.clone().invert());
    this.gl.clear(); this.gl.render(this.outside, this.far); this.gl.render(this.front, this.flat); this.gl.clearDepth(); this.gl.render(this.inside, this.near); // the airplane hides the sun
  }
}
