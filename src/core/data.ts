/** Files that travel inside the page as text. The development page loads them from dist/assets instead. */
export async function file(name: string): Promise<Uint8Array<ArrayBuffer>> {
  const el = document.getElementById(name);
  if (!el) return new Uint8Array(await (await fetch('assets/' + name)).arrayBuffer());
  const b64 = el.textContent!.trim(); el.remove();
  const quick = (Uint8Array as any).fromBase64; if (quick) return quick.call(Uint8Array, b64);
  const s = atob(b64), raw = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) raw[i] = s.charCodeAt(i); return raw;
}
export const unzip = async (name: string) => new Response(new Blob([await file(name)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
