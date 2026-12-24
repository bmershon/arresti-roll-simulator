// The aileron rolls of the Aresti catalog (family 9), by the line they are flown on.
// A roll is { n, of }: n points of an `of`-point roll. A slow roll has of = 0 and n quarters.

export const LINES = {
  level: { name: 'Level', digit: 3, pitch: 0 },
  up45: { name: '45 up', digit: 2, pitch: 45 },
  up: { name: 'Vertical up', digit: 1, pitch: 90 },
  down45: { name: '45 down', digit: 4, pitch: -45 },
  down: { name: 'Vertical down', digit: 5, pitch: -90 },
};

export const KINDS = {
  part: { name: '1/4 to 3/4', has: r => !r.of && !r.flick && r.n < 4 },
  full: { name: '1 to 2', has: r => !r.of && !r.flick && r.n >= 4 },
  four: { name: '4-point', has: r => r.of === 4 },
  eight: { name: '8-point', has: r => r.of === 8 },
  two: { name: '2-point', has: r => r.of === 2 },
};

// Powered-airplane K factors, by last digit of the catalog number (quarters of a roll), 1 to 8.
const LOW = { 0: [2, 4, 6, 8, 9, 10, 11, 12], 2: [, , , 9, , 12, , 15], 4: [, 5, 8, 11, 13, 15, 17, 19], 8: [3, 7, 11, 15, 18, 21, 24, 27] };
const K = {
  1: { 0: [6, 8, 10, 12, 14, 15, 17, 18], 2: [, , , 13, , 17, , 21], 4: [, 9, 12, 15, 18, 20, 23, 25], 8: [7, 11, 15, 19, 23, 26, 30, 33] },
  2: { 0: [4, 6, 8, 10, 11, 12, 14, 15], 2: [, , , 11, , 14, , 18], 4: [, 7, 10, 13, 15, 17, 20, 22], 8: [5, 9, 13, 17, 20, 23, 27, 30] },
  3: LOW, 4: LOW, 5: LOW,
};

export const degrees = r => (r.of ? r.n * 360 / r.of : r.n * 90);
const quarters = r => degrees(r) / 90;
export const catalogNumber = (r, line) => r.code || `9.${r.of || 1}.${LINES[line].digit}.${quarters(r)}`;
export const kFactor = (r, line) => K[LINES[line].digit][r.of][quarters(r) - 1];

export const ROLLS = [0, 2, 4, 8].flatMap(of => LOW[of].flatMap((_, i) => (LOW[of][i] ? { n: of ? (i + 1) * of / 4 : i + 1, of } : [])));

export function label(r) {
  if (r.of) return `${r.n}x${r.of}`;
  const whole = Math.floor(r.n / 4), part = ['', '1/4', '1/2', '3/4'][r.n % 4];
  return [r.flick ? 'flick' : '', whole || '', part].filter(Boolean).join(' ');
}
export const callText = rolls => rolls.map((r, i) => (i ? (r.same ? ', same way ' : ', opposite ') : '') + label(r)).join('');

/** "9.4.3.2" -> a roll. A + in front: it turns the same way as the roll before it. */
export function fromCode(text) {
  const code = text.replace(/^[-+]/, ''), [, family, , last] = code.split('.').map(Number), of = { 2: 2, 4: 4, 8: 8 }[family] || 0;
  return { n: of ? last * of / 4 : last, of, code, ...(family >= 9 && { flick: true }), ...(text[0] === '+' && { same: true }) };
}

/** "2x4, 1 1/2" -> rolls. A comma means the next roll goes the opposite way. Null if it isn't a roll. */
export function parse(text) {
  const rolls = text.toLowerCase().split(/,|opposite|opp\.?/).map(s => s.trim()).filter(Boolean).map(s => {
    let m = s.match(/^(\d+)\s*(?:x|of)\s*(\d+)$/), r;
    if (m) r = { n: +m[1], of: +m[2] };
    else if ((m = s.match(/^(?:(\d+)(?:\s+|$))?(?:([13])\/([24]))?$/)) && (m[1] || m[2])) r = { n: +(m[1] || 0) * 4 + (m[2] ? +m[2] * 4 / +m[3] : 0), of: 0 };
    return r && ROLLS.find(x => x.n === r.n && x.of === r.of);
  });
  return rolls.length && rolls.length <= 2 && rolls.every(Boolean) ? rolls : null;
}

