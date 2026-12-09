// Wait for the Drop: 2D ball-in-a-ring physics, shared by index.html (picture) and hits.mjs (sound).
// Only + - * / and sqrt, so the browser and node give the same numbers bit for bit.
export const RR = .42, BR = .04, CR = .024, DROP = 10.8;
const G = 3.0, DT = 1 / 2000, VMAX = 3.4;
function ih(k) { let x = Math.imul(k ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296 }
// coin slots: hex rows from the bottom of the ring, front and back layer, centre outwards
export const SLOTS = [];
{ const dy = CR * 1.75, dx = CR * 2.08, R2 = RR - .006;
  for (let j = 0; ; j++) { const y = -R2 + CR + j * dy; if (y > R2 - CR) break;
    const e = Math.max(Math.abs(y - CR), Math.abs(y + CR)); const w = Math.sqrt(Math.max(0, R2 * R2 - e * e)) - CR; if (w < 0) continue;
    const off = (j % 2) * dx / 2, xs = [];
    for (let x = off - Math.floor((w + off) / dx) * dx; x <= w; x += dx) if (Math.abs(x) <= w) xs.push(x);
    xs.sort((a, b) => Math.abs(a) - Math.abs(b));
    for (const x of xs) for (const z of [-.012, .012]) SLOTS.push({ x, y, z, row: j, top: y + CR }) } }
export const levelOf = n => n <= 0 ? -RR : SLOTS[Math.min(n, SLOTS.length) - 1].top - CR * .4;
export const MAXFILL = SLOTS.findIndex(s => s.top > RR * .2);   // keep room for the ball
export const perHit = k => 1 + Math.floor(k / 6);
export function simulate() {
  let x = -.12, y = .16, vx = 1.05, vy = 0, n = 0, k = 0, t = 0;
  const TR = new Float32Array(Math.ceil(DROP * 1000 + 2) * 2), hits = [], spawns = [];
  let lvl = levelOf(0);
  for (let i = 0; t < DROP + .001; i++) {
    if (i % 2 === 0) { TR[i] = x; TR[i + 1] = y }   // every 1/1000 s
    vy -= G * DT; x += vx * DT; y += vy * DT; t = (i + 1) * DT;
    let hit = 0; const r = Math.sqrt(x * x + y * y);
    if (r > RR - BR) { const nx = x / r, ny = y / r, vn = vx * nx + vy * ny; if (vn > 0) { vx -= 2 * vn * nx; vy -= 2 * vn * ny; hit = 1 } x = nx * (RR - BR); y = ny * (RR - BR) }
    if (y - BR < lvl) { y = lvl + BR; if (vy < 0) { vy = -vy; hit = 2 } }
    if (hit) {
      const a = (ih(k) - .5) * .3; let ux = vx - a * vy, uy = vy + a * vx;   // small kick so it never loops
      const s0 = Math.sqrt(vx * vx + vy * vy), tgt = Math.min(VMAX, Math.max(s0 * 1.01, 1.25 + .14 * t)), s1 = Math.sqrt(ux * ux + uy * uy);
      vx = ux / s1 * tgt; vy = uy / s1 * tgt;
      const m = Math.min(perHit(k), Math.max(0, MAXFILL - n));
      hits.push({ t, x, y, kind: hit, k, n0: n, m });
      for (let j = 0; j < m; j++) spawns.push({ t, x, y, slot: n + j, k });
      n += m; lvl = levelOf(n); k++ } }
  return { TR, hits, spawns, n };
}
