// Team review of sales. Same member names, codes and levels as the Project 307 members login
// (BACKEND_USERS + BACKEND_SECRET env vars). Only here can XP be given. Proof screenshots are only readable here.
import { store } from '../../lib/store.mjs';
import * as G from '../../lib/game.mjs';
import * as A from '../../lib/auth.mjs';
import { getUser, saveUser, json } from './api.mjs';

const bad = (error, status = 400) => json({ error }, status);
const team = () => store('team');
async function log(entry) {
  const rec = { at: new Date().toISOString(), ...entry };
  await (await team()).setJSON(`log/${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, rec);
  console.warn('TEAM', JSON.stringify(rec));
}
const lockKey = name => 'lock/' + A.teamNorm(name);

async function pending() {
  const st = await store('sales');
  const all = (await Promise.all((await st.list({ prefix: 'p/' })).blobs.map(b => st.get(b.key, { type: 'json' })))).filter(Boolean);
  const month = Date.now() - 31 * 864e5;
  return all.filter(s => s.status === 'pending').sort((a, b) => a.at.localeCompare(b.at)).map(s => {
    // possible duplicates: same item name and price from any account in the last month, or the same seller selling the same thing twice
    const twins = all.filter(o => o.id !== s.id && Date.parse(o.at) > month && o.ikey === s.ikey && (o.price === s.price || o.uid === s.uid));
    return { id: s.id, nick: s.nick, item: s.item, price: s.price, where: s.where, date: s.date, at: s.at, suggest: Math.floor(s.price),
      flags: twins.map(o => `${o.nick === s.nick ? 'Same seller' : 'Another seller'} sent "${o.item}" for €${o.price} on ${o.date} (${o.status})`) };
  });
}

export default async (req, context) => {
  if (req.method !== 'POST') return bad('POST only', 405);
  let body; try { body = await req.json(); } catch { return bad('Bad request'); }
  const ip = context?.ip || 'local';

  if (body.action === 'login') {
    if (!await A.hit('teamlogin:' + await A.ipKey(ip), 10, 15 * 60e3)) return bad('Too many tries. Wait 15 minutes.', 429);
    const r = A.teamLogin(body.name, body.code);
    if (!r) { await log({ type: 'failed-login', name: String(body.name || '').slice(0, 40) }); await new Promise(f => setTimeout(f, 400)); return bad('ACCESS DENIED', 401); }
    return json(r);
  }
  const me = A.teamVerify(body.token);
  if (!me) return bad('Session expired', 401);
  const locked = !!(await (await team()).get(lockKey(me.n)));

  if (body.action === 'queue') {
    const out = { name: me.n, level: me.l, locked, queue: await pending() };
    if (me.l === 'ADMIN') {
      const t = await team(), keys = (await t.list({ prefix: 'lock/' })).blobs.map(b => b.key);
      out.locks = (await Promise.all(keys.map(k => t.get(k, { type: 'json' })))).filter(Boolean);
      const logs = (await t.list({ prefix: 'log/' })).blobs.map(b => b.key).sort().reverse().slice(0, 60);
      out.log = (await Promise.all(logs.map(k => t.get(k, { type: 'json' })))).filter(Boolean);
    }
    return json(out);
  }

  if (body.action === 'proof') {
    const got = await (await store('proofs')).getWithMetadata(String(body.id || ''), { type: 'arrayBuffer' });
    if (!got) return bad('No screenshot', 404);
    return new Response(got.data, { headers: { 'content-type': got.metadata?.type || 'image/jpeg', 'cache-control': 'no-store, private' } });
  }

  if (body.action === 'unlock') {
    if (me.l !== 'ADMIN') return bad('Only ADMIN can unlock.', 403);
    await (await team()).delete(lockKey(body.name));
    await log({ type: 'unlock', by: me.n, who: String(body.name).slice(0, 40) });
    return json({ ok: true });
  }

  if (body.action === 'award' || body.action === 'refuse') {
    const st = await store('sales'), sale = await st.get('p/' + body.id, { type: 'json' });
    if (!sale || sale.status !== 'pending') return bad('That sale is already done.', 409);
    if (body.action === 'refuse') {
      sale.status = 'refused'; sale.note = String(body.note || '').slice(0, 200); sale.by = me.n; sale.decided = new Date().toISOString();
      await st.setJSON('p/' + sale.id, sale); await (await store('proofs')).delete(sale.id);
      await log({ type: 'refuse-sale', by: me.n, level: me.l, sale: sale.id, nick: sale.nick, item: sale.item, price: sale.price, note: sale.note });
      return json({ ok: true });
    }
    const xp = Number(body.xp);
    const check = G.checkAward({ level: me.l, xp, price: sale.eur ?? sale.price, locked });   // the XP rule is in euro, whatever currency the sale was in
    if (!check.ok) {
      if (check.lock) await (await team()).setJSON(lockKey(me.n), { name: me.n, level: me.l, at: new Date().toISOString(), sale: sale.id, xp, price: sale.price });
      await log({ type: check.lock ? 'award-refused-locked' : 'award-refused', by: me.n, level: me.l, sale: sale.id, nick: sale.nick, xp, price: sale.price });
      return bad(check.reason, 403);
    }
    const u = await getUser(sale.uid);
    sale.decided = new Date().toISOString(); sale.by = me.n;
    if (!u) { sale.status = 'refused'; sale.note = 'Account deleted'; }
    else { G.applySale(u, xp, sale.price); await saveUser(u); sale.status = 'approved'; sale.xp = xp; }
    await st.setJSON('p/' + sale.id, sale);
    await (await store('proofs')).delete(sale.id);   // proof is not kept once the sale is checked
    await log({ type: 'award', by: me.n, level: me.l, sale: sale.id, nick: sale.nick, item: sale.item, xp, price: sale.price });
    return json({ ok: true });
  }
  return bad('Unknown action');
};

export const config = { path: '/api/team' };
