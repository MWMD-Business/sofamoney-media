// node:crypto for the practice copy. Passwords never leave the phone here, so a plain salted hash stands in for scrypt.
import { sha256 } from '@noble/hashes/sha256';
import { hmac } from '@noble/hashes/hmac';
import { Buffer } from 'buffer';
const bytes = d => (typeof d === 'string' ? new TextEncoder().encode(d) : new Uint8Array(d));
const hasher = f => { const parts = []; return { update(d) { parts.push(bytes(d)); return this; }, digest(enc) { const out = Buffer.from(f(Buffer.concat(parts.map(p => Buffer.from(p))))); return enc ? out.toString(enc) : out; } }; };
const enc = (u, e) => e === 'hex' ? [...u].map(x => x.toString(16).padStart(2, '0')).join('') : e === 'base64url' ? btoa(String.fromCharCode(...u)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : String.fromCharCode(...u);
const withStr = a => { a.toString = e => enc(a, e); return a; };
export const randomBytes = n => withStr(crypto.getRandomValues(new Uint8Array(n)));
export const randomInt = (a, b) => a + Math.floor(Math.random() * (b - a));
export const createHash = () => hasher(sha256);
export const createHmac = (_, key) => hasher(d => hmac(sha256, bytes(key), d));
export const scryptSync = (pw, salt, len) => withStr(sha256(bytes(String(pw) + '\u0000' + String(salt))).slice(0, len));
export const timingSafeEqual = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
export default { randomBytes, randomInt, createHash, createHmac, scryptSync, timingSafeEqual };
