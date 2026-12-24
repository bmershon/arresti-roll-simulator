import { World, TURN } from './world.js';
import { Input } from './input.js';
import { Sound } from './sound.js';
import { Roller, Demo, AIRPLANES, STEP } from './airplane.js';
import { LINES, KINDS, randomCall, parse, callText, stopsFor, catalogNumber, kFactor, legal, calls, kindsOn, linesOn } from './rolls.js';
import { symbol } from './symbol.js';
import { story, span, caption, tape } from './replay.js';
import { FLYABLE, ghost } from './figures.js';
import { judge } from './judge.js';
import { load, save, fromLink, toLink } from './settings.js';

const $ = id => document.getElementById(id), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const text = (id, s) => { const e = $(id); if (e.textContent !== s) e.textContent = s; };

let s = fromLink(location.hash, load());
if (location.hash) save(s);
/** The address always holds the settings, so a bookmark or a copied address brings them back. */
const address = () => toLink(s, location.origin + location.pathname + location.search);
const bake = () => { try { history.replaceState(null, '', address()); } catch { /* too many changes at once for this browser */ } };
let baking = 0; bake();
const world = new World($('view')), sound = new Sound();
const input = new Input({ next: () => leave(next), again: () => leave(again), look: v => setLook(v) });
world.set(s); sound.on = s.sound;

let call, stops, base, look, plane, demo, samples, result, shownStops, doneAt, simT, went = 0, speed = 0, setup = 0, flying = false, gust = 0, tally = [];
const pitchOf = l => LINES[l].pitch;

const fits = c => c.rolls.every(r => kindsOn(s.on, c.line).some(k => KINDS[k].has(r))) && !(s.combos === 'none' && c.rolls[1]) && !(s.combos === 'all' && !c.rolls[1]);
const upDown = line => line === 'up' || line === 'down'; // upright and inverted mean nothing there
const starts = c => upDown(c.line) || s.start === 'mix' || c.inverted === (s.start === 'inverted');
/** A line from a real figure. On each line, every different call is as likely as any other, however many figures use it. */
function figureCall(last) {
  const name = c => `${c.line} ${c.inverted} ${callText(c.rolls)}`, pick = l => l[Math.floor(Math.random() * l.length)];
  let all = FLYABLE.filter(c => fits(c) && starts(c)); const two = all.filter(c => c.rolls[1]), one = all.filter(c => !c.rolls[1]);
  if (two.length && one.length) all = Math.random() < 0.5 ? two : one;
  if (all.length) { const line = pick([...new Set(all.map(c => c.line))]); all = all.filter(c => c.line === line); } // every line gets its turn
  const names = [...new Set(all.map(name))], fresh = names.filter(n => n !== last), n = pick(fresh.length ? fresh : names);
  return n ? { ...pick(all.filter(c => name(c) === n)) } : null;
}
function next() {
  if (!flying) return;
  const one = parse(s.one), last = call ? `${call.line} ${s.rules === 'figures' ? `${call.inverted} ` : ''}${callText(call.rolls)}` : '';
  const lines = linesOn(s.on);
  const c = one ? lines.length ? { line: lines[Math.floor(Math.random() * lines.length)], rolls: one } : null : s.rules === 'figures' ? figureCall(last) : randomCall(s, last);
  if (!c) { clearTimeout(leaving); leaving = 0; $('cut').className = ''; $('result').classList.remove('leaving'); text('hint', 'No roll fits those settings. Turn on more in the rolls table.'); return; }
  if (!c.figure) c.inverted = !upDown(c.line) && (s.start === 'inverted' || (s.start === 'mix' && Math.random() < 0.5));
  call = c; begin();
  const card = $('call'); card.classList.remove('fresh'); void card.offsetWidth; card.classList.add('fresh');
}
/** Into cloud, then do(): the reset happens where you cannot see it. The latest request wins. */
let leaving = 0;
function leave(act, ms = 200) {
  if (!flying) return;
  clearTimeout(leaving); $('cut').className = 'out'; $('result').classList.add('leaving');
  leaving = setTimeout(() => { leaving = 0; act(); }, ms);
}
function again() { if (flying && call) begin(); }
function showMe() { if (flying && call) { begin(); demo = new Demo(stops, s.rate); } }

