import type { PropKind } from './props';

/** Furniture that only chapter 1 has. Models: tools/props/arrivals.ts */
export const ARRIVALS_KINDS: Record<string, PropKind> = {
  bed: { what: 'wood', mass: 140, hp: 110, crash: 13 }, slippers: { what: 'fabric', mass: 0.3, hp: 12, crash: 40 }, rail3: { what: 'metal', mass: 72, hp: 80, crash: 16, fixed: true },
  coupes: { what: 'glass', mass: 2, hp: 2, crash: 2.8 }, cups: { what: 'porcelain', mass: 2.4, hp: 3, crash: 3.2 }, keyboard: { what: 'wood', mass: 24, hp: 30, crash: 13, hangs: true },
};
