// Sofa Money app API. One POST endpoint, {action, token, ...}. Everything that earns XP or costs money is checked here.
import { randomBytes } from 'node:crypto';
import { store } from '../../lib/store.mjs';
import { checkNickname, nickKey, randomNickname } from '../../lib/names.mjs';
import * as G from '../../lib/game.mjs';
import * as A from '../../lib/auth.mjs';
import { runScan, runRoomScan, runShots, runSellListing, setSpend, CONDITIONS } from '../../lib/scan.mjs';
import * as E from '../../lib/ebay.mjs';
import * as ST from '../../lib/style.mjs';
import * as M from '../../lib/money.mjs';

const env = k => process.env[k] || '';
export const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const bad = (error, status = 400) => json({ error }, status);
const newId = () => randomBytes(9).toString('base64url');
const IMG = { 'image/jpeg': [0xff, 0xd8], 'image/png': [0x89, 0x50], 'image/webp': [0x52, 0x49] };
function decodeImage(b64, type, maxBytes) {
  if (!IMG[type] || typeof b64 !== 'string' || b64.length > maxBytes * 1.37) return null;
  const buf = Buffer.from(b64, 'base64');
  return buf.length > 100 && buf.length <= maxBytes && buf[0] === IMG[type][0] && buf[1] === IMG[type][1] ? buf : null;
}

// ---- users ----
const users = () => store('users');
export async function getUser(id) { const u = id ? await (await users()).get('u/' + id, { type: 'json' }) : null; return u ? M.ensure(u) : null; }
export async function saveUser(u) {
  await (await users()).setJSON('u/' + u.id, u);
  await boardSet(u.id, G.boardRow(u));
}
async function index(kind, key) { return (await users()).get(kind + '/' + key); }
async function setIndex(kind, key, id) { await (await users()).set(kind + '/' + key, id); }
async function dropIndex(kind, key) { await (await users()).delete(kind + '/' + key); }

// shortcut: the leaderboard is one blob; two writes at the same instant can drop one row. /me re-adds a missing or stale row.
async function board() { return (await (await store('board')).get('all', { type: 'json' })) || {}; }
async function boardSet(id, row) {
  const st = await store('board'), b = (await st.get('all', { type: 'json' })) || {};
  if (row) b[id] = row; else delete b[id];
  await st.setJSON('all', b);
}

async function createUser(nick) {
  let n = nick;
  if (!n) for (let i = 0; i < 20 && (!n || await index('n', nickKey(n))); i++) n = randomNickname();
  const u = G.newUser(newId(), n);
  u.auth = { pw: null, ek: null, google: null };
  await setIndex('n', nickKey(n), u.id);
  await saveUser(u);
  return u;
}
const verified = u => !!(u.auth.ek || u.auth.google);
async function signedIn(u) { return { token: await A.makeSession(u.id), me: await profile(u) }; }

async function profile(u) {
  const b = await board(), wk = G.isoWeek();
  if (JSON.stringify(b[u.id]) !== JSON.stringify(G.boardRow(u))) await boardSet(u.id, G.boardRow(u));
  const crown = weekTop(b).findIndex(r => r.id === u.id) + 1;
  const track = G.checkinTrack(u), day = G.today(), gold = G.isGold(u), next = G.nextFreeScan(u), money = M.summary(u, day);
  const d = u.day.id === day ? u.day : { scans: 0, done: [] };
  // shortcut: the whole inventory (max 300 items) rides along with every reply; split it into its own call if replies get slow
  return {
    nick: u.nick, gold, everGold: !!u.everGold, style: { ...ST.DEFAULT_STYLE, ...(u.style || {}) }, goldUntil: u.gold?.until || null, avatar: u.avatar ? 'data:image/jpeg;base64,' + u.avatar : null, goldTrial: gold && !!u.gold?.trial, trialUsed: !!u.trialUsed, saleXp: u.saleXp, missionXp: u.missionXp, xp: G.totalXp(u),
    rank: G.rankOf(G.totalXp(u)), ranks: G.RANKS, sold: u.sold, sales: u.sales, weekXp: u.week.id === wk ? u.week.xp : 0, crown: crown > 0 && crown <= 3 ? crown : 0,
    streak: u.streak, checkin: { ...track, xp: [1, 2, 3, 4, 5, 6, 7].map(G.CHECKIN_XP), canStart: verified(u) || G.today(new Date(u.created)) !== day },
    missions: G.MISSIONS.map(m => ({ ...m, xp: gold ? m.xp * 2 : m.xp, done: d.done.includes(m.id) })),
    scansLeft: gold ? G.aiLeft(u) : next === day ? 1 : 0, scanLimit: gold ? G.aiMax(u) : next ? 1 : 0, nextFreeScan: gold ? null : next, scanEvery: G.LIMITS.freeEvery,
    listsLeft: gold ? G.aiLeft(u) : Math.max(0, G.LIMITS.listFree - (d.lists || 0)), aiLeft: G.aiLeft(u), aiMax: G.aiMax(u), aiMonth: G.LIMITS.goldMonth,
    achievements: G.achievements(u, money), money, prefs: { renewals: true, missions: true, sound: true, haptics: true, focus: 'both', onboarded: false, ...(u.prefs || {}) },
    login: { password: !!u.auth.pw, email: !!u.auth.ek, google: !!u.auth.google },
    ebay: { on: E.ebayOn(), connected: !!u.ebay?.refresh, postcode: u.ebay?.postcode || '' },
    scans: u.scans.map(s => ({ id: s.id, at: s.at, item: s.item, price: s.price, confidence: s.confidence })),
    items: u.items, subs: u.subs.map(s => ({ ...s, due: M.nextRenewal(s, day) })), goals: u.goals.map(g => ({ ...g, deposits: g.deposits.slice(0, 10) })), activity: u.activity,
    rooms: u.rooms.slice(0, 3).map(r => ({ id: r.id, at: r.at, count: r.items.length, typical: r.items.reduce((t, i) => t + i.typical, 0) })),
  };
}
const weekTop = b => Object.entries(b).map(([id, r]) => ({ id, ...r, wxp: r.wk === G.isoWeek() ? r.wxp : 0 })).filter(r => r.wxp > 0).sort((a, c) => c.wxp - a.wxp);

