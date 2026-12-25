// Which way you fly through the box, and where that puts the judges.
// Degrees to the left of flying left to right as the judges see it, which is toward -z with the judges at +x.
const sin = a => Math.sin(a * Math.PI / 180), cos = a => Math.cos(a * Math.PI / 180);
/** The judges sit this many metres from the middle of the box. */
export const JUDGES = 700;
export const HEADINGS = [0, 180, -90, 90];
export const NAMES = { 0: 'left to right', 180: 'right to left', '-90': 'toward them', 90: 'away from them' };
export const anyHeading = () => HEADINGS[Math.floor(Math.random() * HEADINGS.length)];
/** The place on the ground, [x, z], this far along your way and to the right of it. */
export const onGround = (heading, along, across = 0) => [cos(heading) * across - sin(heading) * along, -cos(heading) * along - sin(heading) * across];
/** Which way the middle of the judges' five tents is from your seat, as [right, up, ahead], length 1. That is the
 *  judges' own line of sight, turned round. at: the airplane's [x, height, z]. */
export function toJudges(heading, pitch, roll, [x, height, z]) {
  const far = Math.hypot(JUDGES - x, height, z), [e, d, s] = [(JUDGES - x) / far, -height / far, -z / far]; // toward +x, up, +z
  const right = cos(heading) * e - sin(heading) * s, on = -sin(heading) * e - cos(heading) * s, up = d * cos(pitch) - on * sin(pitch);
  return [right * cos(roll) - up * sin(roll), up * cos(roll) + right * sin(roll), on * cos(pitch) + d * sin(pitch)];
}
/** The same in words, from where you sit: the one or two that matter most. Below is toward your belly, overhead toward your head. */
export function judgesAre([right, up, ahead]) {
  const all = [[right, 'right', 'left'], [ahead, 'ahead', 'behind'], [up, 'overhead', 'below']], least = Math.max(.4, all.map(a => Math.abs(a[0])).sort((a, b) => b - a)[1]);
  return `Judges ${all.filter(([v]) => Math.abs(v) >= least || Math.abs(v) > .9).map(([v, yes, no]) => (v > 0 ? yes : no)).join(', ')}`;
}