function begin() {
  stops = stopsFor(call.rolls); base = call.inverted ? 180 : 0; plane = new Roller(s.rate, s.lag); demo = null; samples = []; result = null; shownStops = 0; doneAt = null; setup = SETUP; speed = entry(pitchOf(call.line)); went = -SETUP * speed; sunk = 0; stopFilm(); $('tape').innerHTML = ''; gust = 0;
  look = 'forward'; world.turn = TURN[look]; simT = performance.now() / 1000;
  $('symbol').innerHTML = symbol(call.line, call.rolls, call.inverted);
  text('line', `${LINES[call.line].name}${upDown(call.line) ? '' : call.inverted ? ', start inverted' : ', start upright'}`); text('rolls', callText(call.rolls));
  text('cat', call.rolls.map(r => `${catalogNumber(r, call.line)}${r.flick ? '' : `  K ${kFactor(r, call.line)}`}`).join('   +   '));
  const f = call.figure; $('source').hidden = !f; $('ghost').innerHTML = f ? ghost(f) : ''; text('from', f ? `${f.title}, K ${f.k}` : '');
  for (const i of $('ghost').querySelectorAll('image')) i.onerror = () => { $('source').hidden = true; }; // the drawings may not be there
  $('dots').classList.toggle('many', stops.length > 5); $('dots').replaceChildren(...stops.map((x, i) => el('li', i && stops[i - 1].group !== x.group ? 'apart' : '', `${x.size}°`)));
  $('result').hidden = true; $('stick').hidden = false; $('hint').hidden = false; syncLook();
  clearTimeout(leaving); leaving = 0; $('result').classList.remove('leaving');
  const cut = $('cut'); cut.className = 'on'; void cut.offsetWidth; cut.className = '';
}

function setLook(v) { if (!call) return; look = v; syncLook(); }
/** Small views beside the main one, for the corner of your eye. Looking ahead you get both wingtips;
 *  looking at a wingtip you get the nose, on the side it would be. */
const SIDES = { forward: { left: 'left', right: 'right' }, left: { right: 'forward' }, right: { left: 'forward' } };
let insets = [], judgeBox = null;
/** Looking ahead on these lines the horizon runs out past the side windows, so they fade to let it through. */
const SEE_THROUGH = ['level', 'down45'], FAINT = 0.2;
/** H puts the side windows, the judges' view and the figure away, for a clear look ahead, and brings them back. */
let bare = false;
const hideViews = () => { bare = !bare; document.body.classList.toggle('bare', bare); $('views').setAttribute('aria-pressed', bare); layoutSides(); };
function layoutSides() {
  const faint = look === 'forward' && SEE_THROUGH.includes(call?.line), opacity = faint ? FAINT : 1; document.body.classList.toggle('faint', faint);
  insets = []; $('judge').hidden = !(s.judge && flying && !bare);
  const j = $('judge').getBoundingClientRect(); judgeBox = j.width > 60 && j.height > 60 ? { x: j.left + 2, y: j.top + 2, w: j.width - 4, h: j.height - 4 } : null;
  for (const side of ['left', 'right']) {
    const box = $(`side-${side}`), to = s.sides && flying && !bare ? SIDES[look][side] : null; box.hidden = !to; if (!to) continue;
    box.firstElementChild.textContent = { left: 'Left wing', right: 'Right wing', forward: 'Ahead' }[to]; box.onclick = () => { setLook(to); box.blur(); };
    const r = box.getBoundingClientRect(); if (r.width > 60 && r.height > 60) insets.push({ x: r.left + 2, y: r.top + 2, w: r.width - 4, h: r.height - 4, look: to, opacity });
  }
  for (const side of ['left', 'right']) {
    const box = $(`over-${side}`); box.hidden = !(s.sides && flying && !bare);
    const r = box.getBoundingClientRect(); if (r.width > 60 && r.height > 60) insets.push({ x: r.left + 2, y: r.top + 2, w: r.width - 4, h: r.height - 4, look: `over-${side}`, opacity });
  }
}
addEventListener('resize', layoutSides);
function syncLook() { layoutSides(); for (const r of document.querySelectorAll('#look input')) r.checked = r.value === look; }

