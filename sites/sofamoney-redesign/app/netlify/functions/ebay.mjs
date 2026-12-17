// eBay sends the seller back here after they agree to connect. Set this URL as the "accept" and "decline" URL of the eBay RuName.
import { ebayCallback } from './api.mjs';

export default async req => {
  const q = new URL(req.url).searchParams;
  let ok = false;
  try { ok = await ebayCallback(q.get('code'), q.get('state')); } catch (e) { console.error('ebay connect failed', e?.message); }
  return new Response(null, { status: 302, headers: { location: '/?ebay=' + (ok ? 'connected' : 'failed'), 'cache-control': 'no-store' } });
};

export const config = { path: '/api/ebay-callback' };
