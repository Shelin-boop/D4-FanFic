import * as pc from 'playcanvas';

/* The glow makes the picture smaller seven times and adds it up again, so every pixel of it reaches a large part of the screen. A single pixel without
   a valid number (a reflection brighter than the format can hold, or 0 / 0) turned into a black rectangle of 2,800 x 2,160 pixels in 4K. The engine only
   removes negative numbers there. Here such pixels are caught on the way into the glow, and the brightest ones are capped. */

/** Brightest value that goes into the glow. Lamps have about 25. In half precision the engine adds up four samples of up to seven levels, and that sum has to stay below 65,504. */
export const GLOW_MAX = 2000;

const swap = (s: string, a: string, b: string) => { if (!s.includes(a)) console.warn('glow shader has changed: ' + a); return s.replace(a, b); };
// The bits are compared, because a compiler may assume that a number is always valid and drop a test like x != x
export const GLOW_W = (s: string) => swap(s, 'value = max(value, half3(0.0));', `let whole: vec3f = vec3f(value);
		let bits: vec3u = bitcast<vec3u>(whole);
		let most: vec3f = vec3f(${GLOW_MAX}.0);
		value = half3(select(select(clamp(whole, vec3f(0.0), most), most, bits == vec3u(0x7f800000u)), vec3f(0.0), (bits & vec3u(0x7fffffffu)) > vec3u(0x7f800000u)));`);
export const GLOW_G = (s: string) => swap(s, 'value = max(value, vec3(0.0));', `uvec3 bits = floatBitsToUint(value);
		vec3 most = vec3(${GLOW_MAX}.0);
		value = mix(mix(clamp(value, vec3(0.0), most), most, equal(bits, uvec3(0x7f800000u))), vec3(0.0), greaterThan(bits & uvec3(0x7fffffffu), uvec3(0x7f800000u)));`);
// the pixel itself: too bright is white, not black
export const TONE_W = (s: string) => swap(s, 'toneMap(max(vec3f(0.0), result))', 'toneMap(clamp(result, vec3f(0.0), vec3f(60000.0)))');
export const TONE_G = (s: string) => swap(s, 'toneMap(max(vec3(0.0), result))', 'toneMap(clamp(result, vec3(0.0), vec3(60000.0)))');

/** Must run once, before the first picture: the engine registers these shader parts when it builds its passes. */
export function patchGlow(device: pc.GraphicsDevice) {
  for (const [lang, glow, tone] of [[pc.SHADERLANGUAGE_WGSL, GLOW_W, TONE_W], [pc.SHADERLANGUAGE_GLSL, GLOW_G, TONE_G]] as const) {
    const map = pc.ShaderChunks.get(device, lang) as unknown as Map<string, string>, set = map.set.bind(map);
    map.set = (k, v) => set(k, k === 'downsamplePS' ? glow(v) : k === 'composePS' ? tone(v) : v);
  }
}
