// Self-test: node test/selftest.mjs   (no network, no API keys, in-memory storage, fake Claude)
import assert from 'node:assert/strict';
import { scryptSync, createHmac } from 'node:crypto';
import { useMemory } from '../lib/store.mjs';
import { setClaude } from '../lib/scan.mjs';
import { checkNickname, randomNickname } from '../lib/names.mjs';
import * as G from '../lib/game.mjs';
import * as ST from '../lib/style.mjs';
import * as M from '../lib/money.mjs';
import { fakeReply } from './mock.mjs';

let pass = 0, fail = 0;
async function t(name, fn) {
  try { await fn(); pass++; console.log('  ok  ', name); } catch (e) { fail++; console.log('  FAIL', name, '\n       ', e.message); }
}

console.log('Nickname filter');
const OK = ['Captain Couch', 'Sofa Slayer', 'Big Lamp Energy', 'Scunthorpe Steve', 'Classic Clara', 'Assistant Manager', 'Glass Cannon', 'Cocktail Kev',
  'Peacock Pete', 'Lamp Thief 3000', 'Cushion Hunter', 'Bass Player', 'Essex Eddie', 'Grape Ape', 'Therapist Tina', 'Analyst Ana', 'Raccoon Rick',
  'Dickens Fan', 'Spice Rack', 'Montenegro Mo', 'Sir Lamp-a-lot', 'Niger River', 'Sussex Sam', 'Doughnut Dan', 'Couch Potato 99', 'Torpedo Ted'];
const BAD = ['Sir Sofa King', 'Sofa King Good', 'F u c k', 'fuuuuck', 'FvCk3r', 'sh1t lord', '$h!t', 'c u n t', 'n1gg3r', 'Mike Hunt', 'Hugh Jass', 'Ben Dover',
  'a$$hole', 'Ass Hat', 'B!tch', 'w@nker', 'Dick Head', 'Heywood Jablome', 'cock sucker', 'Phuk Yeah', 'Mike Oxlong', 'Seymour Butts', 'Big Ass', 'Ph uck it',
  'Admin', 'Sofa Money Official', 'Hitler Fan', 'p0rn star', 'f.u.c.k', 'fu-ck', 'Shiiiit', 'Tits McGee'];
for (const n of OK) await t(`allows "${n}"`, () => assert.equal(checkNickname(n), null));
for (const n of BAD) await t(`blocks "${n}"`, () => assert.notEqual(checkNickname(n), null));
await t('random nicknames always pass', () => { for (let i = 0; i < 300; i++) assert.equal(checkNickname(randomNickname()), null); });
await t('length and characters', () => { assert.ok(checkNickname('ab')); assert.ok(checkNickname('x'.repeat(21))); assert.ok(checkNickname('<script>')); assert.ok(checkNickname('12345')); });

console.log('Looks and Gold cosmetics');
await t('every nickname colour reads well (4.5:1) on every theme', () => assert.deepEqual(ST.contrastProblems(), []));
await t('free account cannot pick Gold looks', () => {
  assert.ok(ST.checkStyle({ color: 'goldfx' }, false).error); assert.ok(ST.checkStyle({ font: 'bungee' }, false).error);
  assert.ok(ST.checkStyle({ theme: 'neon' }, false).error); assert.ok(ST.checkStyle({ fx: true }, false).error);
  assert.ok(ST.checkStyle({ theme: 'light' }, false).style);
});
await t('ever-Gold account keeps Gold looks; made-up values refused', () => {
  assert.equal(ST.checkStyle({ color: 'goldfx', font: 'bungee', theme: 'neon', fx: true }, true).style.color, 'goldfx');
  assert.ok(ST.checkStyle({ color: '#ff0000' }, true).error); assert.ok(ST.checkStyle({ font: 'Comic Sans' }, true).error);
});

console.log('Scan limits');
const day = new Date('2026-12-14T10:00:00Z'), plus = n => new Date(day.getTime() + n * 864e5);
await t('default: AI scans and AI listings are Gold only', () => {
  assert.equal(G.LIMITS.freeEvery, 0); assert.equal(G.LIMITS.listFree, 0);
  const u = G.newUser('z', 'Z', day); assert.match(G.takeScan(u, 0, day), /Sofa Gold/); assert.match(G.takeListing(u, day), /Sofa Gold/); assert.equal(G.aiLeft(u, day), 0);
});
await t('Gold: one monthly allowance shared by scans and listings, resets on the 1st, refunds count back', () => {
  const u = G.newUser('y', 'Y', day); u.gold = { until: plus(60).getTime() };
  for (let i = 0; i < G.LIMITS.goldMonth - 1; i++) assert.equal(G.takeScan(u, 99, day), null);
  assert.equal(G.takeListing(u, day), null); assert.equal(G.aiLeft(u, day), 0);
  assert.match(G.takeScan(u, 0, day), /this month/); assert.match(G.takeListing(u, day), /this month/);
  G.refundScan(u, day); assert.equal(G.aiLeft(u, day), 1);
  const jan = new Date('2027-01-01T10:00:00Z'); assert.equal(G.aiLeft(u, jan), G.LIMITS.goldMonth); assert.equal(G.takeScan(u, 0, jan), null);
});
await t('free Gold day: only a few AI uses', () => {
  const u = G.newUser('x', 'X', day); u.gold = { until: plus(1).getTime(), trial: true };
  for (let i = 0; i < G.LIMITS.trialAi; i++) assert.equal(G.takeScan(u, 0, day), null);
  assert.match(G.takeScan(u, 0, day), /free Gold day/);
});
// the rest of these tests use the optional free-plan AI mode (FREE_SCAN_EVERY_DAYS=2, 3 listings a day)
G.LIMITS.freeEvery = 2; G.LIMITS.listFree = 3;
await t('free: 1 AI scan every 2 days (single item or room)', () => {
  const u = G.newUser('a', 'A', day);
  assert.equal(G.takeScan(u, 0, day), null); assert.match(G.takeScan(u, 0, day), /every 2 days.*Wednesday/); assert.match(G.takeScan(u, 0, plus(1)), /tomorrow/);
  assert.equal(G.nextFreeScan(u, plus(1)), '2026-12-16'); assert.equal(G.takeScan(u, 0, plus(2)), null);
});
await t('free: per-network cap stops throwaway accounts', () => assert.ok(G.takeScan(G.newUser('b', 'B', day), G.LIMITS.freePerIp, day)));
await t('failed scan is refunded, free scan comes back', () => { const u = G.newUser('d', 'D', day); G.takeScan(u, 0, day); G.refundScan(u, day); assert.equal(G.takeScan(u, 0, day), null); });
await t('AI listings: free a few a day, Gold many more', () => {
  const u = G.newUser('e', 'E', day); for (let i = 0; i < G.LIMITS.listFree; i++) assert.equal(G.takeListing(u, day), null); assert.ok(G.takeListing(u, day)); assert.equal(G.takeListing(u, plus(1)), null);
  u.gold = { until: plus(9).getTime() }; assert.equal(G.takeListing(u, plus(1)), null); assert.equal(G.aiLeft(u, plus(1)), G.LIMITS.goldMonth - 1);
});

