// Self-test: node test/selftest.mjs   (no network, no API keys, in-memory storage, fake Claude)
import assert from 'node:assert/strict';
import { scryptSync, createHmac } from 'node:crypto';
import { useMemory } from '../lib/store.mjs';
import { setClaude } from '../lib/scan.mjs';
import { checkNickname, randomNickname } from '../lib/names.mjs';
import * as G from '../lib/game.mjs';
import * as ST from '../lib/style.mjs';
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
const day = new Date('2026-12-14T10:00:00Z');
await t('free: 1 scan a day, back tomorrow', () => {
  const u = G.newUser('a', 'A', day);
  assert.equal(G.takeScan(u, 0, day), null); assert.ok(G.takeScan(u, 0, day));
  assert.equal(G.takeScan(u, 0, new Date('2026-12-15T10:00:00Z')), null);
});
await t('free: per-network cap stops throwaway accounts', () => assert.ok(G.takeScan(G.newUser('b', 'B', day), G.LIMITS.freePerIp, day)));
await t('Gold: 30 a day, no network cap', () => {
  const u = G.newUser('c', 'C', day); u.gold = { until: day.getTime() + 864e5 };
  for (let i = 0; i < 30; i++) assert.equal(G.takeScan(u, 99, day), null);
  assert.ok(G.takeScan(u, 0, day));
});
await t('failed scan is refunded', () => { const u = G.newUser('d', 'D', day); G.takeScan(u, 0, day); G.refundScan(u); assert.equal(G.takeScan(u, 0, day), null); });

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
    for (let k = 0; k < 50; k++) { G.recordScan(cheat, { hash: `d${d}k${k}` }, at(d)); G.completeMission(cheat, 'list', at(d)); G.checkIn(cheat, true, at(d)); }
    if ([1, 3, 5].includes(d % 7)) G.applySale(honest, 20, 20, at(d));   // three €20 sales a week, nothing else
  }
  assert.equal(cheat.saleXp, 0, 'cheater has no leaderboard XP');
  assert.ok(G.totalXp(cheat) < G.totalXp(honest), `cheater ${G.totalXp(cheat)} must be below honest ${G.totalXp(honest)}`);
  console.log(`        cheater rank XP ${G.totalXp(cheat)} (leaderboard 0) vs honest ${G.totalXp(honest)} (leaderboard ${honest.saleXp})`);
});

// ------------------------------------------------------------------ API, end to end, in memory
console.log('API end to end');
useMemory(); globalThis.__sofaTest = true;
let mockKind = 'ok'; setClaude(async () => fakeReply(mockKind));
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
await t('scan: free plan gets 1 a day (server side)', async () => assert.equal((await A({ action: 'scan', token: tok, image: jpg(2), mediaType: 'image/jpeg' })).status, 429));
await t('scan: price with no real source becomes "not sure"', async () => {
  mockKind = 'nosource';
  const r = await A({ action: 'scan', token: tok2, image: jpg(3), mediaType: 'image/jpeg' }, '2.2.2.2');
  assert.equal(r.body.result.status, 'unsure'); mockKind = 'ok';
});
await t('scan: rejects non-images and needs sign-in', async () => {
  assert.equal((await A({ action: 'scan', token: tok, image: Buffer.from('hello').toString('base64'), mediaType: 'image/jpeg' })).status, 400);
  assert.equal((await A({ action: 'scan', image: jpg(), mediaType: 'image/jpeg' })).status, 401);
});
await t('listing: mission XP once', async () => {
  assert.equal((await A({ action: 'listing', token: tok, scanId })).body.xp, 1);
  assert.equal((await A({ action: 'listing', token: tok, scanId })).body.xp, 0);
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
  assert.equal((await A({ action: 'me', token: tok })).body.me.scanLimit, 30);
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
await t('delete account removes it from the leaderboard and frees the name', async () => {
  assert.equal((await A({ action: 'delete', token: tok2, confirm: 'nope' })).status, 400);
  assert.equal((await A({ action: 'delete', token: tok2, confirm: 'DELETE' })).status, 200);
  assert.ok(!(await A({ action: 'board' })).body.all.some(r => r.nick === 'Sofa Slayer'));
  assert.equal((await A({ action: 'me', token: tok2 })).status, 401);
  assert.equal((await A({ action: 'signup', nick: 'Sofa Slayer', password: 'longenough', adult: true })).status, 200);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
