// eBay: connect a seller's account (OAuth) and post a fixed-price listing for them.
// Off until EBAY_CLIENT_ID, EBAY_CLIENT_SECRET and EBAY_RUNAME are set. EBAY_ENV=sandbox uses eBay's test site.
// shortcut: posts to eBay Ireland in euro only; add a marketplace + currency per user to sell on ebay.co.uk etc.
const env = k => process.env[k] || '';
let http = (...a) => fetch(...a);
export const setFetch = f => { http = f; };

export const ebayOn = () => !!(env('EBAY_CLIENT_ID') && env('EBAY_CLIENT_SECRET') && env('EBAY_RUNAME'));
const sandbox = () => env('EBAY_ENV') === 'sandbox';
const host = sub => `https://${sub}.${sandbox() ? 'sandbox.' : ''}ebay.com`;
const MARKET = 'EBAY_IE', CURRENCY = 'EUR', COUNTRY = 'IE', LANG = 'en-IE';
const SCOPES = ['https://api.ebay.com/oauth/api_scope', 'https://api.ebay.com/oauth/api_scope/sell.inventory', 'https://api.ebay.com/oauth/api_scope/sell.account'].join(' ');
export const itemUrl = id => `https://www.${sandbox() ? 'sandbox.' : ''}ebay.ie/itm/${id}`;
export const POLICIES_URL = 'https://www.bizpolicy.ebay.ie/businesspolicy/manage';

export const authUrl = state => `${host('auth')}/oauth2/authorize?` + new URLSearchParams({ client_id: env('EBAY_CLIENT_ID'), redirect_uri: env('EBAY_RUNAME'), response_type: 'code', scope: SCOPES, state });

export class EbayError extends Error { constructor(msg, user) { super(msg); this.user = user; } }

async function call(method, url, token, body, headers = {}) {
  const r = await http(url, { method, headers: { authorization: 'Bearer ' + token, accept: 'application/json', ...(body && !(body instanceof FormData) ? { 'content-type': 'application/json', 'content-language': LANG } : {}), ...headers },
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined });
  const text = await r.text(); let d = {}; try { d = text ? JSON.parse(text) : {}; } catch {}
  if (!r.ok) { const e = d.errors?.[0]; throw new EbayError(`eBay ${r.status} ${method} ${url.split('?')[0]}: ${e?.longMessage || e?.message || text.slice(0, 200)}`, e?.message); }
  return { d, r };
}
async function token(form) {
  const r = await http(`${host('api')}/identity/v1/oauth2/token`, { method: 'POST', body: new URLSearchParams(form),
    headers: { 'content-type': 'application/x-www-form-urlencoded', authorization: 'Basic ' + Buffer.from(env('EBAY_CLIENT_ID') + ':' + env('EBAY_CLIENT_SECRET')).toString('base64') } });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new EbayError('eBay token ' + r.status + ': ' + (d.error_description || d.error || ''), 'Your eBay connection has expired. Connect eBay again.');
  return d;
}
// code from the consent page -> long-lived refresh token (about 18 months)
export async function exchangeCode(code) {
  const d = await token({ grant_type: 'authorization_code', code, redirect_uri: env('EBAY_RUNAME') });
  return { refresh: d.refresh_token, until: Date.now() + (d.refresh_token_expires_in || 0) * 1000 };
}
const userToken = async refresh => (await token({ grant_type: 'refresh_token', refresh_token: refresh, scope: SCOPES })).access_token;

const CONDITION = { new: 'NEW', 'like new': 'USED_EXCELLENT', good: 'USED_EXCELLENT', fair: 'USED_EXCELLENT', 'for parts': 'FOR_PARTS_OR_NOT_WORKING' };

