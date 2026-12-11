# RetroMania

A 2600-style wave shooter in the spirit of the classic home-console arcade games, except the invaders are modern gadgets. Tilt your phone to move, press FIRE to shoot.

## How it plays
- **Tilt** to slide left and right (or use the ◀ ▶ buttons, or the arrow keys / A and D on a keyboard).
- **FIRE** shoots (Space, W, Z or ↑ on a keyboard). Only one shot can be on screen at a time, and it steers with your ship after you fire. Hold FIRE for rapid fire. Tapping the playfield fires too.
- Each wave drains your **ENERGY** bar. If it runs out you lose a ship. Whatever energy is left when you clear a wave counts as bonus points.
- Bombs and collisions cost a ship. A top-10 score asks for your initials, arcade style, and the table is kept on the device. You start with 3 spare ships and get another every 10,000 points (up to 6).
- Waves you have already partly cleared stay partly cleared when you lose a ship.

## The gadgets
20 enemy types, each with its own movement, and each returning for 3 to 5 waves. That makes 80 waves in all. After wave 80 the whole run repeats faster ("cycle 2", and so on).

| # | Enemy | Movement | Waves |
|---|-------|----------|-------|
| 1 | Phones | Rows march sideways and wrap around the screen | 4 |
| 2 | Earbud cases | Ricochet off the walls | 4 |
| 3 | Air fryers | March, step down at each wall, speed up as they thin out | 4 |
| 4 | Smartwatches | A travelling sine wave | 3 |
| 5 | Drones | Peel out of formation and dive at you | 5 |
| 6 | E-scooters | Traffic lanes in alternating directions | 4 |
| 7 | Robot vacuums | Random wandering | 3 |
| 8 | VR headsets | Diagonal slide through the whole screen, wrapping both ways | 4 |
| 9 | Smart speakers | Blink out and teleport | 4 |
| 10 | Fidget spinners | Clusters orbiting moving centres | 5 |
| 11 | Game pads | A conga line on a figure eight | 3 |
| 12 | EVs | Centipede-style convoy that drops a lane at each wall | 4 |
| 13 | Boba teas | Bounce up and down off the floor | 4 |
| 14 | Ring lights | Rotating rings that breathe in and out | 5 |
| 15 | Laptops | Zigzag columns creeping down through your ship's row | 3 |
| 16 | Routers | Fly in on arcs, then send swooping loops at you | 4 |
| 17 | Hoverboards | Swing like pendulums | 4 |
| 18 | Crypto coins | Twitchy random hops while sinking | 3 |
| 19 | Tumblers | Shadow your position and stomp down | 5 |
| 20 | AI chips | Mirror your moves and fire aimed shots | 5 |

The waves come in four sectors of five gadgets. A sector plays the first wave of each of its five gadgets, then the second wave of each, and so on. That way new enemies keep arriving and the old ones come back harder. Difficulty rises with the wave level, the sector and the cycle: enemies move faster, more bombs fall at once and fall faster, more bombs are aimed at you, and the energy bar drains faster.

## Sound
Square waves and stepped noise imitate the 2600's TIA chip. Each wave has a droning hum that speeds up as you thin the wave out. You also get a falling "zing" laser, noisy explosions, a rising energy-refill sweep, ticking energy-bonus tallies and a dramatic game-over sting.

## Testing
Add `?wave=N` to the URL to start at wave N (1 to 80).

## Deploy
Static site in `public/`, no build step. Cloudflare Pages deploys every push to `main`.
- Framework preset: None
- Build command: (empty)
- Build output directory: `public`

The "Return to MikeroSoft Games" link points to `https://mikerosoftgames.pages.dev/#retromania`.
