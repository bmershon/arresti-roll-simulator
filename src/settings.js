// What the pilot has chosen: kept in this browser, and shareable as a link.
import { AIRPLANES } from './airplane.js';
import { LINES, KINDS, parse } from './rolls.js';

const KEY = 'aresti-roll.settings.v1';
export const DEFAULTS = {
  plane: 'sukhoi', rate: 380, lag: 0.064, goal: 3, steady: 2,
  lines: Object.keys(LINES), kinds: ['part', 'full', 'four', 'eight'], combos: 'some', rules: 'unlimited', one: '',
  start: 'upright', auto: true, sound: true, sides: true,
  sections: true, axes: true, skyLines: false, hills: 0.25, rough: 0.2, glare: 0.3, sunHeight: 25, sunSide: 35, clouds: 0.45, bumps: 0,
  eye: 3, nose: 8, fov: 68, looks: Object.fromEntries(Object.entries(LINES).map(([k, v]) => [k, v.look])),
};
const RANGE = { rate: [90, 500], lag: [0.03, 0.2], goal: [1, 10], steady: [1, 10], hills: [0, 1], rough: [0, 1], glare: [0, 1], sunHeight: [3, 60], sunSide: [-180, 180], clouds: [0, 1], bumps: [0, 1], eye: [1, 4], nose: [3, 14], fov: [40, 90] };
const ONEOF = { plane: AIRPLANES.map(a => a.id), combos: ['none', 'some', 'all'], rules: ['unlimited', 'catalog'], start: ['upright', 'inverted', 'mix'] };
const LISTS = { lines: Object.keys(LINES), kinds: Object.keys(KINDS) };

/** Keeps only values that make sense, whatever a link or an old version holds. */
export function clean(raw) {
  const s = structuredClone(DEFAULTS);
  for (const k in RANGE) { const v = Number(raw?.[k]); if (raw?.[k] !== undefined && raw[k] !== '' && Number.isFinite(v)) s[k] = Math.min(RANGE[k][1], Math.max(RANGE[k][0], v)); }
  for (const k in ONEOF) if (ONEOF[k].includes(raw?.[k])) s[k] = raw[k];
  for (const k in LISTS) if (Array.isArray(raw?.[k])) { const l = LISTS[k].filter(x => raw[k].includes(x)); if (l.length) s[k] = l; }
  for (const k in DEFAULTS) if (typeof DEFAULTS[k] === 'boolean' && typeof raw?.[k] === 'boolean') s[k] = raw[k];
  if (typeof raw?.one === 'string' && parse(raw.one)) s.one = raw.one.slice(0, 40);
  for (const l in LINES) if (['left', 'forward', 'right'].includes(raw?.looks?.[l])) s.looks[l] = raw.looks[l];
  return s;
}

const SHARED = ['plane', 'rate', 'lag', 'goal', 'steady', 'lines', 'kinds', 'combos', 'rules', 'one', 'start', 'hills', 'rough', 'glare', 'sunHeight', 'sunSide', 'skyLines', 'bumps'];
export function toLink(s, base) {
  const q = new URLSearchParams(SHARED.filter(k => String(s[k]) !== String(DEFAULTS[k])).map(k => [k, String(s[k])]));
  return `${base}#${q}`;
}
export function fromLink(hash, own) {
  const q = new URLSearchParams(hash.replace(/^#/, '')), raw = { ...own };
  if (![...q.keys()].some(k => SHARED.includes(k))) return own;
  for (const k of SHARED) {
    raw[k] = q.has(k) ? q.get(k) : DEFAULTS[k];
    if (k in LISTS && q.has(k)) raw[k] = q.get(k).split(',');
    if (typeof DEFAULTS[k] === 'boolean' && q.has(k)) raw[k] = q.get(k) === 'true';
  }
  return clean(raw);
}
export function load() { try { const raw = JSON.parse(localStorage.getItem(KEY)); if (raw?.seat !== 2) { delete raw?.nose; delete raw?.fov; } if (raw?.lag === 0.08) delete raw.lag; return clean(raw); } // old starting values that have since changed
  catch { return clean({}); } }
export function save(s) { try { localStorage.setItem(KEY, JSON.stringify({ ...s, seat: 2 })); } catch { /* private window */ } }
