// Sofa Money web app. Plain JS, no build step. All rules live on the server; this file only shows things.
'use strict';
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eur = n => '€' + Number(n || 0).toLocaleString('en-IE', { maximumFractionDigits: 0 });
const app = $('#app');
const S = { token: null, me: null, cfg: {}, result: null, boardTab: 'week', timer: null };
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} } };
const native = !!window.Capacitor;   // inside the store app, paid upgrades must go through the store, not the web

async function api(action, data = {}) {
  const r = await fetch('/api/app', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action, token: S.token, ...data }) });
  let d = {}; try { d = await r.json(); } catch {}
  if (r.status === 401 && action !== 'login' && S.token && /sign in/i.test(d.error || '')) signOut();
  if (!r.ok) throw new Error(d.error || 'No connection. Try again.');
  if (d.me) S.me = d.me;
  return d;
}
function toast(t, later) { if (later) return setTimeout(() => toast(t), 350); const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2600); }
function busy(btn, on, label) { if (!btn) return; if (on) { btn.dataset.l = btn.innerHTML; btn.innerHTML = '<span class="spin"></span>' + (label || ''); btn.disabled = true; } else { btn.innerHTML = btn.dataset.l; btn.disabled = false; } }
function signedIn(d) { S.token = d.token; S.me = d.me; store.set('sm_token', d.token); if (d.created) store.set('sm_tour', '1'); go('home'); if (d.created) toast(`Welcome, ${d.me.nick}!`, true); }
function signOut() { S.token = null; S.me = null; store.set('sm_token', null); go('welcome'); }

// ---------- image helpers: shrink and strip location data (canvas drops EXIF) ----------
function shrink(file, max) {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      const data = c.toDataURL('image/jpeg', 0.85);
      ok({ data: data.split(',')[1], url: data, type: 'image/jpeg' });
    };
    img.onerror = () => no(new Error('That file is not a photo we can read.'));
    img.src = url;
  });
}
function pickImage(capture) {
  return new Promise(ok => { const p = $('#pick'); p.value = ''; capture ? p.setAttribute('capture', 'environment') : p.removeAttribute('capture'); p.onchange = () => ok(p.files[0] || null); p.click(); });
}

// ---------- screens ----------
const V = {};
const topBar = () => `<div class="top"><div class="brand"><img src="/icons/icon-192.png" alt="">Sofa Money</div>
  <div class="row"><span class="chip">🔥 ${S.me.streak.count}</span><span class="chip gold ${rankUp() ? 'pulse' : ''}">${esc(S.me.rank.name)}</span></div></div>`;
function rankUp() {   // pulse the rank chip once after a rank-up (Gold reactive badges)
  const was = +(store.get('sm_rank') ?? S.me.rank.index); store.set('sm_rank', S.me.rank.index);
  return S.me.everGold && S.me.style.fx && S.me.rank.index > was;
}