console.log('My Stuff, subscriptions, goals');
await t('item values are checked and sorted; sold needs a price', () => {
  assert.ok(M.checkItem({ name: 'x', low: 1, typical: 2, high: 3 }).error); assert.ok(M.checkItem({ name: 'Lamp', low: -1, typical: 2, high: 3 }).error);
  const r = M.checkItem({ name: ' Brass   lamp ', low: 60, typical: 25, high: 40, cat: 'Nope' }).item;
  assert.deepEqual([r.name, r.low, r.typical, r.high, r.cat, r.status], ['Brass lamp', 25, 40, 60, 'Other', 'keep']);
  assert.equal(M.checkItem({ status: 'sold', soldFor: 35 }, r).item.soldFor, 35); assert.ok(M.checkItem({ status: 'sold', soldFor: 'abc' }, r).error);
});
await t('renewals keep the day of the month (31 Jan, 28 Feb, 31 Mar)', () => {
  const s = { next: '2026-01-31', cycle: 'month' };
  assert.equal(M.nextRenewal(s, '2026-02-01'), '2026-02-28'); assert.equal(M.nextRenewal(s, '2026-03-01'), '2026-03-31');
  assert.equal(M.nextRenewal({ next: '2026-12-01', cycle: 'week' }, '2026-12-15'), '2026-12-15');
  assert.equal(M.nextRenewal({ next: '2024-02-29', cycle: 'year' }, '2026-01-01'), '2026-02-28');
});
await t('subscription checks: price, date, made-up cycle, Gold-only reminder', () => {
  const ok = { name: 'StreamBox', amount: 12.99, cycle: 'month', next: '2026-12-20', remind: 3 };
  assert.equal(M.checkSub(ok).sub.cycle, 'month'); assert.equal(M.checkSub({ ...ok, cycle: 'constructor' }).sub.cycle, 'month');
  assert.ok(M.checkSub({ ...ok, amount: 0 }).error); assert.ok(M.checkSub({ ...ok, next: '2026-13-45' }).error);
  assert.ok(M.checkSub({ ...ok, remind: 14 }).error); assert.equal(M.checkSub({ ...ok, remind: 14 }, {}, true).sub.remind, 14);
  assert.equal(M.yearly({ amount: 12.99, cycle: 'month' }), 155.88);
});
await t('goals: add, take out, reach, never below zero', () => {
  const g = M.checkGoal({ name: 'New bike', target: 300 }).goal;
  assert.equal(M.addToGoal(g, 200), null); assert.equal(g.done, false); assert.ok(M.addToGoal(g, -500));
  assert.equal(M.addToGoal(g, 100), null); assert.equal(g.done, true); assert.ok(g.doneAt);
  assert.equal(M.addToGoal(g, -50), null); assert.equal(g.done, false);
  assert.ok(M.checkGoal({ name: 'x', target: 10 }).error); assert.ok(M.checkGoal({ name: 'Trip', target: 0 }).error);
});
await t('dashboard sums: found = stuff + sold + cancelled subs a year', () => {
  const s = M.summary({ items: [{ status: 'keep', low: 10, typical: 20, high: 30 }, { status: 'sold', low: 0, typical: 50, high: 60, soldFor: 45 }],
    subs: [{ status: 'active', amount: 10, cycle: 'month' }, { status: 'review', amount: 5, cycle: 'month' }, { status: 'cancelled', amount: 2, cycle: 'week' }] }, '2026-12-15');
  assert.deepEqual([s.stuff.typical, s.stuff.sold, s.subs.yearly, s.subs.monthly, s.subs.saved, s.subs.potential, s.found], [20, 45, 180, 15, 104, 60, 169]);
});
await t('old accounts: earlier scans become My Stuff items, same ids every time', () => {
  const scans = [{ id: 's1', at: 'x', item: { maker: 'Sony', model: 'PS4' }, price: { low: 1, typical: 2, high: 3 }, confidence: 'high' }];
  const u = M.ensure({ scans }); assert.equal(u.items[0].id, 'is1'); assert.equal(u.items[0].name, 'Sony PS4'); assert.equal(M.ensure({ scans }).items[0].id, 'is1');
});

console.log('XP rules and reviewer lockout');
await t('CREW/IDEAS: XP up to the sale price is fine', () => { assert.ok(G.checkAward({ level: 'CREW', xp: 40, price: 40, locked: false }).ok); assert.ok(G.checkAward({ level: 'IDEAS', xp: 12, price: 40.5, locked: false }).ok); });
await t('CREW/IDEAS: more XP than the price is refused and locks', () => { const r = G.checkAward({ level: 'CREW', xp: 41, price: 40, locked: false }); assert.equal(r.ok, false); assert.equal(r.lock, true); assert.equal(G.checkAward({ level: 'IDEAS', xp: 500, price: 20, locked: false }).lock, true); });
await t('locked reviewer cannot give any XP', () => assert.equal(G.checkAward({ level: 'CREW', xp: 1, price: 40, locked: true }).ok, false));
await t('ADMIN is never locked out', () => { assert.ok(G.checkAward({ level: 'ADMIN', xp: 80, price: 40, locked: true }).ok); });
await t('XP must be a whole number', () => { assert.equal(G.checkAward({ level: 'ADMIN', xp: 1.5, price: 40 }).ok, false); assert.equal(G.checkAward({ level: 'ADMIN', xp: -1, price: 40 }).ok, false); });

