type El = HTMLElement;
export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
/** Tiny element builder: h('button.main', { onclick }, 'Text') */
export function h(sel: string, props: Record<string, any> = {}, ...kids: (El | SVGElement | string | null)[]): El {
  const [tag, ...cls] = sel.split('.'), e = document.createElement(tag || 'div'); if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) if (k.startsWith('on')) (e as any)[k] = v; else if (k in e && k !== 'list') (e as any)[k] = v; else e.setAttribute(k, v);
  for (const c of kids) if (c !== null) e.append(c); return e;
}
/** SVG from text, for example the key fobs and icons. */
export function svg(box: string, inner: string, cls = ''): SVGElement { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="${box}" class="${cls}" aria-hidden="true">${inner}</svg>`; return t.content.firstChild as SVGElement; }