/** Where every stop belongs, in degrees rolled from the start. The first roll counts as positive. */
export function stopsFor(rolls) {
  let at = 0, dir = 1;
  return rolls.flatMap((r, group) => {
    if (group && !r.same) dir = -dir;
    const way = dir, count = r.of ? r.n : 1, size = degrees(r) / count;
    return Array.from({ length: count }, () => ({ group, dir: way, size, at: (at += way * size) }));
  });
}

// What a CIVA/IAC Unlimited Unknown may contain, read from OpenAero's rules file for 2026
// (data/rules/rules-civa.js) and IAC Contest Rules 24.6.2: rolls by last catalog digit, then the
// most quarters of a roll and the most stops one line may hold.
const UNLIMITED = {
  level: { 0: '12345678', 2: '468', 4: '234', 8: '124', quarters: Infinity, stops: 10 },
  up45: { 0: '123456', 2: '46', 4: '234', 8: '12', quarters: 6, stops: 4 },
  up: { 0: '12345', 2: '4', 4: '234', 8: '12', quarters: 5, stops: 4 },
  down45: { 0: '12346', 2: '46', 4: '234', 8: '12', quarters: 6, stops: 3 },
  down: { 0: '1234', 2: '4', 4: '23', 8: '12', quarters: 4, stops: 3 },
};
const count = r => (r.of ? r.n : 1);
// Two rolls may be flown alone going down but count as 3 stops, so nothing can be added to them.
const stopCount = (r, line) => (/down/.test(line) && ((r.of === 8 && r.n === 4) || (line === 'down45' && r.of === 4 && r.n === 4)) ? 3 : count(r));

/** May an Unlimited Unknown have these rolls on this line? */
export function legal(rolls, line) {
  const u = UNLIMITED[line], sum = f => rolls.reduce((a, r) => a + f(r), 0);
  return rolls.every(r => u[r.of].includes(quarters(r))) && sum(quarters) <= u.quarters && sum(r => stopCount(r, line)) <= u.stops;
}

const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];
/** Every call for one line. rules: 'unlimited' or 'catalog'. */
export function calls(line, { kinds, rules }, combo) {
  const pool = ROLLS.filter(r => kinds.some(k => KINDS[k].has(r)));
  const all = combo ? pool.flatMap(a => pool.map(b => [a, b])) : pool.map(r => [r]);
  return rules === 'catalog' ? all : all.filter(c => legal(c, line));
}
/** A random call, or null if the choices leave nothing. combos: 'none' | 'some' | 'all'. */
/** What to practice is a list of "line.kind", such as "up.four": each line has its own kinds of rolls. */
export const pairs = (lines, kinds) => lines.flatMap(l => kinds.map(k => `${l}.${k}`));
export const kindsOn = (on, line) => Object.keys(KINDS).filter(k => on.includes(`${line}.${k}`));
export const linesOn = on => Object.keys(LINES).filter(l => kindsOn(on, l).length);

export function randomCall(want, last = '', rnd = Math.random) {
  for (let tries = 0; tries < 60; tries++) {
    const lines = linesOn(want.on); if (!lines.length) return null;
    const line = pick(lines, rnd), kinds = kindsOn(want.on, line), combo = want.combos === 'all' || (want.combos === 'some' && rnd() < 0.4);
    let list = calls(line, { ...want, kinds }, combo);
    if (!list.length && want.combos === 'some') list = calls(line, { ...want, kinds }, !combo);
    if (!list.length) continue;
    const rolls = pick(list, rnd);
    if (tries > 20 || `${line} ${callText(rolls)}` !== last) return { line, rolls };
  }
  return null;
}
