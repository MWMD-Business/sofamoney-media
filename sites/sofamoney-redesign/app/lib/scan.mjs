// AI scan: Claude looks at the photo, names the item, then searches the web for real sold / resale prices.
// We only show a price if it is backed by web pages the search actually returned. Otherwise we say we are not sure.
// Room scan: one photo of a room, up to 8 sellable things with rough ranges from the photo alone (no web search), clearly labelled as rough.
import { ITEM_CATS, COUNTRIES, range } from './money.mjs';
export const MODEL = 'claude-sonnet-5-5';   // the one place the model is set

let call = null, onSpend = null;   // tests swap in a fake with setClaude(); the server counts spend with setSpend()
export const setClaude = fn => { call = fn; };
export const setSpend = fn => { onSpend = fn; };
// what one reply cost in US dollars (Sonnet 5.5: $2 in, $10 out, cache write $2.50, cache read $0.20 per million; web search $10 per 1,000)
export function costOf(usage = {}) {
  return (usage.input_tokens || 0) * 2e-6 + (usage.output_tokens || 0) * 10e-6 + (usage.cache_creation_input_tokens || 0) * 2.5e-6
    + (usage.cache_read_input_tokens || 0) * 0.2e-6 + (usage.server_tool_use?.web_search_requests || 0) * 0.01;
}
async function claude(params) {
  let res;
  if (call) res = await call(params);
  else {
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    // key comes from ANTHROPIC_API_KEY; keep under Netlify's 60 s function limit
    const client = new Anthropic({ timeout: 50_000, maxRetries: 0 });
    res = await client.beta.messages.create(params);
  }
  if (onSpend && res?.usage) await onSpend(costOf(res.usage));
  return res;
}

const SYSTEM = `You value second-hand items for Sofa Money, an app that helps people sell stuff from their home.
Steps:
1. Look at the photo (and the user's note). Identify the item: type, maker/brand, model, era or age, and visible condition (scratches, wear, missing parts).
2. If you cannot tell what it is well enough to price it (blurry, several items, too generic), stop and ask for one more photo or detail.
3. Otherwise use web search to find what this item (or the closest match) has really SOLD or is listed for second-hand right now. Prefer sold listings and second-hand marketplaces in the user's country, given in the message (eBay sold listings, Vinted, Facebook Marketplace, CeX, Back Market and local sites). Give every price in the user's currency, given in the message.
4. Never invent a price. Every price must come from pages you found. If the search finds nothing useful, say so.
5. Write a short, honest selling listing (title max 70 characters, description 2-4 short sentences, plain English, no emojis, mention condition honestly). Suggested price = the typical price.
Reply with ONLY one JSON object, no other text:
{"status":"ok"|"unsure","question":"what you need if unsure, else empty","item":{"type":"","maker":"","model":"","era":"","condition":"","cat":"one of: ${ITEM_CATS.join(', ')}"},"price":{"low":0,"typical":0,"high":0},"confidence":"low"|"medium"|"high","why":"one or two sentences on how you got the range","sources":[{"title":"","url":""}],"listing":{"title":"","description":"","price":0}}`;

