// Node things the server code expects, made to work in a browser
import { Buffer } from 'buffer';
const ts = Buffer.prototype.toString;
Buffer.prototype.toString = function (e, ...r) { return e === 'base64url' ? ts.call(this, 'base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : ts.call(this, e, ...r); };
const fr = Buffer.from;
Buffer.from = function (v, e, ...r) { if (e === 'base64url') { v = String(v).replace(/-/g, '+').replace(/_/g, '/'); e = 'base64'; } return fr.call(this, v, e, ...r); };
const process = { env: { BACKEND_SECRET: 'practice-copy', APP_SECRET: 'practice-copy' } };
export { Buffer, process };
