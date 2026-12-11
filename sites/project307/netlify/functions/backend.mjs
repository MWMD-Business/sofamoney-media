// Project 307 backend login. Codes are never stored: BACKEND_USERS holds [{name, level, salt, hash}] with hash = scrypt(code, salt).
// BACKEND_SECRET signs a 12 h session token. Dashboard data lives here (server side), so it is never public.
import { scryptSync, createHmac, timingSafeEqual } from 'node:crypto';
import { USERS, SECRET } from '../secrets.mjs';   // gitignored; env vars win if set
const KEY = process.env.BACKEND_SECRET || SECRET;

const LEVELS = { ADMIN: 3, CREW: 2, IDEAS: 1 };
const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const b64 = s => Buffer.from(s).toString('base64url');
const sign = p => createHmac('sha256', KEY).update(p).digest('base64url');
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

function login(name, code) {
  const users = process.env.BACKEND_USERS ? JSON.parse(process.env.BACKEND_USERS) : USERS;
  const u = users.find(x => norm(x.name) === norm(name));
  // hash even when the name is wrong, so timing does not reveal member names
  const got = scryptSync(norm(code), u ? u.salt : 'nobody', 32);
  if (!u || !timingSafeEqual(got, Buffer.from(u.hash, 'hex'))) return null;
  const p = b64(JSON.stringify({ n: u.name, l: u.level, exp: Date.now() + 12 * 3600e3 }));
  return { token: p + '.' + sign(p), name: u.name, level: u.level };
}

function verify(token) {
  const [p, s] = String(token || '').split('.');
  if (!p || !s) return null;
  const a = Buffer.from(sign(p)), b = Buffer.from(s);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const d = JSON.parse(Buffer.from(p, 'base64url').toString());
  return d.exp > Date.now() ? d : null;
}

// min = lowest card level that sees the section
const APPS = [
  { id: 'sofamoney', name: 'Sofa Money', what: 'Scan your home, see what it could be worth.', links: [['Website', 'https://sofamoney.netlify.app'], ['Ideas board', 'https://sofamoneyideas.netlify.app']], ig: '@sofamoney.official' },
  { id: 'safekey', name: 'Safe Key', what: 'Smart key tag.', links: [['Website', 'https://safekeytag.netlify.app']], ig: '' },
  { id: 'nextalk', name: 'NexTalk', what: 'Walkie-talkie app.', links: [['Website', 'https://nextalkwalkie.netlify.app'], ['Web app', 'https://nextalk-app.netlify.app']], ig: '' },
  { id: '307', name: 'Project 307', what: 'The crew that owns them all.', links: [['Website', 'https://project307am.netlify.app'], ['Applications', 'https://project307application.netlify.app']], ig: '@project307am' },
];
// shortcut: queue is a snapshot from posting/queue.json on 11 Dec, redeploy to refresh
const QUEUE = ['Are You Broke', 'Perfect Fit', 'Heart', 'Gold Dip', 'Drop', 'Press', 'Coin House', 'Domino', 'Tier List', 'Recipe for €200', 'The Teleport Box', "Don't Regift That"];
const MEMBERS = [['Mohammed Darwish', 'ADMIN'], ['Billy Faulkner', 'CREW'], ['Nathan Fay', 'CREW'], ['Umer Ijaz', 'IDEAS'], ['Lee Lorenzo', 'IDEAS']];

function dashboard(lv) {
  const can = min => LEVELS[lv] >= LEVELS[min];
  const s = [{ title: 'Apps we own', kind: 'apps', items: APPS.map(a => ({ ...a, links: a.links.filter(l => l[0] !== 'Ideas board' || can('IDEAS')) })) }];
  if (can('IDEAS')) s.push({ title: 'Ideas', kind: 'list', items: ['Post marketing and app ideas on the Sofa Money ideas board.', 'Best ideas get built and released by the crew.'] });
  if (can('CREW')) s.push({ title: 'Instagram posting queue (one a day, about 12:10 pm)', kind: 'list', items: QUEUE.map((q, i) => `${i + 1}. ${q}`) });
  if (can('ADMIN')) {
    s.push({ title: 'Crew and card levels', kind: 'list', items: MEMBERS.map(([n, l]) => `${n} — ${l}`) });
    s.push({ title: 'Admin', kind: 'links', items: [['Netlify projects', 'https://app.netlify.com/'], ['GitHub media repo', 'https://github.com/MWMD-Business/sofamoney-media']] });
    s.push({ title: 'Open jobs', kind: 'list', items: ['Sofa Money waitlist form saves nothing yet (fix ready, waiting for your go).'] });
  }
  return s;
}

export default async req => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  if (!KEY) return json({ error: 'Backend not set up' }, 500);
  let body; try { body = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }
  if (body.action === 'login') {
    const r = login(body.name, body.code);
    if (!r) { await new Promise(f => setTimeout(f, 600)); return json({ error: 'ACCESS DENIED' }, 401); }
    return json(r);
  }
  if (body.action === 'data') {
    const d = verify(body.token);
    if (!d) return json({ error: 'Session expired' }, 401);
    return json({ name: d.n, level: d.l, sections: dashboard(d.l) });
  }
  return json({ error: 'Unknown action' }, 400);
};

export const config = { path: '/api/backend' };