V.welcome = () => {
  app.innerHTML = `<div class="hero"><div class="coins" aria-hidden="true"><i style="left:8%;animation-delay:0s">€</i><i style="left:24%;animation-delay:1.4s">€</i><i style="left:42%;animation-delay:.7s">€</i><i style="left:62%;animation-delay:2.1s">€</i><i style="left:78%;animation-delay:.3s">€</i><i style="left:91%;animation-delay:1.8s">€</i></div><img src="/icons/icon-512.png" alt="Sofa Money"><h1>There’s money in your sofa.</h1>
    <p class="mute">Scan the stuff in your home, see what it could really sell for, then sell it.</p></div>
  <div class="card stack">
    <label class="check"><input type="checkbox" id="adult"><span>I’m 18 or over and I agree to the <a href="/terms.html">Terms</a> and <a href="/privacy.html">Privacy</a>.</span></label>
    ${S.cfg.google ? '<div id="gbtn"></div>' : ''}
    ${S.cfg.email ? `<div class="or">sign in with email</div><div id="em"><label for="email">Email</label><input class="field" id="email" type="email" autocomplete="email" placeholder="you@example.com">
      <button class="btn" id="emgo" style="margin-top:10px">Email me a code</button></div>` : ''}
    <div class="or">${S.cfg.google || S.cfg.email ? 'or ' : ''}use a name and password</div>
    <div class="tabs2" role="tablist"><button role="tab" aria-selected="true" data-m="new">New here</button><button role="tab" aria-selected="false" data-m="old">I have an account</button></div>
    <form id="pw" class="stack" autocomplete="on">
      <div><label for="nick">Nickname (shown on the leaderboard)</label><input class="field" id="nick" autocomplete="username" maxlength="20" placeholder="Captain Couch"></div>
      <div><label for="pass">Password (8+ characters)</label><input class="field" id="pass" type="password" autocomplete="new-password" minlength="8"></div>
      <button class="btn gold" id="pwgo">Start finding money</button>
    </form>
    <p class="err" id="werr"></p>
  </div>
  <p class="foot">@sofamoney.official · <a href="/privacy.html">Privacy</a> · <a href="/terms.html">Terms</a></p>`;
  let mode = 'new';
  app.querySelectorAll('.tabs2 button').forEach(b => b.onclick = () => {
    mode = b.dataset.m; app.querySelectorAll('.tabs2 button').forEach(x => x.setAttribute('aria-selected', x === b));
    $('#pwgo').textContent = mode === 'new' ? 'Start finding money' : 'Sign in'; $('#pass').autocomplete = mode === 'new' ? 'new-password' : 'current-password';
  });
  const err = t => { $('#werr').textContent = t || ''; };
  const adult = () => $('#adult').checked;
  $('#pw').onsubmit = async e => {
    e.preventDefault(); err();
    if (mode === 'new' && !adult()) return err('Tick the box to say you are 18 or over.');
    const btn = $('#pwgo'); busy(btn, true);
    try { signedIn(await api(mode === 'new' ? 'signup' : 'login', { nick: $('#nick').value, password: $('#pass').value, adult: adult() })); }
    catch (x) { err(x.message); busy(btn, false); }
  };
  if (S.cfg.email) $('#emgo').onclick = async () => {
    err(); const email = $('#email').value.trim(), btn = $('#emgo'); busy(btn, true);
    try {
      await api('email-start', { email });
      $('#em').innerHTML = `<p class="mute">We sent a 6-digit code to <b>${esc(email)}</b>. It works for 10 minutes.</p><label for="code">Code</label>
        <input class="field mono" id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6"><button class="btn gold" id="codego" style="margin-top:10px">Sign in</button>`;
      $('#codego').onclick = async () => {
        const b = $('#codego'); busy(b, true); err();
        try { signedIn(await api('email-verify', { email, code: $('#code').value, adult: adult() })); } catch (x) { err(x.message); busy(b, false); }
      };
    } catch (x) { err(x.message); busy(btn, false); }
  };
  if (S.cfg.google) googleButton($('#gbtn'), async cred => {
    err(); try { signedIn(await api('google', { credential: cred, adult: adult() })); } catch (x) { err(x.message); }
  });
};

