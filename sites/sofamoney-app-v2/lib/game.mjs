// Game rules, kept pure so they can be tested without a server.
// Leaderboard XP comes ONLY from team-approved sales (max 1 XP per €1). Missions give a small, capped bonus that only
// counts toward your own rank, never the leaderboard.

export const RANKS = [['Couch Potato', 0], ['Cushion Hunter', 150], ['Sofa Scout', 600], ['Sofa Boss', 2000], ['Sofa Millionaire', 6000]];
export const MISSIONS = [
  { id: 'scan', xp: 1, title: 'Scan something new', how: 'Run a scan on an item you have not scanned before.' },
  { id: 'list', xp: 1, title: 'Write a listing', how: 'Open the listing for one of your scans.' },
  { id: 'sell', xp: 0, title: 'Sell something', how: 'Send in a sale with a screenshot. XP = euro sold, after the team checks it.' },
];
// AI scans per day. Free scans cost the owner money (about 10-20 cents each), so FREE_SCANS_PER_DAY can lower it (0 = Gold only).
export const LIMITS = { free: Number(process.env.FREE_SCANS_PER_DAY ?? 1), gold: 30, freePerIp: 3 };
export const STREAK_BADGES = [3, 7, 30];
export const SALE_BADGES = [[1, 'First Sale'], [100, '€100 Sold'], [500, '€500 Sold'], [1000, '€1,000 Sold']];

// Days run on Irish time (Europe/Dublin), so "today" flips at local midnight.
const DUB = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Dublin', year: 'numeric', month: '2-digit', day: '2-digit' });
export const today = (d = new Date()) => DUB.format(d);
const dayBefore = ymd => new Date(Date.parse(ymd + 'T12:00:00Z') - 864e5).toISOString().slice(0, 10);
export function isoWeek(d = new Date()) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = t.getUTCFullYear(), w = Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7);
  return `${y}-W${String(w).padStart(2, '0')}`;
}

export const newUser = (id, nick, now = new Date()) => ({
  id, nick, created: now.toISOString(), gold: null,
  saleXp: 0, missionXp: 0, sold: 0, sales: 0, week: { id: isoWeek(now), xp: 0 },
  day: { id: today(now), scans: 0, done: [] }, checkin: { last: null, day: 0, weeks: 0 }, streak: { last: null, count: 0, best: 0 }, scans: [], hashes: [],
});

export const isGold = (u, now = Date.now()) => !!(u.gold && u.gold.until > now);
export const totalXp = u => u.saleXp + u.missionXp;
export function rankOf(xp) {
  let i = 0; RANKS.forEach(([, min], j) => { if (xp >= min) i = j; });
  const next = RANKS[i + 1];
  return { name: RANKS[i][0], index: i, min: RANKS[i][1], next: next ? { name: next[0], at: next[1] } : null };
}

function roll(u, now) {
  const d = today(now);
  if (u.day.id !== d) u.day = { id: d, scans: 0, done: [] };
  const w = isoWeek(now);
  if (u.week.id !== w) u.week = { id: w, xp: 0 };
}

// Scan limit: call before running a scan. Returns null if allowed (and counts it), or the reason it is not.
export function takeScan(u, ipCount, now = new Date()) {
  roll(u, now);
  const gold = isGold(u, now.getTime());
  if (u.day.scans >= (gold ? LIMITS.gold : LIMITS.free)) return gold ? 'You have used all your Gold scans for today. Back tomorrow.' : `Free plan: ${LIMITS.free} AI scan${LIMITS.free === 1 ? '' : 's'} a day. Come back tomorrow or go Gold for 30 a day.`;
  if (!gold && ipCount >= LIMITS.freePerIp) return 'Too many free scans from this network today. Try again tomorrow.';
  u.day.scans++;
  return null;
}
export const refundScan = u => { u.day.scans = Math.max(0, u.day.scans - 1); };

// A real action happened today: keeps the streak going (logging in does not count).
function touch(u, now) {
  const d = today(now);
  if (u.streak.last === d) return;
  const y = dayBefore(d);
  u.streak.count = u.streak.last === y ? u.streak.count + 1 : 1;
  u.streak.last = d;
  u.streak.best = Math.max(u.streak.best, u.streak.count);
}

