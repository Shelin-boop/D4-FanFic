import { SCENES } from './bench';
import { Pilot } from './sim/pilot';
import { Loaded, newWorld } from './sim/create';
import type { Input, World } from './sim/world';

const DT = 1 / 120;
/** The Christmas flight: the route of the frame rate test as an endless loop, without the measuring. */
export class Flight {
  private k = -1; private t = 0; private seed = 24; private pilot!: Pilot; private world!: World;
  constructor(private data: Loaded, private begin: (w: World) => void, private secs = 26) { this.next(); }
  private next() {
    this.k = (this.k + 1) % SCENES.length; if (this.k === 0) this.seed++;
    const s = SCENES[this.k], w = (this.world = newWorld(this.data, 0, this.seed)); this.pilot = new Pilot(w, true);
    for (let n = 0; n < 120 * 150 && !s.until(w); n++) { w.step(DT, this.pilot.steer(DT)); w.ev.length = 0; } s.setup?.(w); w.ev.length = 0; this.t = 0; this.begin(w);
  }
  input(): Input { return this.pilot.steer(DT); }
  frame(dt: number) { this.t += Math.min(dt, 0.1); const w = this.world; if (this.t > this.secs || !w.player.alive || w.done || (this.k === 1 && w.zone !== 2 && this.t > 6)) this.next(); }
}
