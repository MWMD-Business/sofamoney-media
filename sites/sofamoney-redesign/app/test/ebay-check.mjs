// eBay practice-site (sandbox) check: posts one real test listing with the app's own eBay code.
//   EBAY_ENV=sandbox node test/ebay-check.mjs [photo.jpg]
// The sandbox user token is not read here: the cloud network adds it to requests to
// api.sandbox.ebay.com and apim.sandbox.ebay.com, so this script sends a placeholder.
import fs from 'node:fs';
import * as E from '../lib/ebay.mjs';

if (process.env.EBAY_ENV !== 'sandbox') { console.error('Run with EBAY_ENV=sandbox (never the live site).'); process.exit(1); }
E.setFetch((url, o) => String(url).includes('/identity/v1/oauth2/token')   // skip the refresh step: use the placeholder token
  ? Promise.resolve(new Response(JSON.stringify({ access_token: 'placeholder' }), { status: 200 }))
  : fetch(url, o));

const photo = fs.readFileSync(process.argv[2] || new URL('./sample-item.jpg', import.meta.url));
try {
  const r = await E.postListing('placeholder', {
    sku: 'SMTEST' + Date.now(), title: 'Black games console with controller, used', condition: 'good', price: 25, photos: [photo], postcode: 'D01 F5P2',
    description: 'Test listing from Sofa Money on the eBay sandbox. Not a real item.', details: {},
  });
  console.log('Posted:', r.listingId, r.url);
} catch (e) { console.error('Failed:', e.message, e.user ? `\nWhat the user would see: ${e.user}` : ''); process.exit(1); }
