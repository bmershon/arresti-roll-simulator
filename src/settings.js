// What the pilot has chosen: kept in this browser, and shareable as a link.
import { AIRPLANES } from './airplane.js';
import { LINES, KINDS, pairs, parse } from './rolls.js';

const KEY = 'aresti-roll.settings.v1';
export const DEFAULTS = {
  plane: 'pitts', rate: 180, lag: 0.02, goal: 3, steady: 2.5,
  on: pairs(Object.keys(LINES), Object.keys(KINDS)), combos: 'some', rules: 'figures', one: '',
  start: 'mix', auto: false, snap: false, sound: true, sides: true, judge: true, replay: true, horizon: true,
  sections: true, axes: true, skyLines: false, hills: 0.25, rough: 0.2, glare: 0.3, sunHeight: 40, sunSide: 90, clouds: 0.45, bumps: 0.03,
  eye: 17 / 12, nose: 7, fov: 68,
};
const RANGE = { rate: [90, 500], lag: [0.01, 0.2], goal: [2.5, 10], steady: [2.5, 10], hills: [0, 1], rough: [0, 1], glare: [0, 1], sunHeight: [3, 60], sunSide: [-180, 180], clouds: [0, 1], bumps: [0, 1], eye: [1, 4], nose: [3, 14], fov: [40, 110] };
const ONEOF = { plane: AIRPLANES.map(a => a.id), combos: ['none', 'some', 'all'], rules: ['figures', 'unlimited', 'catalog'], start: ['upright', 'inverted', 'mix'] };
const LISTS = { on: DEFAULTS.on };
/** Older links and saves had one list of lines and one of kinds. */
const OLD = { lines: Object.keys(LINES), kinds: Object.keys(KINDS) };
const fromOld = raw => { const [l, k] = Object.keys(OLD).map(n => { const v = Array.isArray(raw[n]) ? OLD[n].filter(x => raw[n].includes(x)) : []; return v.length ? v : OLD[n]; }); return pairs(l, k); };

/** Keeps only values that make sense, whatever a link or an old version holds. */
export function clean(raw) {
  const s = structuredClone(DEFAULTS);
  if (raw && !raw.on && (raw.lines || raw.kinds)) raw = { ...raw, on: fromOld(raw) };
  for (const k in RANGE) { const v = Number(raw?.[k]); if (raw?.[k] !== undefined && raw[k] !== '' && Number.isFinite(v)) s[k] = Math.min(RANGE[k][1], Math.max(RANGE[k][0], v)); }
  for (const k in ONEOF) if (ONEOF[k].includes(raw?.[k])) s[k] = raw[k];
  if (s.plane === 'pitts' && s.rate === 240) s.rate = 180; // old rates, in saves and links from before
  if (s.plane === 'sukhoi' && s.rate === 380) s.rate = 360;
  for (const k in LISTS) if (Array.isArray(raw?.[k])) { const l = LISTS[k].filter(x => raw[k].includes(x)); if (l.length) s[k] = l; }
  for (const k in DEFAULTS) if (typeof DEFAULTS[k] === 'boolean' && typeof raw?.[k] === 'boolean') s[k] = raw[k];
  if (typeof raw?.one === 'string' && parse(raw.one)) s.one = raw.one.slice(0, 40);
  return s;
}

const SHARED = ['plane', 'rate', 'lag', 'goal', 'steady', 'on', 'combos', 'rules', 'one', 'start', 'snap', 'hills', 'rough', 'glare', 'sunHeight', 'sunSide', 'skyLines', 'clouds', 'bumps'];
/** Always spelled out, so a link keeps its airplane even if the starting values change, and is never empty. */
const ALWAYS = ['plane', 'rate', 'lag'];
export function toLink(s, base) {
  const q = new URLSearchParams(SHARED.filter(k => ALWAYS.includes(k) || String(s[k]) !== String(DEFAULTS[k])).map(k => [k, String(s[k])]));
  return `${base}#${q}`;
}
export function fromLink(hash, own) {
  const q = new URLSearchParams(hash.replace(/^#/, '')), raw = { ...own };
  if (![...q.keys()].some(k => SHARED.includes(k) || k in OLD)) return own;
  for (const k of SHARED) {
    raw[k] = q.has(k) ? q.get(k) : DEFAULTS[k];
    if (k in LISTS && q.has(k)) raw[k] = q.get(k).split(',');
    if (typeof DEFAULTS[k] === 'boolean' && q.has(k)) raw[k] = q.get(k) === 'true';
  }
  if (!q.has('on') && Object.keys(OLD).some(k => q.has(k))) raw.on = fromOld({ lines: q.get('lines')?.split(','), kinds: q.get('kinds')?.split(',') });
  return clean(raw);
}
/** A shared try: how it was flown goes in the link, and the rest of your own settings stay. */
const FLOWN = ['plane', 'rate', 'lag', 'snap', 'bumps', 'goal', 'steady'];
export const toReplay = (s, fly, base) => `${base}#${new URLSearchParams([...FLOWN.map(k => [k, String(s[k])]), ['fly', fly]])}`;
export function fromReplay(hash, own) {
  const q = new URLSearchParams(hash.replace(/^#/, '')); if (!q.has('fly')) return null;
  const raw = { ...own }; for (const k of FLOWN) raw[k] = q.has(k) ? (k === 'snap' ? q.get(k) === 'true' : q.get(k)) : DEFAULTS[k];
  return { fly: q.get('fly'), s: clean(raw) };
}
export function load() { try { const raw = JSON.parse(localStorage.getItem(KEY)); if (!(raw?.seat >= 2)) { delete raw?.nose; delete raw?.fov; } if (!(raw?.seat >= 7)) for (const k of ['eye', 'plane', 'rate']) delete raw?.[k]; if (!(raw?.seat >= 14)) delete raw?.eye; if (!(raw?.seat >= 15)) delete raw?.auto; if (!(raw?.seat >= 13)) delete raw?.start; if (!(raw?.seat >= 12)) { delete raw?.sunHeight; delete raw?.sunSide; } if (!(raw?.seat >= 8)) for (const k of ['eye', 'nose', 'kinds', 'rules']) delete raw?.[k]; if (raw?.lag === 0.08 || (!(raw?.seat >= 16) && raw?.lag === 0.064)) delete raw.lag; if (!(raw?.seat >= 17) && raw?.plane === '330sc' && raw.rate === 420) { delete raw.plane; delete raw.rate; } if (!(raw?.seat >= 18) && raw?.bumps === 0) delete raw.bumps; return clean(raw); } // old starting values that have since changed
  catch { return clean({}); } }
export function save(s) { try { localStorage.setItem(KEY, JSON.stringify({ ...s, seat: 18 })); } catch { /* private window */ } }
