import { Quat, v3 } from '../core/math';
import { Kit, Rgb } from './kit';

const GOLD: Rgb = [0.95, 0.72, 0.32], GUN: Rgb = [0.16, 0.18, 0.21], DARK: Rgb = [0.05, 0.055, 0.065], ry = (a: number) => Quat.axis(0, 1, 0, a);
/** Round instrument in a brass ring, dial towards +Y. The needle is a part of its own. */
export function dial(k: Kit, red: [number, number]) {
  k.use('metal', GOLD).lathe([[0.058, -0.03], [0.066, 0.004], [0.066, 0.016], [0.058, 0.022], [0.053, 0.014]], 30); k.use('enamel', [0.9, 0.88, 0.8]).lathe([[0.056, 0.006], [0.0001, 0.006]], 30);
  for (let i = 0; i <= 10; i++) { const a = -2.3 + i * 0.46, big = i % 5 === 0; k.use('enamel', a > red[0] && a < red[1] ? [0.75, 0.06, 0.03] : DARK).at(v3(), ry(-a), () => k.box(v3(0, 0.0075, -0.043), v3(big ? 0.0022 : 0.0012, 0.0008, big ? 0.007 : 0.005), 0.0004)); }
  k.use('metal', GUN); for (const e of [-1, 1]) k.cyl(v3(e * 0.024, 0.006, 0.03), v3(e * 0.024, 0.0095, 0.03), 0.003, 0.003, 7);
}