function googleButton(el, cb) {
  const draw = () => { google.accounts.id.initialize({ client_id: S.cfg.google, callback: r => cb(r.credential) }); google.accounts.id.renderButton(el, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', width: 300 }); };
  if (window.google?.accounts) return draw();
  const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = draw; document.head.appendChild(s);
}

function trackHtml() {
  const c = S.me.checkin;
  return `<div class="track">${c.xp.map((x, i) => {
    const n = i + 1, cls = n <= c.done ? 'done' : (!c.claimed && n === c.done + 1 ? 'next' : '');
    return `<div class="dot ${cls} ${n === 7 ? 'big' : ''}"><i>${n <= c.done ? '✓' : n === 7 ? '🎁' : n}</i>+${x}</div>`;
  }).join('')}</div>`;
}

V.home = () => {
  const m = S.me, c = m.checkin;
  app.innerHTML = `${topBar()}
  <div class="hi">Hey ${esc(m.nick)} 👋<small>${window.homeTip ? homeTip() : 'Ready to find some money?'}</small></div>
  <div class="scanwrap"><button class="scanbtn" id="scan" aria-label="Scan an item"><span>📸</span>Scan<small>an item</small></button>
    <p class="left mute">${m.scansLeft} of ${m.scanLimit} AI scan${m.scanLimit > 1 ? 's' : ''} left today${m.gold ? '' : ' · <a href="#me">Go Gold for 30 a day</a>'}</p>
    <button class="btn ghost small" id="upload">or pick a photo</button></div>
  <div class="card"><div class="row between"><h3>Daily check-in</h3><span class="dim">Day ${Math.min(7, c.done + (c.claimed ? 0 : 1))} of 7</span></div>
    ${trackHtml()}
    ${c.claimed ? '<p class="dim">Checked in today. See you tomorrow.</p>' : c.canStart ? '<button class="btn gold" id="ci">Check in</button>' : '<p class="dim">Check-ins start tomorrow, or link Google or email on the Me tab to start today.</p>'}
  </div>
  ${m.scans.length ? `<div class="card"><h3>Your scans</h3>${m.scans.slice(0, 5).map(s => `<div class="mission" data-scan="${s.id}" role="button" tabindex="0"><div class="ic">🏷️</div><div><b>${esc(itemName(s.item))}</b><span class="dim">${eur(s.price.low)}–${eur(s.price.high)}</span></div><span class="gold mono">${eur(s.price.typical)}</span></div>`).join('')}</div>` : ''}`;
  $('#scan').onclick = () => startScan(true);
  $('#upload').onclick = () => startScan(false);
  if ($('#ci')) $('#ci').onclick = async () => { try { const r = await api('checkin'); toast(r.ok ? `Day ${r.day}: +${r.xp} XP` : r.reason); V.home(); if (r.day === 7 && S.me.everGold && S.me.style.fx) $('.dot.big')?.classList.add('sparkle'); } catch (x) { toast(x.message); } };
  app.querySelectorAll('[data-scan]').forEach(el => el.onclick = () => openListing(el.dataset.scan));
};
const itemName = it => [it.maker, it.model].filter(Boolean).join(' ') || it.type || 'Item';

async function startScan(capture) {
  const f = await pickImage(capture); if (!f) return;
  $('#toast').classList.remove('on');
  let img; try { img = await shrink(f, 1280); } catch (x) { return toast(x.message); }
  app.innerHTML = `${topBar()}<div class="photo corners"><img src="${img.url}" alt="Your photo"><div class="sweep"></div></div>
    <div class="card" style="margin-top:14px"><h2>Looking it up…</h2><p class="mute">Spotting the item, then checking what the same thing really sold for online. This can take up to a minute.</p></div>`;
  try { const r = await api('scan', { image: img.data, mediaType: img.type, note: S.note || '' }); S.note = ''; showResult(r.result, img.url, r.xp); }
  catch (x) { app.innerHTML = `${topBar()}<div class="card"><h2>That did not work</h2><p class="mute">${esc(x.message)}</p><button class="btn gold" onclick="go('home')">Back</button></div>`; }
}

function showResult(r, url, xp) {
  if (r.status !== 'ok') {
    app.innerHTML = `${topBar()}<div class="photo"><img src="${url}" alt="Your photo"></div><div class="card" style="margin-top:14px">
      <span class="chip red">Not sure yet</span><h2 style="margin-top:10px">We won’t guess a price.</h2><p>${esc(r.question)}</p>
      <label for="note">Add a detail (brand, model, size)</label><input class="field" id="note" maxlength="200" placeholder="e.g. Sony, PS4 Slim, 500 GB">
      <button class="btn gold" id="again" style="margin-top:10px">Take another photo</button></div>`;
    $('#again').onclick = () => { S.note = $('#note').value; startScan(true); };
    return;
  }
  S.result = r;
  const conf = { high: ['mint', 'High confidence'], medium: ['gold', 'Medium confidence'], low: ['red', 'Low confidence'] }[r.confidence];
  app.innerHTML = `${topBar()}<div class="photo corners"><img src="${url}" alt="Your photo"></div>
  <div class="card" style="margin-top:14px">
    <div class="row between wrap"><span class="chip ${conf[0]}">${conf[1]}</span>${xp ? `<span class="chip gold">+${xp} XP</span>` : ''}</div>
    <h2 style="margin-top:12px">${esc(itemName(r.item))}</h2>
    <p class="dim">${esc([r.item.type, r.item.era].filter(Boolean).join(' · '))}</p>
    <p class="mute" style="margin-top:6px">Could sell for</p><div class="price">${eur(r.price.typical)}</div>
    <div class="range"><div><b>${eur(r.price.low)}</b><small>low</small></div><div class="mid"><b>${eur(r.price.typical)}</b><small>typical</small></div><div><b>${eur(r.price.high)}</b><small>high</small></div></div>
    ${r.item.condition ? `<p><b>Condition:</b> ${esc(r.item.condition)}</p>` : ''}<p class="mute">${esc(r.why)}</p>
    <h3 style="margin-top:12px">Where the prices came from</h3><ul class="src">${r.sources.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></li>`).join('')}</ul>
    <p class="dim" style="margin-top:10px">A guide from real listings, not a promise. You set the final price.</p>
  </div>
  <button class="btn gold" id="lst">Write my listing</button><div style="height:10px"></div><button class="btn" id="sold">I sold it</button>`;
  window.sparkle?.(); window.countUp?.($('.price'), r.price.typical);
  $('#lst').onclick = () => openListing(r.id);
  $('#sold').onclick = () => saleSheet({ item: itemName(r.item), price: r.price.typical });
}

async function openListing(id) {
  let d; try { d = await api('listing', { scanId: id }); } catch (x) { return toast(x.message); }
  if (d.xp) toast(`Listing mission done: +${d.xp} XP`);
  const l = d.listing, all = `${l.title}\n\n${l.description}\n\nPrice: ${eur(l.price)}`;
  app.innerHTML = `${topBar()}<h2>Your listing</h2><p class="mute">Copy it, then paste it into the site you sell on.</p>
  <div class="card stack"><label>Title</label><div class="copybox">${esc(l.title)}</div><button class="btn small" data-c="${esc(l.title)}">Copy title</button>
    <label>Description</label><div class="copybox">${esc(l.description)}</div><button class="btn small" data-c="${esc(l.description)}">Copy description</button>
    <label>Suggested price</label><div class="price" style="font-size:32px">${eur(l.price)}</div>
    <button class="btn gold" data-c="${esc(all)}">Copy everything</button></div>
  <div class="card"><h3>Post it on</h3><div class="row wrap">${[['eBay', 'https://www.ebay.com/sl/sell'], ['Vinted', 'https://www.vinted.com/items/new'], ['Facebook Marketplace', 'https://www.facebook.com/marketplace/create/item']].map(([n, u]) => `<a class="btn small" href="${u}" target="_blank" rel="noopener">${n}</a>`).join('')}</div></div>
  <button class="btn" id="sold">I sold it</button><div style="height:10px"></div><button class="btn ghost" onclick="go('home')">Back</button>`;
  app.querySelectorAll('[data-c]').forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.c); toast('Copied'); } catch { toast('Press and hold the text to copy it'); } });
  $('#sold').onclick = () => saleSheet({ item: l.title, price: l.price });
}

function saleSheet(pre = {}) {
  const sh = document.createElement('div'); sh.className = 'sheet';
  const d = new Date().toISOString().slice(0, 10);
  sh.innerHTML = `<div role="dialog" aria-modal="true" aria-labelledby="sh"><h2 id="sh">Send in a sale</h2>
  <p class="mute">Sold something? Send a screenshot of the sale. The Sofa Money team checks it, then you get 1 XP for every euro.</p>
  <form class="stack" id="sf">
    <div><label for="si">What did you sell?</label><input class="field" id="si" maxlength="80" value="${esc(pre.item || '')}" required></div>
    <div class="row"><div style="flex:1"><label for="sp">Sold for (€)</label><input class="field" id="sp" type="number" min="1" step="0.01" inputmode="decimal" value="${pre.price || ''}" required></div>
      <div style="flex:1"><label for="sd">Day sold</label><input class="field" id="sd" type="date" max="${d}" value="${d}" required></div></div>
    <div><label for="sw">Where?</label><input class="field" id="sw" list="sites" maxlength="60" placeholder="eBay, Vinted, Facebook Marketplace…" required>
      <datalist id="sites"><option>eBay</option><option>Vinted</option><option>Facebook Marketplace</option><option>In person</option></datalist></div>
    <div><label for="ss">Screenshot of the sale</label><input class="field" id="ss" type="file" accept="image/*" required></div>
    <p class="dim">Your screenshot is private: only the team that checks sales sees it, and it is deleted once checked. Cover any address or phone number first.</p>
    <p class="err" id="serr"></p>
    <button class="btn gold" id="sgo">Send for checking</button><button type="button" class="btn ghost" id="sx">Cancel</button>
  </form></div>`;
  document.body.appendChild(sh);
  const close = () => sh.remove();
  $('#sx', sh).onclick = close; sh.onclick = e => { if (e.target === sh) close(); };
  $('#sf', sh).onsubmit = async e => {
    e.preventDefault(); const btn = $('#sgo', sh); $('#serr', sh).textContent = '';
    const f = $('#ss', sh).files[0]; if (!f) return;
    busy(btn, true);
    try {
      const img = await shrink(f, 1600);
      await api('sale', { item: $('#si', sh).value, price: $('#sp', sh).value, date: $('#sd', sh).value, where: $('#sw', sh).value, proof: img.data, proofType: img.type });
      close(); go('me'); toast('Sent! The team will check it soon.', true);
    } catch (x) { $('#serr', sh).textContent = x.message; busy(btn, false); }
  };
}

V.missions = () => {
  const m = S.me, r = m.rank, span = r.next ? r.next.at - r.min : 1, pct = r.next ? Math.min(100, (m.xp - r.min) / span * 100) : 100;
  app.innerHTML = `${topBar()}
  <div class="card"><p class="mute">Your Sofa rank</p><h1 class="gold">${esc(r.name)}</h1>
    <div class="row between" style="margin:10px 0 6px"><b class="mono">${m.xp} XP</b><span class="dim">${r.next ? `${r.next.at - m.xp} XP to ${esc(r.next.name)}` : 'Top rank!'}</span></div>
    <div class="bar"><i style="width:${pct}%"></i></div>
    <div class="ladder">${m.ranks.map(([n], i) => `<span class="${i === r.index ? 'on' : i < r.index ? 'past' : ''}">${esc(n)}</span>`).join('')}</div>
    <p class="dim" style="margin-top:10px">Sales XP ${m.saleXp} (counts on the leaderboard) · Bonus XP ${m.missionXp} (missions and check-ins, rank only)</p></div>
  <div class="card"><div class="row between"><h3>Today’s missions</h3><span class="chip">🔥 ${m.streak.count}-day selling streak</span></div>
    ${m.missions.map(x => `<div class="mission ${x.done ? 'done' : ''}"><div class="ic">${x.done ? '✅' : { scan: '📸', list: '🏷️', sell: '💸' }[x.id]}</div><div><b>${esc(x.title)}</b><span class="dim">${esc(x.how)}</span></div><span class="chip ${x.done ? 'mint' : 'gold'}">${x.xp ? '+' + x.xp + ' XP' : '1 XP/€'}</span></div>`).join('')}</div>
  <div class="card"><h3>Daily check-in</h3>${trackHtml()}<p class="dim">Open the app every day. Day 7 gives 10 XP and a badge, then it starts again. Miss a day and you go back to day 1.</p></div>
  <div class="card"><h3>Badges</h3>${m.badges.length ? `<div class="badges">${m.badges.map(([i, t]) => `<span class="chip gold">${i} ${esc(t)}</span>`).join('')}</div>` : '<p class="dim">Your first scan earns your first badge.</p>'}</div>`;
};

V.board = async () => {
  const draw = d => {
    const list = S.boardTab === 'week' ? d.week : d.all;
    app.innerHTML = `${topBar()}<div class="row between"><h2>Leaderboard</h2><span class="live">LIVE</span></div>
    <p class="mute">Ranked by XP from real, checked sales. Top 3 this week get a crown.</p>
    <div class="tabs2" role="tablist"><button role="tab" data-t="week" aria-selected="${S.boardTab === 'week'}">This week</button><button role="tab" data-t="all" aria-selected="${S.boardTab === 'all'}">All time</button></div>
    <div class="card" style="padding:8px 12px">${list.length ? `<ol class="lb">${list.map(row).join('')}</ol>` : '<p class="dim" style="padding:12px 4px">No checked sales yet this week. Sell something and take the crown.</p>'}</div>
    ${d.mine ? `<div class="card" style="padding:8px 12px"><p class="dim" style="margin:6px 4px">You, out of ${d.total}</p><ol class="lb">${row(d.mine)}</ol></div>` : ''}`;
    app.querySelectorAll('.tabs2 button').forEach(b => b.onclick = () => { S.boardTab = b.dataset.t; draw(d); });
  };
  const row = r => `<li class="${r.me ? 'me' : ''} ${r.pos <= 3 ? 'top' : ''}"><span class="pos">${r.pos}</span><span class="nick">${r.crown ? `<span class="${r.s?.fx ? 'wobble' : ''}">${['', '👑', '🥈', '🥉'][r.crown]}</span> ` : ''}${nickHtml(r.nick, r.s)}${r.gold ? ' <span class="chip gold" style="padding:2px 6px">Gold</span>' : ''}</span><span class="xp">${S.boardTab === 'week' ? r.wxp : r.xp} XP</span></li>`;
  const load = async () => { try { if (location.hash === '#board') draw(await api('board')); } catch {} };
  await load();
  clearInterval(S.timer); S.timer = setInterval(load, 15000);   // live: refresh every 15 s while this tab is open
};

V.me = async () => {
  const m = S.me;
  app.innerHTML = `${topBar()}
  <div class="card"><div class="row between"><div><p class="dim" style="margin:0">Signed in as</p><h2 style="margin:2px 0 0">${nickHtml(m.nick, m.everGold ? m.style : null)}</h2></div>
    <a class="btn small" href="#settings" aria-label="Settings">⚙️ Settings</a></div>
    ${m.badges.length ? `<div class="badges" style="margin-top:12px">${badgeHtml(m.badges, m.everGold && m.style.fx)}</div>` : ''}</div>
  <div class="card"><h3>Your sales</h3><div id="sales"><p class="dim">Loading…</p></div><button class="btn gold" id="newsale" style="margin-top:10px">Send in a sale</button></div>
  ${planHtml()}
  <p class="foot"><a href="/privacy.html">Privacy</a> · <a href="/terms.html">Terms</a> · @sofamoney.official</p>`;
  $('#newsale').onclick = () => saleSheet();
  planWire(); fxWire();
  try {
    const { sales } = await api('sales');
    const st = { pending: ['gold', 'Being checked'], approved: ['mint', 'Approved'], refused: ['red', 'Not approved'] };
    $('#sales').innerHTML = sales.length ? sales.map(s => `<div class="mission"><div class="ic">💸</div><div><b>${esc(s.item)}</b><span class="dim">${eur(s.price)} · ${esc(s.where)} · ${esc(s.date)}${s.note ? ' · ' + esc(s.note) : ''}</span><span class="chip ${st[s.status][0]}" style="margin-top:6px">${s.status === 'approved' ? '+' + s.xp + ' XP' : st[s.status][1]}</span></div></div>`).join('') : '<p class="dim">No sales yet. Sold something? Send it in for XP.</p>';
  } catch {}
};

function planHtml() {
  const m = S.me;
  return `<div class="card stack"><div class="row between"><h3>${m.gold ? '🥇 Sofa Gold' : 'Free plan'}</h3><span class="chip">${m.scanLimit} scan${m.scanLimit > 1 ? 's' : ''} a day</span></div>
    ${m.gold ? `<p class="mute">Gold until ${new Date(m.goldUntil).toLocaleDateString('en-IE')}. Renews automatically until you cancel.</p>${native ? '' : '<button class="btn" id="portal">Manage or cancel Gold</button>'}`
      : `<p><b>Sofa Gold</b>: for serious cushion hunters.</p><ul class="mute" style="margin:0;padding-left:20px"><li>30 AI scans a day (free plan: ${S.cfg.limits?.free ?? 1})</li><li>Gold themes, nickname colours and fonts</li><li>Reactive badges and the Gold badge on the leaderboard</li><li>Buy once and the looks you unlock stay yours, even if Gold ends</li></ul>
      ${native ? '<p class="dim">Sofa Gold is coming to the app soon.</p>' : S.cfg.gold ? `<p class="mute">${S.cfg.goldPrice ? esc(S.cfg.goldPrice) + ', ' : ''}monthly subscription, cancel any time. Price shown before you pay.</p><button class="btn gold" id="buy">Go Gold</button>` : '<button class="btn" disabled>Sofa Gold: coming soon</button>'}`}</div>`;
}
function planWire() {
  if ($('#buy')) $('#buy').onclick = async e => { busy(e.target, true); try { location.href = (await api('checkout')).url; } catch (x) { toast(x.message); busy(e.target, false); } };
  if ($('#portal')) $('#portal').onclick = async () => { try { location.href = (await api('portal')).url; } catch (x) { toast(x.message); } };
}

V.settings = () => {
  const m = S.me, l = m.login, st = S.cfg.styles || { themes: {}, colors: {}, fonts: {} }, g = m.everGold;
  const opts = (list, cur, key) => Object.entries(list).map(([id, o]) => `<button class="opt ${cur === id ? 'on' : ''}" data-k="${key}" data-v="${id}" ${!o.free && !g ? 'disabled' : ''}>${key === 'color' ? `<i class="sw nc-${id}"></i>` : ''}${key === 'font' ? `<span class="nf-${id}">Aa</span> ` : ''}${esc(o.name)}${!o.free && !g ? ' 🔒' : ''}</button>`).join('');
  app.innerHTML = `${topBar()}<div class="row between"><h2>Settings</h2><a class="btn small" href="#me">Done</a></div>
  <div class="card stack"><h3>Account</h3>
    <label for="nk">Nickname (the only thing other people see)</label>
    <div class="row"><input class="field" id="nk" value="${esc(m.nick)}" maxlength="20"><button class="btn small" id="nkgo">Save</button></div><p class="err" id="nkerr"></p>
    <p class="dim" style="margin:0">Ways to sign in. Add more than one so you never get locked out.</p>
    <div class="row between"><span>Name + password</span>${l.password ? '<span class="chip mint">On</span>' : '<button class="btn small" id="addpw">Add</button>'}</div>
    ${S.cfg.email ? `<div class="row between"><span>Email code</span>${l.email ? '<span class="chip mint">On</span>' : '<button class="btn small" id="addem">Add</button>'}</div>` : ''}
    ${S.cfg.google ? `<div class="row between"><span>Google</span>${l.google ? '<span class="chip mint">On</span>' : '<div id="gl"></div>'}</div>` : ''}
    <div id="linkbox"></div><button class="btn" id="out">Sign out</button></div>
  <div class="card stack"><h3>Look</h3><p class="dim" style="margin:0">Light and dark are free. The rest come with Sofa Gold.</p>
    <div class="opts">${opts(st.themes, m.style.theme, 'theme')}</div><button class="btn small" id="tourgo">Show me around again</button></div>
  <div class="card stack"><div class="row between"><h3>Your style</h3>${g ? '<span class="chip gold">Unlocked for good</span>' : '<span class="chip gold">Sofa Gold</span>'}</div>
    <p class="dim" style="margin:0">Shows next to your nickname on the leaderboard.</p>
    <div class="preview">${nickHtml(m.nick, g ? m.style : null)}</div>
    <label>Nickname colour</label><div class="opts">${opts(st.colors, m.style.color, 'color')}</div>
    <label>Nickname font</label><div class="opts">${opts(st.fonts, m.style.font, 'font')}</div>
    <label class="check"><input type="checkbox" id="fx" ${m.style.fx ? 'checked' : ''} ${g ? '' : 'disabled'}><span>Reactive badges: shine when tapped, pulse on rank-up, sparkle on a 7-day check-in, wobbling crown in the weekly top 3${g ? '' : ' 🔒'}</span></label>
    <p class="err" id="sterr"></p></div>
  <div class="card stack"><h3>Notifications</h3><p class="dim" style="margin:0">Coming soon. You will be able to choose these:</p>
    ${['Daily check-in reminder', 'Your sale was checked', 'Weekly leaderboard results'].map(t => `<label class="check"><input type="checkbox" disabled><span>${t}</span></label>`).join('')}</div>
  ${planHtml()}
  <div class="card stack"><h3>Privacy</h3><p class="dim" style="margin:0">See what we keep, or remove it all.</p>
    <button class="btn" id="exp">Download my data</button><button class="btn ghost red" id="del">Delete my account and data</button></div>
  <div class="card stack"><h3>Help</h3>
    <p class="mute" style="margin:0">Questions, problems or a data request? Message us on Instagram.</p>
    <a class="btn" href="https://www.instagram.com/sofamoney.official/" target="_blank" rel="noopener">@sofamoney.official</a>
    <p class="dim" style="margin:0"><b>Prices?</b> A guide from real sold listings, never a promise. <b>XP?</b> Only checked sales count on the leaderboard: 1 XP for every €1.</p></div>
  <p class="foot"><a href="/privacy.html">Privacy</a> · <a href="/terms.html">Terms</a><br>Sofa Money ${VERSION}</p>`;
  loadFonts(Object.keys(st.fonts));
  $('#nkgo').onclick = async () => { $('#nkerr').textContent = ''; try { await api('nick', { nick: $('#nk').value }); toast('Nickname saved'); } catch (x) { $('#nkerr').textContent = x.message; } };
  const save = async patch => { $('#sterr').textContent = ''; try { await api('style', { style: { ...S.me.style, ...patch } }); applyTheme(); V.settings(); } catch (x) { $('#sterr').textContent = x.message; } };
  app.querySelectorAll('.opt').forEach(b => b.onclick = () => save({ [b.dataset.k]: b.dataset.v }));
  $('#fx').onchange = e => save({ fx: e.target.checked });
  const box = $('#linkbox');
  if ($('#addpw')) $('#addpw').onclick = () => {
    box.innerHTML = `<label for="np">New password (8+). You sign in with your nickname and this.</label><input class="field" id="np" type="password" autocomplete="new-password"><button class="btn gold" id="npgo" style="margin-top:8px">Save password</button><p class="err" id="lerr"></p>`;
    $('#npgo').onclick = async () => { try { await api('set-password', { password: $('#np').value }); toast('Password saved'); V.settings(); } catch (x) { $('#lerr').textContent = x.message; } };
  };
  if ($('#addem')) $('#addem').onclick = () => {
    box.innerHTML = `<label for="le">Email</label><input class="field" id="le" type="email" autocomplete="email"><button class="btn" id="lego" style="margin-top:8px">Email me a code</button><p class="err" id="lerr"></p>`;
    $('#lego').onclick = async () => {
      const email = $('#le').value;
      try { await api('email-start', { email }); box.innerHTML = `<label for="lc">Code from the email</label><input class="field mono" id="lc" inputmode="numeric" maxlength="6"><button class="btn gold" id="lcgo" style="margin-top:8px">Link email</button><p class="err" id="lerr"></p>`;
        $('#lcgo').onclick = async () => { try { await api('email-verify', { email, code: $('#lc').value }); toast('Email linked'); V.settings(); } catch (x) { $('#lerr').textContent = x.message; } };
      } catch (x) { $('#lerr').textContent = x.message; }
    };
  };
  if ($('#gl')) googleButton($('#gl'), async cred => { try { await api('google', { credential: cred }); toast('Google linked'); V.settings(); } catch (x) { toast(x.message); } });
  $('#out').onclick = signOut;
  $('#exp').onclick = async () => { try { const d = await api('export'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' })); a.download = 'sofa-money-my-data.json'; a.click(); } catch (x) { toast(x.message); } };
  $('#del').onclick = async () => {
    const t = prompt('This deletes your account, XP, scans and sales for good. Type DELETE to confirm.');
    if (t !== 'DELETE') return;
    try { await api('delete', { confirm: 'DELETE' }); signOut(); toast('Deleted. Bye for now.', true); } catch (x) { toast(x.message); }
  };
  planWire();
};

// ---------- looks: themes, nickname styles, reactive badges ----------
const VERSION = '1.0.0';
function applyTheme() {
  const t = S.me?.style?.theme || store.get('sm_theme') || 'light';
  store.set('sm_theme', t);
  document.documentElement.dataset.theme = t === 'auto' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : t;
  const meta = document.querySelector('meta[name=theme-color]'); if (meta) meta.content = getComputedStyle(document.body).backgroundColor;
}
matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', applyTheme);
function styleSheet() {
  const c = S.cfg.styles?.colors || {}, f = S.cfg.styles?.fonts || {};
  let css = '';
  for (const [id, o] of Object.entries(c)) {
    if (o.d.length > 1) css += `.nc-${id}{background:linear-gradient(90deg,${o.d.join(',')},${o.d[0]});background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:shimmer 3s linear infinite}[data-theme=light] .nc-${id}{background-image:linear-gradient(90deg,${o.l.join(',')},${o.l[0]})}i.sw.nc-${id}{color:transparent}`;
    else css += `.nc-${id}{color:${o.d[0]}}[data-theme=light] .nc-${id}{color:${o.l[0]}}i.sw.nc-${id}{background:${o.d[0]}}[data-theme=light] i.sw.nc-${id}{background:${o.l[0]}}`;
  }
  for (const [id, o] of Object.entries(f)) if (o.css) css += `.nf-${id}{font-family:"${o.css.split(':')[0]}",var(--f-d)}`;
  const el = document.createElement('style'); el.textContent = css; document.head.appendChild(el);
}
const fontsLoaded = new Set();
function loadFonts(ids) {
  const f = S.cfg.styles?.fonts || {}, need = ids.filter(id => f[id]?.css && !fontsLoaded.has(id));
  if (!need.length) return;
  need.forEach(id => fontsLoaded.add(id));
  const l = document.createElement('link'); l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?' + need.map(id => 'family=' + encodeURIComponent(f[id].css).replace(/%20/g, '+').replace(/%3A/g, ':').replace(/%40/g, '@')).join('&') + '&display=swap';
  document.head.appendChild(l);
}
function nickHtml(nick, st) {
  if (!st) return `<span class="nick-t">${esc(nick)}</span>`;
  const color = st.color || st.c || 'default', font = st.font || st.f || 'default';   // profile uses color/font, leaderboard rows c/f
  if (font !== 'default') loadFonts([font]);
  return `<span class="nick-t nc-${esc(color)} nf-${esc(font)}">${esc(nick)}</span>`;
}
const badgeHtml = (list, fx) => list.map(([i, t]) => `<span class="chip gold ${fx ? 'fxb' : ''} ${fx && i === '👑' ? 'wobble' : ''}">${i} ${esc(t)}</span>`).join('');
function fxWire() {
  app.querySelectorAll('.fxb').forEach(b => b.onclick = () => { b.classList.remove('shine'); void b.offsetWidth; b.classList.add('shine'); });
}

// ---------- router ----------
function go(v) { if (location.hash !== '#' + v) location.hash = v; else route(); }
async function route() {
  clearInterval(S.timer); $('#toast').classList.remove('on');
  let v = location.hash.slice(1) || 'home';
  if (!S.token) v = 'welcome';
  else if (!S.me) { try { await api('me'); applyTheme(); } catch { return; } }
  if (v === 'welcome' && S.token) v = 'home';
  if (!V[v]) v = 'home';
  $('#tabs').hidden = v === 'welcome';
  document.querySelectorAll('#tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === (v === 'settings' ? 'me' : v)));
  window.scrollTo(0, 0);
  V[v]();
  if (v === 'home' && store.get('sm_tour') === '1') window.startTour?.();
}
window.addEventListener('hashchange', route);

(async () => {
  S.token = store.get('sm_token');
  applyTheme();
  try { S.cfg = await api('config'); } catch {}
  styleSheet();
  const q = new URLSearchParams(location.search).get('gold');
  if (q) { history.replaceState(null, '', '/' + location.hash); if (q === 'thanks') setTimeout(() => toast('Welcome to Sofa Gold!'), 600); }
  route();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
})();
