// Local test server: serves public/ and runs the real API functions with in-memory storage and a fake Claude.
// node test/server.mjs [port]   (set SEED=1 to add sample players for screenshots)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scryptSync } from 'node:crypto';
import { useMemory } from '../lib/store.mjs';
import { setClaude } from '../lib/scan.mjs';
import { fakeReply } from './mock.mjs';

useMemory(); globalThis.__sofaTest = true;
setClaude(async p => { await new Promise(r => setTimeout(r, Number(process.env.FAKE_DELAY ?? 1800))); return fakeReply(globalThis.__mockKind || process.env.MOCK_KIND || 'ok', p); });
const hash = (code, salt) => ({ salt, hash: scryptSync(code.toUpperCase().replace(/[^A-Z0-9]/g, ''), salt, 32).toString('hex') });
// test-only team members (not the real ones)
process.env.BACKEND_SECRET ||= 'local-test-secret';
process.env.BACKEND_USERS ||= JSON.stringify([{ name: 'Boss', level: 'ADMIN', ...hash('BOSS1', 's1') }, { name: 'Crewy', level: 'CREW', ...hash('CREW1', 's2') }, { name: 'Ideasy', level: 'IDEAS', ...hash('IDEA1', 's3') }]);

const api = (await import('../netlify/functions/api.mjs')).default;
const team = (await import('../netlify/functions/team.mjs')).default;
const stripe = (await import('../netlify/functions/stripe.mjs')).default;
const ROUTES = { '/api/app': api, '/api/team': team, '/api/stripe-webhook': stripe };
const PUB = fileURLToPath(new URL('../public/', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };

export function start(port = 0) {
  const srv = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const fn = ROUTES[url.pathname];
    if (fn) {
      const chunks = []; for await (const c of req) chunks.push(c);
      const r = await fn(new Request(url, { method: req.method, headers: req.headers, body: req.method === 'POST' ? Buffer.concat(chunks) : undefined }), { ip: '127.0.0.1' });
      res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer())); return;
    }
    let p = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
    if (p.endsWith('/')) p += 'index.html';
    try { const b = await readFile(join(PUB, p)); res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); res.end(b); }
    catch { res.writeHead(404); res.end('Not found'); }
  });
  return new Promise(ok => srv.listen(port, () => ok(srv)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const srv = await start(Number(process.argv[2]) || 8788);
  if (process.env.SEED) await (await import('./seed.mjs')).seed();
  console.log('Sofa Money local: http://localhost:' + srv.address().port);
}
