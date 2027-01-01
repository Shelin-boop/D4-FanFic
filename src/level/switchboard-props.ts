import type { PropKind } from './props';

/** Furniture that only chapter 6 has. Models: tools/props/switchboard.ts */
export const SWITCHBOARD_KINDS: Record<string, PropKind> = {
  cabledrum: { what: 'wood', mass: 120, hp: 120, crash: 18 }, coil: { what: 'fabric', mass: 14, hp: 60, crash: 40 }, ladder: { what: 'wood', mass: 24, hp: 40, crash: 13 }, headset: { what: 'plastic', mass: 0.8, hp: 6, crash: 9 },
  directories: { what: 'paper', mass: 12, hp: 24, crash: 14 }, testset: { what: 'metal', mass: 55, hp: 50, crash: 14, use: 'sparks' }, toolcase: { what: 'wood', mass: 11, hp: 30, crash: 13 },
};
