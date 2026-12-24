import { World, TURN } from './world.js';
import { Input } from './input.js';
import { Sound } from './sound.js';
import { Roller, Demo, AIRPLANES, STEP } from './airplane.js';
import { LINES, KINDS, randomCall, parse, callText, stopsFor, catalogNumber, kFactor, legal } from './rolls.js';
import { symbol } from './symbol.js';
import { judge } from './judge.js';
import { chart } from './chart.js';
import { load, save, fromLink, toLink } from './settings.js';

const $ = id => document.getElementById(id), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const text = (id, s) => { const e = $(id); if (e.textContent !== s) e.textContent = s; };

let s = fromLink(location.hash, load());
if (location.hash) { save(s); history.replaceState(null, '', location.pathname + location.search); }
const world = new World($('view')), sound = new Sound();
const input = new Input({ next: () => next(), again: () => again(), look: v => setLook(v) });
world.set(s); sound.on = s.sound;

let call, stops, base, look, plane, demo, samples, result, shownStops, doneAt, simT, flown, flying = false, gust = 0, tally = [];
const pitchOf = l => LINES[l].pitch;

function next() {
  if (!flying) return;
  const one = parse(s.one), last = call ? `${call.line} ${callText(call.rolls)}` : '';
  const c = one ? { line: s.lines[Math.floor(Math.random() * s.lines.length)], rolls: one } : randomCall(s, last);
  if (!c) { text('hint', 'No roll fits those settings. Pick more kinds of rolls or lines.'); return; }
  c.inverted = s.start === 'inverted' || (s.start === 'mix' && Math.random() < 0.5);
  call = c; begin();
}
function again() { if (flying && call) begin(); }
function showMe() { if (flying && call) { begin(); demo = new Demo(stops, s.rate); } }

function begin() {
  stops = stopsFor(call.rolls); base = call.inverted ? 180 : 0; plane = new Roller(s.rate, s.lag); demo = null; samples = []; result = null; shownStops = 0; doneAt = null; flown = 0; gust = 0;
  look = s.looks[call.line]; world.turn = TURN[look]; simT = performance.now() / 1000;
  $('symbol').innerHTML = symbol(call.line, call.rolls); world.cockpit.card($('symbol').innerHTML);
  text('line', `${LINES[call.line].name}${call.inverted ? ', start inverted' : ''}`); text('rolls', callText(call.rolls));
  text('cat', call.rolls.map(r => `${catalogNumber(r, call.line)}  K ${kFactor(r, call.line)}`).join('   +   '));
  $('dots').replaceChildren(...stops.map((x, i) => el('li', i && stops[i - 1].group !== x.group ? 'apart' : '', `${x.size}°`)));
  $('result').hidden = true; $('stick').hidden = false; $('hint').hidden = false; syncLook();
  const cut = $('cut'); cut.className = 'on'; void cut.offsetWidth; cut.className = '';
}

function setLook(v) { if (!call) return; look = v; s.looks[call.line] = v; save(s); syncLook(); }
/** Small views beside the main one, for the corner of your eye. Looking ahead you get both wingtips;
 *  looking at a wingtip you get the nose, on the side it would be. */
const SIDES = { forward: { left: 'left', right: 'right' }, left: { right: 'forward' }, right: { left: 'forward' } };
let insets = [];
function layoutSides() {
  insets = [];
  for (const side of ['left', 'right']) {
    const box = $(`side-${side}`), to = s.sides && flying ? SIDES[look][side] : null; box.hidden = !to; if (!to) continue;
    box.firstElementChild.textContent = { left: 'Left wing', right: 'Right wing', forward: 'Ahead' }[to]; box.onclick = () => { setLook(to); box.blur(); };
    const r = box.getBoundingClientRect(); if (r.width > 60 && r.height > 60) insets.push({ x: r.left + 2, y: r.top + 2, w: r.width - 4, h: r.height - 4, look: to });
  }
}
addEventListener('resize', layoutSides);
function syncLook() { layoutSides(); for (const r of document.querySelectorAll('#look input')) r.checked = r.value === look; }

