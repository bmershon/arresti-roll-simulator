# Aresti roll simulator

**[Fly it in your browser](https://bmershon.github.io/arresti-roll-simulator/)**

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
| New figure | Space |
| Refly the same figure | Enter or R |
| Start the replay over | V |
| Show me (a perfect one) | D |
| Look left, ahead, right | 1, 2, 3 |
| Head movement, on or off | H |
| Hide or show the other views | O |
| Snap to the point, on or off | P |
| Narrower or wider view | -, + |
| Settings, sound | S, M |
| Back to the menu, to pick another airplane | Esc |

After each try it replays in real time, over and over until you refly it or go on, with your stick or keys moving just as you moved them. Two strips run along with it: your stick above (up is right, down is left), the airplane below, and a white mark where letting go would have been perfect. Turn this off in Settings.

The rolls come from real figures: the lines of the 151 unknown figures in the USA Advanced Team 2027 Pilot Figure Guide, so you only practice combinations that were proposed for that kind of line. Each starts upright or inverted as the figure does, and Settings can limit you to one or the other. Lines with a flick are skipped until the simulator can fly one. The card shows only your roll, dashed red where you are inverted; the whole figure is ghosted beside the judges' view, with your line lit up. The drawings in `figures/` are cropped from the team's guide and belong to its authors; without them that panel is hidden. Settings has a table to choose which kinds of rolls you get on each line, and can switch to random contest rolls instead.

You get 1.5 seconds to read each roll, then it is time to go. Afterwards your try replays until you refly it or go on to the next figure. Settings can make it refly by itself.

You fly in a 1 km aerobatic box with its floor 200 m (656 ft) above the ground, marked by white corners, side Ts and a center cross. The markers are drawn five times real size so a screen can show them. You get ready just inside the edge of the box, so every roll starts in it. On a level line, if you reach the far side without starting, you go round again. Climbs start at 160 knots and slow down. Descents start at 2,500 ft: finish before the floor, or it says you are too low and restarts.

The *Judges' view* window shows your airplane as the judges see it, seated with their eyes 3 ft up and 200 m back from the middle of the box's edge. Five blue tents on the ground mark where they sit. The angle is true, but a long lens keeps the airplane large enough to see.

Each new figure is flown one of four ways, picked at random: left to right or right to left as the judges see it, toward them, or away from them. While you get ready, an arrow beside the judges' view briefly points to the judges: on your right or left, in front or behind you. Left is always your left, so upside down they change sides. On a vertical line, in front is the way you were flying before you turned up or down. Refly, *Show me* and shared replays keep the same way.

The ground has a different landmark on each side, so you can count quarter turns going down. Flying left to right, that is a runway on the left, hangars and a wood ahead, a pond and the judges on the right and a yellow field behind. Farther out are farms with silos on the left, ahead and behind, and a wind farm on the right only. Hangars, cars, silos and turbines are drawn larger than life so you can see them from up there, and they are just for looks.

Your head turns as a pilot's would: straight ahead on level and down lines, and going straight up at the left wingtip, or halfway there before and after the roll, since ahead is only sky. On a 45 up you look halfway between the nose, which everything turns round, and the nearest horizon, so both are in view: toward the low wing, and toward a wing when upright, since the cowling hides it ahead. To stop inverted you look up all the way to the horizon. Your head goes first: at each point you see where you stopped, then look to where you will stop next and wait there, however long, so you can stop the airplane to match. It keeps still as you stop. Inverted, you keep the horizon until you roll. Looking left or right yourself takes over. H turns it off, to look straight ahead all the time, and on again. To try other speeds and angles, open the page with `?tune` and press *Tune the head movement* in Settings; the ones everybody gets are `TUNE` in `src/head.js`.

Small windows at the sides stand in for peripheral vision, with a look down over each shoulder below them: both wingtips while you look ahead, or the nose while you look at a wingtip. Looking ahead on level and 45 down lines they turn mostly transparent, so the horizon shows through out to the edges of the screen. Click any of them, or the judges' view, to make it the main view for the current roll; its window then shows straight ahead, to click back; every roll starts looking straight ahead. Turn them off in Settings.

**Snap to:** with this on, the airplane stops exactly on the point if you let go near it, or if it would have stopped near it by itself. Near is 20° for every airplane. Use it to practice which way and how far, without the exact timing of a key. A late release stops and comes straight back. It only snaps to the points of the roll on the card, and further off it stops where it would have anyway. Rolls flown with it on are practice: they stay out of your totals. The replay still says how early or late you let go. It starts off, and a link carries it.

**Radio:** a Spektrum NX radio in game controller mode works as soon as you plug it in and move a stick. Any other USB radio or joystick needs *Set up my radio* once. The little radio at the top shows your sticks moving; click it for setup. Switches can call the next roll, repeat one, or turn your head. If you already set up a radio in [rc-simulator-web](https://github.com/bmershon/rc-simulator-web), paste its report instead.

**Your airplane:** pick one or set the roll rate yourself. *Copy a link to these settings* gives teammates the same airplane, rolls and scenery. The page's address always holds those settings too, so you can bookmark a setup or copy the address. Your seat, width of view, sound and side windows stay in your own browser.

**Share a try:** *Share replay*, next to *Refly* and *New figure* after each try, copies a link that plays your roll back to anyone, with your airplane, your hands and your stops. They can then press Enter to try it themselves. The whole flight is in the link; nothing is uploaded.

It is made for a computer with a 13 inch screen or larger. It opens on phones and tablets, with a note saying so.

## How it judges

There is no mark out of ten. After each roll it lists what a judge would deduct under the [FAI Sporting Code, Section 6 Part 1](https://www.civanews.com/wp-content/uploads/Section6_Part1_v2025_1.pdf) (CIVA, powered aircraft, version 2025-1):

- 1 point for every 5° at each stop, short or too far, and for drifting off it afterwards
- 1 point for every change in roll rate, within a roll or from one point to the next
- ½ point for a small bump at a stop, 1 point for a bigger one
- A hard zero for a missed pause, a stop in the middle of a roll, an extra roll or the wrong direction

Our own choices, because the rules give no number: errors round to the nearest 5°, so under 2.5° costs nothing; rates match within 15%; pauses match within 25%, and one that does not costs 1 point. A bump of 5° counts as small. The brief check between opposite rolls is not judged. "On goal" uses the tolerance you set.

Random rolls follow what an Unlimited Unknown allows on each line, including the limits on opposite rolls. *Anything in the catalog* lifts that.

## What is real and what is not

- Full stick gives exactly the roll rate you choose, at any speed. The Wolf Pitts 360 (300°/s), Sukhoi (360°/s), 330SC (420°/s), 330SX (450°/s) and both Edge 540s (400°/s, published as 420) numbers are from a pilot; 420°/s for the 330LX and 450°/s for the XA42 are published figures. The Panzl S-330 (400°/s) is from [an owner](https://www.craiggifford.com/Panzl_page.htm). The Pitts S-1S (180°/s) is an estimate.
- How fast the roll builds and stops (20 ms) is an assumption. Adjust it until it feels like your airplane.
- Each airplane has its own shape and paint, inside and out, but they all roll by the same simple rule. Spans are published figures. The 330SC and Su-26 are measured from three-views and the Edge 540's wing is from a top view, the 330SX and 330LX follow the factory's side views; the Panzl and XA42 are shaped by eye, with the Panzl's small panel and white tube frame drawn from a cockpit photo, as is the Edge 540's panel. You sit lower in the Edge, just above its flat cowling, and it is painted after Sammy Mason's N540SA. *Team Coats* is the Coats family's Edge 540, N22ZE: the same airframe and cockpit on shorter legs, with a race cowling, by eye from [their video](https://www.youtube.com/watch?v=pTEpBe-FL9k). The Su-26 is painted like [the one in the Smithsonian](https://airandspace.si.edu/collection-objects/sukhoi-su-26m/nasm_A20040001000), without its belly tank. Its round cowling is centered exactly on the roll axis, so its instrument panel is laid out after the museum's photo, and its seat is higher than in the others to see over it: about 2 ft 5 in above the axis at the starting settings.
- The airplane stays on its line by itself. There is no elevator or rudder work.
- A Spektrum NX7 reports its sticks about 31 times a second. With a normal stick movement that blurs a stop by about 1 to 2°. Letting the stick snap back by itself can blur it by 6°.

## Code

| | |
|---|---|
| `src/rolls.js` | Catalog, contest rules, random calls |
| `src/judge.js` | Finds the stops in a recording and what was off about them |
| `src/symbol.js` | Aresti symbols |
| `src/model.js` | The airplane from outside, for the judges' view |
| `src/monoplanes.js` | Shape and paint of the Extras, Panzl, Edge 540, Su-26 and XA42 |
| `src/pitts.js`, `src/wolf.js`, `src/decathlon.js` | The red Pitts S-1S, the Wolf Pitts 360 and the Super Decathlon, inside and out |
| `src/airframe.js` | Wings, bodies and struts those three share |
| `src/replay.js` | Your last try, played back and explained |
| `src/flight.js` | One try, step by step, and as text for a link |
| `src/figures.js` | The lines from the team's figure guide |
| `src/airplane.js` | Roll response and the demonstration |
| `src/head.js` | Where a pilot looks, and how the head gets there |
| `src/heading.js` | Which way you fly through the box, and where that puts the judges |
| `src/scenery.js` | Hangars, cars, silos and the wind farm |
| `src/world.js` | Sky, ground, glare, cockpit |
| `src/radio.js`, `setup/` | Radio setup |
| `src/version.js`, `CHANGELOG.md` | The version, and what changed in each |
| `test/` | `npm test` |

## License and credits

GPL-3.0. The roll symbols and contest limits follow [OpenAero](https://github.com/OpenAero/main) by Ringo Massa and contributors, also GPL-3.0. three.js is MIT (`vendor/three/LICENSE`).
