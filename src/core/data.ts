/**
 * Files travel in packs: scripts under data/ that hold them as text, because a page opened from disk may load
 * scripts but no other files. tools/build.mjs writes them, one per chapter, mood of music and so on.
 */
const packs = new Map<string, Record<string, string>>(), loads = new Map<string, Promise<boolean>>();
if (typeof window !== 'undefined') (window as any).PACK = (name: string, files: Record<string, string>) => { packs.set(name, files); };

/** Resolves to false when there is no such pack. */
export function loadPack(name: string): Promise<boolean> {
  let p = loads.get(name); if (p) return p;
  p = new Promise<boolean>((done) => { const s = document.createElement('script'); s.src = `data/${name}.js`; s.onload = () => { s.remove(); done(packs.has(name)); }; s.onerror = () => { s.remove(); loads.delete(name); done(false); }; document.head.append(s); });
  loads.set(name, p); return p;
}
/** Frees the memory. Files that were already read stay valid. */
export function dropPack(name: string) { packs.delete(name); loads.delete(name); }
export const hasFile = (name: string) => { for (const f of packs.values()) if (name in f) return true; return false; };

export async function file(name: string): Promise<Uint8Array<ArrayBuffer>> {
  for (const f of packs.values()) {
    const b64 = f[name]; if (b64 === undefined) continue;
    const quick = (Uint8Array as any).fromBase64; if (quick) return quick.call(Uint8Array, b64);
    const s = atob(b64), raw = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) raw[i] = s.charCodeAt(i); return raw;
  }
  throw new Error('file not found: ' + name);
}
export const unzip = async (name: string) => new Response(new Blob([await file(name)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
