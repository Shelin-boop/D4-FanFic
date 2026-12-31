import type { V3 } from '../core/math';
import { ChapterScript } from './chapter';

/** Story, goals and own rules of chapter 7. */
export class BlackScript extends ChapterScript {
  target(): V3 | null { return this.w.level.exit!.c; }
  step(_dt: number) {
    const w = this.w, exit = w.level.exit!;
    w.goal('black.goal.exit');
    if (w.player.p.dist(exit.c) < exit.r) w.finish();
  }
}