// Mission done by a real server-side action. Once per mission per day.
export function completeMission(u, id, now = new Date()) {
  roll(u, now); touch(u, now);
  const m = MISSIONS.find(x => x.id === id);
  if (!m || u.day.done.includes(id)) return 0;
  u.day.done.push(id);
  u.missionXp += m.xp;
  return m.xp;
}

// Record a finished scan. Mission XP only for a photo this account has not scanned before.
export function recordScan(u, scan, now = new Date()) {
  const fresh = !u.hashes.includes(scan.hash);
  if (fresh) u.hashes = [scan.hash, ...u.hashes].slice(0, 300);
  u.scans = [scan, ...u.scans].slice(0, 20);
  if (!fresh) { roll(u, now); touch(u, now); return 0; }
  return completeMission(u, 'scan', now);
}

// Daily check-in: once per Irish calendar day. Days 1-6 give 2 XP, day 7 gives 10 XP and the cycle restarts.
// Missing a day starts again at day 1. New, unverified accounts must be a day old (stops throwaway farming).
export const CHECKIN_XP = d => (d === 7 ? 10 : 2);
export function checkIn(u, verified, now = new Date()) {
  const d = today(now);
  if (u.checkin.last === d) return { ok: false, reason: 'Already checked in today.' };
  if (!verified && today(new Date(Date.parse(u.created))) === d) return { ok: false, reason: 'Check-ins start tomorrow, or link Google or email to start today.' };
  u.checkin.day = u.checkin.last === dayBefore(d) ? (u.checkin.day % 7) + 1 : 1;
  u.checkin.last = d;
  if (u.checkin.day === 7) u.checkin.weeks++;
  const xp = CHECKIN_XP(u.checkin.day);
  u.missionXp += xp;
  return { ok: true, day: u.checkin.day, xp };
}
// Where the 7-day track stands right now (a missed day shows as day 0 again).
export function checkinTrack(u, now = new Date()) {
  const d = today(now), c = u.checkin;
  const alive = c.last === d || c.last === dayBefore(d);
  const done = alive ? (c.last === d ? c.day : c.day % 7) : 0;
  return { done, claimed: c.last === d };
}

// The team's XP rule. ADMIN can never be locked out; CREW/IDEAS entering more XP than the sale price get locked.
export function checkAward({ level, xp, price, locked }) {
  if (!Number.isInteger(xp) || xp < 0 || xp > 100000) return { ok: false, reason: 'XP must be a whole number from 0.' };
  if (level !== 'ADMIN' && locked) return { ok: false, reason: 'You are locked out of giving XP. Ask Mohammed to unlock you.' };
  if (level !== 'ADMIN' && xp > price) return { ok: false, lock: true, reason: `Refused: ${xp} XP is more than the €${price} sale. You are now locked out of giving XP until ADMIN unlocks you.` };
  return { ok: true };
}

export function applySale(u, xp, price, now = new Date()) {
  roll(u, now); touch(u, now);
  u.saleXp += xp; u.week.xp += xp; u.sold = Math.round((u.sold + price) * 100) / 100; u.sales++;
}

export function badges(u, crown) {
  const b = [];
  if (crown) b.push(['👑', `#${crown} this week`]);
  if (isGold(u)) b.push(['🥇', 'Sofa Gold']);
  if (u.hashes.length) b.push(['📸', 'First Scan']);
  SALE_BADGES.forEach(([at, name]) => { if ((at === 1 ? u.sales : u.sold) >= at) b.push(['💸', name]); });
  STREAK_BADGES.forEach(n => { if (u.streak.best >= n) b.push(['🔥', `${n}-day selling streak`]); });
  if (u.checkin.weeks) b.push(['📅', `7-day check-in${u.checkin.weeks > 1 ? ' x' + u.checkin.weeks : ''}`]);
  return b;
}

// Public leaderboard row: nickname and numbers only, never ids, names or emails.
export const boardRow = u => ({ nick: u.nick, xp: u.saleXp, wk: u.week.id, wxp: u.week.xp, gu: u.gold ? u.gold.until : 0,
  ...(u.everGold && u.style ? { s: { c: u.style.color, f: u.style.font, fx: u.style.fx } } : {}) });