// ---- actions ----
const A_ = {};

A_.config = async () => json({
  styles: { themes: ST.THEMES, colors: ST.COLORS, fonts: ST.FONTS },
  google: env('GOOGLE_CLIENT_ID') || null, email: !!env('RESEND_API_KEY'),
  gold: !!(env('STRIPE_SECRET_KEY') && env('STRIPE_GOLD_PRICE_ID')), goldPrice: env('GOLD_PRICE_LABEL') || null, limits: G.LIMITS,
  ai: !!env('ANTHROPIC_API_KEY') || !!globalThis.__sofaTest, caps: M.CAPS, cats: { items: M.ITEM_CATS, subs: M.SUB_CATS },
});

A_.signup = async ({ body, ip }) => {
  const err = checkNickname(body.nick); if (err) return bad(err);
  if (!body.adult) return bad('Sofa Money is for people aged 18 and over.');
  if (String(body.password || '').length < 8) return bad('Use a password of at least 8 characters.');
  if (!await A.hit('signup:' + await A.ipKey(ip), 10, 3600e3)) return bad('Too many new accounts from here. Try later.', 429);
  if (await index('n', nickKey(body.nick))) return bad('That name is taken. Try another.');
  const u = await createUser(String(body.nick).trim().replace(/\s+/g, ' '));
  u.auth.pw = A.hashPw(body.password); await saveUser(u);
  return json({ ...(await signedIn(u)), created: true });
};

A_.login = async ({ body }) => {
  const k = nickKey(body.nick || '');
  const lock = await A.pwLocked(k); if (lock) return bad(lock, 429);
  const u = await getUser(await index('n', k));
  const ok = A.checkPw(body.password || '', u?.auth?.pw);   // runs scrypt even for unknown names (same timing)
  await A.pwResult(k, ok);
  if (!ok) return bad('That name and password do not match.', 401);
  return json(await signedIn(u));
};

A_['email-start'] = async ({ body, ip }) => {
  if (!env('RESEND_API_KEY')) return bad('Email sign-in is not switched on yet.');
  const email = String(body.email || '').trim();
  if (!A.validEmail(email)) return bad('That email does not look right.');
  const ek = await A.emailKey(email);
  if (!await A.hit('mail:' + ek, 5, 3600e3) || !await A.hit('mailip:' + await A.ipKey(ip), 20, 3600e3)) return bad('Too many codes asked for. Wait a bit.', 429);
  const code = await A.newEmailCode(ek);
  try { await A.sendEmailCode(email, code); } catch (e) { console.error(e.message); return bad('Could not send the email. Try again later.', 502); }
  return json({ sent: true });
};

// link a new way in to the signed-in account, or sign in / create an account
async function loginOrLink(kind, key, user, adult) {
  const owner = await index(kind, key);
  if (user) {
    if (owner && owner !== user.id) return bad('That is already linked to another Sofa Money account.');
    if (kind === 'e') user.auth.ek = key; else user.auth.google = key;
    await setIndex(kind, key, user.id); await saveUser(user);
    return json({ linked: true, me: await profile(user) });
  }
  if (owner) return json(await signedIn(await getUser(owner)));
  if (!adult) return bad('Sofa Money is for people aged 18 and over.');
  const u = await createUser(null);
  if (kind === 'e') u.auth.ek = key; else u.auth.google = key;
  await setIndex(kind, key, u.id); await saveUser(u);
  return json({ ...(await signedIn(u)), created: true });
}

A_['email-verify'] = async ({ body, user }) => {
  const ek = await A.emailKey(String(body.email || ''));
  const err = await A.checkEmailCode(ek, body.code); if (err) return bad(err, 401);
  return loginOrLink('e', ek, user, body.adult);
};

