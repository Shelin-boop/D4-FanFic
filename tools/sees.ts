// Which rooms can be seen from which? Rays from around every flight node, doors count as open. Prints lists for src/level/sees.ts.
// npx esbuild tools/sees.ts --bundle --platform=node --outfile=.cache/sees.cjs --log-level=error && node .cache/sees.cjs <chapter> ...
import { Bvh } from '../src/core/bvh';
import { Rng, V3, sub } from '../src/core/math';
import { MATS } from '../src/level/materials';
import { loadLevel, newWorld } from '../src/sim/create';

for (const id of process.argv.slice(2)) {
  const t0 = Date.now(), data = loadLevel(id as never), w = newWorld(data, 1), b = data.solid.bvh, Z = data.solid.zone, nav = data.nav, R = new Rng(11), zones = data.level.zones, N = zones.length, n: number[][] = zones.map(() => new Array(N).fill(0)); let rays = 0;
  // what the eye sees: every face of the level, and on through glass, water, leaves and the backs of walls, which are not drawn
  const L = data.level.b, S = new Bvh(L.pos, L.idx), thru = L.triMat.map((m) => ['glass', 'water', 'leaf'].includes(MATS[m].kind ?? ''));
  // the room as the game finds it, and as a sequence finds it for its camera
  w.drone = null; const room = (p: V3) => { w.player.p.copy(p); w.locate(); return w.zone; }; let a2 = 0; const look = (p: V3, a: number, d: V3) => {
    let x = p.x, y = p.y, z = p.z; rays++;
    for (let k = 0; k < 8 && S.ray(x, y, z, d.x, d.y, d.z, 700); k++) { const i = S.hitTri, t = L.triZone[i], l = S.hitT + 0.005, back = S.hitBack && MATS[L.triMat[i]].kind !== 'leaf'; if (!back) { n[a][t]++; if (a2 !== a) n[a2][t]++; if (!thru[i]) return; } x += d.x * l; y += d.y * l; z += d.z * l; }
  };
  const per = Math.max(60, Math.min(700, Math.floor(7e6 / nav.p.length / 5))), far = nav.p.filter((_, i) => i % Math.ceil(nav.p.length / 400) === 0);
  for (let i = 0; i < nav.p.length; i++) for (let k = 0; k < 5; k++) {
    const p = nav.p[i].clone(); if (k) { p.addS(R.dir(), R.range(0.8, 3)); if (!b.clear(nav.p[i], p)) continue; } const a = room(p); if (a === undefined) continue; a2 = nav.zone[k ? nav.nearest(p, b) : i] ?? a; for (let j = 0; j < per; j++) look(p, a, R.dir());
    // through the doors, and towards places far away
    for (const D of w.doors) { const l = D.c.dist(p); if (l > 200) continue; for (let j = 0; j < 20; j++) look(p, a, sub(D.c.clone().addS(D.q.right(), R.range(-1, 1) * D.hw).addS(D.q.up(), R.range(-1, 1) * D.hh), p).norm()); }
    for (let j = 0; j < 60; j++) look(p, a, sub(far[R.int(far.length)].clone().addS(R.dir(), 2), p).norm());
  }
  console.log(id, `${(rays / 1e6).toFixed(1)} million rays, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  for (let a = 0; a < N; a++) { const l = n[a].map((_, c) => c).filter((c) => c !== a && (n[a][c] || n[c][a])), s = zones[a].sees, miss = s ? l.filter((c) => !s.includes(c)) : []; console.log(`  ${a} ${zones[a].name}: [${l.join(', ')}]` + (s ? ` missing: ${miss.map((c) => `${c} (${n[a][c]}/${n[c][a]})`).join(' ') || '-'}` : '  no list yet, rare: ' + l.filter((c) => n[a][c] + n[c][a] < 40).map((c) => `${c} (${n[a][c]}/${n[c][a]})`).join(' '))); }
}
