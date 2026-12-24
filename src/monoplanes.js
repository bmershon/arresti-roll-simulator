// The monoplanes with a wing through the body: one table of shapes and paint, for the cockpit view and the
// judges' view. Metres: x right, y up from the propeller line, nose toward -z.
//   wing: half span, leading edge, root chord, tip chord, sweep, height.  eye: how far back you sit.
//   rings: the body, as [z, half width, half height, middle].  canopy: [y, z, half width, half height, half length].
//   tail and fin: outlines, [x, z] and [z, y].  nose: the cowling from the seat, [z behind the eye, top, half width].
//   paint: main color, belly, trim lines along the body as [color, from, to] (0 is the bottom, 128 the side, 256 the
//   top), and either a stripe across each wing or bands along it, front to back, as [from, to, color].
//   Also: checks on the body, as [z range, 0 to 256 range, light, dark]; wing, if not the main color; tip, a dark wingtip; root, a jagged dark wing root as [part of the chord, metres
//   out]; bars, three black and three white under each wing, equally wide, ailerons too, or your own list of cuts, from white to white; topChecks, checks on top of the wing as [chord from, to, rows, columns, color], on the tail too; rootColor, for a root that is not the tip's color, with a dark edge; lead, a colored leading edge under the wing and tail as [color, back to, dark line to, line color]; bolts, shapes on the body as [z, 0 to 256]; bands on the fin as [from, to, color]; and lines down the cowling
//   from the seat, [from, to] at its front and at the back, where 16 is the top and 0 the side.
//   flashes and wingFlashes: shapes on the body as [z, 0 to 256] and on the wing as [metres out, part of the chord].
//   tailFlashes: the same on top of the tail.  tips: a band on top of each wingtip, as [color, metres out].
//   A color there, or on a fin band, may be two: right side, left side.  text: on both sides of the body, as [words, z from, to, 0 to 256, color].  legs: where the wheels are.  spring: where the tailwheel's ends.  cheeks: a second body for a cowling in two parts, wide beside
//   the spinner, over a round chin.
const EXTRA_NOSE = [[-2.74, .4, .38], [-2.72, .485, .49], [-2.66, .555, .555], [-2.5, .6, .592], [-2.2, .628, .612], [-1.8, .65, .612], [-1.4, .668, .598], [-1.05, .682, .562], [-.62, .69, .565]];
const extraTail = (z, half = 1.32) => [[0, z], [half, z + .12], [half, z + .78], [0, z + .91]];
const ACCENT = ['#1d2226', '#d0191f']; // a color for the right side and one for the left
/** Two lightning bolts by the wing root, from the leading edge back toward the body. */
const BOLTS = [[[1.02, 0], [1.36, 0], [1.1, .42], [.92, .42]], [[1.02, .3], [1.24, .3], [.85, .8], [.82, .8]], [[.6, 0], [.9, 0], [.7, .38], [.54, .38]], [[.6, .27], [.82, .27], [.5, .72], [.48, .72]]];
const WHITE = '#f4f4ee', BLACK = '#1d2226', NAVY = '#1b2334', YELLOW = '#f2c811';
/** A body from [z, half width, top, bottom]. */
const hull = list => list.map(([z, w, top, bottom]) => [z, w, (top - bottom) / 2, (top + bottom) / 2]);