A_.google = async ({ body, user }) => {
  if (!env('GOOGLE_CLIENT_ID')) return bad('Google sign-in is not switched on yet.');
  const g = await A.verifyGoogle(String(body.credential || ''));
  if (!g) return bad('Google sign-in failed. Try again.', 401);
  return loginOrLink('g', g.sub, user, body.adult);
};

const needUser = fn => async c => (c.user ? fn(c) : bad('Please sign in again.', 401));

A_.me = needUser(async ({ user }) => json({ me: await profile(user) }));

A_.nick = needUser(async ({ body, user }) => {
  const nick = String(body.nick || '').trim().replace(/\s+/g, ' ');
  const err = checkNickname(nick); if (err) return bad(err);
  const k = nickKey(nick), owner = await index('n', k);
  if (owner && owner !== user.id) return bad('That name is taken. Try another.');
  if (nickKey(user.nick) !== k) await dropIndex('n', nickKey(user.nick));
  await setIndex('n', k, user.id);
  user.nick = nick; await saveUser(user);
  return json({ me: await profile(user) });
});

A_['set-password'] = needUser(async ({ body, user }) => {
  if (String(body.password || '').length < 8) return bad('Use a password of at least 8 characters.');
  user.auth.pw = A.hashPw(body.password); await saveUser(user);
  return json({ me: await profile(user) });
});

A_.style = needUser(async ({ body, user }) => {
  const r = ST.checkStyle(body.style, !!user.everGold);
  if (r.error) return bad(r.error, 403);
  user.style = r.style; await saveUser(user);
  return json({ me: await profile(user) });
});

A_.checkin = needUser(async ({ user }) => {
  const r = G.checkIn(user, verified(user));
  if (!r.ok) return json({ ...r, me: await profile(user) });
  await saveUser(user);
  return json({ ...r, me: await profile(user) });
});

const aiOff = () => !env('ANTHROPIC_API_KEY') && !globalThis.__sofaTest;
// ---- AI spending cap: every AI reply's real cost is added up per month; past the budget, AI pauses until the 1st ----
// AI_BUDGET_USD: the most AI may cost in a calendar month (default 20). Free Gold days stop at 80% of it, and after TRIALS_PER_DAY a day.
const budget = () => Number(env('AI_BUDGET_USD') || 20), spendKey = () => 'aispend:' + G.today().slice(0, 7);
export async function aiSpent() { return +((await (await store('limits')).get(spendKey())) || 0); }
setSpend(async usd => {
  const lim = await store('limits'), k = spendKey(), was = +((await lim.get(k)) || 0), now = was + usd;
  await lim.set(k, String(now));
  if (was < budget() * 0.8 && now >= budget() * 0.8) console.warn(`AI spend is at ${Math.round(now / budget() * 100)}% of this month's $${budget()} budget`);
});
const AI_PAUSED = 'Sofa Money’s AI is taking a short break until the 1st of next month. Everything else works as normal. Nothing was counted.';
const aiPaused = async () => (await aiSpent()) >= budget();
// count a scan (single item or room) before the slow, paid AI call. Returns a reply if it must stop, else null.
async function scanGate(user, ip) {
  if (aiOff()) return bad('AI scanning is not switched on yet. You can still add things by hand.', 503);
  if (await aiPaused()) return bad(AI_PAUSED, 503);
  const ipk = 'scanip:' + G.today() + ':' + await A.ipKey(ip), lim = await store('limits');
  const ipCount = +((await lim.get(ipk)) || 0);
  const why = G.takeScan(user, ipCount); if (why) return bad(why, 429);
  await saveUser(user);
  if (!G.isGold(user)) await lim.set(ipk, String(ipCount + 1));
  return null;
}
async function refund(user) { const u = await getUser(user.id); G.refundScan(u); await saveUser(u); }
const notCounted = 'The scan did not go through. It was not counted. Try again.';

A_.scan = needUser(async ({ body, user, ip }) => {
  const img = decodeImage(body.image, body.mediaType, 4_000_000);
  if (!img) return bad('Send a JPEG, PNG or WebP photo under 4 MB.');
  const stop = await scanGate(user, ip); if (stop) return stop;
  let r;
  try { r = await runScan({ image: body.image, mediaType: body.mediaType, note: body.note, country: user.prefs?.country }); }
  catch (e) { console.error('scan failed', e?.status || '', e?.message); await refund(user); return bad(notCounted, 502); }
  const u = await getUser(user.id);   // re-read: other requests may have changed it
  if (r.status !== 'ok') return json({ result: r, me: await profile(u) });
  const scan = { id: newId(), at: new Date().toISOString(), hash: A.sha256(img), item: r.item, price: r.price, confidence: r.confidence, why: r.why, sources: r.sources, listing: r.listing };
  const xp = G.recordScan(u, scan);
  // "get the exact price" for something already in My Stuff: the checked price replaces the rough one
  const it = body.itemId && u.items.find(x => x.id === body.itemId);
  if (it) Object.assign(it, { ...r.price, conf: r.confidence, scanId: scan.id, listing: null,
    ...(it.src === 'room' ? { name: M.nameOf(r.item).slice(0, 80), cat: r.item.cat !== 'Other' ? r.item.cat : it.cat } : {}) });
  M.log(u, 'scan', `Priced ${M.nameOf(r.item)}`, r.price.typical);
  await saveUser(u);
  return json({ result: { ...r, id: scan.id }, xp, itemId: it ? it.id : null, me: await profile(u) });
});

