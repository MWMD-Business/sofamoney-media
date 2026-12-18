// My Stuff, subscriptions and savings goals: checks and sums, kept pure so they can be tested without a server.
// Everything here is the owner's own estimate or record. None of it earns leaderboard XP (only checked sales do).

// Countries a user can pick: [name, currency]. Money is stored and shown in the user's own currency.
export const COUNTRIES = { IE: ['Ireland', 'EUR'], GB: ['the United Kingdom', 'GBP'], US: ['the United States', 'USD'], CA: ['Canada', 'CAD'], SA: ['Saudi Arabia', 'SAR'],
  DE: ['Germany', 'EUR'], FR: ['France', 'EUR'], ES: ['Spain', 'EUR'], IT: ['Italy', 'EUR'], NL: ['the Netherlands', 'EUR'], BE: ['Belgium', 'EUR'], AT: ['Austria', 'EUR'],
  PT: ['Portugal', 'EUR'], FI: ['Finland', 'EUR'], EU: ['another euro country', 'EUR'] };
export const currencyOf = c => (COUNTRIES[c] || COUNTRIES.IE)[1];
// shortcut: fixed rates, only used so leaderboard XP (1 XP per €1) is fair across currencies; update them now and then
export const TO_EUR = { EUR: 1, GBP: 1.17, USD: 0.92, CAD: 0.66, SAR: 0.245 };
export const toEur = (amount, cur) => Math.round((+amount || 0) * (TO_EUR[cur] || 1) * 100) / 100;
export const ITEM_CATS = ['Electronics', 'Gaming', 'Furniture', 'Home & decor', 'Kitchen', 'Fashion', 'Books & media', 'Toys & collectibles', 'Sports & outdoors', 'Tools & DIY', 'Music', 'Other'];
export const SUB_CATS = ['Streaming', 'Music', 'Gaming', 'Software & apps', 'Fitness', 'News & magazines', 'Food & delivery', 'Shopping', 'Phone & internet', 'Insurance', 'Other'];
export const CYCLES = { week: 52, month: 12, year: 1 };
export const REMIND = [0, 1, 3, 7, 14];   // days before a renewal; 14 is a Sofa Gold extra
export const CAPS = { items: 300, subsFree: 5, subsGold: 200, goals: 20, deposits: 50, activity: 30, rooms: 10 };

const str = (v, n) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, n);
const r2 = n => Math.round(n * 100) / 100;
export const euro = (v, max = 100000) => { const n = r2(Number(v)); return v !== '' && v !== null && Number.isFinite(n) && n >= 0 && n <= max ? n : null; };
const ymd = /^\d{4}-\d{2}-\d{2}$/;
const sum = (list, f) => r2(list.reduce((t, x) => t + f(x), 0));

// old accounts: add the new lists, and turn earlier single-item scans into My Stuff items (same ids every time)
export function ensure(u) {
  if (!u.items) u.items = (u.scans || []).map(fromScan);
  u.subs ||= []; u.goals ||= []; u.activity ||= []; u.rooms ||= [];
  return u;
}
export const nameOf = it => [it?.maker, it?.model].filter(Boolean).join(' ') || it?.type || 'Item';
export const fromScan = s => ({ id: 'i' + s.id, at: s.at, src: 'scan', scanId: s.id, name: str(nameOf(s.item), 80), cat: ITEM_CATS.includes(s.item?.cat) ? s.item.cat : 'Other',
  low: s.price.low, typical: s.price.typical, high: s.price.high, conf: s.confidence, note: '', status: 'keep', soldFor: null, soldAt: null });

// a value range: whole euro, sorted so low <= typical <= high
export function range(r) {
  const v = [r?.low, r?.typical, r?.high].map(x => euro(x));
  if (v.some(x => x === null)) return null;
  const [low, typical, high] = v.map(Math.round).sort((a, b) => a - b);
  return { low, typical, high };
}

// Returns {item} or {error}. `old` is the saved item when editing.
export function checkItem(b = {}, old = {}) {
  const name = str(b.name ?? old.name, 80);
  if (name.length < 2) return { error: 'Give the item a name.' };
  const r = range({ low: b.low ?? old.low, typical: b.typical ?? old.typical, high: b.high ?? old.high });
  if (!r) return { error: 'Values must be euro amounts from 0 to 100,000.' };
  const status = ['keep', 'selling', 'sold'].includes(b.status) ? b.status : old.status || 'keep';
  const soldFor = status === 'sold' ? euro(b.soldFor ?? old.soldFor ?? r.typical) : null;
  if (status === 'sold' && soldFor === null) return { error: 'Enter what it sold for, in euro.' };
  return { item: { ...old, name, cat: ITEM_CATS.includes(b.cat) ? b.cat : old.cat || 'Other', ...r, note: str(b.note ?? old.note, 300), status, soldFor,
    soldAt: status === 'sold' ? old.soldAt || new Date().toISOString() : null } };
}