const off = e => `${Math.abs(e).toFixed(Math.abs(e) < 9.5 ? 1 : 0)}° ${e > 0 ? 'over' : 'short'}`;
function showStops() {
  while (shownStops < result.stops.length) {
    const x = result.stops[shownStops], li = $('dots').children[shownStops++];
    li.classList.add(x.onGoal ? 'good' : 'off'); li.textContent = x.onGoal ? `✓ ${Math.abs(x.error).toFixed(1)}°` : off(x.error); sound.stop(x.onGoal);
  }
}

function finish(now) {
  doneAt = now;
  const mine = !demo, n = result.stops.length, good = result.stops.filter(x => x.onGoal && x.held).length;
  if (mine) tally.push({ stops: result.stops, all: stops.length, good, mark: result.score, zero: !!result.zero });
  text('r-score', result.zero ? 'HZ' : result.score.toFixed(1));
  text('r-say', result.zero || `${demo ? 'Demonstration: ' : ''}${good} of ${stops.length} ${stops.length === 1 ? 'stop' : 'stops'} on goal and steady`);
  $('r-marks').replaceChildren(...result.marks.map(m => { const li = el('li'); li.append(el('b', '', `−${m.points}`), el('span', '', m.text)); return li; }));
  $('r-table').tBodies[0].replaceChildren(...result.stops.map((x, i) => {
    const tr = el('tr'), ms = Math.round(x.late);
    for (const c of [`${i + 1}`, off(x.error), Math.abs(ms) < 4 ? 'on time' : `${Math.abs(ms)} ms ${ms > 0 ? 'late' : 'early'}`, x.held ? 'steady' : `${x.moved.toFixed(1)}° ${x.kind}`, x.pause === null ? '' : `${x.pause.toFixed(2)} s`]) tr.append(el('td', '', c));
    return tr;
  }));
  $('stick').hidden = true; $('hint').hidden = true; $('result').hidden = false;
  chart($('chart'), samples, result, stops); if (mine) showTally();
}

function showTally() {
  const all = tally.filter(t => !t.zero).flatMap(t => t.stops), wanted = tally.reduce((n, t) => n + t.all, 0), good = tally.reduce((n, t) => n + t.good, 0);
  const mean = (l, f) => l.reduce((a, x) => a + f(x), 0) / l.length;
  text('s-goal', wanted ? `${good} of ${wanted}` : '–'); text('s-miss', all.length ? `${mean(all, x => Math.abs(x.error)).toFixed(1)}°` : '–'); text('s-mark', tally.length ? mean(tally, t => t.mark).toFixed(1) : '–');
  const late = all.length ? mean(all, x => x.late) : 0;
  text('s-tend', all.length < 3 ? (tally.length ? 'A few more to see a habit' : 'No attempts yet') : Math.abs(late) < 5 ? 'No habit: early as often as late' : `You let go ${Math.abs(late).toFixed(0)} ms ${late > 0 ? 'late' : 'early'} on average`);
}

/** The little radio in the corner: your real sticks, live. */
function miniRadio() {
  const m = $('mini'), pad = input.pad, k = input.ready && input.sticks;
  m.classList.toggle('on', !!k); m.classList.toggle('found', !!pad && !k);
  text('m-say', k ? 'Radio connected' : pad ? 'Radio found. Click to set it up' : 'No radio yet. Plug it in and move a stick');
  const put = (id, cx, x, y) => { const [l, c] = $(id).children, X = (cx + x * 19).toFixed(1), Y = (52 - y * 19).toFixed(1); l.setAttribute('x2', X); l.setAttribute('y2', Y); c.setAttribute('cx', X); c.setAttribute('cy', Y); };
  put('m-left', 44, k ? k.rud : 0, k ? k.thr * 2 - 1 : 0); put('m-right', 126, k ? k.ail : 0, k ? -k.ele : 0);
}

