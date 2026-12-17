// Real-AI accuracy check: runs the app's own scan code on a folder of photos and writes a report.
//   SOFA_TEST_ANTHROPIC_KEY=... node test/ai-check.mjs <photo-folder> <out-folder>
// Files named *room*.jpg go through the room scan, everything else through the single-item scan.
// Costs real money (about 2-6 cents a photo).
import fs from 'node:fs';
import path from 'node:path';

delete process.env.ANTHROPIC_BASE_URL;   // a Claude Code session sets this; the app must talk to the real API
process.env.ANTHROPIC_API_KEY ||= process.env.SOFA_TEST_ANTHROPIC_KEY || '';
if (!process.env.ANTHROPIC_API_KEY) { console.error('No API key: set SOFA_TEST_ANTHROPIC_KEY.'); process.exit(1); }

const S = await import('../lib/scan.mjs');
const { default: Anthropic } = await import('@anthropic-ai/sdk');
const client = new Anthropic({ timeout: 120_000, maxRetries: 1 });
let use = { in: 0, out: 0, search: 0 };
S.setClaude(async params => {
  const r = await client.beta.messages.create(params);
  use.in += r.usage?.input_tokens || 0; use.out += r.usage?.output_tokens || 0; use.search += r.usage?.server_tool_use?.web_search_requests || 0;
  return r;
});

const [dir, out] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const files = fs.readdirSync(dir).filter(f => /\.jpe?g$/i.test(f)).sort();
const rows = [];
for (const f of files) {
  const image = fs.readFileSync(path.join(dir, f)).toString('base64'), room = /room/i.test(f), t0 = Date.now();
  use = { in: 0, out: 0, search: 0 };
  let res, error;
  try { res = room ? await S.runRoomScan({ image, mediaType: 'image/jpeg' }) : await S.runScan({ image, mediaType: 'image/jpeg' }); }
  catch (e) { error = e.message; }
  const usd = use.in * 2e-6 + use.out * 10e-6 + use.search * 0.01;   // Sonnet 5.5 prices + web search
  rows.push({ file: f, room, secs: Math.round((Date.now() - t0) / 1000), usd: +usd.toFixed(4), res, error });
  console.log(f, error ? 'ERROR ' + error : room ? `${res?.length ?? 0} items` : JSON.stringify(res).slice(0, 160), `${rows.at(-1).secs}s $${rows.at(-1).usd}`);
  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(rows, null, 1));
}
const total = rows.reduce((t, r) => t + r.usd, 0);
console.log(`Done: ${rows.length} photos, $${total.toFixed(2)} total, ${rows.filter(r => r.error).length} errors`);
