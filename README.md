# RetroMania

A 2600-style wave shooter in the spirit of the classic home-console arcade games, except the invaders are modern gadgets. Slide the steering strip to move, press FIRE to shoot.

## How it plays
- **Steering strip** (left thumb): put your thumb down anywhere on it and slide left or right. The further you slide, the faster the ship moves, and letting go stops it. It works like the steering strip in Backroad Bandits. Settings has Low, Medium and High sensitivity (how far you slide for full speed). On a keyboard, use the arrow keys or A and D.
- **FIRE** shoots (Space, W, Z or ↑ on a keyboard). Only one shot can be on screen at a time, and it steers with your ship after you fire. Hold FIRE for rapid fire. Tapping the playfield fires too.
- Each wave drains your **ENERGY** bar. If it runs out you lose a ship. Whatever energy is left when you clear a wave counts as bonus points.
- Bombs and collisions cost a ship. You start with 3 spare ships and get another every 10,000 points (up to 6).
- Waves you have already partly cleared stay partly cleared when you lose a ship.
- A top-10 score asks for your initials, arcade style. The table is kept on the device.

## The gadgets
27 enemy types, each with its own movement, and each returning for 3 to 5 waves. That makes 107 waves in all. After the last wave the whole run repeats faster ("cycle 2", and so on).

Every new wave opens with an intro card: the gadget in a spotlight, its level and points, and a corny dad joke. The setup comes first, then the punchline with a ba-dum-tss. Each gadget has one joke per wave. Press FIRE once to jump to the punchline and again to start.

| # | Enemy | Movement | Waves |
|---|-------|----------|-------|
| **Sector 1** | | | |
| 1 | Phones | Rows march sideways and wrap around the screen | 4 |
| 2 | Earbud cases | Ricochet off the walls | 4 |
| 3 | Pacifiers | Yo-yo up and down on strings | 3 |
| 4 | Air fryers | March, step down at each wall, speed up as they thin out | 4 |
| 5 | Drones | Peel out of formation and dive at you | 5 |
| **Sector 2** | | | |
| 6 | Smartwatches | A travelling sine wave | 3 |
| 7 | Computer mice | Stop-and-go dashes along their rows | 4 |
| 8 | E-scooters | Traffic lanes in alternating directions | 4 |
| 9 | Robot vacuums | Random wandering | 3 |
| 10 | Fanny packs | Ride a conveyor-belt loop around the screen | 4 |
| **Sector 3** | | | |
| 11 | VR headsets | Diagonal slide through the whole screen, wrapping both ways | 4 |
| 12 | Smart speakers | Blink out and teleport | 4 |
| 13 | Fidget spinners | Clusters orbiting moving centres | 5 |
| 14 | Hand sanitizers | Fly in V formation and squirt three-way sprays | 4 |
| **Sector 4** | | | |
| 15 | Game pads | A conga line on a figure eight | 3 |
| 16 | EVs | Centipede-style convoy that drops a lane at each wall | 4 |
| 17 | Boba teas | Bounce up and down off the floor | 4 |
| 18 | Funko Pops | Hop around in big arcs | 4 |
| **Sector 5** | | | |
| 19 | Ring lights | Rotating rings that grow and shrink | 5 |
| 20 | Laptops | Zigzag columns creeping down through your ship's row | 3 |
| 21 | Security cameras | Patrol rails and fire as soon as you're underneath | 4 |
| 22 | Ugly dolls | A squishy mob that drifts, then lunges at you | 4 |
| **Sector 6** | | | |
| 23 | Routers | Fly in on arcs, then send swooping loops at you | 4 |
| 24 | Hoverboards | Swing like pendulums | 4 |
| 25 | Crypto coins | Twitchy random hops while sinking | 3 |
| 26 | Stanley cups | Shadow your position and stomp down | 5 |
| 27 | AI chips | Mirror your moves and fire aimed shots | 5 |

The waves come in six sectors. A sector plays the first wave of each of its gadgets, then the second wave of each, and so on. That way new enemies keep arriving and the old ones come back harder. Difficulty rises with the wave level, the sector and the cycle: enemies move faster, more bombs fall at once and fall faster, more bombs are aimed at you, and the energy bar drains faster. Points per kill climb from 20 (phones) to 300 (AI chips).

The jokes live with each gadget in the `TYPES` list in `public/game.js`: one `[setup, punchline]` pair per wave.

## Sound
Square waves and stepped noise imitate the 2600's TIA chip. Each wave has a droning hum that speeds up as you thin the wave out. You also get a falling "zing" laser, noisy explosions, a rising energy-refill sweep, ticking energy-bonus tallies, a rimshot after every punchline and a dramatic game-over sting.

## Testing
Add `?wave=N` to the URL to start at wave N (1 to 107).

## Deploy
Static site in `public/`, no build step. Cloudflare Pages deploys every push to `main`.
- Framework preset: None
- Build command: (empty)
- Build output directory: `public`

The "Return to MikeroSoft Games" link points to `https://mikerosoftgames.pages.dev/#retromania`.
