// Accounts and sign-in. One account can have up to three ways in: username + password, a 6-digit email code, Google.
// We never keep plain passwords, codes or email addresses: passwords and codes are scrypt-hashed, emails are kept
// only as a keyed hash (enough to recognise you next time, not enough to read the address).
import { scryptSync, createHmac, timingSafeEqual, randomBytes, randomInt, createHash } from 'node:crypto';
import { store } from './store.mjs';

const env = k => process.env[k] || '';
const b64 = s => Buffer.from(s).toString('base64url');
const same = (a, b) => a.length === b.length && timingSafeEqual(a, b);

// Session signing key: SESSION_SECRET if set, otherwise a random one made once and kept in Blobs.
let secret = null;
export async function appSecret() {
  if (secret) return secret;
  if (env('SESSION_SECRET')) return (secret = env('SESSION_SECRET'));
  const st = await store('app');
  let s = await st.get('secret');
  if (!s) { s = randomBytes(32).toString('hex'); await st.set('secret', s); }
  return (secret = String(s));
}
const hmac = async p => createHmac('sha256', await appSecret()).update(p).digest('base64url');

export async function makeSession(uid) {
  const p = b64(JSON.stringify({ u: uid, exp: Date.now() + 90 * 864e5 }));
  return p + '.' + await hmac(p);
}
export async function readSession(token) {
  const [p, s] = String(token || '').split('.');
  if (!p || !s || !same(Buffer.from(await hmac(p)), Buffer.from(s))) return null;
  try { const d = JSON.parse(Buffer.from(p, 'base64url').toString()); return d.exp > Date.now() ? d.u : null; } catch { return null; }
}

export const hashPw = (pw, salt = randomBytes(16).toString('hex')) => ({ salt, hash: scryptSync(String(pw), salt, 32).toString('hex') });
export const checkPw = (pw, rec) => same(scryptSync(String(pw), rec?.salt || 'nobody', 32), Buffer.from(rec?.hash || '0'.repeat(64), 'hex')) && !!rec;
export const emailKey = async email => createHmac('sha256', await appSecret()).update(String(email).trim().toLowerCase()).digest('hex');
export const ipKey = async ip => createHmac('sha256', await appSecret()).update('ip:' + ip).digest('hex').slice(0, 32);
export const sha256 = buf => createHash('sha256').update(buf).digest('hex');
export const validEmail = e => /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i.test(String(e).trim());

// Login lockout: 5 wrong passwords lock that username for 15 minutes.
export async function pwLocked(key) {
  const r = await (await store('limits')).get('pw:' + key, { type: 'json' });
  return r && r.until > Date.now() ? 'Too many tries. Wait 15 minutes and try again.' : null;
}
export async function pwResult(key, ok) {
  const st = await store('limits'), k = 'pw:' + key;
  if (ok) return st.delete(k);
  const r = (await st.get(k, { type: 'json' })) || { n: 0, until: 0 };
  r.n++; if (r.n >= 5) { r.n = 0; r.until = Date.now() + 15 * 60e3; }
  await st.setJSON(k, r);
}

// Simple fixed-window counter in Blobs. shortcut: not atomic, two requests at the same instant can both pass; fine at this size.
export async function hit(key, max, windowMs) {
  const st = await store('limits'), k = 'rl:' + key;
  const r = (await st.get(k, { type: 'json' })) || { n: 0, start: Date.now() };
  if (Date.now() - r.start > windowMs) { r.n = 0; r.start = Date.now(); }
  if (r.n >= max) return false;
  r.n++; await st.setJSON(k, r); return true;
}

// Email code: 6 digits, 10 minutes, 5 guesses, stored hashed.
export async function newEmailCode(ek) {
  const code = String(randomInt(0, 1e6)).padStart(6, '0');
  await (await store('limits')).setJSON('code:' + ek, { ...hashPw(code), exp: Date.now() + 10 * 60e3, tries: 0 });
  return code;
}
export async function checkEmailCode(ek, code) {
  const st = await store('limits'), k = 'code:' + ek;
  const r = await st.get(k, { type: 'json' });
  if (!r || r.exp < Date.now()) return 'That code has expired. Ask for a new one.';
  if (r.tries >= 5) { await st.delete(k); return 'Too many wrong codes. Ask for a new one.'; }
  if (!checkPw(String(code).replace(/\D/g, ''), r)) { r.tries++; await st.setJSON(k, r); return 'That code is not right.'; }
  await st.delete(k);
  return null;
}

export async function sendEmailCode(email, code) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + env('RESEND_API_KEY'), 'content-type': 'application/json' },
    body: JSON.stringify({
      from: env('RESEND_FROM') || 'Sofa Money <onboarding@resend.dev>', to: [email], subject: `Your Sofa Money code: ${code}`,
      text: `Your Sofa Money sign-in code is ${code}\n\nIt works for 10 minutes. If you did not ask for it, ignore this email.\n\n@sofamoney.official`,
    }),
  });
  if (!r.ok) throw new Error('email send failed ' + r.status);
}

// Google sign-in: check the ID token with Google and make sure it was made for our app.
export async function verifyGoogle(idToken) {
  const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken));
  if (!r.ok) return null;
  const t = await r.json();
  const okIss = t.iss === 'accounts.google.com' || t.iss === 'https://accounts.google.com';
  if (!okIss || t.aud !== env('GOOGLE_CLIENT_ID') || Number(t.exp) * 1000 < Date.now() || !t.sub) return null;
  return { sub: t.sub, email: t.email_verified === 'true' || t.email_verified === true ? t.email : null };
}

// ---- Team (review) login: same codes, levels and token format as the Project 307 members backend ----
const norm = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const teamKey = () => env('BACKEND_SECRET');
const teamSign = p => createHmac('sha256', teamKey()).update(p).digest('base64url');
export function teamLogin(name, code) {
  if (!teamKey() || !env('BACKEND_USERS')) return null;
  const u = JSON.parse(env('BACKEND_USERS')).find(x => norm(x.name) === norm(name));
  const got = scryptSync(norm(code), u ? u.salt : 'nobody', 32);
  if (!u || !same(got, Buffer.from(u.hash, 'hex'))) return null;
  const p = b64(JSON.stringify({ n: u.name, l: u.level, exp: Date.now() + 12 * 3600e3 }));
  return { token: p + '.' + teamSign(p), name: u.name, level: u.level };
}
export function teamVerify(token) {
  if (!teamKey()) return null;
  const [p, s] = String(token || '').split('.');
  if (!p || !s || !same(Buffer.from(teamSign(p)), Buffer.from(s))) return null;
  try { const d = JSON.parse(Buffer.from(p, 'base64url').toString()); return d.exp > Date.now() ? d : null; } catch { return null; }
}
export const teamNorm = norm;
