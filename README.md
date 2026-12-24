# Aresti roll simulator

Practice aerobatic rolls from the pilot's seat, flown with your RC radio in a web browser. You get a random roll from the Aresti catalog, such as `1 3/4, opposite 3x4`, on a level, 45° or vertical line. Fly it with the ailerons, stop on every point, and see how far off each stop was.

It turns Jim Bourke's [Roll Trainer](https://jimbourke.com/blog/roll-trainer-aerobatic-judge/) around: there you judge a roll from the ground, here you fly it and get judged.

## Run it

```sh
npm start
```

Then open http://localhost:8090/ in Chrome. There is nothing to install or build. It is a plain static site, so any web host works, including GitHub Pages from the branch root.

## Fly

| | |
|---|---|
| Roll | Right stick sideways, left and right arrow keys, or hold either side of a touch screen |
| Same roll again | Space |
| Next roll | Enter |
| Show me (a perfect one) | D |
| Look left, ahead, right | 1, 2, 3 |
| Settings, sound | S, M |

Level, 45 down and vertical down start with you looking ahead. Vertical up and 45 up start with you looking at the left wingtip, from 3 feet above the wing. Whatever you change is remembered for that line.

Small windows at the sides stand in for peripheral vision: both wingtips while you look ahead, or the nose while you look at a wingtip. Click one to look that way. Turn them off in Settings.

**Radio:** a Spektrum NX radio in game controller mode works as soon as you plug it in and move a stick. Any other USB radio or joystick needs *Set up my radio* once. The little radio in the corner shows your sticks moving; click it for setup. Switches can call the next roll, repeat one, or turn your head. If you already set up a radio in [rc-simulator-web](https://github.com/bmershon/rc-simulator-web), paste its report instead.

**Your airplane:** pick one or set the roll rate yourself. *Copy a link to these settings* gives teammates the same airplane, rolls and scenery.

## How it judges

From the IAC Contest Rules 2024, sections 28.20 and 28.21:

- 1 point for every 5° at each stop, taken in the half-point steps of the IAC judge's quick reference
- 1 point for each roll rate or pause that does not match the first one in a hesitation roll
- 1 point each time the rate changes within a roll
- Hard zero for a missed pause, a wrong direction, or 90° of error

Our own choices, because the rules give no number: errors under 2° are not seen, rates match within 15%, pauses match within 25%, and movement after a stop costs the same as an angle error. "On goal" uses the tolerance you set, separately from the mark.

Random rolls follow what an Unlimited Unknown allows on each line, including the limits on opposite rolls. *Anything in the catalog* lifts that.

## What is real and what is not

- Full stick gives exactly the roll rate you choose, at any speed. The Sukhoi (380°/s) and 330SC (420°/s) numbers are from a pilot; 450°/s for the XA42 is a published figure.
- How fast the roll builds and stops (64 ms) is an assumption. Adjust it until it feels like your airplane.
- The airplane stays on its line by itself. There is no elevator or rudder work.
- A Spektrum NX7 reports its sticks about 31 times a second. With a normal stick movement that blurs a stop by about 1 to 2°. Letting the stick snap back by itself can blur it by 6°.

## Code

| | |
|---|---|
| `src/rolls.js` | Catalog, contest rules, random calls |
| `src/judge.js` | Finds the stops in a recording and marks them |
| `src/symbol.js` | Aresti symbols |
| `src/airplane.js` | Roll response and the demonstration |
| `src/world.js` | Sky, ground, glare, cockpit |
| `src/radio.js`, `setup/` | Radio setup |
| `test/` | `npm test` |

## License and credits

GPL-3.0. The roll symbols and contest limits follow [OpenAero](https://github.com/OpenAero/main) by Ringo Massa and contributors, also GPL-3.0. three.js is MIT (`vendor/three/LICENSE`).
