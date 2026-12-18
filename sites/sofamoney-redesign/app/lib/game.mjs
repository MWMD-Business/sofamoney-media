// Game rules, kept pure so they can be tested without a server.
// Leaderboard XP comes ONLY from team-approved sales (max 1 XP per €1). Missions give a small, capped bonus that only
// counts toward your own rank, never the leaderboard.

export const RANKS = [['Couch Potato', 0], ['Cushion Hunter', 150], ['Sofa Scout', 600], ['Sofa Boss', 2000], ['Sofa Millionaire', 6000]];
export const MISSIONS = [
  { id: 'scan', xp: 1, title: 'Scan something new', how: 'Run a scan on an item you have not scanned before.' },
  { id: 'list', xp: 1, title: 'Write a listing', how: 'Open the listing for one of your scans.' },
  { id: 'sell', xp: 0, title: 'Sell something', how: 'Send in a sale with a screenshot. XP = euro sold, after the team checks it.' },
  { id: 'subs', xp: 1, title: 'Check a subscription', how: 'Add or update a subscription you pay for.' },
  { id: 'goal', xp: 1, title: 'Feed a goal', how: 'Add money to one of your savings goals.' },
];
// AI costs the owner money (estimated 5-15 cents per scan or listing, to be measured with test/ai-check.mjs).
// AI is a Gold thing: Gold gets `goldMonth` AI uses a calendar month (scans and AI listings share it), the free day gets `trialAi`.
// Worst case at 15c each, 15 uses cost about €2.25 against about €3.74 kept from €4.99 after VAT and card fees.
// Free plan: no AI unless FREE_SCAN_EVERY_DAYS / listFree are set above 0.
export const LIMITS = { freeEvery: Number(process.env.FREE_SCAN_EVERY_DAYS ?? 0), freePerIp: 3, listFree: 0, goldMonth: Number(process.env.GOLD_AI_PER_MONTH ?? 15), trialAi: 3 };

