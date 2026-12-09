// Prints the ball's hit times as JSON for audio.py (same sim.js the picture uses).
const { simulate, DROP } = await import('./sim.js');
const s = simulate();
console.log(JSON.stringify({ drop: DROP, hits: s.hits.map(h => ({ t: h.t, kind: h.kind, k: h.k, m: h.m })) }));
