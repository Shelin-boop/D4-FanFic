import * as pc from 'playcanvas';
import { file } from '../core/data';
import type { TexSet } from './textures';

/** Surfaces made from material scans. Sources: docs/surfaces.md, recipe: tools/surfaces/make.py. */
export const SCANS = ['panel', 'tile', 'checker', 'brass', 'dark', 'teal', 'hazard', 'grate', 'wood', 'parquet', 'rubber', 'cloth', 'case', 'carpet', 'wallpaper', 'plaster', 'marbleT', 'marbleB', 'concrete', 'coffer', 'mosaic', 'gold', 'zellige', 'travertine'];

export async function picture(name: string, half: boolean) {
  const im = await createImageBitmap(new Blob([await file(name)], { type: 'image/avif' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  if (!half) return im;
  const small = await createImageBitmap(im, { resizeWidth: im.width / 2, resizeHeight: im.height / 2, premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); im.close(); return small;
}

/** Decodes all pictures at the same time, the browser spreads the work over its threads. */
export async function loadSurfaces(device: pc.GraphicsDevice, half: boolean, step: (t: number) => Promise<void>) {
  const out: Record<string, TexSet> = {}; let done = 0;
  const jobs = SCANS.flatMap((n) => (['c', 'n', 'o'] as const).map(async (k) => {
    const im = await picture(`${n}.${k}.avif`, half);
    const t = new pc.Texture(device, { name: n + '-' + k, width: im.width, height: im.height, format: k === 'c' ? pc.PIXELFORMAT_SRGBA8 : pc.PIXELFORMAT_RGBA8, mipmaps: true, anisotropy: half ? 2 : 16, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_REPEAT });
    t.setSource(im as any); (out[n] ??= {} as TexSet)[({ c: 'color', n: 'normal', o: 'orm' } as const)[k]] = t; done++;
  }));
  const all = Promise.all(jobs); let over = false; void all.then(() => { over = true; });
  while (!over) { await step(done / jobs.length); await new Promise((r) => setTimeout(r, 30)); }
  await all; return out;
}