// Days run on Irish time (Europe/Dublin), so "today" flips at local midnight.
const DUB = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Dublin', year: 'numeric', month: '2-digit', day: '2-digit' });
export const today = (d = new Date()) => DUB.format(d);
export const addDays = (ymd, n) => new Date(Date.parse(ymd + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const dayBefore = ymd => addDays(ymd, -1);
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
  items: [], subs: [], goals: [], activity: [], rooms: [], free: { last: null, prev: null },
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
  const mo = d.slice(0, 7);
  if (u.month?.id !== mo) u.month = { id: mo, ai: 0 };
}
// Gold AI uses left this month (scans and AI listings together); 0 for the free plan
export function aiMax(u, now = new Date()) { return isGold(u, now.getTime()) ? (u.gold.trial ? LIMITS.trialAi : LIMITS.goldMonth) : 0; }
export function aiLeft(u, now = new Date()) { roll(u, now); return Math.max(0, aiMax(u, now) - u.month.ai); }
const outOfAi = u => u.gold?.trial ? `Your free Gold day includes ${LIMITS.trialAi} AI scans or listings, and you have used them. Go Gold for ${LIMITS.goldMonth} a month.`
  : `You have used your ${LIMITS.goldMonth} AI scans and listings for this month. More on the 1st.`;
const NEED_GOLD = 'AI scans and AI listings come with Sofa Gold. Try it free for a day, or go Gold.';

// The day the next free scan is ready (today, or later), or null if free scans are switched off.
export function nextFreeScan(u, now = new Date()) {
  if (!LIMITS.freeEvery) return null;
  const d = today(now), last = u.free?.last;
  const n = last ? addDays(last, LIMITS.freeEvery) : d;
  return n > d ? n : d;
}
const when = (ymd, now) => (ymd === addDays(today(now), 1) ? 'tomorrow' : new Date(ymd + 'T12:00:00Z').toLocaleDateString('en-IE', { weekday: 'long', timeZone: 'UTC' }));

// Scan limit (single item or room): call before running a scan. Returns null if allowed (and counts it), or the reason it is not.
export function takeScan(u, ipCount, now = new Date()) {
  roll(u, now);
  if (isGold(u, now.getTime())) {
    if (!aiLeft(u, now)) return outOfAi(u);
    u.month.ai++;
  } else {
    const next = nextFreeScan(u, now);
    if (!next) return NEED_GOLD;
    if (next !== today(now)) return `Free plan: 1 AI scan every ${LIMITS.freeEvery} days. Your next free scan is ${when(next, now)}. Sofa Gold has no limits.`;
    if (ipCount >= LIMITS.freePerIp) return 'Too many free scans from this network today. Try again tomorrow.';
    u.free = { last: today(now), prev: u.free?.last ?? null };
  }
  u.day.scans++;
  return null;
}
// the AI call failed: give the scan back
export const refundScan = (u, now = new Date()) => {
  u.day.scans = Math.max(0, u.day.scans - 1);
  if (isGold(u, now.getTime()) && u.month?.ai) u.month.ai--;
  if (u.free?.last === today(now)) u.free = { last: u.free.prev, prev: null };
};
// the AI listing failed: give it back
export function refundListing(u, now = new Date()) {
  u.day.lists = Math.max(0, (u.day.lists || 0) - 1);
  if (isGold(u, now.getTime()) && u.month?.ai) u.month.ai--;
}
// AI listing: Gold uses the monthly AI allowance; the free plan gets listFree a day (0 = Gold only)
export function takeListing(u, now = new Date()) {
  roll(u, now);
  if (isGold(u, now.getTime())) {
    if (!aiLeft(u, now)) return outOfAi(u);
    u.month.ai++;
  } else {
    if (!LIMITS.listFree) return NEED_GOLD;
    if ((u.day.lists || 0) >= LIMITS.listFree) return `Free plan: ${LIMITS.listFree} AI listings a day. Back tomorrow, or go Gold.`;
  }
  u.day.lists = (u.day.lists || 0) + 1;
  return null;
}

// A real action happened today: keeps the streak going (logging in does not count).
function touch(u, now) {
  const d = today(now);
  if (u.streak.last === d) return;
  const y = dayBefore(d);
  u.streak.count = u.streak.last === y ? u.streak.count + 1 : 1;
  u.streak.last = d;
  u.streak.best = Math.max(u.streak.best, u.streak.count);
}

// Sofa Gold doubles mission and check-in XP. That XP only counts for your own rank, never the leaderboard.
const boost = (u, xp, now) => (isGold(u, now.getTime()) ? xp * 2 : xp);

// Mission done by a real server-side action. Once per mission per day.
export function completeMission(u, id, now = new Date()) {
  roll(u, now); touch(u, now);
  const m = MISSIONS.find(x => x.id === id);
  if (!m || u.day.done.includes(id)) return 0;
  u.day.done.push(id);
  const xp = boost(u, m.xp, now);
  u.missionXp += xp;
  return xp;
}

// A finished scan (single item or room). Mission XP only for a photo this account has not scanned before.
export function photoXp(u, hash, now = new Date()) {
  if (u.hashes.includes(hash)) { roll(u, now); touch(u, now); return 0; }
  u.hashes = [hash, ...u.hashes].slice(0, 300);
  return completeMission(u, 'scan', now);
}
export function recordScan(u, scan, now = new Date()) {
  u.scans = [scan, ...u.scans].slice(0, 20);
  return photoXp(u, scan.hash, now);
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
  const xp = boost(u, CHECKIN_XP(u.checkin.day), now);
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

// Achievements with progress. `s` is money.summary(u). [id, icon, title, how to get it, have, need]
export function achievements(u, s) {
  const cancelled = (u.subs || []).filter(x => x.status === 'cancelled').length, goals = (u.goals || []).filter(g => g.done).length;
  return [
    ['first-scan', 'scan', 'First scan', 'Scan a room or an item.', u.hashes.length, 1],
    ['room', 'room', 'Room raider', 'Scan a whole room.', u.roomCount || 0, 1],
    ['stuff-10', 'box', 'Collector', 'Keep 10 items in My Stuff.', s.stuff.count + s.stuff.soldCount, 10],
    ['found-100', 'coins', '€100 found', 'Find €100 of hidden money.', s.found, 100],
    ['found-500', 'coins', '€500 found', 'Find €500 of hidden money.', s.found, 500],
    ['found-1000', 'coins', '€1,000 found', 'Find €1,000 of hidden money.', s.found, 1000],
    ['slayer', 'scissors', 'Sub Slayer', 'Cancel a subscription you do not use.', cancelled, 1],
    ['saver-100', 'piggy', '€100 a year saved', 'Cut €100 a year of subscriptions.', s.subs.saved, 100],
    ['goal', 'flag', 'Goal getter', 'Reach a savings goal.', goals, 1],
    ['first-sale', 'tag', 'First sale', 'Get a sale checked by the team.', u.sales, 1],
    ['sold-500', 'tag', '€500 sold', 'Sell €500 of stuff (checked sales).', u.sold, 500],
    ['streak-7', 'flame', '7-day streak', 'Do something real 7 days in a row.', u.streak.best, 7],
    ['week', 'calendar', 'Full week', 'Check in 7 days in a row.', u.checkin.weeks, 1],
  ].map(([id, icon, title, how, have, need]) => ({ id, icon, title, how, have: Math.min(Math.floor(have), need), need, done: have >= need }));
}

// Public leaderboard row: nickname and numbers only, never ids, names or emails.
export const boardRow = u => ({ nick: u.nick, xp: u.saleXp, wk: u.week.id, wxp: u.week.xp, gu: u.gold ? u.gold.until : 0,
  ...(u.everGold && u.style ? { s: { c: u.style.color, f: u.style.font, fx: u.style.fx } } : {}) });