const off = e => `${Math.abs(e).toFixed(Math.abs(e) < 9.5 ? 1 : 0)}° ${e > 0 ? 'over' : 'short'}`;
function showStops(upTo = result.stops.length) {
  while (shownStops < upTo) {
    const x = result.stops[shownStops], li = $('dots').children[shownStops++];
    li.classList.add(x.onGoal ? 'good' : 'off'); li.textContent = stops.length > 5 ? (x.onGoal ? '✓' : `${x.error > 0 ? '+' : '−'}${Math.abs(x.error).toFixed(0)}°`) : x.onGoal ? `✓ ${Math.abs(x.error).toFixed(1)}°` : off(x.error); sound.stop(x.onGoal);
  }
}

/** The flight just flown, again in real time: { s, parts, from, to, start, i, move }. */
let film = null, sunk = 0;
const watch = () => { if (!leaving) replay(performance.now() / 1000, 0, true); };
function stopFilm() { film = null; document.body.classList.remove('replaying'); }
function replay(now, wait = 0, seen = false) { // seen: the marks are already up, so they stay up
  if (doneAt === null || demo || sunk || !samples.length) return;
  const parts = story(samples, result), when = span(samples, parts);
  film = { ...when, parts, start: now + wait, i: 0, lit: -1, seen, move: tape($('tape'), samples, parts, when) }; film.move(when.from);
  $('result').hidden = false; document.body.classList.toggle('replaying', !seen);
}
/** This moment of the replay, or null before it starts. Ends it when the recording runs out. */
function filmed(now) {
  if (!film || now < film.start) return null;
  const t = film.from + now - film.start;
  if (film.lit < 0) { // back to the start, through a puff of cloud
    film.lit = 0; const cut = $('cut'); cut.className = 'on'; void cut.offsetWidth; cut.className = '';
    [...$('dots').children].forEach((li, i) => { li.classList.remove('good', 'off'); li.textContent = `${stops[i].size}°`; }); shownStops = 0;
  }
  while (film.i < samples.length - 1 && samples[film.i + 1].t <= t) film.i++;
  while (film.lit < film.parts.length && film.parts[film.lit].t1 <= t) { film.lit++; showStops(film.lit); }
  film.move(t); const x = samples[film.i];
  if (t >= film.to) { went = x.went; speed = x.speed; plane.angle = x.a; plane.p = x.p; gust = 0; showStops(); doneAt = now;
    if (s.auto) stopFilm(); else { Object.assign(film, { start: now + 1.5, i: 0, lit: -1, seen: true }); document.body.classList.remove('replaying'); } // round and round until Enter or Space
  }
  return { ...x, text: film ? caption(film.parts, t, result.wrong, film.to) : '' };
}

function finish(now) {
  doneAt = now;
  const mine = !demo, n = result.stops.length, good = result.stops.filter(x => x.onGoal && x.held).length;
  if (mine) tally.push({ stops: result.stops, all: stops.length, good, mark: result.score, wrong: !!result.wrong });
  text('r-score', result.wrong ? '' : result.score.toFixed(1));
  text('r-say', result.wrong || `${demo ? 'Demonstration: ' : ''}${good} of ${stops.length} ${stops.length === 1 ? 'stop' : 'stops'} on goal and steady`);
  $('r-marks').replaceChildren(...result.marks.map(m => { const li = el('li'); li.append(el('b', '', `−${m.points}`), el('span', '', m.text)); return li; }));
  $('rewatch').hidden = !mine; $('stick').hidden = true; $('hint').hidden = true; $('result').hidden = false;
  if (mine) { showTally(); if (s.replay) replay(now, 0.6); }
}

