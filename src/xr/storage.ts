// The headset version keeps its own options and its own saved game, so that it cannot damage those of the normal game.
// tools/build.mjs replaces localStorage with VR_STORE in this program.
const PRE = 'vr.';
(globalThis as any).VR_STORE = { getItem: (k: string) => window.localStorage.getItem(PRE + k), setItem: (k: string, v: string) => window.localStorage.setItem(PRE + k, v), removeItem: (k: string) => window.localStorage.removeItem(PRE + k) };
export {};
