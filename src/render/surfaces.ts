import * as pc from 'playcanvas';
import { file, hasFile } from '../core/data';
import { TexSet, leafTexture, paint } from './textures';

/** Surfaces made from material scans. Sources: docs/surfaces.md, recipe: tools/surfaces/make.py. */
export const SCANS = ['panel', 'tile', 'checker', 'brass', 'dark', 'teal', 'hazard', 'grate', 'wood', 'parquet', 'rubber', 'cloth', 'case', 'carpet', 'wallpaper', 'plaster', 'marbleT', 'marbleB', 'concrete', 'coffer', 'mosaic', 'gold', 'zellige', 'travertine'];

export async function picture(name: string, half: boolean) {
  const im = await createImageBitmap(new Blob([await file(name)], { type: 'image/avif' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  if (!half) return im;
  const small = await createImageBitmap(im, { resizeWidth: im.width / 2, resizeHeight: im.height / 2, premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); im.close(); return small;
}

/** Pictures of surfaces. They stay loaded when the chapter changes, new ones are added when a chapter needs them. */
export class Library {
  tex: Record<string, TexSet> = {}; leaf: pc.Texture;
  constructor(private device: pc.GraphicsDevice, public half = false) { this.leaf = leafTexture(device); this.tex.hull = paint(device, 'hull', half); }
  /** Decodes all missing pictures at the same time, the browser spreads the work over its threads. */
  async need(names: string[], step: (t: number) => Promise<void>) {
    const device = this.device, half = this.half, list = [...new Set(names)].filter((n) => !this.tex[n]); let done = 0;
    if (list.includes('water')) { await step(0); this.tex.water = paint(device, 'water', half); }
    const jobs = list.filter((n) => hasFile(n + '.c.avif')).flatMap((n) => (['c', 'n', 'o'] as const).map(async (k) => {
      const im = await picture(`${n}.${k}.avif`, half);
      const t = new pc.Texture(device, { name: n + '-' + k, width: im.width, height: im.height, format: k === 'c' ? pc.PIXELFORMAT_SRGBA8 : pc.PIXELFORMAT_RGBA8, mipmaps: true, anisotropy: half ? 2 : 16, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_REPEAT });
      t.setSource(im as any); (this.tex[n] ??= {} as TexSet)[({ c: 'color', n: 'normal', o: 'orm' } as const)[k]] = t; done++;
    }));
    const all = Promise.all(jobs); let over = jobs.length === 0; void all.then(() => { over = true; }, () => { over = true; });
    while (!over) { await step(done / jobs.length); await new Promise((r) => setTimeout(r, 30)); }
    await all; for (const n of list) if (!this.tex[n]) console.warn('no pictures for the surface ' + n);
  }
}