function showTally() {
  const all = tally.filter(t => !t.wrong).flatMap(t => t.stops), wanted = tally.reduce((n, t) => n + t.all, 0), good = tally.reduce((n, t) => n + t.good, 0);
  const mean = (l, f) => l.reduce((a, x) => a + f(x), 0) / l.length;
  text('s-goal', wanted ? `${good} of ${wanted}` : '–'); text('s-miss', all.length ? `${mean(all, x => Math.abs(x.error)).toFixed(1)}°` : '–'); const marked = tally.filter(t => !t.wrong); text('s-mark', marked.length ? mean(marked, t => t.mark).toFixed(1) : '–');
  const late = all.length ? mean(all, x => x.late) : 0;
  text('s-tend', all.length < 3 ? (tally.length ? 'A few more to see a habit' : 'No attempts yet') : Math.abs(late) < 5 ? 'No habit: early as often as late' : `${Math.abs(late).toFixed(0)} ms ${late > 0 ? 'late' : 'early'} on average`);
}

/** The little radio in the corner: your real sticks, live. */
function miniRadio(shown) {
  const m = $('mini'), pad = input.pad, k = input.ready && input.sticks;
  m.classList.toggle('on', !!k); m.classList.toggle('found', !!pad && !k);
  text('m-say', k ? 'Radio connected' : pad ? 'Radio found. Click to set it up' : 'No radio. Fly with the ← → keys, or plug one in');
  const put = (id, cx, x, y) => { const [l, c] = $(id).children, X = (cx + x * 19).toFixed(1), Y = (52 - y * 19).toFixed(1); l.setAttribute('x2', X); l.setAttribute('y2', Y); c.setAttribute('cx', X); c.setAttribute('cy', Y); };
  put('m-left', 44, k ? k.rud : 0, k ? k.thr * 2 - 1 : 0); put('m-right', 126, shown ? shown.ail : k ? k.ail : 0, k ? -k.ele : 0);
}

/** Arrow keycaps light up while held, so it is plain that they fly the airplane. */
const arrows = document.querySelectorAll('[data-key]'), touchOnly = matchMedia('(hover:none) and (pointer:coarse)');
/** Without a keyboard, name the buttons instead of the keys. */
const tap = t => touchOnly.matches ? t.replace(/Enter to (re)?fly( it)?/, 'Tap Refly').replace(/V to watch (it|again)[.,] /, '').replace(/Space for/, 'Tap New roll for') : t;
function showKeys(shown) { for (const k of arrows) k.classList.toggle('down', shown ? shown.keys.includes(k.dataset.key) : input.keys.has(k.dataset.key)); }

