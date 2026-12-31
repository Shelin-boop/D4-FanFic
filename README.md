# D4-FanFic

An original six-degrees-of-freedom shooter for the browser, in the tradition of the classic tunnel shooters. Working title: **Tolliver Deep**. This is the first playable level.

63 guests are missing from the finest hotel under the ice. The hotel says they are resting. You are the tow truck.

![Atrium, seen from the cockpit](docs/cockpit.jpg)

## Play

Run `npm install && npm run build`, then open `dist/index.html` in a current Chrome or Edge. It is one single file and needs no server and no internet.

| Key | Action |
| --- | --- |
| Mouse | Look |
| W A S D | Fly |
| Space / C | Up / down |
| Q / E | Roll |
| Shift | Boost |
| Left mouse | Fire (1 Cutter, 2 Gauss gun, or mouse wheel) |
| Right mouse | Hound missile |
| V | Cockpit or outside view |
| L / F | Lamp / flare |
| B | Show the way |
| H | Hide the key list |
| Esc | Pause |

A gamepad works too. Difficulty changes how clever, strong and tough the machines are. It never changes the ammunition.

## Frame rate

The title screen has a frame rate test. The computer flies the same route at full monitor size, QHD and Full HD, and shows the average, the slowest 1 percent, and the time the processor and the graphics card need per frame. During play, automatic quality lowers the picture size before the frame rate drops below the goal.

## Development

| Command | What it does |
| --- | --- |
| `npm run build` | Makes `dist/index.html` |
| `npm run dev` | The same with test hooks, plus `dist/dev.html` for looking at single places |
| `npm run check` | Type check |
| `npm test` | Level closed, light puzzle has exactly one answer, a computer pilot finishes the level on all difficulties |
| `npm run bake` | Calculates the light again. Needed after every change of the level geometry, about 3 minutes on 4 cores |

| Folder | Content |
| --- | --- |
| `src/core` | Vectors, collision tree |
| `src/level` | Level geometry, navigation, light data format |
| `src/sim` | Rules at 120 fixed steps per second: flight, weapons, machines, puzzle, story. Knows nothing about pictures |
| `src/render` | Picture: models, effects, cockpit, quality steps. WebGPU with WebGL 2 as fallback |
| `src/audio` | All sounds and the music are calculated, there are no recordings |
| `src/ui` | Menus, on-screen display, input |

Numbers for flight feel, weapons, machines and difficulty are all in `src/sim/config.ts`.

Built with [PlayCanvas](https://github.com/playcanvas/engine) (MIT license). Ships, machines, level, story, art and sound are original work for this project.