console.log('Missions, check-ins, streaks, ranks');
const at = n => new Date(Date.parse('2026-12-01T10:00:00Z') + n * 864e5);
await t('each mission pays once a day', () => { const u = G.newUser('m', 'M', at(0)); assert.equal(G.completeMission(u, 'list', at(1)), 1); assert.equal(G.completeMission(u, 'list', at(1)), 0); assert.equal(G.completeMission(u, 'list', at(2)), 1); });
await t('same photo scanned again earns nothing', () => { const u = G.newUser('m2', 'M', at(0)); assert.equal(G.recordScan(u, { hash: 'h1' }, at(1)), 1); assert.equal(G.recordScan(u, { hash: 'h1' }, at(2)), 0); });
await t('check-in: 2 XP days 1-6, 10 XP day 7, then restarts', () => {
  const u = G.newUser('k', 'K', at(0)); const got = [];
  for (let d = 1; d <= 8; d++) got.push(G.checkIn(u, false, at(d)).xp);
  assert.deepEqual(got, [2, 2, 2, 2, 2, 2, 10, 2]); assert.equal(u.checkin.weeks, 1);
  assert.equal(G.checkIn(u, false, at(8)).ok, false);   // once a day
});
await t('check-in: missing a day goes back to day 1', () => { const u = G.newUser('k2', 'K', at(0)); G.checkIn(u, false, at(1)); G.checkIn(u, false, at(2)); assert.equal(G.checkIn(u, false, at(4)).day, 1); });
await t('check-in: brand-new unverified account waits a day; verified can start now', () => { const u = G.newUser('k3', 'K', at(0)); assert.equal(G.checkIn(u, false, at(0)).ok, false); assert.equal(G.checkIn(u, true, at(0)).ok, true); });
await t('a full check-in week (22 XP) is less than one €25 sale', () => assert.ok([1, 2, 3, 4, 5, 6, 7].reduce((a, d) => a + G.CHECKIN_XP(d), 0) === 22));
await t('ranks need more XP each step', () => { for (let i = 2; i < G.RANKS.length; i++) assert.ok(G.RANKS[i][1] - G.RANKS[i - 1][1] > G.RANKS[i - 1][1] - G.RANKS[i - 2][1]); });
await t('streak needs a real action and resets after a gap', () => { const u = G.newUser('s', 'S', at(0)); G.completeMission(u, 'scan', at(1)); G.completeMission(u, 'scan', at(2)); assert.equal(u.streak.count, 2); G.completeMission(u, 'scan', at(4)); assert.equal(u.streak.count, 1); assert.equal(u.streak.best, 2); });
await t('CHEATER vs HONEST: 30 days of every free action stays below 3 small sales a week', () => {
  const cheat = G.newUser('cheat', 'Cheat', at(-1)), honest = G.newUser('hon', 'Honest', at(-1));
  for (let d = 0; d < 30; d++) {
    for (let k = 0; k < 50; k++) { G.recordScan(cheat, { hash: `d${d}k${k}` }, at(d)); for (const m of ['list', 'subs', 'goal']) G.completeMission(cheat, m, at(d)); G.checkIn(cheat, true, at(d)); }
    if ([1, 3, 5].includes(d % 7)) G.applySale(honest, 20, 20, at(d));   // three €20 sales a week, nothing else
  }
  assert.equal(cheat.saleXp, 0, 'cheater has no leaderboard XP');
  assert.ok(G.totalXp(cheat) < G.totalXp(honest), `cheater ${G.totalXp(cheat)} must be below honest ${G.totalXp(honest)}`);
  console.log(`        cheater rank XP ${G.totalXp(cheat)} (leaderboard 0) vs honest ${G.totalXp(honest)} (leaderboard ${honest.saleXp})`);
});
await t('Gold doubles mission XP (rank only, never the leaderboard)', () => {
  const u = G.newUser('g2', 'G', at(0)); u.gold = { until: at(5).getTime() };
  assert.equal(G.completeMission(u, 'list', at(1)), 2); assert.equal(u.saleXp, 0);
});
await t('achievements show progress', () => {
  const u = G.newUser('h', 'H', at(0)), a = G.achievements(u, M.summary(u, '2026-12-01'));
  assert.ok(a.every(x => !x.done && x.have === 0)); assert.equal(a.find(x => x.id === 'found-100').need, 100);
});

// ------------------------------------------------------------------ API, end to end, in memory
console.log('API end to end');
useMemory(); globalThis.__sofaTest = true;
let mockKind = 'ok'; setClaude(async p => fakeReply(mockKind, p));
const H = (code, salt) => ({ salt, hash: scryptSync(code, salt, 32).toString('hex') });
process.env.BACKEND_SECRET = 'test-secret';
process.env.BACKEND_USERS = JSON.stringify([{ name: 'Boss', level: 'ADMIN', ...H('BOSS1', 'a') }, { name: 'Crewy', level: 'CREW', ...H('CREW1', 'b') }, { name: 'Ideasy', level: 'IDEAS', ...H('IDEA1', 'c') }]);
const api = (await import('../netlify/functions/api.mjs')).default;
const team = (await import('../netlify/functions/team.mjs')).default;
const stripeFn = (await import('../netlify/functions/stripe.mjs')).default;
let ipn = 0;
const call = async (fn, path, body, ip = '10.0.0.' + (++ipn % 250)) => {
  const r = await fn(new Request('http://x' + path, { method: 'POST', body: JSON.stringify(body) }), { ip });
  const type = r.headers.get('content-type') || ''; return { status: r.status, body: type.includes('json') ? await r.json() : await r.arrayBuffer() };
};
const A = (b, ip) => call(api, '/api/app', b, ip), T = b => call(team, '/api/team', b);
const jpg = (n = 0) => Buffer.concat([Buffer.from([0xff, 0xd8]), Buffer.alloc(400, n)]).toString('base64');

