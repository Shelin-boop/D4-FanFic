// Only in development builds: lets a test drive the finished page. The normal build leaves this out.
import { SCENES } from './scenes/index';
import { Pilot } from './sim/pilot';
export function hooks(game: any) {
  (window as any).SCENES = SCENES;
  const w = window as any; w.game = game;
  /** The computer pilot plays the real page: rules, picture, sound and texts. One picture every `skip` steps. */
  w.autoplay = async (seconds: number, skip: number, until: () => boolean = () => false) => {
    const p = new Pilot(game.world, true); let n = 0; const DT = 1 / 120;
    for (; n < seconds * 120 && !game.world.done && !until(); n++) {
      const i = p.steer(DT); game.input = i; game.run(DT + 1e-9, () => i);
      if (n % skip === 0) { game.hud.frame(skip * DT, game.world, game.s.third, game.s.help); game.snd.frame(skip * DT, game.world, true, 1); await new Promise((r) => requestAnimationFrame(r)); }
    }
    return { t: game.world.time, stage: game.world.script.stage, done: game.world.done };
  };
}