export const MONOPLANES = {
  // Measured from a three-view. Painted after N989AJ: dark on top, with yellow lightning down the sides.
  '330sc': {
    wing: { half: 3.75, le: -1.16, root: 1.807, tip: .82, sweep: .23, y: -.246 }, eye: .77, spinner: -2.85, nose: EXTRA_NOSE,
    rings: [[-2.3, .47, .24, -.02], [-2.1, .54, .34, -.05], [-1.3, .54, .43, -.11], [.07, .38, .43, -.02], [1.17, .3, .44, .12], [2.6, .12, .29, .13], [3.45, .04, .16, .1]],
    canopy: [.42, .6, .3, .27, .6], tail: extraTail(2.65), tailY: .27, fin: [[2.7, .4], [3.04, 1.32], [3.6, 1.32], [4, -.05]],
    paint: {
      main: NAVY, wing: YELLOW, tip: NAVY, root: [[0, 1.95], [.12, 1.5], [.34, 1.02], [.34, 1.5], [.56, .92], [.56, 1.2], [.72, .8], [1, .6]], under: BLACK, bars: true, spinner: YELLOW, fin: NAVY, tailTop: YELLOW, tailUnder: NAVY, gear: NAVY, seam: '#090c13',
      bolts: [YELLOW, [[-2.4, 144], [-1.2, 136], [-1.5, 119], [.2, 116], [3.5, 150], [3.5, 0], [1.3, 0], [.5, 72], [-1.25, 101], [-1.95, 105], [-1.7, 122], [-2.4, 118]], [[-2.4, 200], [-1.6, 214], [-.5, 226], [-1.6, 232], [-2.4, 236]]],
      bands: [[-.05, .16, YELLOW], [.5, .7, YELLOW], [1.2, 1.32, YELLOW]], lines: [YELLOW, [[9.4, 13.4], [11.9, 12.4]]],
    },
  },
  // 7.8 by 6.6 m, from the factory's side view: shorter than the 330SC, on a longer wing.
  '330sx': {
    wing: { half: 3.9, le: -1.16, root: 1.76, tip: .8, sweep: .24, y: -.17 }, eye: .75, spinner: -2.57, nose: EXTRA_NOSE.map(([z, top, half]) => [z * .96, top, half * 1.03]),
    rings: hull([[-2.05, .44, .2, -.24], [-1.85, .54, .25, -.38], [-1.22, .56, .31, -.53], [-.2, .46, .4, -.5], [.74, .36, .57, -.4], [2.68, .12, .39, -.15], [3.36, .04, .3, -.08]]),
    canopy: [.25, .3, .36, .38, .66], tail: extraTail(2.6), tailY: .28, fin: [[2.6, .36], [3.06, 1.31], [3.63, 1.31], [4.03, -.03], [3.36, -.08]],
    paint: { main: '#cfd3d6', belly: '#d3202a', trim: [[BLACK, 137, 142]], stripe: '#d3202a', under: '#d3202a', spinner: '#e4e6e7', fin: '#cfd3d6', tailUnder: '#d3202a', gear: '#d3202a', seam: '#73787b' },
  },
  // 8 by 6.95 m, from the factory's side view. Two seats under one long canopy, flown from the back one.
  '330lx': {
    wing: { half: 4, le: -1.2, root: 1.86, tip: .82, sweep: .26, y: -.29 }, eye: .9, spinner: -2.81, nose: EXTRA_NOSE.map(([z, top, half]) => [z - .25 * Math.min(1, (-.62 - z) / 1.2), top, half]),
    rings: hull([[-2.31, .44, .2, -.24], [-2, .53, .25, -.44], [-1.45, .54, .29, -.57], [-.66, .5, .36, -.57], [.4, .42, .44, -.48], [1.27, .33, .59, -.34], [2.77, .13, .37, -.16], [3.45, .04, .3, -.1]]),
    canopy: [.24, .36, .34, .49, 1.02], tail: extraTail(2.65), tailY: .24, fin: [[2.7, .36], [3.14, 1.25], [3.77, 1.25], [4.15, -.03], [3.45, -.1]],
    paint: { main: '#22a7c4', belly: BLACK, trim: [[WHITE, 122, 127]], stripe: BLACK, under: BLACK, spinner: BLACK, fin: BLACK, tailUnder: BLACK, gear: '#22a7c4', seam: '#0d5768' },
  },
  // Greg Panzl's S-330, painted after N330CG. 7.42 by 6.64 m; the shape is by eye from photos.
  panzl: {
    wing: { half: 3.71, le: -1.12, root: 1.7, tip: .88, sweep: .2, y: -.16 }, eye: .85, spinner: -2.72, nose: EXTRA_NOSE.map(([z, top, half]) => [z, top, half * .95]),
    rings: hull([[-2.22, .4, .22, -.28], [-2, .49, .31, -.42], [-1.3, .48, .38, -.5], [-.2, .39, .42, -.46], [1, .31, .56, -.36], [2.5, .12, .42, -.17], [3.3, .04, .3, -.06]]),
    canopy: [.36, .52, .28, .33, .72], tail: [[0, 2.55], [1.2, 2.8], [1.24, 3.3], [0, 3.42]], tailY: .25, fin: [[2.45, .4], [2.98, 1.26], [3.55, 1.3], [3.92, -.05], [3.3, -.06]], rudder: 3.35,
    paint: { main: '#d3231f', belly: WHITE, trim: [[BLACK, 112, 122], [WHITE, 122, 128], [BLACK, 128, 134], ['#f5c21b', 134, 138]], chord: [[0, .3, '#d3231f'], [.3, .34, '#f5c21b'], [.34, .5, WHITE], [.5, 1, '#1b2136']], under: '#d3231f', spinner: '#dfe3e5', fin: '#d3231f', tailUnder: WHITE, gear: WHITE, seam: '#64100e' },
  },
  // The Zivko Edge 540: short, slim, with a nearly straight leading edge and the seat well forward over the wing.
  // 7.42 by 6.27 m; the wing and tail are from a top view, the paint is Sammy Mason's N540SA, from photos of its side, top and underside.
  edge: {
    wing: { half: 3.71, le: -1.12, root: 1.64, tip: .84, sweep: .07, y: -.12 }, eye: .4, spinner: -2.72, nose: EXTRA_NOSE.map(([z, top, half]) => [z * .95, .69 - (.69 - top) * .6, half * .93]),
    rings: hull([[-2.18, .41, .2, -.24], [-2, .49, .27, -.4], [-1.2, .49, .34, -.5], [-.35, .41, .41, -.46], [.7, .31, .55, -.35], [2.3, .12, .42, -.16], [3, .04, .3, -.08]]),
    canopy: [.3, .15, .29, .36, .6], tail: [[0, 2.28], [1.17, 2.42], [1.17, 3], [0, 3.1]], tailY: .25, fin: [[2.25, .4], [2.86, 1.27], [3.26, 1.27], [3.55, -.05], [3, -.08]],
    paint: {
      main: '#c9161d', belly: '#14171c', trim: [[WHITE, 80, 86], ['#a9b1b6', 86, 114], [WHITE, 114, 119]], checks: [[-2.3, -1], [0, 114], '#c3c9cc', '#4d545a'], bolts: ['#14171c', [[-1.85, 0], [-1.55, 50], [-1.2, 82], [-1, 82], [-1, 0]]],
      chord: [[0, .3, '#c9161d'], [.3, .32, '#14171c'], [.32, 1, WHITE]], topChecks: [.35, .67, 4, 24, '#59636b'], root: [[.3, .95], [1, .5]], rootColor: '#c9161d', under: '#2a2f3c', bars: [0, .3, .42, .54, .67, .78, .91, 1], lead: ['#c9161d', .27, .29, '#14171c'], spinner: '#c9161d', fin: '#c9161d', bands: [[-.06, .13, '#a9b1b6'], [.13, .16, WHITE]], tailUnder: WHITE, gear: '#a9b1b6', seam: '#64100e',
    },
  },
  // Team Coats' Edge 540, N22ZE: the same airframe on shorter legs, with a race cowling: wide cheeks with slit inlets beside
  // the spinner, over a deep round chin with one intake. By eye from their videos, a front view and one from above. Its accents are black on the right side and red on the left.
  coats: {
    wing: { half: 3.71, le: -1.12, root: 1.64, tip: .84, sweep: .07, y: -.12 }, eye: .4, spinner: -2.8, nose: EXTRA_NOSE.map(([z, top, half]) => [z * .97, .69 - (.69 - top) * .85, half * (.93 - .2 * Math.min(1, (-.62 - z) / 1.6))]),
    rings: hull([[-2.24, .24, .16, -.16], [-2.14, .34, .19, -.44], [-1.9, .4, .23, -.62], [-1.4, .42, .31, -.65], [-.35, .41, .41, -.5], [.7, .31, .55, -.35], [2.3, .12, .42, -.16], [3, .04, .3, -.08]]),
    canopy: [.3, .15, .29, .36, .6], tail: [[0, 2.28], [1.17, 2.42], [1.17, 3], [0, 3.1]], tailY: .25, fin: [[2.25, .4], [2.86, 1.27], [3.26, 1.27], [3.55, -.05], [3, -.08]], legs: [.8, -.93, -1.15], spring: [0, -.2, 3.58],
    cheeks: [[-2.3, .1, .08, 0], [-2.27, .34, .12, 0], [-2.16, .43, .155, 0], [-1.9, .47, .175, .01], [-1.4, .46, .2, .03], [-.9, .42, .23, .06], [-.4, .34, .24, .1]],
    paint: {
      main: '#f1f2f0', stripe: '#f1f2f0', under: BLACK, bars: [0, .08, .26, .408, .556, .704, .852, 1], spinner: '#d0191f', fin: '#f1f2f0', bands: [[.98, 1.27, ACCENT]], tailUnder: WHITE, gear: '#e6e9ea', seam: '#8d9397', lines: [BLACK, [[10.4, 12.6], [7.5, 10.5]]],
      flashes: [[BLACK, [-2.2, 178], [-.9, 181], [.3, 177], [2.6, 186], [.3, 171], [-.9, 174]], [ACCENT, [-1.95, 146], [-1.1, 146], [-.75, 100], [-1.4, 72]],
        [ACCENT, [-1.4, 84], [-.3, 100], [.2, 116], [.6, 106], [2.9, 116], [.7, 98], [-.3, 92]], [ACCENT, [.55, 94], [2.7, 111], [.85, 87]]],
      text: ['TEAM COATS', .02, .86, 153, BLACK],
      wingFlashes: BOLTS.map(b => [ACCENT, ...b]), tailFlashes: BOLTS.map(b => [ACCENT, ...b.map(([s, u]) => [s * .42 - .06, u])]), tips: [ACCENT, 3.34],
    },
  },
  // The Su-26M in the National Air and Space Museum, without its belly tank. Measured from a three-view, 7.8 by 6.83 m:
  // a nine-cylinder radial in a round cowling, a body tapering behind a small canopy, and bare wheels on a titanium arch.
  sukhoi: {
    round: true, wing: { half: 3.9, le: -1.16, root: 1.93, tip: 1.09, sweep: .18, y: -.3 }, eye: .8, spinner: -2.83,
    rings: hull([[-2.31, .43, .43, -.43], [-2.22, .48, .48, -.48], [-2, .5, .5, -.5], [-1, .5, .5, -.5], [-.4, .42, .47, -.46], [.9, .36, .55, -.35], [1.4, .27, .69, -.31], [2.75, .12, .53, -.19], [3.4, .04, .45, -.12]]),
    canopy: [.4, .52, .31, .41, .9], tail: [[0, 2.7], [1.3, 2.8], [1.42, 2.92], [1.4, 3.58], [.2, 3.73], [0, 3.55]], tailY: .42, fin: [[2.75, .5], [3.24, 1.41], [3.73, 1.37], [4.1, -.12], [3.4, -.12]], wheels: [1.08, -1.41, -1.08],
    // From the seat too the cowling is a true circle round the roll axis, so its top is its half width.
    nose: [[-3.11, .43, .43], [-3.09, .455, .455], [-3.02, .48, .48], [-2.8, .5, .5], [-2.4, .5, .5], [-1.8, .5, .5], [-1.5, .5, .5], [-1.05, .53, .48], [-.62, .6, .47]],
    paint: { main: '#d01f26', belly: '#2036a8', trim: [[WHITE, 108, 114], ['#2467c9', 114, 128], [WHITE, 128, 134], [WHITE, 196, 201], [WHITE, 222, 230]], aft: [2.55, '#2036a8'], chord: [[0, .34, '#d01f26'], [.34, .56, WHITE], [.56, 1, '#2036a8']], under: '#2467c9', spinner: WHITE, lines: [WHITE, [[11.6, 12.5], [11.6, 12.5]], [[8.6, 9.2], [8.6, 9.2]]], fin: '#2036a8', tailTop: '#2036a8', tailUnder: '#2467c9', gear: '#aeb6ba', lip: '#c3cacd', seam: '#64100e' },
  },
  // XtremeAir's two-seater, broad in the wing. 7.5 by 6.67 m; the shape is by eye.
  xa42: {
    wing: { half: 3.75, le: -1.2, root: 1.92, tip: 1.03, sweep: .2, y: -.26 }, eye: .85, spinner: -2.78, nose: EXTRA_NOSE.map(([z, top, half]) => [z - .15 * Math.min(1, (-.62 - z) / 1.2), top, half]),
    rings: hull([[-2.26, .44, .21, -.25], [-2.04, .53, .27, -.42], [-1.35, .54, .34, -.54], [-.4, .46, .4, -.53], [.6, .4, .47, -.45], [1.4, .31, .57, -.33], [2.65, .12, .4, -.17], [3.35, .04, .3, -.08]]),
    canopy: [.27, .4, .34, .46, 1.02], tail: extraTail(2.55, 1.25), tailY: .26, fin: [[2.5, .38], [3, 1.3], [3.5, 1.3], [3.89, -.05], [3.35, -.08]],
    paint: { main: WHITE, belly: '#33393d', trim: [['#6fbf2a', 118, 130]], stripe: '#6fbf2a', under: '#33393d', spinner: '#33393d', fin: '#6fbf2a', tailUnder: '#33393d', gear: WHITE, seam: '#8f928e' },
  },
};
/** The shape for an airplane choice. "My own number" flies the 330SC. */
export const monoplane = id => MONOPLANES[id] ?? MONOPLANES['330sc'];
