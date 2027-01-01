/** Texture layers of the furniture, in the order of the texture array. The last ones belong to the scanned objects, four objects on each. */
export const LAYERS = ['brass', 'steel', 'wood', 'oak', 'leather', 'tufted', 'fabric', 'velvet', 'wicker', 'marble', 'black', 'paint', 'smooth', 'card', 'soil', 'books', 'print', 'posters', 'posters2', 'leaves', 'rug',
  'scan0', 'scan1', 'scan2', 'scan3', 'scan4', 'scan5', 'scan6', 'scan7', 'scan8', 'scan9', 'scan10', 'scan11', 'scan12', 'scan13', 'scan14', 'scan15'] as const;
export type LayerName = (typeof LAYERS)[number];
export const LAYER = Object.fromEntries(LAYERS.map((n, i) => [n, i])) as Record<LayerName, number>;