let tok, tok2;
await t('sign up blocks rude names and needs 18+', async () => {
  assert.equal((await A({ action: 'signup', nick: 'Sir Sofa King', password: 'longenough', adult: true })).status, 400);
  assert.equal((await A({ action: 'signup', nick: 'Captain Couch', password: 'longenough', adult: false })).status, 400);
  assert.equal((await A({ action: 'signup', nick: 'Captain Couch', password: 'short', adult: true })).status, 400);
});
await t('sign up, then the name is taken', async () => {
  const r = await A({ action: 'signup', nick: 'Captain Couch', password: 'longenough', adult: true });
  assert.equal(r.status, 200); tok = r.body.token;
  assert.equal((await A({ action: 'signup', nick: 'captain  COUCH', password: 'longenough', adult: true })).status, 400);
  tok2 = (await A({ action: 'signup', nick: 'Sofa Slayer', password: 'longenough', adult: true })).body.token;
});
await t('new account is on the leaderboard at 0 XP, nickname only', async () => {
  const b = (await A({ action: 'board' })).body;
  const row = b.all.find(r => r.nick === 'Captain Couch');
  assert.ok(row); assert.equal(row.xp, 0);
  assert.deepEqual(Object.keys(row).sort(), ['crown', 'gold', 'me', 'nick', 'pos', 's', 'wxp', 'xp'].sort());
});
await t('wrong password 5 times locks the name for 15 minutes', async () => {
  for (let i = 0; i < 5; i++) assert.equal((await A({ action: 'login', nick: 'Sofa Slayer', password: 'nope' + i })).status, 401);
  assert.equal((await A({ action: 'login', nick: 'Sofa Slayer', password: 'longenough' })).status, 429);
  assert.equal((await A({ action: 'login', nick: 'Captain Couch', password: 'longenough' })).status, 200);
});
let scanId;
await t('scan: real sources kept, invented source dropped, XP +1', async () => {
  const r = await A({ action: 'scan', token: tok, image: jpg(1), mediaType: 'image/jpeg' }, '1.1.1.1');
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.result.status, 'ok'); assert.equal(r.body.result.price.typical, 140);
  assert.equal(r.body.result.sources.length, 2); assert.ok(!r.body.result.sources.some(s => s.url.includes('fake.example')));
  assert.equal(r.body.xp, 1); scanId = r.body.result.id;
});
await t('scan: free plan gets 1 every 2 days (server side)', async () => assert.equal((await A({ action: 'scan', token: tok, image: jpg(2), mediaType: 'image/jpeg' })).status, 429));
await t('scan: price with no real source becomes "not sure"', async () => {
  mockKind = 'nosource';
  const r = await A({ action: 'scan', token: tok2, image: jpg(3), mediaType: 'image/jpeg' }, '2.2.2.2');
  assert.equal(r.body.result.status, 'unsure'); mockKind = 'ok';
});
await t('scan: rejects non-images and needs sign-in', async () => {
  assert.equal((await A({ action: 'scan', token: tok, image: Buffer.from('hello').toString('base64'), mediaType: 'image/jpeg' })).status, 400);
  assert.equal((await A({ action: 'scan', image: jpg(), mediaType: 'image/jpeg' })).status, 401);
});
let tok3, roomId;
const soon = G.addDays(G.today(), 5);
await t('room scan: up to 8 things with rough ranges, bad ones dropped, 1 photo = 1 scan', async () => {
  tok3 = (await A({ action: 'signup', nick: 'Room Raider', password: 'longenough', adult: true })).body.token;
  const r = await A({ action: 'room-scan', token: tok3, image: jpg(20), mediaType: 'image/jpeg' }, '3.3.3.3');
  assert.equal(r.status, 200, JSON.stringify(r.body)); roomId = r.body.room.id;
  assert.equal(r.body.room.items.length, 6); assert.equal(r.body.xp, 1); assert.equal(r.body.room.items[5].typical, 2);
  assert.ok(r.body.room.items.every(i => i.x >= 0 && i.x <= 1 && i.low <= i.typical && i.typical <= i.high));
  assert.equal(r.body.me.rooms[0].count, 6); assert.equal(r.body.me.scansLeft, 0);
  assert.equal((await A({ action: 'room-scan', token: tok3, image: jpg(21), mediaType: 'image/jpeg' })).status, 429);
});
await t('room scan the AI cannot read is not counted', async () => {
  const t4 = (await A({ action: 'signup', nick: 'Lamp Thief', password: 'longenough', adult: true })).body.token;
  mockKind = 'refusal'; const r = await A({ action: 'room-scan', token: t4, image: jpg(30), mediaType: 'image/jpeg' }, '4.4.4.4'); mockKind = 'ok';
  assert.equal(r.status, 422); assert.equal((await A({ action: 'me', token: t4 })).body.me.scansLeft, 1);
});
await t('save picks to My Stuff; values come from the server; same pick twice refused', async () => {
  const r = await A({ action: 'item-add', token: tok3, roomId, picks: [0, 2, 2, 99] });
  assert.equal(r.status, 200); assert.equal(r.body.added.length, 2); assert.equal(r.body.me.money.stuff.typical, 320);
  assert.equal((await A({ action: 'item-add', token: tok3, roomId, picks: [0] })).status, 409);
});
await t('add, edit, mark sold, remove by hand; ids and source cannot be changed', async () => {
  const id = (await A({ action: 'item-add', token: tok3, item: { name: 'Road bike', cat: 'Sports & outdoors', low: 150, typical: 200, high: 260 } })).body.added[0];
  const u = await A({ action: 'item-update', token: tok3, id, item: { status: 'sold', soldFor: 210, src: 'room', id: 'hack' } });
  assert.deepEqual([u.body.item.status, u.body.item.src, u.body.item.id], ['sold', 'manual', id]);
  assert.equal(u.body.me.money.stuff.sold, 210); assert.equal(u.body.me.money.found, 530); assert.equal(u.body.me.activity[0].type, 'sold');
  assert.equal((await A({ action: 'item-update', token: tok3, id, item: { typical: 'lots' } })).status, 400);
  assert.equal((await A({ action: 'item-remove', token: tok3, id })).status, 200);
  assert.equal((await A({ action: 'item-remove', token: tok3, id })).status, 404);
});
await t('selling: 1 AI listing covers the photo plan and 3 writes; empty AI shots dropped', async () => {
  const [a] = (await A({ action: 'me', token: tok3 })).body.me.items;
  const s1 = await A({ action: 'sell-start', token: tok3, id: a.id });
  assert.equal(s1.status, 200, JSON.stringify(s1.body)); assert.equal(s1.body.sell.shots.length, 3); assert.equal(s1.body.me.listsLeft, G.LIMITS.listFree - 1);
  assert.equal((await A({ action: 'sell-start', token: tok3, id: a.id })).body.me.listsLeft, G.LIMITS.listFree - 1);
  assert.equal((await A({ action: 'sell-write', token: tok3, id: a.id, photos: ['nope'] })).status, 400);
  let w; for (let i = 0; i < 3; i++) { w = await A({ action: 'sell-write', token: tok3, id: a.id, photos: [jpg(40)] }); assert.equal(w.status, 200, JSON.stringify(w.body)); }
  assert.deepEqual(w.body.listing.prices, { quick: 90, fair: 120, top: 140 }); assert.deepEqual(w.body.listing.details, { Brand: 'Sony', Colour: 'Black' }); assert.equal(w.body.listing.condition, 'good');
  assert.equal((await A({ action: 'sell-write', token: tok3, id: a.id, photos: [jpg(40)] })).status, 429);
});
await t('selling: Vinted / Facebook mark it for sale, mission XP once; free plan AI listing limit', async () => {
  const [a, b] = (await A({ action: 'me', token: tok3 })).body.me.items;
  const m = await A({ action: 'sell-mark', token: tok3, id: a.id, where: 'vinted', price: 120 });
  assert.equal(m.status, 200); assert.equal(m.body.xp, 1);
  const m2 = await A({ action: 'sell-mark', token: tok3, id: a.id, where: 'facebook', price: 115 }), it = m2.body.me.items.find(x => x.id === a.id);
  assert.equal(m2.body.xp, 0); assert.deepEqual([it.status, it.ask, it.sellVia], ['selling', 115, ['vinted', 'facebook']]);
  assert.equal((await A({ action: 'sell-mark', token: tok3, id: a.id, where: 'ebay', price: 1 })).status, 400);
  const ids = [b.id]; for (const n of ['Desk lamp', 'Kettle']) ids.push((await A({ action: 'item-add', token: tok3, item: { name: n, low: 5, typical: 10, high: 15 } })).body.added[0]);
  assert.equal((await A({ action: 'sell-start', token: tok3, id: ids[0] })).status, 200);
  assert.equal((await A({ action: 'sell-start', token: tok3, id: ids[1] })).status, 200);
  assert.equal((await A({ action: 'sell-start', token: tok3, id: ids[2] })).status, 429);
});
await t('"Get exact price" swaps the rough value for the checked one', async () => {
  const t5 = (await A({ action: 'signup', nick: 'Cushion Hunter', password: 'longenough', adult: true })).body.token;
  const id = (await A({ action: 'item-add', token: t5, item: { name: 'My old console', low: 50, typical: 60, high: 70 } })).body.added[0];
  const r = await A({ action: 'scan', token: t5, image: jpg(40), mediaType: 'image/jpeg', itemId: id }, '5.5.5.5');
  const it = r.body.me.items.find(x => x.id === id);
  assert.equal(r.body.itemId, id); assert.deepEqual([it.name, it.low, it.typical, it.high, it.conf], ['My old console', 110, 140, 170, 'high']); assert.ok(it.scanId);
});
await t('subscriptions: add, cancel (saving shows), free plan tracks 5', async () => {
  const add = n => A({ action: 'sub-save', token: tok3, sub: { name: 'Service ' + n, cat: 'Streaming', amount: 10, cycle: 'month', next: soon, remind: 3 } });
  const r = await add(1); assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.xp, 1);
  const subId = r.body.sub.id; assert.equal(r.body.me.money.subs.yearly, 120); assert.equal(r.body.me.subs[0].due, soon);
  for (let n = 2; n <= 5; n++) assert.equal((await add(n)).status, 200);
  assert.equal((await add(6)).status, 403);
  const c = await A({ action: 'sub-save', token: tok3, id: subId, sub: { status: 'cancelled' } });
  assert.equal(c.body.me.money.subs.saved, 120); assert.equal(c.body.me.activity[0].type, 'cancel');
  assert.equal((await add(6)).status, 200);
  assert.equal((await A({ action: 'sub-save', token: tok3, id: subId, sub: { status: 'active' } })).status, 403);
  assert.equal((await A({ action: 'sub-remove', token: tok3, id: subId })).status, 200);
});
await t('goals: create, add money (mission XP), reach it, remove', async () => {
  const id = (await A({ action: 'goal-save', token: tok3, goal: { name: 'Weekend away', target: 100 } })).body.goal.id;
  const a = await A({ action: 'goal-add', token: tok3, id, amount: 60 }); assert.equal(a.body.xp, 1); assert.equal(a.body.reached, false);
  const b = await A({ action: 'goal-add', token: tok3, id, amount: 40 }); assert.equal(b.body.reached, true); assert.equal(b.body.xp, 0);
  assert.ok(b.body.me.achievements.find(x => x.id === 'goal').done);
  assert.equal((await A({ action: 'goal-add', token: tok3, id, amount: -200 })).status, 400);
  assert.equal((await A({ action: 'goal-remove', token: tok3, id })).status, 200);
});
await t('settings: only known choices are saved', async () => {
  const r = await A({ action: 'prefs', token: tok3, prefs: { renewals: false, sound: false, focus: 'subs', onboarded: true, evil: 'x', country: 'XX' } });
  assert.deepEqual(r.body.me.prefs, { country: 'IE', renewals: false, missions: true, sound: false, haptics: true, onboarded: true, focus: 'subs' });
  assert.equal((await A({ action: 'prefs', token: tok3, prefs: { country: 'SA' } })).body.me.prefs.country, 'SA');
  assert.equal((await A({ action: 'prefs', token: tok3, prefs: { sound: true } })).body.me.prefs.country, 'SA');   // other changes keep the country
  await A({ action: 'prefs', token: tok3, prefs: { country: 'IE' } });
});
await t('export has My Stuff and subscriptions; other accounts cannot touch them', async () => {
  const exp = (await A({ action: 'export', token: tok3 })).body.account;
  assert.ok(exp.items.length && exp.subs.length && exp.activity.length);
  assert.equal((await A({ action: 'item-remove', token: tok, id: exp.items[0].id })).status, 404);
  assert.equal((await A({ action: 'sub-remove', token: tok, id: exp.subs[0].id })).status, 404);
});
let saleId;
const today = new Date().toISOString().slice(0, 10);
await t('sale: sent with proof; same screenshot or same sale twice is refused', async () => {
  const s = { action: 'sale', token: tok, item: 'PS4 Slim', price: 135, where: 'eBay', date: today, proof: jpg(7), proofType: 'image/jpeg' };
  const r = await A(s); assert.equal(r.status, 200, JSON.stringify(r.body)); saleId = r.body.sale.id;
  assert.equal((await A(s)).status, 409);
  assert.equal((await A({ ...s, proof: jpg(8) })).status, 409);
  assert.equal((await A({ ...s, token: tok2, item: 'Other', proof: jpg(7) })).status, 409);
});
await t('sale: another account sending the same item+price is flagged for reviewers', async () => {
  assert.equal((await A({ action: 'sale', token: tok2, item: 'PS4 slim', price: 135, where: 'Vinted', date: today, proof: jpg(9), proofType: 'image/jpeg' })).status, 200);
});
await t('proof screenshots are not reachable without a team login', async () => {
  assert.equal((await T({ action: 'proof', id: saleId })).status, 401);
  assert.equal((await A({ action: 'proof', id: saleId })).status, 400);
});
let crew, admin, ideas;
await t('team login uses the member codes; wrong code refused', async () => {
  assert.equal((await T({ action: 'login', name: 'Crewy', code: 'WRONG' })).status, 401);
  crew = (await T({ action: 'login', name: 'crewy', code: 'crew1' })).body.token;
  admin = (await T({ action: 'login', name: 'Boss', code: 'BOSS1' })).body.token;
  ideas = (await T({ action: 'login', name: 'Ideasy', code: 'IDEA1' })).body.token;
  assert.ok(crew && admin && ideas);
});
await t('review queue shows duplicates and the proof', async () => {
  const q = (await T({ action: 'queue', token: crew })).body.queue;
  assert.equal(q.length, 2); assert.ok(q.every(s => s.flags.length >= 1));
  assert.equal(q[0].suggest, 135);
  const img = await T({ action: 'proof', token: crew, id: saleId }); assert.equal(img.status, 200);
});
await t('CREW giving more XP than the sale is refused, logged and locked', async () => {
  const r = await T({ action: 'award', token: crew, id: saleId, xp: 500 }); assert.equal(r.status, 403);
  assert.equal((await T({ action: 'award', token: crew, id: saleId, xp: 10 })).status, 403);   // locked now
  const q = (await T({ action: 'queue', token: admin })).body;
  assert.equal(q.locks.length, 1); assert.ok(q.log.some(l => l.type === 'award-refused-locked'));
  assert.equal((await T({ action: 'unlock', token: crew, name: 'Crewy' })).status, 403);   // only ADMIN unlocks
});
await t('ADMIN unlocks; CREW then approves at 1 XP per €1', async () => {
  assert.equal((await T({ action: 'unlock', token: admin, name: 'Crewy' })).status, 200);
  assert.equal((await T({ action: 'award', token: crew, id: saleId, xp: 135 })).status, 200);
  assert.equal((await T({ action: 'award', token: crew, id: saleId, xp: 135 })).status, 409);   // only once
  const b = (await A({ action: 'board', token: tok })).body;
  assert.equal(b.all[0].nick, 'Captain Couch'); assert.equal(b.all[0].xp, 135); assert.equal(b.all[0].crown, 1); assert.equal(b.mine.nick, 'Captain Couch');
  assert.equal((await T({ action: 'proof', token: admin, id: saleId })).status, 404);   // proof deleted after review
});
await t('IDEAS can refuse a sale', async () => {
  const q = (await T({ action: 'queue', token: ideas })).body.queue;
  assert.equal((await T({ action: 'refuse', token: ideas, id: q[0].id, note: 'Same as another sale' })).status, 200);
});
await t('Gold looks: refused before Gold, kept after Gold ends', async () => {
  assert.equal((await A({ action: 'style', token: tok, style: { color: 'goldfx' } })).status, 403);
  const { getUser, saveUser } = await import('../netlify/functions/api.mjs');
  const me = (await A({ action: 'me', token: tok })).body.me; assert.equal(me.everGold, false);
  // simulate Stripe: Gold bought, then ended
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test';
  const uid = (await import('../lib/auth.mjs')).readSession;
  const id = await uid(tok);
  const send = async ev => { const raw = JSON.stringify(ev), ts = Math.floor(Date.now() / 1000); const sig = createHmac('sha256', 'whsec_test').update(`${ts}.${raw}`).digest('hex');
    const r = await stripeFn(new Request('http://x/api/stripe-webhook', { method: 'POST', body: raw, headers: { 'stripe-signature': `t=${ts},v1=${sig}` } })); return r.status; };
  assert.equal(await send({ type: 'checkout.session.completed', data: { object: { client_reference_id: id, subscription: 'sub_1', customer: 'cus_1' } } }), 200);
  assert.equal((await A({ action: 'me', token: tok })).body.me.scanLimit, G.LIMITS.goldMonth);
  assert.equal(await send({ type: 'customer.subscription.deleted', data: { object: { id: 'sub_1', customer: 'cus_1', status: 'canceled' } } }), 200);
  const after = (await A({ action: 'me', token: tok })).body.me;
  assert.equal(after.gold, false); assert.equal(after.scanLimit, 1); assert.equal(after.everGold, true);
  assert.equal((await A({ action: 'style', token: tok, style: { color: 'goldfx', font: 'bungee', fx: true } })).status, 200);
  const row = (await A({ action: 'board' })).body.all.find(r => r.nick === 'Captain Couch'); assert.deepEqual(row.s, { c: 'goldfx', f: 'bungee', fx: true });
  const r = await stripeFn(new Request('http://x/api/stripe-webhook', { method: 'POST', body: '{}', headers: { 'stripe-signature': 't=1,v1=bad' } })); assert.equal(r.status, 400);
  void getUser; void saveUser;
});
await t('email code sign-in: code hashed, 5 wrong tries max, links to account', async () => {
  process.env.RESEND_API_KEY = 're_test'; let sent = null; const realFetch = globalThis.fetch;
  globalThis.fetch = async (u, o) => { if (String(u).includes('resend')) { sent = JSON.parse(o.body); return new Response('{}', { status: 200 }); } return realFetch(u, o); };
  try {
    assert.equal((await A({ action: 'email-start', email: 'someone@example.org' })).status, 200);
    const code = sent.subject.match(/\d{6}/)[0];
    assert.equal((await A({ action: 'email-verify', email: 'someone@example.org', code: '000000' === code ? '111111' : '000000', adult: true })).status, 401);
    const r = await A({ action: 'email-verify', email: 'Someone@Example.org', code, adult: true });
    assert.equal(r.status, 200); assert.ok(r.body.created);
    const me = (await A({ action: 'me', token: r.body.token })).body.me; assert.equal(me.login.email, true);
    assert.equal(me.checkin.canStart, true);   // verified accounts can check in on day one
    const exp = JSON.stringify((await A({ action: 'export', token: r.body.token })).body);
    assert.ok(!exp.includes('someone@example.org'), 'email is never stored in plain text');
    assert.equal((await A({ action: 'email-verify', email: 'someone@example.org', code, adult: true })).status, 401);   // code used up
  } finally { globalThis.fetch = realFetch; delete process.env.RESEND_API_KEY; }
});
await t('Google sign-in: token must be for our client id', async () => {
  process.env.GOOGLE_CLIENT_ID = 'our-app.apps.googleusercontent.com'; const realFetch = globalThis.fetch;
  globalThis.fetch = async u => new Response(JSON.stringify({ iss: 'https://accounts.google.com', aud: String(u).includes('bad') ? 'other-app' : 'our-app.apps.googleusercontent.com', sub: 'g123', exp: String(Date.now() / 1000 + 600), email_verified: 'true' }), { status: 200 });
  try {
    assert.equal((await A({ action: 'google', credential: 'bad', adult: true })).status, 401);
    const r = await A({ action: 'google', credential: 'good', adult: true }); assert.equal(r.status, 200);
    assert.equal((await A({ action: 'google', credential: 'good' })).body.token ? 1 : 0, 1);   // same Google account signs back in
  } finally { globalThis.fetch = realFetch; delete process.env.GOOGLE_CLIENT_ID; }
});
await t('eBay: connect with a one-use state, post through the API (photos, policies, required details), refresh token never exported', async () => {
  assert.equal((await A({ action: 'ebay-connect', token: tok3 })).status, 503);
  Object.assign(process.env, { EBAY_CLIENT_ID: 'cid', EBAY_CLIENT_SECRET: 'sec', EBAY_RUNAME: 'Run-Name' });
  const E = await import('../lib/ebay.mjs'); let inv, offer;
  E.setFetch(async (url, o = {}) => {
    const u = String(url);
    if (u.includes('/oauth2/token')) return Response.json({ access_token: 'at', refresh_token: 'rt_secret', refresh_token_expires_in: 100 });
    if (u.includes('/program/opt_in')) return Response.json({ errors: [{ message: 'already' }] }, { status: 409 });
    if (u.includes('_policy?')) { const k = /(\w+)_policy\?/.exec(u)[1]; return Response.json({ [k + 'Policies']: [{ [k + 'PolicyId']: k + '1' }] }); }
    if (u.includes('/location/')) return new Response(null, { status: 204 });
    if (u.includes('get_default_category_tree_id')) return Response.json({ categoryTreeId: '205' });
    if (u.includes('get_category_suggestions')) return Response.json({ categorySuggestions: [{ category: { categoryId: '139971' } }] });
    if (u.includes('get_item_aspects')) return Response.json({ aspects: [{ localizedAspectName: 'Brand', aspectConstraint: { aspectRequired: true } }, { localizedAspectName: 'Platform', aspectConstraint: { aspectRequired: true } }] });
    if (u.includes('create_image_from_file')) return new Response(null, { status: 201, headers: { location: 'https://apim.ebay.com/commerce/media/v1_beta/image/img1' } });
    if (u.endsWith('/image/img1')) return Response.json({ imageUrl: 'https://i.ebayimg.com/1.jpg' });
    if (u.includes('/inventory_item/')) { inv = JSON.parse(o.body); return new Response(null, { status: 204 }); }
    if (u.endsWith('/offer')) { offer = JSON.parse(o.body); return Response.json({ offerId: 'of1' }); }
    if (u.endsWith('/of1/publish')) return Response.json({ listingId: '1234' });
    return Response.json({}, { status: 404 });
  });
  try {
    const c = await A({ action: 'ebay-connect', token: tok3 }), state = new URL(c.body.url).searchParams.get('state');
    assert.ok(c.body.url.startsWith('https://auth.ebay.com/oauth2/authorize?')); assert.equal(new URL(c.body.url).searchParams.get('redirect_uri'), 'Run-Name');
    const cb = (await import('../netlify/functions/ebay.mjs')).default, back = async q => (await cb(new Request('http://x/api/ebay-callback?' + q))).headers.get('location');
    assert.equal(await back('code=c&state=wrong'), '/?ebay=failed');
    assert.equal(await back('code=c&state=' + state), '/?ebay=connected');
    assert.equal(await back('code=c&state=' + state), '/?ebay=failed');
    const me3 = (await A({ action: 'me', token: tok3 })).body.me, a = me3.items.find(x => x.sell?.listing); assert.equal(me3.ebay.connected, true);
    const post = x => A({ action: 'ebay-post', token: tok3, id: a.id, title: 'Sony headphones, good condition', description: 'Work well, light marks.', condition: 'good', price: 125, postcode: 'C15 AB12', photos: [jpg(50), jpg(51)], ...x });
    assert.equal((await post({ postcode: '<x>' })).status, 400);
    assert.equal((await post({ photos: [] })).status, 400);
    const r = await post(); assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.url, 'https://www.ebay.ie/itm/1234');
    assert.deepEqual(inv.product.aspects, { Brand: ['Sony'], Colour: ['Black'], Platform: ['Does not apply'] }); assert.equal(inv.product.imageUrls.length, 2); assert.equal(inv.condition, 'USED_EXCELLENT');
    assert.deepEqual(offer.pricingSummary.price, { value: '125.00', currency: 'EUR' }); assert.equal(offer.listingPolicies.returnPolicyId, 'return1'); assert.equal(offer.marketplaceId, 'EBAY_IE');
    const it = r.body.me.items.find(x => x.id === a.id); assert.ok(it.sellVia.includes('ebay')); assert.equal(r.body.me.ebay.postcode, 'C15 AB12');
    assert.ok(!JSON.stringify((await A({ action: 'export', token: tok3 })).body).includes('rt_secret'));
    assert.ok(!JSON.stringify(r.body.me).includes('rt_secret'));
    assert.equal((await A({ action: 'ebay-disconnect', token: tok3 })).body.me.ebay.connected, false);
  } finally { E.setFetch((...x) => fetch(...x)); for (const k of ['EBAY_CLIENT_ID', 'EBAY_CLIENT_SECRET', 'EBAY_RUNAME']) delete process.env[k]; }
});
await t('delete account removes it from the leaderboard and frees the name', async () => {
  assert.equal((await A({ action: 'delete', token: tok2, confirm: 'nope' })).status, 400);
  assert.equal((await A({ action: 'delete', token: tok2, confirm: 'DELETE' })).status, 200);
  assert.ok(!(await A({ action: 'board' })).body.all.some(r => r.nick === 'Sofa Slayer'));
  assert.equal((await A({ action: 'me', token: tok2 })).status, 401);
  assert.equal((await A({ action: 'signup', nick: 'Sofa Slayer', password: 'longenough', adult: true })).status, 200);
});