let lastFrame = 0, ail = 0;
function frame(ms) {
  requestAnimationFrame(frame); miniRadio(); $('stick').classList.toggle('spare', input.ready && !demo);
  const now = performance.now() / 1000, dt = Math.min(0.1, (ms - lastFrame) / 1000); lastFrame = ms;
  if (!flying) { idle(dt, now); return; }
  if (now - simT > 0.25) simT = now - 0.02; // the tab was away
  while (simT + STEP <= now) {
    simT += STEP; flown += STEP;
    const hand = input.at(simT); ail = demo ? demo.next() : hand;
    if (s.bumps) gust += (-gust / 0.35) * STEP + s.bumps * 70 * Math.sqrt(STEP) * (Math.random() + Math.random() + Math.random() - 1.5) * 2;
    plane.step(ail, gust);
    if (doneAt === null) samples.push({ t: simT, a: plane.angle, p: plane.p, ail: plane.ail });
  }
  if (doneAt === null && samples.length) {
    result = judge(samples, stops, { rate: s.rate, goal: s.goal, steady: s.steady });
    if (result.state === 'ready' && samples.length > 960) samples.splice(0, samples.length - 480);
    showStops(); if (result.state === 'done') finish(now);
    text('hint', demo ? 'Watch: this is the perfect one' : result.state === 'ready' && input.pad && !input.ready ? 'Radio found but not set up. Click the little radio to set it up' : '');
  } else if (doneAt !== null) {
    const hold = !s.auto || !$('settings').hidden || $('result').matches(':hover') || (demo && doneAt === null);
    if (hold) doneAt = Math.max(doneAt, now - 0.01);
    const left = 1 - (now - doneAt) / 4.5; $('wait').style.transform = `scaleX(${hold ? 0 : Math.max(0, left)})`;
    if (left <= 0 && Math.abs(input.at(simT)) < 0.05) demo ? again() : next();
  }
  sound.air(Math.min(1, Math.abs(plane.p) / s.rate)); $('stick').firstElementChild.style.left = `${50 + plane.ail * 46}%`;
  world.draw({ ...place(call.line, flown), roll: base + plane.angle, aileron: plane.ail, look, dt, insets });
}

/** Where the airplane is after t seconds on a line. Speed bleeds off so a long wait never runs out of sky. */
function place(line, t) {
  const p = pitchOf(line) * Math.PI / 180, clear = 420 + s.hills * 900 + s.rough * 260;
  if (!p) return { pitch: 0, along: 88 * t, across: 0, alt: clear + 120 };
  const d = 80 * 22 * (1 - Math.exp(-t / 22));
  return { pitch: pitchOf(line), along: d * Math.cos(p), across: 0, alt: p > 0 ? clear + d * Math.sin(p) : clear + 1760 * Math.sin(-p) - d * Math.sin(-p) };
}
function idle(dt, now) { flown = (flown || 0) + dt; world.draw({ ...place('level', flown), roll: 0, aileron: 0, look: 'forward', dt }); if (Math.floor(now * 2) !== idle.was) { idle.was = Math.floor(now * 2); radioLine(); } }

function radioLine() {
  const r = $('radio'), pad = input.pad; r.classList.toggle('on', input.ready); $('setup').textContent = input.ready ? 'Radio setup' : 'Set up my radio';
  text('radio', input.ready ? (input.own ? 'Your radio is ready.' : 'Your Spektrum radio is ready. Set it up to match your exact stick travel or to use its switches.') : pad ? 'Radio found. Set it up once and it is remembered.' : 'No radio seen yet. Plug it in by USB and move a stick, or fly with the arrow keys.');
}

