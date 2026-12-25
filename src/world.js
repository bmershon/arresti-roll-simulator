// Everything seen from the cockpit: sky, ground, sun glare, and the airplane around you.
// World: x toward the judges, y up, and flying left to right as they see it is toward -z. The camera stays at the middle and the
// ground slides past, repeating every 16 miles, so long flights stay precise.
import * as THREE from 'three';
import { rod as tube } from './airframe.js';
import { buildModel, checks, flash, sideColor } from './model.js';
import { monoplane, MONOPLANES } from './monoplanes.js';
import { decathlonFrame, decathlonWings, GOLD } from './decathlon.js';
import { pittsWings, RED } from './pitts.js';
import { Scenery } from './scenery.js';
import { Neck } from './head.js';
import { JUDGES, onGround, toJudges } from './heading.js';

THREE.ColorManagement.enabled = false; // colours are picked by eye, as shown
const MILE = 1609.344, WRAP = 16 * MILE, DEG = Math.PI / 180;
export const TURN = { left: 67, forward: 0, right: -67 }; // degrees to the left: how far a pilot's head turns
const INSET_FOV = 66, SEAT = 19 / 12 * .3048, EYE = 17 / 12 * .3048; // EYE: the starting eye height in settings.js
/** Leaning to the side to look down behind the wing: degrees to the left, degrees down, metres to the right. */
const DOWN = 13; // degrees you look down at a wingtip
/** Over each shoulder: degrees to the left, degrees down, and metres you lean. */
const OVER = { 'over-left': [110, 19, -.5], 'over-right': [-110, 19, .5] }, OVER_FOV = 84; // high enough to see what is coming over the wing before a stop, far enough back to see straight down in a climb
/** The chief judge's eye: seated, 3 ft up, level with the middle of the box and back from its edge. */
const EYES = 3 * .3048;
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
  c=mix(c,vec3(.66,.61,.50)*lit,bar(g,vec2(-187.,-300.),vec2(-177.,320.),px)); // the road the car is on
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

