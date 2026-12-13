// Project 307 backend login. Codes are never stored: BACKEND_USERS holds [{name, level, salt, hash}] with hash = scrypt(code, salt).
// BACKEND_SECRET signs a 12 h session token. Dashboard data lives here (server side), so it is never public.
import { scryptSync, createHmac, timingSafeEqual, randomBytes } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { USERS, SECRET } from '../secrets.mjs';   // gitignored; env vars win if set
const KEY = process.env.BACKEND_SECRET || SECRET;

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

import { STATS, QUEUE } from '../data.mjs';   // built by make_backend.py from kit/posting/queue.json + netlify/ig_stats.json
const APPS = [
  { id: 'sofamoney', name: 'Sofa Money', status: 'ALL IN', what: 'Scans the stuff in your home and shows what it could be worth. Coming soon to Google Play.', links: [['Website', 'https://sofamoney.netlify.app'], ['Instagram', 'https://www.instagram.com/sofamoney.official/']] },
  { id: 'safekey', name: 'Safe Key', status: 'PAUSED', what: "Tap the tag on any phone and your family's help page opens. Paused, not gone.", links: [['Website', 'https://safekeytag.netlify.app']] },
  { id: 'nextalk', name: 'NexTalk', status: 'PAUSED', what: 'Walkie-talkie app. Paused, not gone.', links: [['Website', 'https://nextalkwalkie.netlify.app'], ['Web app', 'https://nextalk-app.netlify.app']] },
];
const RULES = ['Handle is @sofamoney.official on Instagram and TikTok.', 'Exactly 5 hashtags per post (Instagram drops the 6th).', 'Turn the AI label on when posting (... > Edit > AI label).',
  'Never write "Made with AI", "Demo" or "Example" anywhere.', 'No Irish references. Say "mom", not "mam".', 'No 307 references on Sofa Money videos.',
  'Euro Eddie appears in every reel.', 'Any real fact needs a source, on screen and in the caption.', 'No comment-bait or share-bait. A real question in the pinned comment is fine.',
  'Instagram posts itself once a day at about 12:10 pm Irish time. TikTok is posted by Mohammed.'];
const BRAND = ['What it is: Sofa Money scans the stuff in your home and shows what it could be worth.', 'Tagline: "Lift the cushion."',
  'Colours: gold #F2C14E, green #1F6B4D, mint #7BE0A6, dark background.', 'Look: realistic 3D, never flat or cartoon. People are faceless. No logos or real brands.',
  'Voice: short, punchy lines. Numbers in words when spoken, digits on screen (€1,240).', 'Website: sofamoney.netlify.app · Instagram/TikTok: @sofamoney.official · Crew: @project307am'];
const MEMBERS = [['Mohammed Darwish', 'ADMIN'], ['Billy Faulkner', 'CREW'], ['Nathan Fay', 'CREW'], ['Umer Ijaz', 'IDEAS'], ['Lee Lorenzo', 'IDEAS']];

// failed logins: a real record in Netlify Blobs (store 'incidents'). The tried code is masked, never stored in full.
const cap = (v, n = 200) => String(v ?? '').slice(0, n);
async function logIncident(req, context, body) {
  const ref = randomBytes(3).toString('hex').toUpperCase();
  const g = context?.geo || {}, dv = body.dev && typeof body.dev === 'object' ? body.dev : {};
  const code = norm(body.code);
  const rec = {
    ref, at: new Date().toISOString(), ip: cap(context?.ip || req.headers.get('x-nf-client-connection-ip'), 64),
    geo: { city: cap(g.city, 80), region: cap(g.subdivision?.name, 80), country: cap(g.country?.name || g.country?.code, 80), lat: g.latitude ?? '', lon: g.longitude ?? '' },
    ua: cap(req.headers.get('user-agent'), 400), lang: cap(req.headers.get('accept-language'), 120),
    name: cap(body.name, 60), code: code ? code.slice(0, 3) + '•'.repeat(Math.max(0, Math.min(code.length, 20) - 3)) + ` (${code.length} chars)` : '(empty)',
    page: cap(dv.page, 80),
    dev: Object.fromEntries(['tz', 'lang', 'langs', 'screen', 'platform', 'mobile', 'touch', 'cores', 'mem', 'ref'].map(k => [k, cap(dv[k], 200)])),
  };
  try { await getStore('incidents').setJSON(`${Date.now()}-${ref}`, rec); } catch (e) { console.error('incident not saved', e); }
  console.warn('BACKEND INCIDENT', JSON.stringify(rec));   // also in the function log
  return ref;
}
async function incidents(n = 50) {
  try {
    const st = getStore('incidents'), { blobs } = await st.list();
    const keys = blobs.map(b => b.key).sort().reverse().slice(0, n);
    return (await Promise.all(keys.map(k => st.get(k, { type: 'json' })))).filter(Boolean);
  } catch (e) { console.error(e); return []; }
}

// each section lists the card levels that see it: Admin sees everything, everyone else only their own role
async function dashboard(lv) {
  const all = ['ADMIN', 'CREW', 'IDEAS'], s = [];
  const add = (who, sec) => { if (who.includes(lv)) s.push(sec); };
  add(all, { title: 'How the apps are doing', kind: 'apps', items: APPS });
  add(all, { title: `Instagram: last ${STATS.reels.length} reels`, kind: 'stats', updated: STATS.updated, items: STATS.reels });
  add(['ADMIN', 'CREW'], { title: 'Posting queue (one a day, about 12:10 pm)', kind: 'queue', items: QUEUE });
  add(['ADMIN', 'CREW'], { title: 'Posting rules', kind: 'list', items: RULES });
  add(['ADMIN', 'CREW'], { title: 'Brand basics', kind: 'list', items: BRAND });
  add(['ADMIN', 'IDEAS'], { title: 'Ideas board', kind: 'links', note: 'Post marketing and app ideas here. The best ones get built and released by the crew.', items: [['Open the Sofa Money ideas board', 'https://sofamoneyideas.netlify.app']] });
  add(all, { title: 'Crew and card levels', kind: 'list', items: MEMBERS.map(([n, l]) => `${n}: ${l}`) });
  add(all, { title: 'Open jobs', kind: 'list', items: ['Pick where the Sofa Money app code lives, then make Google Play and App Store accounts.'] });
  add(['ADMIN'], { title: 'Incidents: failed logins (newest first)', kind: 'incidents', items: await incidents() });
  add(['ADMIN'], { title: 'Admin links', kind: 'links', items: [['Netlify projects', 'https://app.netlify.com/'], ['GitHub media repo', 'https://github.com/MWMD-Business/sofamoney-media']] });
  return s;
}

export default async (req, context) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  if (!KEY) return json({ error: 'Backend not set up' }, 500);
  let body; try { body = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }
  if (body.action === 'login') {
    const r = login(body.name, body.code);
    if (!r) { const ref = await logIncident(req, context, body); await new Promise(f => setTimeout(f, 400)); return json({ error: 'ACCESS DENIED', ref }, 401); }
    return json(r);
  }
  if (body.action === 'data') {
    const d = verify(body.token);
    if (!d) return json({ error: 'Session expired' }, 401);
    return json({ name: d.n, level: d.l, sections: await dashboard(d.l) });
  }
  return json({ error: 'Unknown action' }, 400);
};

export const config = { path: '/api/backend' };