A_['room-scan'] = needUser(async ({ body, user, ip }) => {
  const img = decodeImage(body.image, body.mediaType, 4_000_000);
  if (!img) return bad('Send a JPEG, PNG or WebP photo under 4 MB.');
  const stop = await scanGate(user, ip); if (stop) return stop;
  let items;
  try { items = await runRoomScan({ image: body.image, mediaType: body.mediaType, country: user.prefs?.country }); }
  catch (e) { console.error('room scan failed', e?.status || '', e?.message); await refund(user); return bad(notCounted, 502); }
  if (!items) { await refund(user); return bad('We could not read that photo. Try a brighter photo of the room. It was not counted.', 422); }
  const u = await getUser(user.id);
  const room = { id: newId(), at: new Date().toISOString(), hash: A.sha256(img), items }, total = items.reduce((t, i) => t + i.typical, 0);
  u.rooms = [room, ...u.rooms].slice(0, M.CAPS.rooms); u.roomCount = (u.roomCount || 0) + 1;
  const xp = G.photoXp(u, room.hash);
  M.log(u, 'room', items.length ? `Scanned a room: ${items.length} thing${items.length > 1 ? 's' : ''} to sell` : 'Scanned a room', total);
  await saveUser(u);
  return json({ room: { id: room.id, at: room.at, items }, xp, me: await profile(u) });
});

// ---- My Stuff ----
const findItem = (u, id) => u.items.findIndex(x => x.id === id);
A_['item-add'] = needUser(async ({ body, user }) => {
  let add;
  if (body.roomId) {
    const room = user.rooms.find(r => r.id === body.roomId);
    if (!room) return bad('That room scan is no longer saved. Scan the room again.', 404);
    const picks = [...new Set((Array.isArray(body.picks) ? body.picks : []).map(Number))].filter(i => room.items[i]);
    if (!picks.length) return bad('Pick at least one thing to save.');
    add = picks.map(i => { const r = room.items[i]; return { id: 'r' + room.id + i, src: 'room', roomId: room.id, name: r.name, cat: r.cat, low: r.low, typical: r.typical, high: r.high, conf: r.conf,
      note: '', status: 'keep', soldFor: null, soldAt: null }; });
  } else if (body.scanId) {
    const s = user.scans.find(x => x.id === body.scanId);
    if (!s) return bad('That scan is no longer saved. Scan the item again.', 404);
    add = [M.fromScan(s)];
  } else {
    const r = M.checkItem(body.item); if (r.error) return bad(r.error);
    add = [{ ...r.item, id: newId(), src: 'manual', conf: null }];
  }
  const now = new Date().toISOString();
  add = add.filter(a => findItem(user, a.id) < 0).map(a => ({ at: now, ...a }));
  if (!add.length) return bad('That is already in My Stuff.', 409);
  if (user.items.length + add.length > M.CAPS.items) return bad(`My Stuff holds up to ${M.CAPS.items} things. Remove some sold ones first.`);
  user.items = [...add, ...user.items];
  M.log(user, 'item', add.length > 1 ? `Saved ${add.length} things to My Stuff` : `Saved ${add[0].name}`, add.reduce((t, a) => t + a.typical, 0));
  await saveUser(user);
  return json({ added: add.map(a => a.id), me: await profile(user) });
});

A_['item-update'] = needUser(async ({ body, user }) => {
  const i = findItem(user, body.id); if (i < 0) return bad('That is not in My Stuff any more.', 404);
  const old = user.items[i], r = M.checkItem(body.item, old); if (r.error) return bad(r.error);
  user.items[i] = r.item;
  if (r.item.status === 'sold' && old.status !== 'sold') {
    M.log(user, 'sold', `Sold ${r.item.name}`, r.item.soldFor);
  }
  await saveUser(user);
  return json({ item: r.item, me: await profile(user) });
});

A_['item-remove'] = needUser(async ({ body, user }) => {
  if (findItem(user, body.id) < 0) return bad('That is not in My Stuff any more.', 404);
  user.items = user.items.filter(x => x.id !== body.id); await saveUser(user);
  return json({ me: await profile(user) });
});


