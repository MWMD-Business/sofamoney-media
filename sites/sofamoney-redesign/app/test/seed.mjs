// Sample players so local screenshots show a busy leaderboard. Local/test only.
import { newUser, applySale } from '../lib/game.mjs';
import { saveUser } from '../netlify/functions/api.mjs';
const P = [['Captain Couch', [180, 95, 60]], ['Sofa Slayer', [240, 120]], ['Big Lamp Energy', [75, 40, 35]], ['Lady Cushion 21', [150]], ['Turbo Beanbag', [55, 30]], ['Sneaky Teapot', [90]], ['Rug Raider', [25]], ['Duvet Duke', []], ['Remote Hunter', []]];
export async function seed() {
  for (const [nick, sales] of P) {
    const u = newUser('seed' + nick.replace(/\W/g, ''), nick, new Date(Date.now() - 20 * 864e5));
    u.auth = { pw: null, ek: null, google: null };
    sales.forEach(s => applySale(u, s, s));
    if (nick === 'Sofa Slayer') { u.gold = { until: Date.now() + 30 * 864e5 }; u.everGold = true; u.style = { theme: 'auto', color: 'goldfx', font: 'bungee', fx: true }; }
    if (nick === 'Captain Couch') { u.everGold = true; u.style = { theme: 'auto', color: 'mint', font: 'pacifico', fx: false }; }   // Gold ended, looks kept
    await saveUser(u);
  }
}