// ---------- settings ----------
const change = (k, v) => { s[k] = v; save(s); world.set(s); };
const redo = () => { if (flying) { const ok = parse(s.one) || (call && s.lines.includes(call.line) && call.rolls.every(r => s.kinds.some(k => KINDS[k].has(r))) && (s.rules === 'catalog' || legal(call.rolls, call.line)) && !(s.combos === 'none' && call.rolls[1]) && !(s.combos === 'all' && !call.rolls[1])); if (ok && !s.one) again(); else next(); } };
function choices(name, list, key, multi, after) {
  const box = el('div', 'opts'); box.role = 'group'; box.setAttribute('aria-label', name);
  for (const [value, title] of list) {
    const l = el('label'), i = el('input'); i.type = multi ? 'checkbox' : 'radio'; i.name = key; i.value = value; i.checked = multi ? s[key].includes(value) : s[key] === value;
    i.onchange = () => { if (multi) { const on = [...box.querySelectorAll(':checked')].map(x => x.value); if (!on.length) { i.checked = true; return; } change(key, on); } else change(key, value); after?.(); };
    l.append(i, title); box.append(l);
  }
  return box;
}
function slide(title, key, [min, max, step], show, after) {
  const l = el('label', 'slide'), o = el('output'), i = el('input'); i.type = 'range'; Object.assign(i, { min, max, step }); i.value = s[key]; o.textContent = show(s[key]);
  i.oninput = () => { change(key, +i.value); o.textContent = show(s[key]); after?.(); }; l.append(el('span', '', title), o, i); l.input = i; return l;
}
function check(title, key, after) { const l = el('label', 'check'), i = el('input'); i.type = 'checkbox'; i.checked = s[key]; i.onchange = () => { change(key, i.checked); after?.(); }; l.append(i, title); return l; }

function planePicker(after) {
  const box = el('div'), rate = slide('Roll rate', 'rate', [90, 500, 5], v => `${v}°/s`, () => { if (AIRPLANES.find(a => a.id === s.plane).rate !== s.rate) { change('plane', 'own'); own(); } after?.(); });
  const own = () => { for (const i of picks.querySelectorAll('input')) i.checked = i.value === s.plane; };
  const picks = choices('Airplane', AIRPLANES.map(a => [a.id, a.id === 'own' ? a.name : `${a.name}, ${a.rate}`]), 'plane', false, () => { const a = AIRPLANES.find(x => x.id === s.plane); if (a.id !== 'own') { change('rate', a.rate); rate.input.value = a.rate; rate.querySelector('output').textContent = `${a.rate}°/s`; } after?.(); });
  box.append(picks, rate); return box;
}

function buildSettings() {
  const f = $('fields'), h = t => el('h3', '', t), p = t => el('p', '', t), pct = v => `${Math.round(v * 100)}%`;
  const one = el('input'); one.type = 'text'; one.value = s.one; one.placeholder = '1 3/4, 3x4'; one.setAttribute('aria-label', 'Practice one roll');
  const oneSay = p(''); const sayOne = () => { const r = parse(one.value), blank = !one.value.trim(); oneSay.className = r || blank ? '' : 'wrong'; oneSay.textContent = blank ? 'Leave empty for random rolls. A comma means opposite: 1 3/4, 3x4' : r ? `Always ${callText(r)}. Clear this for random rolls.` : 'Not a catalog roll. Try 1/2, 1 1/4, 2x4 or 4x8, with a comma for opposite.'; return blank || r; };
  one.oninput = () => { if (sayOne()) { change('one', one.value.trim()); redo(); } }; sayOne();
  const lead = p(''), sayLead = () => { const n = input.updates; lead.textContent = `The airplane rolls about ${Math.round(s.rate * s.lag)}° more after you centre the stick.${n && n < 60 ? ` Your radio reports ${n} times a second, which blurs a stop by about 1 to 2°, or up to ${Math.round(s.rate / n / 2)}° if the stick snaps to centre by itself.` : ''}`; }; sayLead();
  const link = el('button', '', 'Copy a link to these settings'), said = p('Send it to a teammate and they get the same airplane, rolls and scenery.');
  link.onclick = async () => { const url = toLink(s, location.origin + location.pathname); try { await navigator.clipboard.writeText(url); said.textContent = 'Copied.'; } catch { said.textContent = url; } };
  const setup = el('a', 'button', 'Radio setup'); setup.href = 'setup/';
  f.replaceChildren(
    h('Airplane'), planePicker(() => { sayLead(); redo(); }), slide('Roll starts and stops in', 'lag', [0.03, 0.2, 0.002], v => `${Math.round(v * 1000)} ms`, () => { sayLead(); redo(); }), lead,
    h('Rolls'), choices('Kinds of rolls', Object.entries(KINDS).map(([k, v]) => [k, v.name]), 'kinds', true, redo),
    choices('Opposite rolls', [['none', 'No opposite rolls'], ['some', 'Some opposite'], ['all', 'Always opposite']], 'combos', false, redo),
    choices('Which rolls are allowed', [['unlimited', 'Unlimited contest rules'], ['catalog', 'Anything in the catalog']], 'rules', false, redo), one, oneSay,
    h('Lines'), choices('Lines', Object.entries(LINES).map(([k, v]) => [k, v.name]), 'lines', true, redo), choices('Start', [['upright', 'Start upright'], ['inverted', 'Inverted'], ['mix', 'Either']], 'start', false, () => next()),
    h('Goal'), slide('Stop within', 'goal', [1, 10, 0.5], v => `${v}°`), slide('Then stay within', 'steady', [1, 10, 0.5], v => `${v}°`), check('Call the next roll by itself', 'auto'),
    h('Ground and sky'), check('Section lines', 'sections'), check('Aerobatic box and its two axes', 'axes'), check('Lines in the sky: horizon, 45° and both axes', 'skyLines'),
    slide('Hills', 'hills', [0, 1, 0.05], pct), slide('Uneven ground', 'rough', [0, 1, 0.05], pct), slide('Sun glare', 'glare', [0, 1, 0.05], pct), slide('Sun height', 'sunHeight', [3, 60, 1], v => `${v}°`), slide('Sun direction', 'sunSide', [-180, 180, 5], v => (v ? `${Math.abs(v)}° ${v > 0 ? 'right' : 'left'}` : 'dead ahead')), slide('Clouds', 'clouds', [0, 1, 0.05], pct), slide('Bumpy air', 'bumps', [0, 1, 0.05], pct),
    h('Your seat'), slide('Eye height above the wing', 'eye', [1, 4, 0.25], v => `${v} ft`), slide('Cowling below straight ahead', 'nose', [3, 14, 0.5], v => `${v}°`), slide('Width of view', 'fov', [40, 90, 1], v => `${v}°`), check('Side windows, for the corner of your eye', 'sides', layoutSides), check('Sound', 'sound', () => sound.set(s.sound)),
    h('Share and radio'), link, said, setup);
}
function toggle(open = $('settings').hidden) { if (open) buildSettings(); $('settings').hidden = !open; $('open').setAttribute('aria-expanded', open); (open ? $('close') : $('open')).focus({ preventScroll: true }); if (!open) document.activeElement.blur(); }

