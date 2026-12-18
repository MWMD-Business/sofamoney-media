// Practice copy: the real Sofa Money server code runs inside the page, with a pretend AI and storage on this phone only.
import { useMemory, memEntries } from '/home/user/sofamoney-media/sites/sofamoney-redesign/app/lib/store.mjs';
import { setClaude } from '/home/user/sofamoney-media/sites/sofamoney-redesign/app/lib/scan.mjs';
import { LIMITS } from '/home/user/sofamoney-media/sites/sofamoney-redesign/app/lib/game.mjs';
import { fakeReply } from '/home/user/sofamoney-media/sites/sofamoney-redesign/app/test/mock.mjs';
import api from '/home/user/sofamoney-media/sites/sofamoney-redesign/app/netlify/functions/api.mjs';
const KEY = 'sm_practice_db';
let saved = []; try { saved = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch {}
useMemory(saved); globalThis.__sofaTest = true;   // turns the pretend AI on
LIMITS.freePerIp = 999;
setClaude(async p => { await new Promise(r => setTimeout(r, 1600)); return fakeReply('demo', p); });
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(memEntries())); } catch {} };
const realFetch = window.fetch.bind(window);
// Practice only: "Go Gold" takes a pretend payment (no money moves) and sets the Gold flag on this phone's account.
const setGold = days => {
  const ents = memEntries(), i = ents.findIndex(([k]) => k.startsWith('users/u/'));
  if (i < 0) return;
  const u = JSON.parse(ents[i][1].data);
  u.gold = { until: days ? Date.now() + days * 864e5 : Date.now(), sub: 'practice', customer: 'practice' };
  if (days) u.everGold = true;
  ents[i] = [ents[i][0], { ...ents[i][1], data: JSON.stringify(u) }];
  useMemory(ents);
};
// Practice only: a pretend pay screen with Apple Pay, Google Pay and card, plus "save my card". Never type a real card here.
const payPretend = () => new Promise(res => {
  let card = null; try { card = JSON.parse(localStorage.getItem('sm_practice_card')); } catch {}
  const d = document.createElement('div');
  d.setAttribute('style', 'position:fixed;inset:0;background:rgba(0,0,0,.5);display:flex;align-items:flex-end;justify-content:center;z-index:99999;font-family:system-ui,sans-serif');
  const b = 'width:100%;padding:14px;border-radius:12px;border:1px solid #cfd8d3;font-size:16px;font-weight:600;margin-top:10px;cursor:pointer;';
  d.innerHTML = `<div style="background:#fff;color:#111;width:100%;max-width:440px;border-radius:20px 20px 0 0;padding:20px">
    <b style="font-size:18px">Sofa Gold</b><div style="color:#555;margin-top:4px">€4.99 a month. Cancel any time.</div>
    <div style="background:#fff7d6;border-radius:10px;padding:8px 10px;margin:12px 0;font-size:13px">Practice only. No real money moves. Don’t type a real card.</div>
    ${card ? `<button data-m="saved" style="${b}background:#0f3d2e;color:#fff">Pay with saved ${card.brand} ending ${card.last4}</button>` : ''}
    <button data-m="Apple Pay" style="${b}background:#000;color:#fff"> Pay</button>
    <button data-m="Google Pay" style="${b}background:#fff;color:#111">G Pay</button>
    <button data-m="card" style="${b}background:#fff;color:#111">Pay with card</button>
    <div data-cardbox style="display:none"><input readonly value="4242 4242 4242 4242 (practice card)" style="width:100%;padding:12px;margin-top:10px;border:1px solid #cfd8d3;border-radius:10px;box-sizing:border-box">
      <label style="display:flex;gap:8px;align-items:center;margin-top:10px;font-size:14px"><input type="checkbox" data-save checked> Save my card for next time</label>
      <button data-m="go" style="${b}background:#0f3d2e;color:#fff">Pay €4.99</button></div>
    <button data-m="x" style="${b}border:0;color:#555">Not now</button></div>`;
  const done = v => { d.remove(); res(v); };
  d.onclick = e => {
    const m = e.target.closest('[data-m]')?.dataset.m; if (!m) return;
    if (m === 'x') return done(null);
    if (m === 'card') { d.querySelector('[data-cardbox]').style.display = 'block'; return; }
    if (m === 'go') return done({ method: 'card', brand: 'Visa', save: d.querySelector('[data-save]').checked });
    done({ method: m, brand: 'Visa', save: false });
  };
  document.body.appendChild(d);
});
const here = () => location.href.split('#')[0].split('?')[0];   // the artifact page lives under a path, not at the site root
// Practice only: a pretend Google account, the same one on this phone every time, so the free day works once per "Google account"
const userEntry = () => { const ents = memEntries(), i = ents.findIndex(([k]) => k.startsWith('users/u/')); return [ents, i]; };
const googleLinked = () => { const [ents, i] = userEntry(); return i >= 0 && !!JSON.parse(ents[i][1].data).auth?.google; };
const linkGoogle = () => {
  const [ents, i] = userEntry(); if (i < 0) return;
  const u = JSON.parse(ents[i][1].data); u.auth = { ...u.auth, google: 'practice-google' };
  ents[i] = [ents[i][0], { ...ents[i][1], data: JSON.stringify(u) }]; useMemory(ents); save();
};
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
window.fetch = async (u, o) => {
  if (!String(u).includes('/api/app')) return realFetch(u, o);
  const body = JSON.parse(o?.body || '{}');
  if (body.action === 'checkout') {
    const pay = await payPretend();
    if (!pay) return json({ url: location.href });
    if (pay.save) localStorage.setItem('sm_practice_card', JSON.stringify({ brand: pay.brand, last4: '4242' }));
    setGold(30); save(); return json({ url: here() + '?gold=thanks' });
  }
  if (body.action === 'trial' && !googleLinked()) {
    if (!confirm('Practice: pretend to sign in with Google for your free Gold day?')) return json({ error: 'No problem. Try it later.' }, 400);
    linkGoogle();
  }
  if (body.action === 'portal') {
    if (!confirm('Practice: pretend to cancel Sofa Gold?')) return json({ url: location.href });
    setGold(0); save(); return json({ url: here() });
  }
  const r = await api(new Request(new URL('/api/app', location.href), o), { ip: 'practice' });
  save();
  if (body.action === 'config') { const d = await r.clone().json(); return json({ ...d, gold: true, goldPrice: '€4.99 a month' }); }
  return r;
};
window.resetPractice = () => { Object.keys(localStorage).filter(k => k.startsWith('sm_')).forEach(k => localStorage.removeItem(k)); location.reload(); };