let lastFrame = 0, ail = 0;
function frame(ms) {
  requestAnimationFrame(frame); $('stick').classList.toggle('spare', input.ready && !demo);
  const now = performance.now() / 1000, dt = Math.min(0.1, (ms - lastFrame) / 1000); lastFrame = ms;
  const past = flying ? filmed(now) : null; miniRadio(past); showKeys(past);
  if (!flying) { idle(dt, now); return; }
  if (now - simT > 0.25) simT = now - 0.02; // the tab was away
  while (simT + STEP <= now) {
    simT += STEP;
    if (setup > 0) { setup -= STEP; went += speed * STEP; input.at(simT); continue; } // the stick does nothing yet
    if (past) { input.at(simT); continue; } // nor while you watch
    const p = pitchOf(call.line), low = p < 0 && place(call.line, went).alt <= BOX.floor;
    travel(p, low || doneAt !== null);
    const hand = input.at(simT);
    ail = demo ? demo.next() : hand;
    if (s.bumps) gust += (-gust / 0.35) * STEP + s.bumps * 70 * Math.sqrt(STEP) * (Math.random() + Math.random() + Math.random() - 1.5) * 2;
    plane.step(ail, gust);
    if (doneAt === null) samples.push({ t: simT, a: plane.angle, p: plane.p, ail: plane.ail, went, speed, keys: [...input.keys] });
  }
  const cue = sunk ? 'Too low, restarting' : setup > 0 ? 'Get ready' : doneAt === null && samples.length < 0.7 / STEP && result?.state !== 'rolling' ? 'Go!' : doneAt !== null ? (demo ? 'Enter to fly it' : 'Enter to refly') : '';
  text('cue', tap(cue)); $('cue').hidden = !cue; $('cue').classList.toggle('go', cue === 'Go!');
  if (setup > 0) text('hint', '');
  if (doneAt === null && samples.length) {
    result = judge(samples, stops, { rate: s.rate, goal: s.goal, steady: s.steady });
    if (result.state === 'ready' && samples.length > 960) samples.splice(0, samples.length - 480);
    if (!demo && result.state !== 'done' && pitchOf(call.line) < 0 && place(call.line, went).alt <= BOX.floor) {
      result = { ...result, state: 'done', wrong: 'Too low', marks: [], score: null }; sunk = doneAt = now;
      tally.push({ stops: result.stops, all: stops.length, good: result.stops.filter(x => x.onGoal && x.held).length, mark: null, wrong: true }); showTally();
    }
    showStops(); if (result.state === 'done' && !sunk) finish(now);
    text('hint', demo ? 'Watch: this is the perfect one' : result.state === 'ready' && input.pad && !input.ready ? 'Radio found but not set up. Click the little radio to set it up' : result.state === 'ready' && !input.ready ? (touchOnly.matches ? 'Hold the left or right side of the screen to roll' : 'Hold ← or → to roll') : '');
  } else if (sunk) {
    text('hint', ''); if (now - sunk > 1.3 && !leaving) leave(again, 350);
  } else if (film) {
    doneAt = now; $('hint').hidden = false; text('hint', past ? `Replay. ${past.text}` : film.seen ? tap('Space for the next figure') : 'Now watch what you did');
  } else if (doneAt !== null) {
    const hold = !s.auto || !$('settings').hidden || $('result').matches(':hover') || (demo && doneAt === null);
    if (hold) doneAt = Math.max(doneAt, now - 0.01);
    const left = 1 - (now - doneAt) / WAIT, centred = Math.abs(input.at(simT)) < 0.05; $('wait').style.transform = `scaleX(${hold ? 0 : Math.max(0, left)})`;
    $('hint').hidden = false;
    text('hint', tap(!s.auto ? `${demo ? '' : 'V to watch it. '}Space for the next figure` : hold ? 'Paused. Move the mouse off the result to go on' : left <= 0 && !centred ? 'Center the stick to go again' : `Reflying in ${Math.max(1, Math.ceil(left * WAIT))}. V to watch again, Space for the next figure`));
    if (left <= 0 && centred && !leaving) leave(again, 350); // round and round until Space calls a new one
  }
  const seen = past || { a: plane.angle, p: plane.p, ail: plane.ail, went };
  sound.air(Math.min(1, Math.abs(seen.p) / s.rate)); $('stick').firstElementChild.style.left = `${50 + seen.ail * 46}%`;
  world.draw({ ...place(call.line, seen.went), roll: base + seen.a, aileron: seen.ail, look, dt, insets, judge: judgeBox });
}

/** The aerobatic box: a 1 km cube, its floor 200 m above the ground. */
const BOX = { floor: 200, size: 1000 }, KNOT = 0.514444, TOP = 2500 * 0.3048, LEVEL = 88, WAIT = 3, SETUP = 1.5; // WAIT: seconds the result stays up. SETUP: seconds to read a new roll before it starts
const climb = p => BOX.size / Math.sin(p * Math.PI / 180); // metres along the line, floor to top of the box
const entry = p => (p > 0 ? 160 : p < 0 ? 100 : LEVEL / KNOT) * KNOT;
/** One STEP along the line. Climbs start at 160 knots and slow all the way, never leaving the box.
 *  Descents start at 100 knots and speed up, until the roll is over or the box floor is behind. */
