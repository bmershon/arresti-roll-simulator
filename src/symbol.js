// Draws a line of rolls in Aresti symbols, as SVG. The roll symbol follows the geometry of
// OpenAero's makeRoll (js/main.js, GPL-3.0, Ringo Massa and contributors): the arc is centred one
// radius back along the line, runs 180/3.5 degrees to the arrow tip, and a full roll also crosses to
// the other side. https://github.com/OpenAero/main
import { LINES, degrees, label } from './rolls.js';

const R = 26, TIP = 4.5, GAP = 9;

/** Inverted parts of a level or 45 line are dashed red, as on a sequence card. An SVG string. Colours come from CSS: currentColor for the ink. */
export function symbol(line, rolls, inverted = false) {
  const rad = LINES[line].pitch * Math.PI / 180, c = Math.cos(rad), s = Math.sin(rad), out = [];
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  const seen = (x, y, m = 3) => { box[0] = Math.min(box[0], x - m); box[1] = Math.min(box[1], y - m); box[2] = Math.max(box[2], x + m); box[3] = Math.max(box[3], y + m); };
  let at = 0, side = 1, turned = inverted ? 2 : 0, from = 0;
  const flat = !['up', 'down'].includes(line), legs = [], leg = to => { legs.push([from, to, flat && turned % 4 === 2]); from = to; };
  const on = d => [d * c, -d * s];                                    // a point along the line
  const polar = (d, a, r) => [(d - R) * c + r * Math.cos(rad + a), -(d - R) * s - r * Math.sin(rad + a)];
  const P = p => { seen(...p); return p.map(v => v.toFixed(2)).join(' '); };

  const start = on(0);
  at += 34;
  rolls.forEach((r, i) => {
    const whole = degrees(r);
    if (i) { at += 30; if (!r.same) side = -side; }
    leg(at); turned = (turned + side * whole / 90 + 400) % 4;
    if (r.flick) for (let left = whole; left > 0; left -= 360) { // a triangle standing on the line; a full turn also crosses it
      const full = left >= 360, w = full ? 13 : 9, off = (d, y) => [d * c + -side * y * s, -d * s - side * y * c], foot = full ? -8 : 0, top = full ? 30 : 26;
      out.push(`<path class="ink" d="M${P(off(at - w, foot))}L${P(off(at + w, foot))}L${P(off(at, top))}ZM${P(off(at, top))}L${P(off(at - 8, top))}"/>`);
      if (left > 360) { out.push(`<path class="ink" d="M${P(off(at - 4, 36))}L${P(off(at + 28, 36))}"/>`); at += 24; }
    }
    else for (let left = whole; left > 0; left -= 360) {
      const tip = side * Math.PI / 3.5, back = side * Math.PI / 6;
      out.push(`<path class="ink" d="M${P(polar(at, tip, R))}A${R} ${R} 0 0 ${side > 0 ? 1 : 0} ${P(polar(at, left >= 360 ? -back : 0, R))}"/>`);
      out.push(`<path class="tip" d="M${P(polar(at, tip * 1.12, R))}L${P(polar(at, back, R + TIP))}L${P(polar(at, back, R - TIP))}Z"/>`);
      if (left > 360) { // linked rolls: their tips are joined
        const a = side * Math.PI / 3;
        out.push(`<path class="ink" d="M${P(polar(at, a, R + 2))}L${P(polar(at + GAP, a, R + 2))}"/>`);
        at += GAP;
      }
    }
    const text = r.of ? (whole === 360 ? `${r.of}` : label(r)) : whole % 180 ? `${(whole % 360) / 90}/4` : '';
    if (text) {
      const away = -side * (15 + Math.abs(s) * text.length * 3.6 + (whole >= 360 ? 8 : 0));
      const x = at * c - away * s - 4 * c, y = -at * s - away * c + 4 * s;
      seen(x - text.length * 4.6, y, 9); seen(x + text.length * 4.6, y, 9);
      out.push(`<text x="${x.toFixed(1)}" y="${(y + 5.5).toFixed(1)}">${text}</text>`);
    }
  });
  leg(at + 34);
  const stop = on(at + 34), n = [6 * s, 6 * c];
  out.unshift(...legs.map(([a, b, down]) => `<path class="ink${down ? ' inverted' : ''}" d="M${P(on(a))}L${P(on(b))}"/>`), `<path class="ink" d="M${P([stop[0] - n[0], stop[1] - n[1]])}L${P([stop[0] + n[0], stop[1] + n[1]])}"/><circle class="tip" cx="${start[0]}" cy="${start[1]}" r="4"/>`);
  seen(...start, 7);
  return `<svg class="aresti" viewBox="${box[0].toFixed(1)} ${box[1].toFixed(1)} ${(box[2] - box[0]).toFixed(1)} ${(box[3] - box[1]).toFixed(1)}" role="img" aria-label="Aresti symbol">${out.join('')}</svg>`;
}