async function policies(t) {
  const api = `${host('api')}/sell/account/v1`;
  await call('POST', `${api}/program/opt_in`, t, { programType: 'SELLING_POLICY_MANAGEMENT' }).catch(() => {});   // already in = error, fine
  const get = async kind => (await call('GET', `${api}/${kind}_policy?marketplace_id=${MARKET}`, t)).d[`${kind}Policies`]?.[0]?.[`${kind}PolicyId`];
  const [f, p, r] = [await get('fulfillment'), await get('payment'), await get('return')];
  if (!f || !p || !r) throw new EbayError('missing business policies', 'On eBay, set up your postage, payment and returns options once, then try again.');
  return { fulfillmentPolicyId: f, paymentPolicyId: p, returnPolicyId: r };
}
async function location(t, postcode) {
  const key = 'sofa-' + postcode.replace(/[^a-z0-9]/gi, '').toLowerCase();
  await call('POST', `${host('api')}/sell/inventory/v1/location/${key}`, t, { location: { address: { postalCode: postcode, country: COUNTRY } }, locationTypes: ['WAREHOUSE'], name: 'Sofa Money' })
    .catch(e => { if (!/409|already exists/i.test(e.message)) throw e; });
  return key;
}
async function category(t, q) {
  const tax = `${host('api')}/commerce/taxonomy/v1`;
  const tree = (await call('GET', `${tax}/get_default_category_tree_id?marketplace_id=${MARKET}`, t)).d.categoryTreeId;
  const id = (await call('GET', `${tax}/category_tree/${tree}/get_category_suggestions?q=${encodeURIComponent(q.slice(0, 100))}`, t)).d.categorySuggestions?.[0]?.category?.categoryId;
  if (!id) throw new EbayError('no category for ' + q, 'eBay could not find a category for this. Add the brand or type to the title and try again.');
  const req = (await call('GET', `${tax}/category_tree/${tree}/get_item_aspects_for_category?category_id=${id}`, t)).d.aspects?.filter(a => a.aspectConstraint?.aspectRequired).map(a => a.localizedAspectName) || [];
  return { id, req };
}
async function photo(t, buf) {
  const f = new FormData(); f.append('image', new Blob([buf], { type: 'image/jpeg' }), 'photo.jpg');
  const { r } = await call('POST', `${host('apim')}/commerce/media/v1_beta/image/create_image_from_file`, t, f);
  return (await call('GET', r.headers.get('location'), t)).d.imageUrl;
}

// listing: {sku, title, description, condition, details: {Brand: 'Sony'}, price, photos: [Buffer], postcode}
export async function postListing(refresh, l) {
  const t = await userToken(refresh);
  const [pol, loc, cat] = [await policies(t), await location(t, l.postcode), await category(t, l.title)];
  const imageUrls = []; for (const b of l.photos) imageUrls.push(await photo(t, b));
  const aspects = Object.fromEntries(Object.entries(l.details || {}).map(([k, v]) => [k, [String(v)]]));
  for (const k of cat.req) if (!aspects[k]) aspects[k] = [k === 'Brand' ? 'Unbranded' : 'Does not apply'];
  const inv = `${host('api')}/sell/inventory/v1`;
  await call('PUT', `${inv}/inventory_item/${l.sku}`, t, { availability: { shipToLocationAvailability: { quantity: 1 } }, condition: CONDITION[l.condition] || 'USED_EXCELLENT',
    conditionDescription: l.condition === 'new' ? undefined : `Condition: ${l.condition}.`, product: { title: l.title.slice(0, 80), description: l.description, aspects, imageUrls } });
  const offer = { sku: l.sku, marketplaceId: MARKET, format: 'FIXED_PRICE', availableQuantity: 1, categoryId: cat.id, listingDescription: l.description, listingPolicies: pol,
    pricingSummary: { price: { value: l.price.toFixed(2), currency: CURRENCY } }, merchantLocationKey: loc };
  let offerId;
  try { offerId = (await call('POST', `${inv}/offer`, t, offer)).d.offerId; }
  catch (e) {   // posting again: the offer for this item already exists, so update it
    offerId = (await call('GET', `${inv}/offer?sku=${l.sku}&marketplace_id=${MARKET}`, t)).d.offers?.[0]?.offerId; if (!offerId) throw e;
    await call('PUT', `${inv}/offer/${offerId}`, t, offer);
  }
  const listingId = (await call('POST', `${inv}/offer/${offerId}/publish`, t)).d.listingId;
  return { listingId, url: itemUrl(listingId) };
}