function travel(p, over) {
  if (p > 0) speed *= Math.exp(-STEP * entry(p) / climb(p));
  else if (p < 0 && over) speed = Math.min(speed, Math.max(0, TOP + went * Math.sin(p * Math.PI / 180) - 50) / 1.8); // keeps moving, never reaches the ground
  else if (p < 0) speed += 9.81 * Math.sin(-p * Math.PI / 180) * (1 - (speed / 130) ** 2) * STEP;
  went += speed * STEP;
}
/** Where the airplane is after d metres on a line. */
function place(line, d) {
  const pitch = pitchOf(line), p = pitch * Math.PI / 180;
  if (!p) return { pitch: 0, along: d - BOX.size / 2, across: 0, alt: Math.max(BOX.floor + BOX.size / 2, 540 + s.hills * 900 + s.rough * 260) };
  return { pitch, along: (d - (p > 0 ? climb(pitch) : (TOP - BOX.floor) / Math.sin(-p)) / 2) * Math.cos(p), across: 0, alt: (p > 0 ? BOX.floor : TOP) + d * Math.sin(p) };
}
function idle(dt, now) { went += LEVEL * dt; world.draw({ ...place('level', went), roll: 0, aileron: 0, look: 'forward', dt }); if (Math.floor(now * 2) !== idle.was) { idle.was = Math.floor(now * 2); radioLine(); } }

function radioLine() {
  const r = $('radio'), pad = input.pad; r.classList.toggle('on', input.ready); $('setup').textContent = input.ready ? 'Radio setup' : 'Set up my radio';
  text('radio', input.ready ? (input.own ? 'Your radio is ready.' : 'Your Spektrum radio is ready. Set it up to match your exact stick travel or to use its switches.') : pad ? 'Radio found. Set it up once and it is remembered.' : `No radio seen yet. Plug it in by USB and move a stick, or just ${touchOnly.matches ? 'hold either side of the screen' : 'use the arrow keys'}.`);
}

// ---------- settings ----------
const change = (k, v) => { s[k] = v; save(s); world.set(s); clearTimeout(baking); baking = setTimeout(bake, 250); }; // a dragged slider changes too often for the address
const redo = () => { if (flying) { const ok = parse(s.one) || (call && fits(call) && (s.rules === 'figures' ? call.figure : !call.rolls.some(r => r.flick || r.same) && (s.rules === 'catalog' || legal(call.rolls, call.line)))); if (ok && !s.one) again(); else next(); } };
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