// ---- selling: AI photo coach -> AI listing from the photos -> price -> eBay (automatic) or Vinted / Facebook (prepared, 1 tap) ----
const gone = 'That is not in My Stuff any more.';
const WHERE = { ebay: 'eBay', ebaycopy: 'eBay', vinted: 'Vinted', facebook: 'Facebook Marketplace' };
function listed(u, it, where, price) {
  it.status = 'selling'; it.ask = price; it.sellVia = [...new Set([...(it.sellVia || []), where])];
  const xp = it.listed ? 0 : G.completeMission(u, 'list'); it.listed = true;
  M.log(u, 'list', `Listed ${it.name} on ${WHERE[where]}`, price);
  return xp;
}
// 1 AI listing from the daily allowance covers the photo plan and up to 3 writes for this item
A_['sell-start'] = needUser(async ({ body, user }) => {
  let it = user.items[findItem(user, body.id)]; if (!it) return bad(gone, 404);
  if (it.status === 'sold') return bad('That one is already sold.');
  if (it.sell?.shots) return json({ sell: it.sell, me: await profile(user) });
  if (aiOff()) return bad('AI selling is not switched on yet.', 503);
  if (await aiPaused()) return bad(AI_PAUSED, 503);
  const why = G.takeListing(user); if (why) return bad(why, 429);
  await saveUser(user);
  let shots; try { shots = await runShots(it); } catch (e) { console.error('shots failed', e?.status || '', e?.message); }
  const u = await getUser(user.id); it = u.items[findItem(u, body.id)];
  if (!shots || !it) { G.refundListing(u); await saveUser(u); return bad('We could not plan the photos. It was not counted. Try again.', 502); }
  it.sell = { shots, writes: 0 }; await saveUser(u);
  return json({ sell: it.sell, me: await profile(u) });
});
A_['sell-write'] = needUser(async ({ body, user }) => {
  let it = user.items[findItem(user, body.id)]; if (!it) return bad(gone, 404);
  if (!it.sell) return bad('Start selling this item again.', 409);
  if (it.sell.writes >= 3) return bad('That’s 3 AI writes for this item. Edit the text yourself.', 429);
  const photos = (Array.isArray(body.photos) ? body.photos : []).slice(0, 4).filter(p => decodeImage(p, 'image/jpeg', 1_500_000)).map(data => ({ data }));
  if (!photos.length) return bad('Add at least one photo.');
  if (await aiPaused()) return bad(AI_PAUSED, 503);
  it.sell.writes++; await saveUser(user);
  let out; try { out = await runSellListing({ ...it, photos, country: user.prefs?.country }); } catch (e) { console.error('sell listing failed', e?.status || '', e?.message); }
  const u = await getUser(user.id); it = u.items[findItem(u, body.id)];
  if (!out || !it?.sell) { if (it?.sell) { it.sell.writes = Math.max(0, it.sell.writes - 1); await saveUser(u); } return bad('We could not write that listing. It was not counted. Try again.', 502); }
  it.sell.listing = out; await saveUser(u);
  return json({ listing: out, me: await profile(u) });
});
// Vinted and Facebook have no listing API: the app copies the text, hands over the photos and opens their sell page
A_['sell-mark'] = needUser(async ({ body, user }) => {
  const it = user.items[findItem(user, body.id)]; if (!it) return bad(gone, 404);
  if (!['vinted', 'facebook'].includes(body.where)) return bad('Pick where you are selling it.');
  const price = M.euro(body.price); if (!price) return bad('Enter a price in euro.');
  const xp = listed(user, it, body.where, price); await saveUser(user);
  return json({ xp, me: await profile(user) });
});

// eBay posting for users goes to eBay Ireland only; elsewhere the app copies the listing for their own eBay site
const notIE = u => (u.prefs?.country || 'IE') !== 'IE', EBAY_IE_ONLY = 'Posting for you works on eBay Ireland. Copy the listing and post it on your own eBay site.';
A_['ebay-connect'] = needUser(async ({ user }) => {
  if (!E.ebayOn()) return bad('eBay posting is coming soon.', 503);
  if (notIE(user)) return bad(EBAY_IE_ONLY, 400);
  const state = newId(); await setIndex('es', state, JSON.stringify({ uid: user.id, at: Date.now() }));
  return json({ url: E.authUrl(state) });
});
A_['ebay-disconnect'] = needUser(async ({ user }) => { delete user.ebay; await saveUser(user); return json({ me: await profile(user) }); });
export async function ebayCallback(code, state) {
  const s = state && await index('es', state); if (!s) return false;
  await dropIndex('es', state);
  const { uid, at } = JSON.parse(s); if (Date.now() - at > 15 * 60e3 || !code) return false;
  const t = await E.exchangeCode(code), u = await getUser(uid); if (!u || !t.refresh) return false;
  u.ebay = { ...u.ebay, refresh: t.refresh, until: t.until }; M.log(u, 'ebay', 'Connected eBay'); await saveUser(u);
  return true;
}
A_['ebay-post'] = needUser(async ({ body, user }) => {
  if (!E.ebayOn()) return bad('eBay posting is coming soon.', 503);
  if (notIE(user)) return bad(EBAY_IE_ONLY, 400);
  if (!user.ebay?.refresh) return bad('Connect your eBay account first.', 409);
  const it = user.items[findItem(user, body.id)]; if (!it) return bad(gone, 404);
  const title = String(body.title ?? '').trim().slice(0, 80), description = String(body.description ?? '').trim().slice(0, 4000), price = M.euro(body.price);
  const postcode = String(body.postcode ?? '').trim().toUpperCase();
  const photos = (Array.isArray(body.photos) ? body.photos : []).slice(0, 8).map(p => decodeImage(p, 'image/jpeg', 1_500_000)).filter(Boolean);
  if (title.length < 5) return bad('Give it a title.');
  if (description.length < 10) return bad('Add a description.');
  if (!price || price < 1) return bad('Enter a price in euro.');
  if (!/^[A-Z0-9 ]{3,10}$/.test(postcode)) return bad('Enter your Eircode or postcode.');
  if (!photos.length) return bad('Add at least one photo.');
  let r;
  try {
    r = await E.postListing(user.ebay.refresh, { sku: ('SM' + it.id).replace(/[^A-Za-z0-9]/g, '').slice(0, 50), title, description, price, photos, postcode,
      condition: CONDITIONS.includes(body.condition) ? body.condition : 'good', details: it.sell?.listing?.details || {} });
  } catch (e) {
    console.error('ebay post failed', e?.message);
    return bad(e?.user || 'eBay didn’t take the listing. Check it and try again.', 502);
  }
  const u = await getUser(user.id), i = u.items[findItem(u, body.id)]; if (!i) return bad(gone, 404);
  u.ebay.postcode = postcode; i.ebay = { id: r.listingId, url: r.url };
  const xp = listed(u, i, 'ebay', price); await saveUser(u);
  return json({ url: r.url, xp, me: await profile(u) });
});