/** The view out of one of the monoplanes, the red Pitts or the Super Decathlon. Metres; the origin is the wing's upper surface below your eye. */
function buildCockpit(kind) {
  const pitts = kind === 'pitts', cabin = kind === 'decathlon';
  const mono = monoplane(kind), W = mono.wing, H = W.half, K = H / 3.75, [S0, S1] = mono.paint.tip ? [H - .22, H] : [2.75 * K, 3.3 * K]; // the stripe or dark tip; K: places are for a 7.5 m span
  const bones = kind === 'panzl', edgy = kind === 'edge' || kind === 'coats'; // a bare tube frame round a small panel; the Edge 540's wide one
  const radial = !!mono.round && !pitts && !cabin; // a round cowling, centered on the roll axis
  const group = new THREE.Group(), main = pitts ? RED : cabin ? GOLD : mono.paint.main, { stripe, chord, tip, root, lines } = mono.paint, skinColor = mono.paint.wing ?? main, ailerons = [];
  const thick = (u, t) => 5 * t * (.2969 * Math.sqrt(u) - .126 * u - .3516 * u * u + .2843 * u ** 3 - .1036 * u ** 4);
  // Nearly no sweep, and flat across the top.
  const wing = s => { const f = s / H, le = W.le - mono.eye + W.sweep * f, c = W.root + (W.tip - W.root) * f, t = .15 - .026 * f; return { le, c, t, y: W.y + .035 + .085 * f }; }; // 3 in lower than drawn, with the eye, below the roll axis
  const outline = (s, a, b) => { const w = wing(s), up = [], n = 9; for (let i = 0; i <= n; i++) { const u = a + (b - a) * (i / n) ** (a ? 1 : 1.7); up.push([w.le + u * w.c, thick(u, w.t) * w.c]); } return [...up, ...up.slice().reverse().map(([z, y]) => [z, -y])]; };
  const front = new THREE.Group(); group.add(front);
  const strip = (a, b, color, to = front) => { const p = []; for (let i = 0; i < a.length - 1; i++) p.push(...a[i], ...b[i], ...a[i + 1], ...a[i + 1], ...b[i], ...b[i + 1]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); to.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }))); };
  if (pitts) pittsWings(group, ailerons); else if (cabin) { decathlonWings(group, ailerons); decathlonFrame(group); } else for (const side of [-1, 1]) {
    const put = s => ([z, y]) => [side * s, wing(s).y + y, z];
    const part = (list, a, b, color) => shaded(skin(list.map(s => outline(s, a, b)), list.map(put), color), (x, y, z) => { const w = wing(Math.abs(x)), u = (z - w.le) / w.c; return (1 - .3 * (1 - THREE.MathUtils.smoothstep(Math.abs(x), .5, 1.25))) * (1 - .14 * THREE.MathUtils.smoothstep(u, .3, 1)); }); // darker by the body and toward the back
    // Painted with a stripe across the wing, or in bands along it.
    if (chord) for (const [a, b, color] of chord) { if (a < .72) group.add(part([radial ? .42 : .56, H], a, Math.min(b, .72), color)); if (b > .72) group.add(part([radial ? .42 : .56, 1], Math.max(a, .72), b, color)); }
    else { group.add(part([.56, S0], 0, .72, skinColor), part([S0, S1], 0, .72, tip ?? stripe), part([.56, 1], .72, 1, skinColor)); if (S1 < H) group.add(part([S1, H], 0, .72, skinColor)); }
    for (let i = 1; i < (root?.length ?? 0); i++) { // the jagged root, laid just over the skin
      const [[u0, s0], [u1, s1]] = [root[i - 1], root[i]], n = 8, on = (s, u) => { const w = wing(s); return new THREE.Vector3(side * s, w.y + thick(u, w.t) * w.c + .004, w.le + u * w.c); }; if (u1 <= u0) continue;
      const us = Array.from({ length: n + 1 }, (_, k) => u0 + (u1 - u0) * (k / n) ** (u0 ? 1 : 1.7)); strip(us.map(u => on(.5, u)), us.map(u => on(s0 + (s1 - s0) * (u - u0) / (u1 - u0), u)), mono.paint.rootColor ?? tip, group);
      if (mono.paint.rootColor) { const line = d => us.map(u => on(s0 + (s1 - s0) * (u - u0) / (u1 - u0) + d, u)); strip(line(0), line(.03), '#14171c', group); }
    }
    for (const [color, ...shape] of mono.paint.wingFlashes ?? []) {
      const on = (s, u) => { const w = wing(s); return [side * s, w.y + thick(u, w.t) * w.c + .005, w.le + u * w.c]; }, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(flash(on, shape).flat(), 3)); group.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: sideColor(color, side), side: THREE.DoubleSide })));
    }
    if (mono.paint.topChecks) { // see-through gray, so the wing's own shading shows
      const [u0, u1, rows, cols, color] = mono.paint.topChecks, on = (s, u) => { const w = wing(s); return [side * s, w.y + thick(u, w.t) * w.c + .005, w.le + u * w.c]; }, g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(checks(on, [.97, H - .04], [u0, u1], cols, rows).flat(), 3)); group.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: .4, depthWrite: false })));
    }
    const hinge = new THREE.Group(), z = wing(2).le + .72 * wing(2).c, y = wing(2).y; hinge.position.set(0, y, z);
    // The hinge line runs slightly forward toward the tip; turning about it keeps the aileron on the wing.
    const p = wing(1), q = wing(H - .03), axis = new THREE.Vector3(side * (H - 1.03), q.y - p.y, (q.le + .72 * q.c) - (p.le + .72 * p.c)).normalize().multiplyScalar(side);
    for (const [a, b, color] of chord ? [[1, H - .03, chord.at(-1)[2]]] : tip ? [[1, H - .03, skinColor]] : [[1, S0, skinColor], [S0, S1, stripe], [S1, H - .03, skinColor]]) { const m = part([a, b], .725, 1, color); m.position.set(0, -y, -z); hinge.add(m); }
    if (mono.paint.tips) for (const [to, u0, u1, out] of [[group, 0, .72, H], [hinge, .73, .99, H - .03]]) {
      const on = (s, u) => { const w = wing(s); return [side * s, w.y + thick(u, w.t) * w.c + .005, w.le + u * w.c]; }, g = new THREE.BufferGeometry(), [color, s0] = mono.paint.tips; g.setAttribute('position', new THREE.Float32BufferAttribute(flash(on, [[s0, u0], [out, u0], [out, u1], [s0, u1]]).flat(), 3));
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: sideColor(color, side), side: THREE.DoubleSide })); if (to === hinge) m.position.set(0, -y, -z); to.add(m);
    }
    group.add(hinge); ailerons.push({ hinge, axis, side });
  }
  for (const side of [-1, 1]) {
    // Wingtip sight: a rod along the flight path with a triangle on its tail, abeam your eye.
    const metal = new THREE.MeshLambertMaterial({ color: '#15181b' }), x = side * (pitts ? 2.02 : cabin ? 1.75 : H + .04), y0 = pitts ? .1 : cabin ? .38 : wing(H).y + .01; // with struts, it hangs on one
    const rod = (y1, z1, y2, z2, w = .007) => { const len = Math.hypot(y2 - y1, z2 - z1), m = new THREE.Mesh(new THREE.BoxGeometry(w, w, len), metal); m.position.set(x, y0 + (y1 + y2) / 2, (z1 + z2) / 2); m.rotation.x = -Math.atan2(y2 - y1, z2 - z1); group.add(m); };
    rod(0, -1.95, 0, .1, .016); rod(0, -.08, .36, -.08); rod(.36, -.08, 0, -.44); rod(0, -.08, .18, -.26);
  }
  // A monoplane from the seat: no canopy frame in front, a wide cowling falling away behind the
  // dark hood of the instrument panel. Shaped by eye from cockpit photos.
  // Each ring is a rounded box, squarer toward the front, where the cowling has shoulders over the cylinders.
  const LOW = radial ? 0 : .05, ring = ([z, top, half], e = radial ? 1 : kind === 'edge' ? .5 : edgy ? .5 + .32 * Math.min(1, (-.62 - z) / .7) : .82 - .11 * Math.min(1, (-.62 - z) / 1.6)) => Array.from({ length: 33 }, (_, i) => { const a = Math.PI * i / 32, c = Math.cos(a); return [half * Math.sign(c) * Math.abs(c) ** e, LOW + (top - LOW) * Math.sin(a) ** e]; });
  const nose = cabin ? [[-2.38, .34, .3], [-2.36, .42, .4], [-2.28, .47, .44], [-2.1, .5, .455], [-1.75, .52, .455], [-1.4, .53, .45], [-1.15, .535, .445], [-.9, .54, .43], [-.76, .54, .4]] : pitts ? [[-2.28, .34, .3], [-2.26, .42, .4], [-2.2, .47, .45], [-2.05, .5, .475], [-1.7, .53, .475], [-1.35, .56, .462], [-1.1, .58, .45], [-.85, .597, .438], [-.62, .605, .43]] : mono.nose;
  const deck = radial ? nose.slice(0, 8) : nose, flat = deck.map(([z]) => ([x, y]) => [x, y, z]);
  const soft = THREE.MathUtils.smoothstep; // a little shade down the sides, round the front edge and under the hood
  front.add(shaded(skin(deck.map(r => ring(r)), flat, main, true, false), (x, y, z) => (.64 + .36 * soft(y, .22, .62)) * (.8 + .2 * soft(z, nose[0][0], nose[0][0] + .32)) * (1 - .22 * soft(z, -1.1, -.62))));
  // The Sukhoi's panel: flat on top, with its corners cut off at 45 degrees. The same count of points as a ring.
  const flatTop = (half, top, cut) => { const right = [...Array.from({ length: 6 }, (_, i) => [half, LOW + (top - cut - LOW) * i / 6]), ...Array.from({ length: 6 }, (_, i) => [half - cut * i / 6, top - cut + cut * i / 6]), ...Array.from({ length: 4 }, (_, i) => [(half - cut) * (1 - i / 4), top])]; return [...right, [0, top], ...right.toReversed().map(([x, y]) => [-x, y])]; };
  const rim = cabin ? [-.62, .56, .43] : nose[8], wide = rim[2] / .565, edge = radial ? flatTop(.48, rim[1], .27) : ring(rim, cabin ? .3 : edgy ? .5 : undefined), black = color => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
  // The hood: a dark lip that follows the cowling, then the cockpit sides running back past you.
  const lip = (grow, z) => edge.map(([x, y]) => new THREE.Vector3(x * grow, LOW + (y - LOW) * grow, z));
  strip(lip(1.006, -.68), lip(1.01, -.59), '#101314'); strip(lip(1.01, -.59), lip(radial ? .975 : .955, -.575), edgy ? '#3d4144' : '#23292d'); if (!radial) strip(lip(.955, -.575), lip(.94, -.73), '#08090a');
  if (radial) strip(ring(nose[7]).map(([x, y]) => new THREE.Vector3(x * 1.003, y + .003, -1.05)), lip(1.006, -.68), '#171b1e'); // a dull black cover from the deck up to the panel
  // The sides belong to the airplane, not to your seat: they stay above the wing however low you sit.
  for (const side of [-1, 1]) {
    const run = [[-.78, .04], [-.6, .1], [-.35, .2], [0, .25], [.5, .28], [1.1, .34]], wall = (x, dy) => run.map(([z, y]) => new THREE.Vector3(side * x * wide, y + dy + (radial ? .15 : 0), z));
    strip(wall(.575, 0), wall(.52, .012), radial ? '#80847b' : '#23282b', group); strip(wall(.52, .012), wall(.5, -.8), radial ? '#4b4f4a' : '#101314', group); strip(wall(.575, 0), wall(.575, pitts ? -.7 : radial ? -.8 : -.45), main, group);
    if (side > 0) strip(wall(.52, -.79), wall(-.52, -.79), '#0b0d0e', group); // the floor, seen only in a wide view
  }
  const face = new THREE.Shape(lip(radial ? .985 : .94, 0).map(v => new THREE.Vector2(v.x, v.y))), board = new THREE.Mesh(new THREE.ShapeGeometry(face), black(radial ? '#8d9188' : bones ? '#0a0c0d' : edgy ? '#241f20' : '#15191b')); board.position.z = radial ? -.6 : -.725; front.add(board);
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
  } else if (radial) { // laid out after a photo of the museum's Su-26M; places are metres on the panel
    const add = (g, x, y, z, m) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); front.add(o); return o; }, round = (r, x, y, map) => { add(new THREE.CircleGeometry(r * 1.1, 32), x, y, -.597, black('#1a1d1c')); add(new THREE.CircleGeometry(r, 40), x, y, -.595, new THREE.MeshBasicMaterial({ map })); };
    for (const side of [-1, 1]) { // where your legs go, either side of the pedestal
      const well = new THREE.Shape(); well.moveTo(-.16, -.3); well.lineTo(-.16, .2); well.absellipse(0, .2, .16, .13, Math.PI, 0, true); well.lineTo(.16, -.3); add(new THREE.ShapeGeometry(well, 20), side * .265, 0, -.598, black('#0c0f0f'));
    }
    round(.052, -.125, .51, speed); round(.052, 0, .505, load); round(.052, .13, .51, power); // the top row
    round(.053, -.243, .437, height); round(.052, -.095, .393, height); round(.05, .015, .393, speed); round(.038, .127, .4, power); round(.05, .228, .428, load); round(.026, .313, .405, power);
    add(new THREE.PlaneGeometry(.075, .016), -.355, .378, -.596, black('#c3202a')).rotation.z = .5; add(new THREE.CircleGeometry(.016, 20), .378, .372, -.596, black('#c3202a')); // canopy release, and a knob
    for (let i = 0; i < 4; i++) { add(new THREE.CircleGeometry(.011, 16), -.06 + i * .04, .29, -.596, black('#2a2d2b')); add(new THREE.PlaneGeometry(.006, .02), -.06 + i * .04, .296, -.594, black('#d9dcd6')); } // switches
    add(new THREE.PlaneGeometry(.17, .11), 0, .19, -.596, new THREE.MeshBasicMaterial({ map: paint(170, 110, g => { g.fillStyle = '#0b0d0d'; g.fillRect(0, 0, 170, 110); g.fillStyle = '#1b2023'; g.fillRect(8, 8, 154, 42); g.fillRect(8, 58, 154, 42); g.font = '600 26px Arial'; g.fillStyle = '#f4b52a'; g.fillText('123.450', 28, 39); g.fillStyle = '#7be08a'; g.fillText('1200', 50, 89); }) }));
    add(new THREE.BoxGeometry(.15, .055, .05), 0, .592, -.6, black('#0d0f0f')); add(new THREE.PlaneGeometry(.05, .02), 0, .594, -.574, black('#39403f')); // the box on top
  } else if (bones) { // after a photo of a Panzl's cockpit: one dial either side of the card, the engine monitor under it
    const add = (g, x, y, z, color) => { const o = new THREE.Mesh(g, color.isMaterial ? color : black(color)); o.position.set(x, y, z); front.add(o); };
    const sheet = (h, top, r) => { const p = new THREE.Shape(); p.moveTo(-h, .34); p.lineTo(-h, top - r); p.quadraticCurveTo(-h, top, r - h, top); p.lineTo(h - r, top); p.quadraticCurveTo(h, top, h, top - r); p.lineTo(h, .34); return new THREE.ShapeGeometry(p); };
    add(sheet(.31, .652, .11), 0, 0, -.652, '#4a5054'); add(sheet(.304, .646, .106), 0, 0, -.65, '#1d2224');
    for (const [x, map] of [[-.205, speed], [.205, load]]) { add(new THREE.CircleGeometry(.064, 40), x, .553, -.648, '#07090a'); add(new THREE.CircleGeometry(.058, 40), x, .553, -.646, new THREE.MeshBasicMaterial({ map })); }
    for (const side of [-1, 1]) {
      add(new THREE.CircleGeometry(.013, 20), side * .272, .462, -.646, '#c3202a'); add(new THREE.CircleGeometry(.013, 20), side * .165, .455, -.646, '#8b9296');
      const run = [[.3, .44, -.66], [.485, .46, -.3], [.49, .475, .2], [.49, .5, 1]]; for (let i = 0; i < 3; i++) tube(front, [side * run[i][0], run[i][1], run[i][2]], [side * run[i + 1][0], run[i + 1][1], run[i + 1][2]], .017, '#eceeec');
      tube(front, [side * .31, .47, -.68], [side * .44, .05, -.42], .013, '#eceeec'); tube(front, [side * .485, .46, -.3], [side * .44, .05, -.42], .013, '#eceeec');
    }
    add(new THREE.PlaneGeometry(.2, .13), 0, .42, -.645, new THREE.MeshBasicMaterial({ map: paint(200, 130, g => { g.fillStyle = '#0d1011'; g.fillRect(0, 0, 200, 130); g.fillStyle = '#9db07a'; g.fillRect(24, 22, 152, 40); g.fillStyle = '#1d2a14'; g.font = '600 22px Menlo, monospace'; g.fillText('2700 24.5', 36, 50); g.fillStyle = '#c9cecf'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(40 + i * 40, 96, 9, 0, 7); g.fill(); } }) }));
  } else if (edgy) { // after a photo from the seat of an Edge 540: a wide ribbed panel, with the engine monitor on the right
    const add = (g, x, y, z, m) => { const o = new THREE.Mesh(g, m.isMaterial ? m : black(m)); o.position.set(x, y, z); front.add(o); }, show = (w, h, f) => new THREE.MeshBasicMaterial({ map: paint(w, h, f) });
    const round = (r, x, y, map) => { add(new THREE.CircleGeometry(r * 1.1, 40), x, y, -.72, '#0a0b0c'); add(new THREE.CircleGeometry(r, 40), x, y, -.718, map.isMaterial ? map : new THREE.MeshBasicMaterial({ map })); };
    for (let i = 0; i < 26; i++) add(new THREE.PlaneGeometry(.92, .0025), 0, .1 + i * .018, -.7235, '#332c2d'); // ribs
    round(.062, -.2, .505, speed); round(.043, -.185, .378, power); round(.043, .115, .555, load);
    round(.062, -.045, .52, show(256, 256, g => { g.fillStyle = '#121415'; g.fillRect(0, 0, 256, 256); g.textAlign = 'center'; g.fillStyle = '#dfe3e3'; g.font = '600 26px Arial'; g.fillText('ALTITUDE', 128, 66); g.fillStyle = '#2a1408'; g.fillRect(48, 84, 160, 58); g.fillStyle = '#ff9a2e'; g.font = '700 46px Menlo, monospace'; g.fillText('1640', 128, 129); g.fillStyle = '#e9eded'; g.beginPath(); g.arc(176, 186, 17, 0, 7); g.fill(); }));
    for (const [x, y] of [[.045, .575], [.19, .575], [.055, .4], [.2, .42]]) add(new THREE.CircleGeometry(.021, 24), x, y, -.72, '#050505'); // air vents
    add(new THREE.PlaneGeometry(.095, .042), -.04, .41, -.72, show(190, 84, g => { g.fillStyle = '#1a0503'; g.fillRect(0, 0, 190, 84); g.textAlign = 'center'; g.fillStyle = '#ff5a26'; g.font = '700 52px Menlo, monospace'; g.fillText('00:17', 95, 60); }));
    add(new THREE.PlaneGeometry(.15, .18), .325, .49, -.72, show(300, 360, g => { // the engine monitor
      g.fillStyle = '#6d7568'; g.fillRect(0, 0, 300, 360); g.fillStyle = '#a9b59c'; g.fillRect(18, 18, 264, 290); g.strokeStyle = g.fillStyle = '#1b2418'; g.textAlign = 'center';
      for (const [x, n, v] of [[84, 'MAN', '24.5'], [216, 'RPM', '2700']]) { g.lineWidth = 14; g.setLineDash([5, 4]); g.beginPath(); g.arc(x, 98, 48, Math.PI * .8, Math.PI * 1.9); g.stroke(); g.setLineDash([]); g.font = '700 26px Arial'; g.fillText(v, x, 112); g.font = '600 22px Arial'; g.fillText(n, x, 160); }
      for (let i = 0; i < 6; i++) { const h = 50 + 14 * Math.sin(i * 2); g.fillRect(44 + i * 38, 290 - h, 22, h); } g.fillStyle = '#2b2f28'; for (let i = 0; i < 4; i++) g.fillRect(36 + i * 62, 322, 42, 20);
    }));
    add(new THREE.PlaneGeometry(.17, .032), .32, .37, -.72, show(340, 64, g => { g.fillStyle = '#07090c'; g.fillRect(0, 0, 340, 64); g.fillStyle = '#8fc4ff'; g.font = '600 34px Menlo, monospace'; g.fillText('122.900 123.200', 16, 44); }));
    for (let i = 0; i < 4; i++) add(new THREE.PlaneGeometry(.016, .03), -.395 + i * .034, .47, -.72, i % 2 ? '#c9cecf' : '#a82a1e'); add(new THREE.CircleGeometry(.02, 24), -.335, .4, -.72, '#8b9296');
    for (const side of [-1, 1]) { const run = [[.36, .3, -.7], [.47, .34, -.3], [.475, .37, .2], [.475, .4, 1]]; for (let i = 0; i < 3; i++) tube(front, [side * run[i][0], run[i][1], run[i][2]], [side * run[i + 1][0], run[i + 1][1], run[i + 1][2]], .015, '#c3ccd4'); tube(front, [side * .22, .28, -.7], [side * .4, .02, -.35], .013, '#c3ccd4'); }
  } else { plate(.115, .115, -.21, .5, height); plate(.115, .115, -.34, .46, speed); plate(.115, .115, .21, .5, load); plate(.115, .115, .34, .46, power); plate(.09, .09, -.27, .375, power); plate(.09, .09, .27, .375, speed); }
  // Seams where the cowling comes off, and the propeller, a blur you look through.
  const over = (z, [i, k]) => { const [, top, half] = nose[i], [, top2, half2] = nose[i + 1]; return ring([z, top + (top2 - top) * k, half + (half2 - half) * k]).map(([x, y]) => new THREE.Vector3(x * 1.004, y + .003, z)); };
  const seam = k => over(nose[6][0] + (nose[7][0] - nose[6][0]) * k, [6, k]); strip(seam(.497), seam(.531), pitts ? '#5e0a0e' : cabin ? '#8a5a06' : mono.paint.seam);
  if (lines && !pitts && !cabin) { // painted lines running down the cowling, both sides alike
    const spot = (z, i) => { const p = ring(z), k = Math.floor(i), a = p[k], b = p[k + 1]; return new THREE.Vector3(a[0] + (b[0] - a[0]) * (i - k), a[1] + (b[1] - a[1]) * (i - k) + .012, z[0]); }, row = nose.slice(1, 8), run = (a, b) => (z, k) => a + (b - a) * k / (row.length - 1);
    for (const [[a0, b0], [a1, b1]] of lines.slice(1)) for (const flip of [x => x, x => 32 - x]) strip(row.map((z, k) => spot(z, flip(run(a0, a1)(z, k)))), row.map((z, k) => spot(z, flip(run(b0, b1)(z, k)))), lines[0]);
  }
  if (radial) { // the Sukhoi's metal lip
    const lip = ([z, top, half]) => ring([z, top, half]).map(([x, y]) => new THREE.Vector3(x * 1.003, y + .003, z)); strip(lip(nose[0]), lip(nose[1]), '#aab2b5'); strip(lip(nose[1]), lip(nose[2]), mono.paint.lip);
  }
  const blur = (r0, r1, color, opacity) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 72), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })); m.position.set(0, radial ? 0 : .1, nose[0][0] - .12); front.add(m); };
  blur(.1, 1, '#20262a', .045); blur(1, 1.02, '#ffffff', .05);
  return { group, front, ailerons, radial, edge: pitts || cabin ? [2.15, .5] : [-nose[2][0], nose[2][1] + .005] }; // edge: how far ahead and how high the far end of the cowling is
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

