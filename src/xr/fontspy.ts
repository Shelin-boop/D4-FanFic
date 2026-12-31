// Must be loaded first: remembers the fonts of the game, because the copy of a page in the headset needs them once more.
export const FONTS: string[] = [];
const Real = window.FontFace;
window.FontFace = class extends Real {
  constructor(name: string, data: any, o?: FontFaceDescriptors) { super(name, data, o); if (typeof data !== 'string') { const b = new Uint8Array(data.buffer ?? data); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); FONTS.push(`@font-face{font-family:"${name}";font-weight:${o?.weight ?? 400};src:url(data:font/woff2;base64,${btoa(s)})}`); } }
} as any;