// ---- subscriptions (entered by hand: no bank connection, nothing is cancelled for you) ----
A_['sub-save'] = needUser(async ({ body, user }) => {
  const gold = G.isGold(user), i = body.id ? user.subs.findIndex(x => x.id === body.id) : -1;
  if (body.id && i < 0) return bad('That subscription is not saved any more.', 404);
  if (i < 0 && user.subs.length >= M.CAPS.subsGold) return bad('That is the most subscriptions we can keep. Remove some cancelled ones first.');
  const old = i >= 0 ? user.subs[i] : {}, r = M.checkSub(body.sub, old, gold); if (r.error) return bad(r.error);
  const live = l => l.filter(x => x.status !== 'cancelled').length, cap = gold ? M.CAPS.subsGold : M.CAPS.subsFree;
  const after = i >= 0 ? user.subs.map((x, j) => (j === i ? r.sub : x)) : [r.sub, ...user.subs];
  if (live(after) > live(user.subs) && live(after) > cap) return bad(`The free plan tracks up to ${cap} subscriptions. Sofa Gold tracks as many as you like.`, 403);
  const s = i >= 0 ? r.sub : { id: newId(), created: new Date().toISOString(), ...r.sub };
  if (i >= 0) user.subs[i] = s; else user.subs.unshift(s);
  if (i < 0) M.log(user, 'sub', `Added ${s.name}`, M.yearly(s));
  else if (s.status === 'cancelled' && old.status !== 'cancelled') M.log(user, 'cancel', `Cancelled ${s.name}`, M.yearly(s));
  const xp = G.completeMission(user, 'subs');
  await saveUser(user);
  return json({ sub: s, xp, me: await profile(user) });
});

A_['sub-remove'] = needUser(async ({ body, user }) => {
  if (!user.subs.some(x => x.id === body.id)) return bad('That subscription is not saved any more.', 404);
  user.subs = user.subs.filter(x => x.id !== body.id); await saveUser(user);
  return json({ me: await profile(user) });
});

// ---- savings goals (money is added by hand: Sofa Money never holds or moves money) ----
A_['goal-save'] = needUser(async ({ body, user }) => {
  const i = body.id ? user.goals.findIndex(g => g.id === body.id) : -1;
  if (body.id && i < 0) return bad('That goal is not saved any more.', 404);
  if (i < 0 && user.goals.length >= M.CAPS.goals) return bad(`You can have up to ${M.CAPS.goals} goals.`);
  const r = M.checkGoal(body.goal, i >= 0 ? user.goals[i] : {}); if (r.error) return bad(r.error);
  const g = i >= 0 ? r.goal : { id: newId(), created: new Date().toISOString(), ...r.goal };
  if (i >= 0) user.goals[i] = g; else { user.goals.unshift(g); M.log(user, 'goal', `New goal: ${g.name}`, g.target); }
  await saveUser(user);
  return json({ goal: g, me: await profile(user) });
});

A_['goal-add'] = needUser(async ({ body, user }) => {
  const g = user.goals.find(x => x.id === body.id); if (!g) return bad('That goal is not saved any more.', 404);
  const was = g.done, err = M.addToGoal(g, body.amount); if (err) return bad(err);
  const a = g.deposits[0].amount;
  M.log(user, a > 0 ? 'save' : 'withdraw', a > 0 ? `Added €${a} to ${g.name}` : `Took €${-a} from ${g.name}`, a);
  if (g.done && !was) M.log(user, 'goal-done', `Goal reached: ${g.name}`, g.target);
  const xp = a > 0 ? G.completeMission(user, 'goal') : 0;
  await saveUser(user);
  return json({ goal: g, xp, reached: g.done && !was, me: await profile(user) });
});

