// Prints the item tip times as JSON for audio.py (same sim.js the picture uses).
const S = await import('./sim.js');
console.log(JSON.stringify({ T: S.T, total: S.TOTAL, items: S.ITEMS.map(i => ({ t: i.r0, type: i.type, p: i.p, room: i.room, land: S.realT(i.t0 + i.F.length / 1000) })) }));