await t('trial: one free Gold day per Google account, needs Google', async () => {
  const { getUser, saveUser } = await import('../netlify/functions/api.mjs'), { readSession } = await import('../lib/auth.mjs');
  const mk = async n => { const tk = (await A({ action: 'signup', nick: n, password: 'longenough', adult: true })).body.token; return [tk, await readSession(tk)]; };
  const [t1, u1] = await mk('Trial One'), [t2, u2] = await mk('Trial Two');
  assert.equal((await A({ action: 'trial', token: t1 })).status, 400);   // no Google yet
  for (const id of [u1, u2]) { const u = await getUser(id); u.auth.google = 'g-same'; await saveUser(u); }
  const r = await A({ action: 'trial', token: t1 });
  assert.equal(r.status, 200); assert.equal(r.body.me.gold, true); assert.equal(r.body.me.goldTrial, true); assert.equal(r.body.me.trialUsed, true);
  assert.ok(r.body.me.goldUntil - Date.now() <= 864e5 && r.body.me.goldUntil - Date.now() > 864e5 - 6e4);
  assert.equal((await A({ action: 'trial', token: t1 })).status, 400);   // already Gold
  assert.equal((await A({ action: 'trial', token: t2 })).status, 400);   // same Google account on a new nickname
});


await t('AI spending cap: real cost added up per month, AI pauses past the budget, free days stop early and per day', async () => {
  const { costOf } = await import('../lib/scan.mjs'), { store } = await import('../lib/store.mjs'), { getUser, saveUser, aiSpent } = await import('../netlify/functions/api.mjs');
  const { readSession } = await import('../lib/auth.mjs');
  assert.equal(+costOf({ input_tokens: 10000, output_tokens: 2000, server_tool_use: { web_search_requests: 3 } }).toFixed(4), 0.07);
  const lim = await store('limits'), key = 'aispend:' + G.today().slice(0, 7), before = await aiSpent();
  const tk = (await A({ action: 'signup', nick: 'Budget Test', password: 'longenough', adult: true })).body.token, id = await readSession(tk);
  try {
    await lim.set(key, '19');   // 95% of the default $20 budget: AI still on, free days off
    let u = await getUser(id); u.auth.google = 'g-budget'; await saveUser(u);
    assert.match((await A({ action: 'trial', token: tk })).body.error, /free Gold days are all taken/);
    await lim.set(key, '20');   // budget used up
    const r = await A({ action: 'room-scan', token: tk, image: jpg(77), mediaType: 'image/jpeg' }, '7.7.7.7');
    assert.equal(r.status, 503); assert.match(r.body.error, /short break/);
    u = await getUser(id); assert.equal(u.day.scans || 0, 0);   // nothing counted
    await lim.set(key, '0'); process.env.TRIALS_PER_DAY = '0';
    assert.match((await A({ action: 'trial', token: tk })).body.error, /free Gold days are all taken/);
    delete process.env.TRIALS_PER_DAY;
    assert.equal((await A({ action: 'trial', token: tk })).status, 200);
    setClaude(async p => ({ ...(await fakeReply('ok', p)), usage: { input_tokens: 10000, output_tokens: 2000 } }));   // a real reply carries its cost
    assert.equal((await A({ action: 'room-scan', token: tk, image: jpg(78), mediaType: 'image/jpeg' }, '7.7.7.8')).status, 200);
    assert.ok(Math.abs(await aiSpent() - 0.04) < 1e-9, String(await aiSpent()));
    setClaude(async p => fakeReply(mockKind, p));
  } finally { await lim.set(key, String(before)); delete process.env.TRIALS_PER_DAY; }
});

