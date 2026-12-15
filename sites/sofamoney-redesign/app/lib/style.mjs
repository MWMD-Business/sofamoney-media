// Looks and Sofa Gold cosmetics. The server only accepts values from these lists, and Gold ones only for accounts
// that have ever had Gold (bought once = theirs for good). Every colour is contrast-checked against every theme.

// card background each theme draws nicknames on; `light` marks the light theme (it uses the darker colour variant)
// (ids stay the same as before so saved choices keep working; names and colours are the 2026 redesign)
export const THEMES = {
  auto: { name: 'Follow my phone', free: true }, light: { name: 'Light', free: true, card: '#FFFFFF', light: true }, dark: { name: 'Dark', free: true, card: '#111C17' },
  gold: { name: 'Champagne', card: '#FFFFFF', light: true }, midnight: { name: 'Midnight', card: '#111827' }, velvet: { name: 'Velvet', card: '#0C2018' }, neon: { name: 'Graphite', card: '#17181B' },
};
// d = colour on dark themes, l = colour on the light theme. goldfx is an animated gold gradient (all stops are checked).
export const COLORS = {
  default: { name: 'Standard', free: true, d: ['#EEF2EF'], l: ['#16201A'] },
  gold: { name: 'Gold', d: ['#F2C14E'], l: ['#7A5410'] },
  mint: { name: 'Mint', d: ['#7BE0A6'], l: ['#0F5A35'] },
  coral: { name: 'Coral', d: ['#FF8A65'], l: ['#A23A14'] },
  sky: { name: 'Sky', d: ['#5EC8FF'], l: ['#075985'] },
  violet: { name: 'Violet', d: ['#B69CFF'], l: ['#5B3DB5'] },
  pink: { name: 'Pink', d: ['#FF7EB6'], l: ['#A1245E'] },
  goldfx: { name: 'Shining gold', d: ['#FFDC85', '#F2C14E', '#E0A93A'], l: ['#8A6100', '#6B4A08', '#7A5410'] },
};
// free web fonts (SIL Open Font License, served by Google Fonts)
export const FONTS = {
  default: { name: 'Standard', free: true, css: null },
  bungee: { name: 'Bungee', css: 'Bungee' }, pacifico: { name: 'Pacifico', css: 'Pacifico' }, righteous: { name: 'Righteous', css: 'Righteous' },
  orbitron: { name: 'Orbitron', css: 'Orbitron:wght@700' }, marker: { name: 'Permanent Marker', css: 'Permanent Marker' }, lobster: { name: 'Lobster', css: 'Lobster' },
  pixel: { name: 'Press Start 2P', css: 'Press Start 2P' },
};
export const DEFAULT_STYLE = { theme: 'light', color: 'default', font: 'default', fx: false };

const lum = hex => {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
// every nickname colour must reach 4.5:1 (normal text) on every theme it can show on
export function contrastProblems() {
  const out = [];
  for (const [cid, c] of Object.entries(COLORS)) for (const [tid, t] of Object.entries(THEMES)) {
    if (!t.card) continue;
    for (const hex of t.light ? c.l : c.d) if (contrast(hex, t.card) < 4.5) out.push(`${cid} on ${tid}: ${contrast(hex, t.card).toFixed(2)}`);
  }
  return out;
}

// Returns {style} or {error}. Nothing outside the lists gets saved; Gold looks need Gold once.
export function checkStyle(input, everGold) {
  const s = { ...DEFAULT_STYLE, ...(input || {}) };
  const lists = { theme: THEMES, color: COLORS, font: FONTS };
  for (const [k, list] of Object.entries(lists)) {
    const item = list[s[k]];
    if (!item) return { error: 'Unknown choice.' };
    if (!item.free && !everGold) return { error: 'That look comes with Sofa Gold.' };
  }
  s.fx = !!s.fx;
  if (s.fx && !everGold) return { error: 'Reactive badges come with Sofa Gold.' };
  return { style: { theme: s.theme, color: s.color, font: s.font, fx: s.fx } };
}
