// Live proof that the AI scan works: runs the REAL scan code (lib/scan.mjs, same as the app) against Claude.
// Costs real money (about 10-20 cents a photo). Needs ANTHROPIC_API_KEY and `npm install` in this folder.
//   node tools/scan-live-test.mjs                 -> the 5 test photos in test/live-photos/
//   node tools/scan-live-test.mjs my-lamp.jpg ... -> your own photos (JPEG, PNG or WebP)
import { readFile, readdir } from 'node:fs/promises';
import { extname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

if (!process.env.ANTHROPIC_API_KEY) { console.log('skipped: no key (set ANTHROPIC_API_KEY to run the live scan test). Nothing was faked.'); process.exit(0); }
try { await import('@anthropic-ai/sdk'); } catch { console.log('Run `npm install` in sites/sofamoney-app first.'); process.exit(1); }
const { runScan, MODEL } = await import('../lib/scan.mjs');

const dir = fileURLToPath(new URL('../test/live-photos/', import.meta.url));
const files = process.argv.slice(2).length ? process.argv.slice(2) : (await readdir(dir)).filter(f => /\.(jpe?g|png|webp)$/i.test(f)).sort().map(f => join(dir, f));
const TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
console.log(`Live scan test: ${files.length} photo(s), model ${MODEL}\n`);

let failed = 0;
for (const f of files) {
  const t0 = Date.now(); let info = {};
  const problems = [];
  let r;
  try { r = await runScan({ image: (await readFile(f)).toString('base64'), mediaType: TYPES[extname(f).toLowerCase()] || 'image/jpeg' }, d => { info = d; }); }
  catch (e) { r = null; problems.push(`API error: ${e.status || ''} ${e.message}`); }
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`— ${basename(f)}  (${secs}s, stop: ${info.stop || '?'}, tokens in/out: ${info.usage?.input_tokens ?? '?'}/${info.usage?.output_tokens ?? '?'}, searches: ${info.usage?.server_tool_use?.web_search_requests ?? '?'})`);
  if (r) {
    if (r.status === 'ok') {
      const p = r.price;
      console.log(`  item:       ${[r.item.maker, r.item.model].filter(Boolean).join(' ') || r.item.type} (${r.item.type})`);
      console.log(`  price:      €${p.low} – €${p.high}, typical €${p.typical}`);
      console.log(`  confidence: ${r.confidence}`);
      r.sources.forEach(s => console.log(`  source:     ${s.url}`));
      console.log(`  listing:    ${r.listing.title}`);
      if (!r.sources.length) problems.push('no sources returned');
      if (!(p.low > 0 && p.low <= p.typical && p.typical <= p.high)) problems.push('price range missing or inverted');
      if (r.confidence === 'high' && !r.sources.length) problems.push('high confidence with no sources');
    } else {
      console.log(`  NOT SURE:   ${r.question}`);
      problems.push('no price and no sources (the app would ask for another photo)');
      if (info.found?.length === 0) console.log('  (the web search returned no pages)');
    }
  }
  if (problems.length) { failed++; console.log('  FAIL: ' + problems.join('; ')); if (process.env.DEBUG) console.log(info.text); }
  else console.log('  PASS');
  console.log();
}
console.log(failed ? `${failed} of ${files.length} failed` : `All ${files.length} passed`);
process.exit(failed ? 1 : 0);
