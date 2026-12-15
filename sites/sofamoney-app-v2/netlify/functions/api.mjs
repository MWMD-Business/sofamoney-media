// Sofa Money app API. One POST endpoint, {action, token, ...}. Everything that earns XP or costs money is checked here.
import { randomBytes } from 'node:crypto';
import { store } from '../../lib/store.mjs';
import { checkNickname, nickKey, randomNickname } from '../../lib/names.mjs';
import * as G from '../../lib/game.mjs';
import * as A from '../../lib/auth.mjs';
import { runScan } from '../../lib/scan.mjs';
import * as ST from '../../lib/style.mjs';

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
export async function getUser(id) { return id ? (await users()).get('u/' + id, { type: 'json' }) : null; }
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
  const track = G.checkinTrack(u);
  const d = u.day.id === G.today() ? u.day : { scans: 0, done: [] };
  return {
    nick: u.nick, gold: G.isGold(u), everGold: !!u.everGold, style: { ...ST.DEFAULT_STYLE, ...(u.style || {}) }, goldUntil: u.gold?.until || null, saleXp: u.saleXp, missionXp: u.missionXp, xp: G.totalXp(u),
    rank: G.rankOf(G.totalXp(u)), ranks: G.RANKS, sold: u.sold, sales: u.sales, weekXp: u.week.id === wk ? u.week.xp : 0,
    streak: u.streak, checkin: { ...track, xp: [1, 2, 3, 4, 5, 6, 7].map(G.CHECKIN_XP), canStart: verified(u) || G.today(new Date(u.created)) !== G.today() },
    missions: G.MISSIONS.map(m => ({ ...m, done: d.done.includes(m.id) })),
    scansLeft: Math.max(0, (G.isGold(u) ? G.LIMITS.gold : G.LIMITS.free) - d.scans), scanLimit: G.isGold(u) ? G.LIMITS.gold : G.LIMITS.free,
    badges: G.badges(u, crown > 0 && crown <= 3 ? crown : 0),
    login: { password: !!u.auth.pw, email: !!u.auth.ek, google: !!u.auth.google },
    scans: u.scans.map(s => ({ id: s.id, at: s.at, item: s.item, price: s.price, confidence: s.confidence })),
  };
}
const weekTop = b => Object.entries(b).map(([id, r]) => ({ id, ...r, wxp: r.wk === G.isoWeek() ? r.wxp : 0 })).filter(r => r.wxp > 0).sort((a, c) => c.wxp - a.wxp);

// ---- actions ----
const A_ = {};

A_.config = async () => json({
  styles: { themes: ST.THEMES, colors: ST.COLORS, fonts: ST.FONTS },
  google: env('GOOGLE_CLIENT_ID') || null, email: !!env('RESEND_API_KEY'),
  gold: !!(env('STRIPE_SECRET_KEY') && env('STRIPE_GOLD_PRICE_ID')), goldPrice: env('GOLD_PRICE_LABEL') || null, limits: G.LIMITS,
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

A_.scan = needUser(async ({ body, user, ip }) => {
  const img = decodeImage(body.image, body.mediaType, 4_000_000);
  if (!img) return bad('Send a JPEG, PNG or WebP photo under 4 MB.');
  if (!env('ANTHROPIC_API_KEY') && !globalThis.__sofaTest) return bad('Scanning is not switched on yet.', 503);
  const ipk = 'scanip:' + G.today() + ':' + await A.ipKey(ip), lim = await store('limits');
  const ipCount = +((await lim.get(ipk)) || 0);
  const why = G.takeScan(user, ipCount); if (why) return bad(why, 429);
  await saveUser(user);   // count the scan before the (slow, paid) AI call
  if (!G.isGold(user)) await lim.set(ipk, String(ipCount + 1));
  let r;
  try { r = await runScan({ image: body.image, mediaType: body.mediaType, note: body.note }); }
  catch (e) { console.error('scan failed', e?.status || '', e?.message); const u2 = await getUser(user.id); G.refundScan(u2); await saveUser(u2); return bad('The scan did not go through. It was not counted. Try again.', 502); }
  const u = await getUser(user.id);   // re-read: other requests may have changed it
  if (r.status !== 'ok') return json({ result: r, me: await profile(u) });
  const scan = { id: newId(), at: new Date().toISOString(), hash: A.sha256(img), item: r.item, price: r.price, confidence: r.confidence, why: r.why, sources: r.sources, listing: r.listing };
  const xp = G.recordScan(u, scan);
  await saveUser(u);
  return json({ result: { ...r, id: scan.id }, xp, me: await profile(u) });
});

A_.listing = needUser(async ({ body, user }) => {
  const s = user.scans.find(x => x.id === body.scanId);
  if (!s) return bad('That scan is no longer saved. Scan the item again.', 404);
  const xp = s.listed ? 0 : G.completeMission(user, 'list');
  s.listed = true; await saveUser(user);
  return json({ listing: s.listing, scan: s, xp, me: await profile(user) });
});

A_.sale = needUser(async ({ body, user }) => {
  const item = String(body.item || '').trim().slice(0, 80), where = String(body.where || '').trim().slice(0, 60);
  const price = Math.round(Number(body.price) * 100) / 100, date = String(body.date || '');
  if (item.length < 2) return bad('Say what you sold.');
  if (!(price >= 1 && price <= 50000)) return bad('Enter the price it sold for, in euro.');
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
  const sale = { id: newId(), uid: user.id, nick: user.nick, item, price, where, date, at: new Date().toISOString(), status: 'pending', hash, ikey: nickKey(item) };
  await (await store('proofs')).set(sale.id, proof, { metadata: { type: body.proofType } });
  await st.setJSON('p/' + sale.id, sale);
  await st.set('h/' + hash, sale.id);
  await st.set(dupKey, sale.id);
  user.saleIds = [sale.id, ...(user.saleIds || [])].slice(0, 100);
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
  const { auth, ...rest } = user;
  return json({ account: { ...rest, signIn: { password: !!auth.pw, email: !!auth.ek, google: !!auth.google } }, sales: sales.map(({ uid, hash, ikey, ...s }) => s) });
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
async function stripe(path, form) {
  const r = await fetch('https://api.stripe.com/v1/' + path, {
    method: 'POST', headers: { authorization: 'Bearer ' + env('STRIPE_SECRET_KEY'), 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(form),
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d?.error?.message || 'stripe ' + r.status);
  return d;
}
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