function fly() { flying = true; document.body.classList.remove('starting'); $('start').hidden = true; sound.start(); document.activeElement.blur(); next(); }
$('go').onclick = fly; $('open').onclick = () => toggle(); $('close').onclick = () => toggle(false);
for (const [id, f] of [['next', next], ['again', again], ['show', showMe]]) $(id).onclick = e => { f(); e.currentTarget.blur(); };
$('reset').onclick = e => { tally = []; showTally(); e.currentTarget.blur(); };
for (const r of document.querySelectorAll('#look input')) r.onchange = () => { setLook(r.value); r.blur(); };
addEventListener('hashchange', () => location.reload()); // a teammate's link opened over this page
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  if (e.code === 'Escape' && !$('settings').hidden) { toggle(false); return; }
  if (/INPUT|SELECT|BUTTON|^A$/.test(e.target.tagName)) return;
  if (!flying) { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); fly(); } return; }
  const act = { Space: again, Enter: next, KeyN: next, KeyD: showMe, KeyS: () => toggle(), KeyM: () => { change('sound', !s.sound); sound.set(s.sound); }, Digit1: () => setLook('left'), Digit2: () => setLook('forward'), Digit3: () => setLook('right') }[e.code];
  if (act) { e.preventDefault(); act(); }
});
const view = $('view');
view.onpointerdown = e => { if (e.pointerType === 'touch') { view.setPointerCapture(e.pointerId); input.setTouch(e.clientX < innerWidth / 2 ? -1 : 1); } };
view.onpointerup = view.onpointercancel = e => { if (e.pointerType === 'touch') input.setTouch(0); };
$('planes').append(planePicker()); document.body.classList.add('starting');
requestAnimationFrame(frame);
Object.assign(window, { rollSim: { world, get state() { return { call, result, tally, look, updates: input.updates }; }, set(text, line, inverted = false) { call = { line, rolls: parse(text), inverted }; begin(); } } });
