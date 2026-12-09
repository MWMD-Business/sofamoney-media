// Domino House: the path through the house, the items on it and when each one tips. Shared by index.html (picture)
// and times.mjs (sound). Each item is a slab that pivots on its front-bottom edge; θ'' = (3g/2h)·sinθ (a rod on its end).
export const G = 9.81;
// item types: h (tall), w (thick), W (wide), price €
export const TYPES = {
  book: { h: .235, w: .035, W: .16, p: 3 }, dvd: { h: .19, w: .015, W: .135, p: 2 }, frame: { h: .25, w: .022, W: .2, p: 8 },
  record: { h: .315, w: .008, W: .315, p: 25 }, cookbook: { h: .26, w: .03, W: .2, p: 4 }, board: { h: .3, w: .02, W: .2, p: 5 },
  tray: { h: .28, w: .015, W: .38, p: 6 }, laptop: { h: .24, w: .025, W: .33, p: 90 }, game: { h: .27, w: .06, W: .27, p: 15 },
  comic: { h: .3, w: .012, W: .2, p: 120 }, painting: { h: .55, w: .04, W: .45, p: 450 },
};
// room by room (the path passes through the doors): living room, kitchen, bedroom, kids' room
const WP = [[-2.3, 1.75], [-1.5, .7], [-.9, 1.15], [0, 1.15], [.9, 1.15], [1.6, 1.75], [2.25, 1.0], [1.5, .45], [1.5, 0],
  [1.5, -.5], [2.05, -1.3], [1.2, -1.85], [.5, -1.15], [0, -1.15], [-.8, -1.15], [-1.6, -1.8], [-2.35, -1.1], [-1.6, -.55]];
const ROOM = (x, z) => x < 0 ? (z > 0 ? 0 : 3) : (z > 0 ? 1 : 2);
// each room's items in order; after the list runs out it repeats the room's cheap ones
const SEQ = [['book', 'book', 'dvd', 'book', 'frame', 'book', 'record', 'book', 'dvd', 'book', 'frame', 'book', 'book', 'dvd', 'record', 'book'],
  ['cookbook', 'board', 'cookbook', 'tray', 'cookbook', 'board', 'cookbook', 'cookbook', 'tray', 'board', 'cookbook', 'board'],
  ['book', 'frame', 'book', 'book', 'frame', 'laptop', 'book', 'frame', 'book', 'book', 'frame', 'book'],
  ['game', 'game', 'comic', 'game', 'game', 'game', 'game', 'comic', 'game', 'game', 'game', 'game']];
const CHEAP = [['book', 'dvd', 'book'], ['cookbook', 'board'], ['book', 'frame'], ['game']];
function spline(n = 4000) {   // Catmull-Rom through WP, sampled densely, with arc length
  const P = []; for (let i = 0; i < WP.length - 1; i++) {
    const a = WP[Math.max(0, i - 1)], b = WP[i], c = WP[i + 1], d = WP[Math.min(WP.length - 1, i + 2)];
    for (let k = 0; k < n / WP.length; k++) {
      const t = k / (n / WP.length), t2 = t * t, t3 = t2 * t, f = (p0, p1, p2, p3) => .5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
      P.push([f(a[0], b[0], c[0], d[0]), f(a[1], b[1], c[1], d[1])]) } }
  P.push(WP[WP.length - 1]); const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  return { P, L, len: L[L.length - 1] } }
export const PATH = spline();
export function at(s) {   // position + unit tangent at arc length s
  const { P, L } = PATH; let lo = 0, hi = L.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= s) lo = m; else hi = m }
  const u = (s - L[lo]) / Math.max(1e-9, L[hi] - L[lo]), x = P[lo][0] + (P[hi][0] - P[lo][0]) * u, z = P[lo][1] + (P[hi][1] - P[lo][1]) * u;
  const dx = P[hi][0] - P[lo][0], dz = P[hi][1] - P[lo][1], dl = Math.hypot(dx, dz) || 1; return { x, z, tx: dx / dl, tz: dz / dl } }
// lay the items: gap between neighbours = 42% of the shorter one
export const ITEMS = []; {
  let s = 0, cnt = [0, 0, 0, 0];
  while (true) {
    const p = at(s), r = ROOM(p.x, p.z), c = cnt[r]++; let type = c < SEQ[r].length ? SEQ[r][c] : CHEAP[r][c % CHEAP[r].length];
    const last = s > PATH.len - .35; if (last) type = 'painting';
    const T = TYPES[type]; ITEMS.push({ type, ...T, s: s + T.w / 2, room: r, i: ITEMS.length });
    if (last) break;
    s += T.w + .42 * Math.min(T.h, .25) } }