// add whole cycles to a date, keeping the day of the month (31 Jan + 1 month = 28/29 Feb)
export function addCycles(day, cycle, n) {
  const [y, m, d] = day.split('-').map(Number);
  if (cycle === 'week') return new Date(Date.UTC(y, m - 1, d + 7 * n)).toISOString().slice(0, 10);
  const mo = m - 1 + (cycle === 'month' ? n : 12 * n), last = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, mo, Math.min(d, last))).toISOString().slice(0, 10);
}
// next renewal on or after `today`, counted from the date the owner entered
export function nextRenewal(s, today) {
  for (let n = 0; n < 1100; n++) { const d = addCycles(s.next, s.cycle, n); if (d >= today) return d; }
  return today;
}
export const yearly = s => r2(s.amount * CYCLES[s.cycle]);

export function checkSub(b = {}, old = {}, gold = false) {
  const name = str(b.name ?? old.name, 60);
  if (name.length < 2) return { error: 'Give the subscription a name.' };
  const amount = euro(b.amount ?? old.amount, 10000);
  if (!amount) return { error: 'Enter what it costs, in euro.' };
  const next = String(b.next ?? old.next ?? '');
  if (!ymd.test(next) || Number.isNaN(Date.parse(next + 'T12:00:00Z'))) return { error: 'Pick the next renewal date.' };
  const remind = Number(b.remind ?? old.remind ?? 3);
  if (!REMIND.includes(remind)) return { error: 'Pick when to be reminded.' };
  if (remind === 14 && !gold) return { error: 'The 2-week reminder comes with Sofa Gold.' };
  const status = ['active', 'review', 'cancelled'].includes(b.status) ? b.status : old.status || 'active';
  return { sub: { ...old, name, cat: SUB_CATS.includes(b.cat) ? b.cat : old.cat || 'Other', amount, cycle: Object.hasOwn(CYCLES, b.cycle ?? '') ? b.cycle : old.cycle || 'month', next, remind, status,
    cancelledAt: status === 'cancelled' ? old.cancelledAt || new Date().toISOString() : null } };
}

export function checkGoal(b = {}, old = {}) {
  const name = str(b.name ?? old.name, 50);
  if (name.length < 2) return { error: 'Give your goal a name.' };
  const target = euro(b.target ?? old.target, 1000000);
  if (!target || target < 1) return { error: 'Set a target of at least €1.' };
  const g = { saved: 0, deposits: [], ...old, name, target };
  return { goal: done(g, new Date()) };
}
function done(g, now) {
  const was = g.done; g.done = g.saved >= g.target;
  g.doneAt = g.done ? (was ? g.doneAt : now.toISOString()) : null;
  return g;
}
// money in (or out, if negative). Returns an error message or null.
export function addToGoal(g, amount, now = new Date()) {
  const a = r2(Number(amount));
  if (!Number.isFinite(a) || a === 0 || Math.abs(a) > 100000) return 'Enter an amount in euro.';
  if (g.saved + a < 0) return 'You cannot take out more than is saved.';
  g.saved = r2(g.saved + a);
  g.deposits = [{ at: now.toISOString(), amount: a }, ...g.deposits].slice(0, CAPS.deposits);
  done(g, now);
  return null;
}

export function log(u, type, text, amount = null, now = new Date()) {
  u.activity = [{ at: now.toISOString(), type, text: str(text, 120), amount }, ...(u.activity || [])].slice(0, CAPS.activity);
}

// The numbers on the dashboard. "Found" = what your stuff is worth + what you sold + what cancelled subscriptions save a year.
export function summary(u, today) {
  const items = u.items || [], subs = u.subs || [], unsold = items.filter(i => i.status !== 'sold'), sold = items.filter(i => i.status === 'sold');
  const live = subs.filter(s => s.status !== 'cancelled');
  const stuff = { count: unsold.length, low: sum(unsold, i => i.low), typical: sum(unsold, i => i.typical), high: sum(unsold, i => i.high), sold: sum(sold, i => i.soldFor || 0), soldCount: sold.length,
    selling: unsold.filter(i => i.status === 'selling').length };
  const sb = { count: live.length, monthly: r2(sum(live, yearly) / 12), yearly: sum(live, yearly), saved: sum(subs.filter(s => s.status === 'cancelled'), yearly),
    potential: sum(subs.filter(s => s.status === 'review'), yearly), cancelled: subs.length - live.length };
  const goals = u.goals || [];
  return { stuff, subs: sb, found: r2(stuff.typical + stuff.sold + sb.saved), goals: { count: goals.length, done: goals.filter(g => g.done).length, saved: sum(goals, g => g.saved) }, today };
}