A_['goal-remove'] = needUser(async ({ body, user }) => {
  if (!user.goals.some(x => x.id === body.id)) return bad('That goal is not saved any more.', 404);
  user.goals = user.goals.filter(x => x.id !== body.id); await saveUser(user);
  return json({ me: await profile(user) });
});

A_.prefs = needUser(async ({ body, user }) => {
  const p = body.prefs || {}, cur = { renewals: true, missions: true, sound: true, haptics: true, focus: 'both', onboarded: false, ...(user.prefs || {}) };
  const bool = k => (typeof p[k] === 'boolean' ? p[k] : cur[k]);
  const country = M.COUNTRIES[p.country] ? p.country : cur.country || 'IE';
  user.prefs = { country, renewals: bool('renewals'), missions: bool('missions'), sound: bool('sound'), haptics: bool('haptics'), onboarded: bool('onboarded'), focus: ['stuff', 'subs', 'both', 'sell', 'board'].includes(p.focus) ? p.focus : cur.focus };
  await saveUser(user);
  return json({ me: await profile(user) });
});

A_.sale = needUser(async ({ body, user }) => {
  const item = String(body.item || '').trim().slice(0, 80), where = String(body.where || '').trim().slice(0, 60);
  const price = Math.round(Number(body.price) * 100) / 100, date = String(body.date || '');
  if (item.length < 2) return bad('Say what you sold.');
  if (!(price >= 1 && price <= 200000)) return bad('Enter the price it sold for.');
  if (where.length < 2) return bad('Say where you sold it.');
  const d = Date.parse(date + 'T12:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !(d <= Date.now() + 864e5 && d >= Date.now() - 31 * 864e5)) return bad('Pick the day it sold (in the last 30 days).');
  const proof = decodeImage(body.proof, body.proofType, 4_000_000);
  if (!proof) return bad('Add a screenshot of the sale (JPEG, PNG or WebP, under 4 MB).');
  const st = await store('sales'), hash = A.sha256(proof);
  const dupKey = `d/${user.id}:${nickKey(item)}:${price}:${date}`;
  if (await st.get('h/' + hash)) return bad('That screenshot was already sent in.', 409);
  if (await st.get(dupKey)) return bad('You already sent in this sale.', 409);
  const mine = (await st.list({ prefix: 'p/' })).blobs.length;   // cheap overall cap on the review queue
  if (mine > 5000) return bad('The review queue is full right now. Try tomorrow.', 503);
  const cur = M.currencyOf(user.prefs?.country), sale = { id: newId(), uid: user.id, nick: user.nick, item, price, cur, eur: M.toEur(price, cur), where, date, at: new Date().toISOString(), status: 'pending', hash, ikey: nickKey(item) };
  await (await store('proofs')).set(sale.id, proof, { metadata: { type: body.proofType } });
  await st.setJSON('p/' + sale.id, sale);
  await st.set('h/' + hash, sale.id);
  await st.set(dupKey, sale.id);
  user.saleIds = [sale.id, ...(user.saleIds || [])].slice(0, 100);
  M.log(user, 'sale', `Sent in a sale: ${item}`, price);
  G.completeMission(user, 'sell'); await saveUser(user);
  return json({ sale: pub(sale), me: await profile(user) });
});
const pub = s => ({ id: s.id, item: s.item, price: s.price, where: s.where, date: s.date, status: s.status, xp: s.xp ?? null, note: s.note || '' });

A_.sales = needUser(async ({ user }) => {
  const st = await store('sales');
  const list = (await Promise.all((user.saleIds || []).map(id => st.get('p/' + id, { type: 'json' })))).filter(Boolean);
  return json({ sales: list.map(pub) });
});

A_.board = async ({ user }) => {
  const b = await board(), wk = weekTop(b), wkPos = new Map(wk.map((r, i) => [r.id, i + 1]));
  const all = Object.entries(b).map(([id, r]) => ({ id, ...r })).sort((a, c) => c.xp - a.xp || a.nick.localeCompare(c.nick));
  const row = (r, pos) => ({ pos, nick: r.nick, xp: r.xp, wxp: r.wk === G.isoWeek() ? r.wxp : 0, gold: r.gu > Date.now(), s: r.s || null, crown: (wkPos.get(r.id) || 9) <= 3 ? wkPos.get(r.id) : 0, me: !!user && r.id === user.id });
  const meIdx = user ? all.findIndex(r => r.id === user.id) : -1;
  return json({
    total: all.length, all: all.slice(0, 100).map((r, i) => row(r, i + 1)), week: wk.slice(0, 20).map((r, i) => row(r, i + 1)),
    mine: meIdx >= 0 ? row(all[meIdx], meIdx + 1) : null,
  });
};

A_.export = needUser(async ({ user }) => {
  const st = await store('sales');
  const sales = (await Promise.all((user.saleIds || []).map(id => st.get('p/' + id, { type: 'json' })))).filter(Boolean);
  const { auth, ebay, ...rest } = user;
  return json({ account: { ...rest, ebay: ebay ? { connected: !!ebay.refresh, postcode: ebay.postcode } : null, signIn: { password: !!auth.pw, email: !!auth.ek, google: !!auth.google } }, sales: sales.map(({ uid, hash, ikey, ...s }) => s) });
});

A_.delete = needUser(async ({ body, user }) => {
  if (body.confirm !== 'DELETE') return bad('Type DELETE to confirm.');
  const st = await store('sales'), proofs = await store('proofs');
  for (const id of user.saleIds || []) {
    const s = await st.get('p/' + id, { type: 'json' });
    if (s) { await proofs.delete(id); await st.delete('p/' + id); await st.delete('h/' + s.hash); await st.delete(`d/${user.id}:${s.ikey}:${s.price}:${s.date}`); }
  }
  await dropIndex('n', nickKey(user.nick));
  if (user.auth.ek) await dropIndex('e', user.auth.ek);
  if (user.auth.google) await dropIndex('g', user.auth.google);
  if (user.gold?.sub) await dropIndex('s', user.gold.sub);
  await (await users()).delete('u/' + user.id);
  await boardSet(user.id, null);
  return json({ deleted: true });
});

// ---- Sofa Gold via Stripe (off until STRIPE_SECRET_KEY and STRIPE_GOLD_PRICE_ID are set) ----
export async function stripe(path, form, headers = {}) {
  const r = await fetch('https://api.stripe.com/v1/' + path, {
    method: form ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + env('STRIPE_SECRET_KEY'), 'content-type': 'application/x-www-form-urlencoded', ...headers },
    body: form ? new URLSearchParams(form) : undefined,
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d?.error?.message || 'stripe ' + r.status);
  return d;
}
// profile picture: a small square JPEG, only shown to its owner (never on the leaderboard)
A_.avatar = needUser(async ({ body, user }) => {
  if (body.remove) delete user.avatar;
  else {
    const b64 = String(body.image || '');
    if (!/^[A-Za-z0-9+/]+=*$/.test(b64) || !decodeImage(b64, 'image/jpeg', 80_000)) return bad('Send a JPEG photo under 80 KB.');
    user.avatar = b64;
  }
  await saveUser(user);
  return json({ me: await profile(user) });
});
// one free Gold day, once per Google account (the Google id is indexed so a new nickname can't get another one)
A_.trial = needUser(async ({ user }) => {
  if (G.isGold(user)) return bad('You already have Sofa Gold.');
  const gid = user.auth.google;
  if (!gid) return bad('Sign in with Google first. The free Gold day is one per Google account.');
  if (user.trialUsed || await index('t', gid)) return bad('This Google account already had its free Gold day.');
  const lim = await store('limits'), tk = 'trials:' + G.today(), n = +((await lim.get(tk)) || 0);
  if (n >= Number(env('TRIALS_PER_DAY') || 20) || (await aiSpent()) >= budget() * 0.8) return bad('Today’s free Gold days are all taken. Try again tomorrow, or go Gold.', 429);
  await lim.set(tk, String(n + 1));
  user.gold = { until: Date.now() + 864e5, trial: true }; user.trialUsed = true; user.month = { id: G.today().slice(0, 7), ai: 0 };
  await setIndex('t', gid, user.id); M.log(user, 'gold', 'Started a free Sofa Gold day'); await saveUser(user);
  return json({ me: await profile(user) });
});
A_.checkout = needUser(async ({ user, origin }) => {
  if (!env('STRIPE_SECRET_KEY') || !env('STRIPE_GOLD_PRICE_ID')) return bad('Sofa Gold is coming soon.', 503);
  const s = await stripe('checkout/sessions', {
    mode: 'subscription', 'line_items[0][price]': env('STRIPE_GOLD_PRICE_ID'), 'line_items[0][quantity]': '1',
    client_reference_id: user.id, 'subscription_data[metadata][uid]': user.id,
    success_url: origin + '/?gold=thanks', cancel_url: origin + '/?gold=cancel',
  });
  return json({ url: s.url });
});
A_.portal = needUser(async ({ user, origin }) => {
  if (!user.gold?.customer) return bad('No Sofa Gold plan on this account.');
  const s = await stripe('billing_portal/sessions', { customer: user.gold.customer, return_url: origin + '/' });
  return json({ url: s.url });
});

export default async (req, context) => {
  if (req.method !== 'POST') return bad('POST only', 405);
  if (Number(req.headers.get('content-length') || 0) > 6_000_000) return bad('Too big', 413);
  let body; try { body = await req.json(); } catch { return bad('Bad request'); }
  const fn = A_[body?.action]; if (!fn) return bad('Unknown action');
  const ip = context?.ip || req.headers.get('x-nf-client-connection-ip') || 'local';
  const uid = await A.readSession(body.token);
  const user = uid ? await getUser(uid) : null;
  if (user && !user.auth) user.auth = { pw: null, ek: null, google: null };
  try { return await fn({ body, user, ip, origin: new URL(req.url).origin }); }
  catch (e) { console.error(body.action, e); return bad('Something went wrong. Try again.', 500); }
};

export const config = { path: '/api/app' };