await t('profile picture: small JPEG only, shown in profile, can be removed', async () => {
  const tk = (await A({ action: 'signup', nick: 'Photo Fan', password: 'longenough', adult: true })).body.token;
  const r = await A({ action: 'avatar', token: tk, image: jpg(5) });
  assert.equal(r.status, 200); assert.match(r.body.me.avatar, /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/);
  assert.equal((await A({ action: 'avatar', token: tk, image: jpg(5) + '"><script>' })).status, 400);   // no breaking out of the image tag
  assert.equal((await A({ action: 'avatar', token: tk, image: Buffer.from('hello there, not a photo at all').toString('base64') })).status, 400);
  assert.equal((await A({ action: 'avatar', token: tk, remove: true })).body.me.avatar, null);
  assert.equal((await A({ action: 'avatar', image: jpg(5) })).status, 401);
});

await t('countries: sales keep their currency and euro value for fair XP; eBay posting is Ireland only', async () => {
  assert.equal(M.toEur(100, 'SAR'), 24.5); assert.equal(M.toEur(100, 'EUR'), 100); assert.equal(M.currencyOf('GB'), 'GBP'); assert.equal(M.currencyOf('nope'), 'EUR');
  const tk = (await A({ action: 'signup', nick: 'Riyal Fan', password: 'longenough', adult: true })).body.token;
  await A({ action: 'prefs', token: tk, prefs: { country: 'SA' } });
  const r = await A({ action: 'ebay-post', token: tk, id: 'x' });
  assert.ok(r.status === 400 || r.status === 503, String(r.status));
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
