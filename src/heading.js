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
/** Which way the judges are as you fly in: right, left, front or behind. Upside down, left and right change places.
 *  On a vertical line, front is the way you were flying before you turned up or down. */
export const judgesSide = (heading, inverted) => (heading === -90 ? 'front' : heading === 90 ? 'behind' : (heading === 0) === !inverted ? 'right' : 'left');
export const SAY = { right: 'Judges on your right', left: 'Judges on your left', front: 'Judges in front', behind: 'Judges behind you' };