/** Lines down the side, kinds of rolls across the top: each line has its own choice. */
function rollTable() {
  const table = el('table', 'rolls'), boxes = [], top = el('tr'), kinds = Object.keys(KINDS), lines = ['up', 'up45', 'level', 'down45', 'down'];
  const can = (l, k) => (s.rules === 'figures' ? FLYABLE.some(c => c.line === l && c.rolls.some(r => KINDS[k].has(r))) : calls(l, { kinds: [k], rules: s.rules }, false).length > 0);
  const set = (list, v) => { const on = new Set(s.on); for (const b of list) { b.box.checked = v; on[v ? 'add' : 'delete'](b.key); }
    for (const l of lines) if (!boxes.some(b => b.l === l && b.box.checked)) for (const k of kinds) on.delete(`${l}.${k}`); // a line with nothing ticked is off, dashes too
    change('on', [...on]); redo(); };
  const head = (name, mine, scope) => { const th = el('th'), b = el('button', '', name); th.scope = scope; b.type = 'button'; b.onclick = () => { const l = boxes.filter(mine); if (l.length) set(l, !l.every(x => x.box.checked)); }; th.append(b); return th; };
  top.append(el('td'), ...kinds.map(k => head(KINDS[k].name, b => b.k === k, 'col'))); table.append(top);
  for (const l of lines) {
    const row = el('tr'); row.append(head(LINES[l].name, b => b.l === l, 'row'));
    for (const k of kinds) {
      const td = el('td'); row.append(td);
      if (!can(l, k)) { td.textContent = '–'; continue; }
      const box = el('input'), b = { l, k, key: `${l}.${k}`, box }; box.type = 'checkbox'; box.checked = s.on.includes(b.key); box.setAttribute('aria-label', `${LINES[l].name}, ${KINDS[k].name}`);
      box.onchange = () => set([b], box.checked); boxes.push(b); const hit = el('label'); hit.append(box); td.append(hit);
    }
    table.append(row);
  }
  return table;
}
function buildSettings() {
  const f = $('fields'), h = t => el('h3', '', t), p = t => el('p', '', t), pct = v => `${Math.round(v * 100)}%`;
  const one = el('input'); one.type = 'text'; one.value = s.one; one.placeholder = '1 3/4, 3x4'; one.setAttribute('aria-label', 'Practice one roll');
  const oneSay = p(''); const sayOne = () => { const r = parse(one.value), blank = !one.value.trim(); oneSay.className = r || blank ? '' : 'wrong'; oneSay.textContent = blank ? 'Leave empty for random rolls. A comma means opposite: 1 3/4, 3x4' : r ? `Always ${callText(r)}. Clear this for random rolls.` : 'Not a catalog roll. Try 1/2, 1 1/4, 2x4 or 4x8, with a comma for opposite.'; return blank || r; };
  one.oninput = () => { if (sayOne()) { change('one', one.value.trim()); redo(); } }; sayOne();
  const lead = p(''), sayLead = () => { const n = input.updates; lead.textContent = `The airplane rolls about ${Math.round(s.rate * s.lag)}° more after you centre the stick.${n && n < 60 ? ` Your radio reports ${n} times a second, which blurs a stop by about 1 to 2°, or up to ${Math.round(s.rate / n / 2)}° if the stick snaps to centre by itself.` : ''}`; }; sayLead();
  const link = el('button', '', 'Copy a link to these settings'), said = p('Send it to a teammate and they get the same airplane, rolls and scenery.');
  link.onclick = async () => { const url = address(); try { await navigator.clipboard.writeText(url); said.textContent = 'Copied.'; } catch { said.textContent = url; } };
  const setup = el('a', 'button', 'Radio setup'); setup.href = 'setup/';
  f.replaceChildren(
    h('Airplane'), planePicker(() => { sayLead(); redo(); }), slide('Roll starts and stops in', 'lag', [0.01, 0.2, 0.002], v => `${Math.round(v * 1000)} ms`, () => { sayLead(); redo(); }), lead,
    h('Rolls on each line'), rollTable(), p('Tap a line or a kind of roll to turn all of it on or off. A dash means no such roll is allowed there.'),
    choices('Opposite rolls', [['none', 'No opposite rolls'], ['some', 'Some opposite'], ['all', 'Always opposite']], 'combos', false, redo),
    choices('Which rolls are allowed', [['figures', 'Real figures, from the team guide'], ['unlimited', 'Unlimited contest rules'], ['catalog', 'Anything in the catalog']], 'rules', false, () => { redo(); f.querySelector('.rolls').replaceWith(rollTable()); }), one, oneSay,
    h('Start of the line'), choices('Start', [['upright', 'Start upright'], ['inverted', 'Inverted'], ['mix', 'Either']], 'start', false, () => next()), p('For level and 45 lines. Dashed red on the card means inverted.'),
    h('Goal'), slide('Stop within', 'goal', [1, 10, 0.5], v => `${v}°`), slide('Then stay within', 'steady', [1, 10, 0.5], v => `${v}°`), check('Replay each try, over and over, until you go on', 'replay'), check('Refly by itself after 3 seconds', 'auto'),
    h('Ground and sky'), check('Section lines', 'sections'), check('Aerobatic box markers and axes', 'axes'), check('Lines in the sky: horizon, 45° and both axes', 'skyLines'),
    slide('Hills', 'hills', [0, 1, 0.05], pct), slide('Uneven ground', 'rough', [0, 1, 0.05], pct), slide('Sun glare', 'glare', [0, 1, 0.05], pct), slide('Sun height', 'sunHeight', [3, 60, 1], v => `${v}°`), slide('Sun direction', 'sunSide', [-180, 180, 5], v => (v ? `${Math.abs(v)}° ${v > 0 ? 'right' : 'left'}` : 'dead ahead')), slide('Clouds', 'clouds', [0, 1, 0.05], pct), slide('Bumpy air', 'bumps', [0, 1, 0.05], pct),
    h('Your seat'), slide('Eye height above the roll axis', 'eye', [1, 4, 1 / 12], v => `${Math.floor(Math.round(v * 12) / 12)} ft ${Math.round(v * 12) % 12} in`), slide('Cowling height: degrees below straight ahead', 'nose', [3, 14, 0.5], v => `${v}°`), slide('Width of view', 'fov', [40, 90, 1], v => `${v}°`), check('Side windows, for the corner of your eye', 'sides', layoutSides), check("The judges' view of your airplane", 'judge', layoutSides), check('Sound', 'sound', () => sound.set(s.sound)),
    h('Share and radio'), link, said, setup);
}
function toggle(open = $('settings').hidden) { if (open) buildSettings(); $('settings').hidden = !open; $('open').setAttribute('aria-expanded', open); (open ? $('close') : $('open')).focus({ preventScroll: true }); if (!open) document.activeElement.blur(); }