/** What points at the judges before a roll: an arrow toward -z, and past it their five tents, in line as on the ground. */
function buildPointer() {
  const group = new THREE.Group(), arrow = new THREE.Group(), tents = new THREE.Group(), lit = color => new THREE.MeshPhongMaterial({ color, emissive: new THREE.Color(color).multiplyScalar(.45), specular: '#665544', shininess: 40 });
  const hot = lit('#ff5f33'), wall = lit('#1b6dff'), roof = lit('#6aa6ff'), box = new THREE.BoxGeometry(1, .65, 1), top = new THREE.ConeGeometry(.8, .6, 4).rotateY(Math.PI / 4);
  for (const [shape, z] of [[new THREE.CylinderGeometry(.42, .42, 1.8, 20), -.9], [new THREE.ConeGeometry(1.1, 1.7, 28), -2.65]]) { const m = new THREE.Mesh(shape, hot); m.rotation.x = -Math.PI / 2; m.position.z = z; arrow.add(m); }
  for (let i = -2; i <= 2; i++) for (const [shape, color, y] of [[box, wall, 0], [top, roof, .62]]) { const m = new THREE.Mesh(shape, color); m.position.set(0, y, i * 1.4); tents.add(m); }
  group.add(arrow, tents); group.visible = false; return { group, arrow, tents };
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
    land.frustumCulled = sky.frustumCulled = false; sky.renderOrder = -1; this.tents = buildTents(); this.scenery = new Scenery(WRAP); this.outside.add(sky, land, this.tents, this.scenery.group);
    this.daylight = new THREE.DirectionalLight('#fff6e4', 2.1); this.outside.add(this.daylight, new THREE.AmbientLight('#ffffff', 1.5)); this.outside.fog = new THREE.FogExp2(HAZE, 8.6e-5); // for the scenery: close to the ground's own haze
    this.sun = new THREE.DirectionalLight('#fff6e4', 1.7); this.inside.add(this.sun, new THREE.AmbientLight('#ffffff', 1.1), new THREE.HemisphereLight('#dbe9ff', '#8a9468', 1.1));
    this.show = new THREE.Scene(); this.tele = new THREE.PerspectiveCamera(1, 1, 50, 100000); this.models = {};
    this.pointer = buildPointer(); this.show.add(this.pointer.group); this.dial = new THREE.PerspectiveCamera(28, 1, 1, 100);
    this.showSun = new THREE.DirectionalLight('#fff6e4', 2.1); this.show.add(this.showSun, new THREE.AmbientLight('#ffffff', 1.5));
    this.cockpits = {};
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vN; void main(){ vN=position.xy; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: GLARE_F }));
    quad.frustumCulled = false; this.front.add(quad);
    // A see-through window is drawn off screen first, then laid over the main view.
    this.panes = {}; this.glass = new THREE.Scene(); this.pane = { uMap: { value: null }, uOpacity: { value: 1 } };
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.pane, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'uniform sampler2D uMap; uniform float uOpacity; varying vec2 vUv; void main(){ gl_FragColor=vec4(texture2D(uMap,vUv).rgb,uOpacity); }' }));
    sheet.frustumCulled = false; this.glass.add(sheet);
    this.turn = this.down = this.side = 0; this.neck = new Neck(); this.looking = false; this.body = new THREE.Quaternion(); this.m = new THREE.Matrix4();
  }

  /** s: settings, see main.js */
  set(s) {
    const u = this.u, e = s.sunHeight * DEG, a = s.sunSide * DEG;
    u.uHills.value = s.hills * 900; u.uRough.value = s.rough * 260; u.uGlare.value = s.glare; u.uClouds.value = s.clouds;
    u.uSections.value = +s.sections; this.axes = s.axes; u.uLines.value = +s.skyLines;
    u.uSun.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); this.sun.position.copy(u.uSun.value); this.showSun.position.copy(u.uSun.value); this.daylight.position.copy(u.uSun.value); this.scenery.set(u.uHills.value, u.uRough.value);
    if (this.model) this.show.remove(this.model.group); this.model = this.models[s.plane] ||= buildModel(s.plane); this.show.add(this.model.group);
    const kind = s.plane in MONOPLANES || ['pitts', 'decathlon'].includes(s.plane) ? s.plane : '330sc'; if (this.cockpit) this.inside.remove(this.cockpit.group); this.cockpit = this.cockpits[kind] ||= buildCockpit(kind); this.inside.add(this.cockpit.group);
    this.eye = s.eye * .3048; this.fov = s.fov;
    // The airplane stays put whatever your height. From 1 ft 7 in up, the far edge of the cowling sits s.nose degrees below straight ahead.
    // A radial's cowling stays centered on the roll axis instead, and your eye sits .725 m above it: an inch over the drawing, which felt low. The seat settings move it from there.
    // 7: the starting cowling height in settings.js. Below .56 m the cowling would hide the horizon.
    if (this.cockpit.radial) { this.eye = Math.max(.56, .725 + this.eye - EYE + 2.8 * (Math.tan(s.nose * DEG) - Math.tan(7 * DEG))); this.cockpit.front.position.y = 0; }
    else this.cockpit.front.position.y = SEAT - this.cockpit.edge[0] * Math.tan(s.nose * DEG) - this.cockpit.edge[1];
    // In the Edge 540 you sit low, just above its flat cowling, and never so low that it hides the horizon.
    if (kind === 'edge' || kind === 'coats') this.eye = Math.max(this.eye - .09, this.cockpit.front.position.y + .75);
  }

  /** pitch and roll in degrees; look: 'left' | 'forward' | 'right'; along and alt in metres.
   *  heading: see heading.js. insets: small extra views, [{ x, y, w, h, look, opacity }] in page pixels.
 *  gazing: where a pilot would look, [right, up] from aim() in head.js, or null for straight ahead.
 *  where: { x, y, w, h, waiting }, the small map: your airplane with an arrow to the judges. */
  draw({ heading = 0, pitch, roll, along, across, alt, aileron, look, dt, insets = [], judge = null, where = null, gazing = null, tune }) {
    const p = pitch * DEG, r = roll * DEG, f = new THREE.Vector3(0, Math.sin(p), -Math.cos(p)), up0 = new THREE.Vector3(0, Math.cos(p), Math.sin(p)), right0 = new THREE.Vector3(1, 0, 0);
    const right = right0.clone().multiplyScalar(Math.cos(r)).addScaledVector(up0, -Math.sin(r)), up = up0.multiplyScalar(Math.cos(r)).addScaledVector(right0, Math.sin(r));
    this.body.setFromRotationMatrix(this.m.makeBasis(right, up, f.clone().negate())).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading * DEG));
    this.u.uAxes.value = this.axes ? (pitch < 0 ? 2 : 1) : 0;
    if (gazing && look === 'forward') {
      if (this.fresh) this.neck.set(gazing); else if (!this.looking) this.neck.set([-this.turn, -this.down]); // from another view, turn from there
      this.fresh = false; this.looking = true; const [side, high] = this.neck.step(gazing, dt, tune); this.turn = -side; this.down = -high; this.side *= Math.exp(-dt * 11);
    } else { this.looking = this.fresh = false; this.face(look, dt ? 1 - Math.exp(-dt * 11) : 1); }
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, ratio = Math.min(devicePixelRatio, 2);
    if (this.w !== w || this.h !== h || this.ratio !== ratio) { this.w = w; this.h = h; this.ratio = ratio; this.gl.setPixelRatio(ratio); this.gl.setSize(w, h, false); }
    this.far.position.set(0, alt, 0); this.near.position.set(0, this.eye, 0).applyQuaternion(this.body); this.far.position.add(this.near.position); // the roll axis is at 0; you sit above it
    this.cockpit.group.quaternion.copy(this.body);
    // Right stick: right trailing edge up, left one down.
    for (const { hinge, axis, side: s } of this.cockpit.ailerons) hinge.quaternion.setFromAxisAngle(axis, -s * aileron * 25 * DEG);
    const u = this.u, wrap = v => ((v + WRAP / 2) % WRAP + WRAP) % WRAP - WRAP / 2;
    const [x, z] = onGround(heading, along, across).map(wrap); u.uAt.value.set(x, z); u.uAlt.value = alt;
    this.tents.position.set(JUDGES - x, 0, -z); this.tents.visible = this.axes;
    this.scenery.move(x, z, performance.now() / 1000);
    this.gl.setScissorTest(false); this.gl.setViewport(0, 0, w, h);
    if (look === 'judge') this.fromJudge(x, z, alt, aileron, w / h);
    else { this.lean(this.side); this.view(this.turn, this.fov, w / h, this.down); this.lean(0); }
    this.gl.setScissorTest(true);
    for (const { x, y, w: iw, h: ih, look: l, opacity = 1 } of insets) { // y down from the top of the page
      this.gl.setViewport(x, h - y - ih, iw, ih); this.gl.setScissor(x, h - y - ih, iw, ih);
      const pane = opacity < 1 ? this.panes[l] ||= new THREE.WebGLRenderTarget(1, 1, { samples: 4 }) : null;
      if (pane) { pane.setSize(Math.round(iw * ratio), Math.round(ih * ratio)); this.gl.setRenderTarget(pane); }
      if (OVER[l]) { const [turn, down, side] = OVER[l]; this.lean(side); this.view(turn, OVER_FOV, iw / ih, down); this.lean(0); }
      else this.view(TURN[l], 2 * Math.atan(Math.tan(INSET_FOV * DEG / 2) * Math.max(1, 1.5 * ih / iw)) / DEG, iw / ih); // a tall window sees more up and down, not less to the sides
      if (pane) { this.gl.setRenderTarget(null); this.pane.uMap.value = pane.texture; this.pane.uOpacity.value = opacity; this.gl.render(this.glass, this.flat); }
    }
    if (judge) { const { x: left, y: top, w: iw, h: ih } = judge; this.gl.setViewport(left, h - top - ih, iw, ih); this.gl.setScissor(left, h - top - ih, iw, ih); this.fromJudge(x, z, alt, aileron, iw / ih); }
    if (where) this.point(where, toJudges(heading, pitch, roll, [x, alt, z]), h);
    this.gl.setScissorTest(false);
  }

  /** A new roll: look where you should from the first moment. */
  reset() { this.face('forward'); this.fresh = true; }

  /** Turns your head part of the way toward a view, or all the way. */
  face(look, part = 1) {
    const turn = TURN[look] ?? 0, to = OVER[look] ?? [turn, DOWN * Math.abs(turn) / TURN.left, 0];
    [this.turn, this.down, this.side] = [this.turn, this.down, this.side].map((v = 0, i) => v + (to[i] - v) * part);
  }
  lean(side) { this.near.position.set(side, this.eye, 0).applyQuaternion(this.body); }

  /** The airplane as the judges see it. The angle is true; a long lens keeps the airplane the same size. */
  fromJudge(x, z, alt, aileron, aspect) {
    const c = this.tele, { group, ailerons } = this.model;
    c.position.set(JUDGES - x, EYES, -z); // the airplane is at 0, alt, 0
    const far = Math.hypot(c.position.x, alt - EYES, z);
    c.up.set(Math.abs(z) < 1 ? 1 : 0, .2, 0); c.lookAt(0, alt, 0); // coming over their heads, they tip back rather than spin round
    c.fov = 2 * Math.atan(4.6 / far) / DEG; c.aspect = aspect; c.near = 50; c.far = 100000; c.updateProjectionMatrix();
    group.position.set(0, alt, 0); group.quaternion.copy(this.body);
    for (const { hinge, axis, side } of ailerons) hinge.quaternion.setFromAxisAngle(axis, -side * aileron * 25 * DEG);
    const tents = this.tents.visible; this.land.visible = this.tents.visible = this.scenery.group.visible = false; this.gl.clear(); this.gl.render(this.outside, c); this.land.visible = this.scenery.group.visible = true; this.tents.visible = tents; // only sky behind it, from down here
    c.near = far - 20; c.far = far + 20; c.updateProjectionMatrix(); this.gl.clearDepth(); this.gl.render(this.show, c);
  }

  /** Your airplane from behind and above, as you sit in it, with an arrow to the judges. to: from toJudges(). */
  point({ x, y, w, h: ih, waiting }, [right, up, ahead], h) {
    const c = this.dial, { group: plane, ailerons } = this.model, { group, arrow, tents } = this.pointer, dir = new THREE.Vector3(right, up, -ahead), sun = this.showSun.position.clone();
    c.aspect = w / ih; c.fov = 31 * Math.max(1, 1.35 * ih / w);
    // Always from behind, so left is left, but higher, lower or from under the tail: whichever shows the arrow most from the side.
    const from = a => [Math.sin(a * DEG), Math.cos(a * DEG)], cost = a => { const [s, k] = from(a); return Math.abs(-up * s + ahead * k) + (a < 0 ? .5 : 0); }, best = [14, 70, -25].reduce((a, b) => (cost(b) < cost(a) - .05 ? b : a));
    if (waiting || this.tilt === undefined) this.tilt = this.tilt === undefined ? best : this.tilt + (best - this.tilt) * .2; // and it holds still while you roll
    const [rise, back] = from(this.tilt); c.position.set(0, 27.6 * rise, 27.6 * back); c.lookAt(0, 0, 0); c.updateProjectionMatrix();
    plane.position.set(0, 0, 0); plane.quaternion.identity(); for (const { hinge } of ailerons) hinge.quaternion.identity();
    const near = 1 / Math.hypot(right / 4.4, up / 1.6, ahead / 3.6); // clear of the wing, nose or tail
    arrow.position.copy(dir).multiplyScalar(near + (waiting ? .25 * Math.sin(performance.now() / 160) : 0)); arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
    tents.position.copy(dir).multiplyScalar(near + 4.4); tents.quaternion.copy(this.body).invert(); // as they stand on the ground, whichever way up you are
    group.visible = true; this.showSun.position.set(-.4, 1, .6);
    this.gl.setScissorTest(true); this.gl.setViewport(x, h - y - ih, w, ih); this.gl.setScissor(x, h - y - ih, w, ih); this.gl.setClearColor('#26333b', 1); this.gl.clear(); this.gl.setClearColor('#000000', 1); this.gl.render(this.show, c);
    group.visible = false; this.showSun.position.copy(sun); this.gl.setScissorTest(false);
  }

  /** Draws what you see with your head turned this many degrees to the left. */
  view(turn, fov, aspect, down = DOWN * Math.abs(turn) / TURN.left) {
    const head = new THREE.Quaternion().setFromEuler(new THREE.Euler(-down * DEG, turn * DEG, 0, 'YXZ')), u = this.u, t = Math.tan(fov * DEG / 2);
    for (const c of [this.far, this.near]) { c.aspect = aspect; c.fov = fov; c.updateProjectionMatrix(); c.quaternion.copy(this.body).multiply(head); }
    u.uTan.value.set(t * aspect, t); u.uSunCam.value.copy(u.uSun.value).applyQuaternion(this.far.quaternion.clone().invert());
    this.gl.clear(); this.gl.render(this.outside, this.far); this.gl.render(this.front, this.flat); this.gl.clearDepth(); this.gl.render(this.inside, this.near); // the airplane hides the sun
  }
}
