# D4-FanFic

A six-degrees-of-freedom shooter that runs in the browser, inspired by Descent 3. The working title is **Tolliver Deep**. It is a complete story in eight chapters.

63 guests have gone missing in a hotel under the ice. The hotel says they are all resting. You fly the rescue tug that was sent to look for them.

![Atrium, seen from the cockpit](docs/cockpit.jpg)

## Running it

```
npm install
npm run build
```

Then open `dist/index.html` in Chrome or Edge. The game loads its chapters from the folder `dist/data`, so keep both together. You don't need a web server. `node tools/release.mjs <folder> <name>` packs everything into one zip.

The headset version (`vr.html`) has been tested only with a simulated headset. How to start it is described in the read me file inside the zip.

## Controls

| Keyboard and mouse | Gamepad | Action |
| --- | --- | --- |
| Mouse | Right stick | Look |
| W A S D | Left stick | Fly |
| Space / C | A / B | Up / down |
| Q / E | LB / RB | Roll |
| Shift | Press the left stick | Boost |
| Left mouse | RT | Fire |
| Right mouse | LT | Hound missile |
| 1 / 2 / wheel | X | Cutter / Gauss gun. From chapter 4 on, 2 again switches to the Magnum: hold fire to shake the bottle, let go to fire the corks |
| G | D-pad right | Kite, the missile you steer |
| T | Press the right stick | Tow line |
| V | Y | Cockpit or outside view |
| L | D-pad up | Lamp |
| F | D-pad down | Flare |
| B | D-pad left | Show the way |
| Tab or M | Back | Map |
| J | | What was said |
| H | | Hide the key list |
| Esc | Start | Pause |

Every menu works with keyboard or gamepad alone. The key list shows gamepad buttons as soon as one is used. Every key, button and stick can be changed under Options, Controls, and joysticks work there too. Mouse speed, stick speed, dead zone, vibration, flight speed and boost speed have their own sliders.

Under "Reading and comfort" you find text size, subtitles, colors and shapes for the color puzzles, less flashing and camera shake. Boost and fire can be switched from holding to pressing once under "Game".

"Leave full screen" is in both menus as well.

There are four difficulty levels. They change how smart, strong and tough the machines are. You get the same amount of ammunition on all of them.

## Frame rate

The game aims for 120 fps at QHD and 90 fps at 4K. If the graphics card can't keep up, it first turns off the soft shadows in corners, then the light beams, the reflections in the water and the shadows of single lamps, and then lowers the resolution. You can check your own PC with "Frame rate test" under Extras. It takes about two minutes.

"Christmas flight" uses the same route with lights and snow, and nothing gets measured.

## Overtime

Under Extras. One room, locked doors, one ship, and the machines come round after round. Your hotel bill is the score, and the game keeps the highest one for each room. The Atrium is open from the start, the Terraces, the Wash Hall, the Grand Bath and the Telephone Exchange open with their chapters. The rules are in `src/sim/overtime.ts`.

## Development

| Command | |
| --- | --- |
| `npm run build` | builds `dist/index.html` |
| `npm run dev` | same, with test hooks and `dist/dev.html` for looking at single rooms |
| `npm run check` | type check |
| `npm test` | all tests, with a bot that plays every chapter on every difficulty. `npm test -- orchard` runs one part |
| `npm run bake -- orchard` | recalculates the light of a chapter, needed after changing its geometry |
| `npm run props -- <folder>` | builds the furniture out of the scans in this folder |

The game logic is in `src/sim` and runs at a fixed 120 steps per second, separate from the rendering in `src/render`. Each chapter has its own files in `src/level` (geometry and script), `src/story` (texts) and `src/scenes` (sequences). Values for flight, weapons, enemies and difficulty are in `src/sim/config.ts`. Indirect light is calculated ahead of time by `tools/bake.ts`. The sun, lamps, search lights, shots and explosions are lit live (`src/render/daylight.ts` and `src/render/view.ts`).

## Sources

It uses [PlayCanvas](https://github.com/playcanvas/engine) (MIT) for rendering. Ships, machines, rooms and most of the furniture are built by the code in this repository, the surfaces come from scans in the public domain. The voices are synthetic, made with VoxCPM2 (Apache 2.0). Music and sounds are public domain or CC BY. Everybody whose work is in the game is listed in [docs/credits.md](docs/credits.md), with details in [docs/sounds.md](docs/sounds.md) and [docs/surfaces.md](docs/surfaces.md).