/** Back to the start screen, to pick another airplane or stop. The score is kept. */
function menu() {
  if (!flying) return;
  clearTimeout(leaving); leaving = 0; $('cut').className = ''; stopFilm(); sunk = 0; flying = false; went = 0; gust = 0; world.turn = 0;
  $('settings').hidden = true; $('open').setAttribute('aria-expanded', false); $('result').hidden = true; layoutSides();
  $('planes').replaceChildren(planePicker()); $('start').hidden = false; document.body.classList.add('starting'); sound.rest(); document.activeElement.blur();
}
function fly() { flying = true; document.body.classList.remove('starting'); $('start').hidden = true; sound.start(); document.activeElement.blur(); next(); }
$('go').onclick = fly; $('open').onclick = () => toggle(); $('close').onclick = () => toggle(false);
for (const [id, f] of [['next', next], ['again', again], ['show', showMe]]) $(id).onclick = e => { leave(f); e.currentTarget.blur(); };
$('rewatch').onclick = e => { watch(); e.currentTarget.blur(); };
$('menu').onclick = menu; $('views').onclick = e => { hideViews(); e.currentTarget.blur(); };
$('reset').onclick = e => { tally = []; showTally(); e.currentTarget.blur(); };
for (const r of document.querySelectorAll('#look input')) r.onchange = () => { setLook(r.value); r.blur(); };
addEventListener('hashchange', () => location.reload()); // a teammate's link opened over this page
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  if (e.code === 'Escape') { e.preventDefault(); if (!$('settings').hidden) toggle(false); else menu(); return; }
  if (!flying && e.target.tagName === 'INPUT' && (e.code === 'Enter' || (e.code === 'Space' && e.target.checked))) { e.preventDefault(); fly(); return; } // an airplane was just picked
  if (/INPUT|SELECT|BUTTON|^A$/.test(e.target.tagName)) return;
  if (!flying) { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); fly(); } return; }
  const act = { Space: () => leave(next), Enter: () => leave(again), KeyN: () => leave(next), KeyR: () => leave(again), KeyV: watch, KeyH: hideViews, KeyD: () => leave(showMe), KeyS: () => toggle(), KeyM: () => { change('sound', !s.sound); sound.set(s.sound); }, Digit1: () => setLook('left'), Digit2: () => setLook('forward'), Digit3: () => setLook('right') }[e.code];
  if (act) { e.preventDefault(); act(); }
});
const view = $('view');
view.onpointerdown = e => { if (e.pointerType === 'touch') { view.setPointerCapture(e.pointerId); input.setTouch(e.clientX < innerWidth / 2 ? -1 : 1); } };
view.onpointerup = view.onpointercancel = e => { if (e.pointerType === 'touch') input.setTouch(0); };
$('planes').append(planePicker()); document.body.classList.add('starting');
requestAnimationFrame(frame);
Object.assign(window, { rollSim: { world, get state() { return { call, result, tally, look, updates: input.updates }; }, set(text, line, inverted = false) { call = { line, rolls: parse(text), inverted }; begin(); } } });