// free fall of each item from its start; the next one starts when this one touches it
const DT = 1 / 1000;
function fall(h, th0, w0) { const k2 = 1.5 * G / h, a = [th0]; let th = th0, w = w0; while (th < Math.PI / 2 && a.length < 4000) { w += k2 * Math.sin(th) * DT; th += w * DT; a.push(Math.min(th, Math.PI / 2)) } return a }
export const PUSH = .6;
{ let t = PUSH, w0 = 1.4, th0 = .04;
  for (let i = 0; i < ITEMS.length; i++) {
    const it = ITEMS[i]; it.t0 = t; it.F = fall(it.h, th0, w0); const nx = ITEMS[i + 1]; if (!nx) break;
    const g = (nx.s - nx.w / 2) - (it.s + it.w / 2);   // gap between this front face and the next back face
    let thc = Math.asin(Math.min(1, g / it.h)); if (it.h * Math.cos(thc) > nx.h || g >= it.h) thc = Math.atan2(g, nx.h);
    let k = it.F.findIndex(v => v >= thc); if (k < 0) k = it.F.length - 1;
    const wc = (it.F[Math.min(k + 1, it.F.length - 1)] - it.F[k]) / DT;
    t += k * DT; th0 = 0; w0 = Math.min(6, .8 * wc * it.h / nx.h) } }
export const freeAt = (it, t) => { const a = t - it.t0; if (a <= 0) return 0; const k = a / DT, i = Math.floor(k); return i >= it.F.length - 1 ? it.F[it.F.length - 1] : it.F[i] + (it.F[i + 1] - it.F[i]) * (k - i) };
// angle of every item at time t: free fall, held back by the one in front (corner on its back face, or its top corner on our face)
export function angles(t) {
  const n = ITEMS.length, th = new Float64Array(n);
  for (let i = n - 1; i >= 0; i--) {
    const it = ITEMS[i]; let a = freeAt(it, t); const nx = ITEMS[i + 1];
    if (nx && a > 0) {
      const ph = th[i + 1], P = it.s + it.w / 2, Pn = nx.s + nx.w / 2, c = Math.cos(ph), sn = Math.sin(ph);
      const B0x = Pn - nx.w * c, B0y = nx.w * sn;
      const A = (P - B0x) * c + B0y * sn;
      if (Math.abs(A) <= it.h) { const ta = ph + Math.asin(-A / it.h); const Qx = P + it.h * Math.sin(ta), Qy = it.h * Math.cos(ta), along = (Qx - B0x) * sn + (Qy - B0y) * c;
        if (along >= -1e-6 && along <= nx.h) a = Math.min(a, ta) }
      const Cx = B0x + nx.h * sn, Cy = B0y + nx.h * c; if (Math.hypot(Cx - P, Cy) <= it.h) a = Math.min(a, Math.atan2(Cx - P, Cy)) }
    th[i] = Math.max(0, Math.min(Math.PI / 2, a)) }
  return th }
const lastIt = ITEMS[ITEMS.length - 1];
export const END = lastIt.t0 + lastIt.F.length * DT;   // the painting lands (sim time)
export const TOTAL = ITEMS.reduce((a, b) => a + b.p, 0);
// speed ramp, like an edit: real time runs the sim at 1x, speeding up to 2.4x, then slow-mo 0.5x for the painting
const RT = [0]; { let s = 0; for (let i = 1; s < END + 3; i++) { const t = i * DT; const r = s >= lastIt.t0 - .12 ? .5 : 1 + 1.4 * Math.min(1, Math.max(0, (t - PUSH - .8) / 3.5)); s += r * DT; RT.push(s) } }
export const simT = t => { const k = t / DT, i = Math.floor(k); if (i >= RT.length - 1) return RT[RT.length - 1] + (t - (RT.length - 1) * DT) * .5; return i < 0 ? t : RT[i] + (RT[i + 1] - RT[i]) * (k - i) };
export const realT = s => { const i = RT.findIndex(v => v >= s); return i < 0 ? RT.length * DT : i * DT };
for (const it of ITEMS) it.r0 = realT(it.t0);
// timeline (real s)
const E = realT(END);
export const T = { push: PUSH, last: lastIt.r0, end: E, top: E + .3, eddie: E + 2.1, msg: E + 2.5, len: E + 5.3 };