// the reply is one JSON object, maybe after a few words; try each '{' until one parses
function parseJson(text) {
  const b = text.lastIndexOf('}');
  for (let a = text.indexOf('{'); a >= 0 && a < b; a = text.indexOf('{', a + 1)) {
    try { return JSON.parse(text.slice(a, b + 1)); } catch {}
  }
  return null;
}
// every URL a server tool really returned (search results, fetched pages, filtered results printed by code).
// shortcut: URLs printed by the search's own filtering code are trusted too; tighten if fake links ever show up.
function collectUrls(node, found) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) return node.forEach(n => collectUrls(n, found));
  if (typeof node.url === 'string' && /^https?:\/\//.test(node.url)) found.set(node.url, node.title || node.url);
  for (const v of Object.values(node)) {
    if (typeof v === 'string') (v.match(/https?:\/\/[^\s"'<>)\]]+/g) || []).forEach(u => found.has(u) || found.set(u, u));
    else collectUrls(v, found);
  }
}
const unsure = q => ({ status: 'unsure', question: q });
// one line telling the AI where the user lives and which currency to use
const market = c => { const [where, cur] = COUNTRIES[c] || COUNTRIES.IE; return `\nThe user lives in ${where}. Give every price in ${cur}.`; };
const num = v => (Number.isFinite(+v) && +v > 0 ? Math.round(+v) : 0);
const str = (v, n) => String(v ?? '').slice(0, n);

export async function runScan({ image, mediaType, note, country }, debug) {
  const messages = [{ role: 'user', content: [
    { type: 'image', source: { type: 'base64', media_type: mediaType, data: image } },
    { type: 'text', text: 'What is this and what could it sell for second-hand?' + (note ? `\nOwner's note: ${str(note, 300)}` : '') + market(country) },
  ] }];
  const params = {
    model: MODEL, max_tokens: 16000, system: SYSTEM, messages,
    output_config: { effort: 'medium' },
    tools: [{ type: 'web_search_20260318', name: 'web_search', max_uses: 5 }],
    betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',   // if the model declines, the API retries on a fallback model
  };
  let res, container, found = new Map(), text = '';
  for (let i = 0; i < 4; i++) {
    res = await claude(container ? { ...params, container } : params);
    if (res.container?.id) container = res.container.id;
    for (const b of res.content || []) {
      if (b.type === 'text') { text += b.text; (b.citations || []).forEach(c => c.url && found.set(c.url, c.title || c.url)); }
      else if (b.type.endsWith('_tool_result')) collectUrls(b.content, found);
    }
    if (res.stop_reason !== 'pause_turn') break;
    messages.push({ role: 'assistant', content: res.content });
    text = '';
  }
  if (debug) debug({ stop: res.stop_reason, model: res.model, usage: res.usage, found: [...found.keys()], text });
  if (res.stop_reason === 'refusal') return unsure('We could not value this photo. Try a clear photo of just the item.');
  const out = parseJson(text);
  if (!out) return unsure('We could not read that one. Try again with one item, in good light.');
  if (out.status !== 'ok') return unsure(str(out.question, 300) || 'Can you add another photo, or the brand and model?');

  const p = { low: num(out.price?.low), typical: num(out.price?.typical), high: num(out.price?.high) };
  // keep only sources the web search really returned; no real source, no price
  const sources = (Array.isArray(out.sources) ? out.sources : []).filter(s => found.has(s?.url)).slice(0, 6).map(s => ({ title: str(s.title || found.get(s.url), 120), url: s.url }));
  if (!p.low || !p.typical || !p.high || !(p.low <= p.typical && p.typical <= p.high) || !sources.length)
    return unsure('We could not find enough real sold prices for this. Add the brand and model, or a photo of the label.');
  const it = out.item || {};
  return {
    status: 'ok',
    item: { type: str(it.type, 80), maker: str(it.maker, 80), model: str(it.model, 80), era: str(it.era, 60), condition: str(it.condition, 200), cat: ITEM_CATS.includes(it.cat) ? it.cat : 'Other' },
    price: p, confidence: conf(out.confidence), why: str(out.why, 400), sources,
    listing: { title: str(out.listing?.title, 80), description: str(out.listing?.description, 800), price: p.typical },
  };
}
const conf = c => (['low', 'medium', 'high'].includes(c) ? c : 'low');
// one call, no tools: a refusal or an unreadable reply comes back as null
async function ask(system, content, effort) {
  const res = await claude({ model: MODEL, max_tokens: 16000, system, messages: [{ role: 'user', content }], output_config: { effort },
    betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' });
  if (res.stop_reason === 'refusal') return null;
  return parseJson((res.content || []).filter(b => b.type === 'text').map(b => b.text).join(''));
}

const ROOM = `You spot things worth selling in a photo of a room, for Sofa Money, an app that helps people sell stuff from their home.
List up to 8 separate things in the photo that someone could realistically sell second-hand: electronics, furniture, decor, instruments, collectibles and so on.
Skip things that are part of the building (walls, radiators, fitted kitchens), rubbish, people, pets, and anything worth under about 5 euro (or the same in the user's currency).
For each thing: a short specific name: the exact brand and model when you can clearly see or recognise it (e.g. "Fender Stratocaster", "PS5 Slim"), otherwise a plain description, a category, a rough second-hand value in the user's currency (low, typical, high) based on what similar used items usually sell for in the user's country, your confidence, and where its centre is in the photo as x (0 = left edge, 1 = right edge) and y (0 = top, 1 = bottom).
These are rough estimates from the photo only. Be honest and a little cautious with values.
Categories: ${ITEM_CATS.join(', ')}.
Reply with ONLY one JSON object, no other text:
{"items":[{"name":"","cat":"","low":0,"typical":0,"high":0,"confidence":"low"|"medium"|"high","x":0.5,"y":0.5}]}`;

export async function runRoomScan({ image, mediaType, country }) {
  const out = await ask(ROOM, [
    { type: 'image', source: { type: 'base64', media_type: mediaType, data: image } },
    { type: 'text', text: 'What in this room could I sell, and roughly for how much?' + market(country) },
  ], 'medium');
  if (!out || !Array.isArray(out.items)) return null;
  const at = v => Math.min(1, Math.max(0, Number(v) || 0.5));
  return out.items.map(i => ({ i, r: range(i) })).filter(({ i, r }) => r && r.typical >= 1 && str(i.name, 60).length >= 2).slice(0, 8)
    .map(({ i, r }) => ({ name: str(i.name, 60), cat: ITEM_CATS.includes(i.cat) ? i.cat : 'Other', ...r, conf: conf(i.confidence), x: at(i.x), y: at(i.y) }));
}

const SHOTS = `You coach people on the photos to take for a second-hand listing, for Sofa Money, an app that helps people sell stuff from their home.
Given one item, list 3 to 6 photos to take, in the order buyers want to see them. The first is the main photo.
Each photo: a short title (max 40 characters) and one practical tip (max 120 characters) about angle, light, background, or which detail to show (brand label, model or serial number, wear and marks, what is included, the item switched on or working).
Reply with ONLY one JSON object, no other text: {"shots":[{"title":"","tip":""}]}`;

export async function runShots({ name, cat, note }) {
  const out = await ask(SHOTS, [{ type: 'text', text: `Item: ${str(name, 80)}\nCategory: ${str(cat, 40)}\nOwner's notes: ${str(note, 300) || 'none'}` }], 'low');
  const shots = (Array.isArray(out?.shots) ? out.shots : []).map(s => ({ title: str(s?.title, 40), tip: str(s?.tip, 140) })).filter(s => s.title.length > 1).slice(0, 6);
  return shots.length ? shots : null;
}

export const CONDITIONS = ['new', 'like new', 'good', 'fair', 'for parts'];
const SELL = `You turn a seller's photos and notes into a second-hand listing, for Sofa Money sellers. The seller's country and currency are given in the message.
Look at the photos honestly. Use only what you can see or were told. Never invent a brand, model, size or feature; leave out what you cannot tell.
title: max 80 characters, the words buyers search for (brand, model, key spec, condition).
description: 3 to 6 short sentences in plain English, no emojis, no hype: what it is, its condition including any flaws you can see, what is included. Do not mention price, postage or payment.
condition: one of ${CONDITIONS.map(c => `"${c}"`).join(', ')}.
details: up to 8 item specifics buyers filter by, e.g. {"Brand":"Sony","Model":"PS5 Slim","Colour":"White"}, only ones you are sure of.
prices: asking prices in the seller's currency for this item in this condition: quick (sells within days), fair (what it usually goes for), top (for a patient seller). Start from the value range given and adjust for the condition you see.
Reply with ONLY one JSON object, no other text: {"title":"","description":"","condition":"","details":{},"prices":{"quick":0,"fair":0,"top":0}}`;

// photos: [{data: base64 jpeg}]
export async function runSellListing({ name, cat, note, low, typical, high, photos, country }) {
  const out = await ask(SELL, [...photos.slice(0, 4).map(p => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: p.data } })),
    { type: 'text', text: `Item: ${str(name, 80)}\nCategory: ${str(cat, 40)}\nOwner's notes: ${str(note, 300) || 'none'}\nValue range: ${low} to ${high}, typically ${typical}` + market(country) }], 'medium');
  if (!out || str(out.title, 80).length < 2) return null;
  const p = range({ low: out.prices?.quick, typical: out.prices?.fair, high: out.prices?.top }) || { low, typical, high };
  const details = Object.fromEntries(Object.entries(out.details && typeof out.details === 'object' ? out.details : {}).slice(0, 8).map(([k, v]) => [str(k, 40), str(v, 60)]).filter(([k, v]) => k && v));
  return { title: str(out.title, 80), description: str(out.description, 1500), condition: CONDITIONS.includes(out.condition) ? out.condition : 'good', details,
    prices: { quick: Math.max(1, p.low), fair: Math.max(1, p.typical), top: Math.max(1, p.high) } };
}
