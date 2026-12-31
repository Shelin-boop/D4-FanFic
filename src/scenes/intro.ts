import type { P3, Scene, Shot } from './types';

/** from, looks at, to, looks at */
export type Move = [P3, P3, P3, P3];
/** The start of a chapter: two camera moves through its best view, with its name in the picture. */
export function intro(id: string, no: number, name: string, sub: string, moves: Move[], more: Partial<Shot> = {}): Scene {
  const n = moves.length;
  return { id: id + '.intro', music: id, shots: moves.map(([p, look, p1, look1], i): Shot => ({
    dur: 5.4, fov: 58, fadeIn: i ? undefined : 1.2, fadeOut: i === n - 1 ? 0.6 : undefined, cam: [{ t: 0, p, look }, { t: 5.4, p: p1, look: look1 }], title: i ? undefined : { t: 1, dur: 5.5, text: `${no}. ${name}`, sub }, ...more,
  })) };
}
