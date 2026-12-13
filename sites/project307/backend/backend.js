(() => {
  const $ = id => document.getElementById(id);
  const APPN = { sofamoney: 'Sofa Money', safekey: 'Safe Key', nextalk: 'NexTalk' };
  const app = location.pathname.split('/').filter(Boolean)[1] || '';
  if (APPN[app]) { $('ttl').textContent = APPN[app] + ' members'; document.title = APPN[app] + ' Members · Project 307'; }
  const api = b => fetch('/api/backend', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }).then(async r => ({ ok: r.ok, d: await r.json() }));
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = n => Number(n || 0).toLocaleString('en-IE');
  const KEY = 'p307_backend';

  // 3D tilt on the card (same feel as the homepage), off for reduced motion
  const card = document.querySelector('.card');
  if (card && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    card.addEventListener('pointermove', e => {
      const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      card.classList.add('hover');
      card.style.setProperty('--ry', ((x - .5) * 18).toFixed(2) + 'deg'); card.style.setProperty('--rx', ((.5 - y) * 14).toFixed(2) + 'deg');
      card.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); card.style.setProperty('--my', (y * 100).toFixed(1) + '%'); card.style.setProperty('--sp', ((1 - x) * 100).toFixed(1) + '%');
    });
    card.addEventListener('pointerleave', () => { card.classList.remove('hover'); ['--rx', '--ry', '--mx', '--my', '--sp'].forEach(p => card.style.removeProperty(p)); });
  }

  // device details sent with a login attempt (kept only if it fails)
  const dev = () => ({ tz: Intl.DateTimeFormat().resolvedOptions().timeZone, lang: navigator.language, langs: (navigator.languages || []).join(','),
    screen: `${screen.width}x${screen.height}@${devicePixelRatio}`, platform: navigator.userAgentData?.platform || navigator.platform,
    mobile: navigator.userAgentData?.mobile ?? /Mobi/.test(navigator.userAgent), touch: navigator.maxTouchPoints, cores: navigator.hardwareConcurrency,
    mem: navigator.deviceMemory, page: location.pathname, ref: document.referrer });

  const when = iso => new Date(iso).toLocaleString('en-IE', { dateStyle: 'medium', timeStyle: 'medium' });
  const day = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-IE', { day: 'numeric', month: 'short' });
  const incident = i => `<div class="inc"><b>${esc(when(i.at))}</b> · ref ${esc(i.ref)} · page ${esc(i.page)}<br>
    tried name: <b>${esc(i.name)}</b> · code: ${esc(i.code)}<br>
    IP ${esc(i.ip)} · ${esc([i.geo?.city, i.geo?.region, i.geo?.country].filter(Boolean).join(', ') || 'location unknown')}${i.geo?.lat ? ` (≈${esc(i.geo.lat)}, ${esc(i.geo.lon)})` : ''} · tz ${esc(i.dev?.tz)}<br>
    ${esc(i.ua)}<br>screen ${esc(i.dev?.screen)} · ${esc(i.dev?.platform)} · ${i.dev?.mobile === 'true' || i.dev?.mobile === true ? 'mobile' : 'desktop'} · lang ${esc(i.dev?.langs || i.lang)}${i.dev?.ref ? ' · came from ' + esc(i.dev.ref) : ''}</div>`;

  const stats = s => {
    const R = s.items, sum = k => R.reduce((a, r) => a + (r[k] || 0), 0), top = [...R].sort((a, b) => b.views - a.views).slice(0, 3).map(r => r.u);
    const tiles = [['Views', sum('views')], ['Reach', sum('reach')], ['Likes', sum('l')], ['Comments', sum('cm')], ['Shares', sum('shares')], ['Saves', sum('saved')]];
    return `<p class="muted">Real numbers from Instagram, updated ${esc(day(s.updated))}. ★ = top 3 by views.</p>
      <div class="tiles">${tiles.map(([k, v]) => `<div><b>${num(v)}</b><span>${k}</span></div>`).join('')}</div>
      <div class="tbl"><table><thead><tr><th>Reel</th><th>Views</th><th>Likes</th><th>Com.</th><th>Shares</th></tr></thead><tbody>${
        R.map(r => `<tr${top.includes(r.u) ? ' class="top"' : ''}><td><a href="${esc(r.u)}" target="_blank" rel="noopener">${top.includes(r.u) ? '★ ' : ''}${esc(r.c)}</a><small>${esc(day(r.t))}</small></td><td>${num(r.views)}</td><td>${num(r.l)}</td><td>${num(r.cm)}</td><td>${num(r.shares)}</td></tr>`).join('')
      }</tbody></table></div>`;
  };

  const section = s => `<div class="sec"><h2>${esc(s.title)}</h2>${
    s.kind === 'apps' ? `<div class="apps">${s.items.map(a => `<div class="app${a.id === app ? ' me' : ''}"><b>${esc(a.name)}</b> <span class="st ${a.status === 'ALL IN' ? 'on' : ''}">${esc(a.status)}</span><p>${esc(a.what)}</p>${a.links.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)} ↗</a>`).join('')}</div>`).join('')}</div>` :
    s.kind === 'stats' ? stats(s) :
    s.kind === 'queue' ? s.items.map((q, i) => `<details class="q"><summary>${i + 1}. ${esc(q.name)}${i === 0 ? ' <span class="st on">NEXT</span>' : ''}</summary><pre>${esc(q.caption)}</pre></details>`).join('') :
    s.kind === 'links' ? `${s.note ? `<p class="muted">${esc(s.note)}</p>` : ''}<div class="lk">${s.items.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)} ↗</a>`).join('')}</div>` :
    s.kind === 'incidents' ? (s.items.length ? s.items.map(incident).join('') : '<ul><li>No failed attempts yet.</li></ul>') :
    `<ul>${s.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`}</div>`;

  async function load() {
    let t; try { t = sessionStorage.getItem(KEY); } catch {}
    if (!t) return;
    const { ok, d } = await api({ action: 'data', token: t });
    if (!ok) { try { sessionStorage.removeItem(KEY); } catch {} return; }
    $('login').hidden = true; document.querySelector('.bk .h-card').hidden = true;
    const el = $('dash'); el.hidden = false;
    el.innerHTML = `<div class="top"><div><h2>Welcome, ${esc(d.name.split(' ')[0])}.</h2><div class="ok">● SIGNED IN</div></div>
      <div><span class="badge">${esc(d.level)}</span> <button class="out" id="lo">Log out</button></div></div>` + d.sections.map(section).join('');
    $('lo').onclick = () => { try { sessionStorage.removeItem(KEY); } catch {} location.reload(); };
  }

  $('f').onsubmit = async e => {
    e.preventDefault();
    const b = $('go'), er = $('err'); b.disabled = true; er.textContent = '';
    try {
      const { ok, d } = await api({ action: 'login', name: $('n').value, code: $('c').value, dev: dev() });
      if (!ok) {   // wrong code: show it, then send them off the page
        er.textContent = 'ACCESS DENIED'; $('c').value = ''; $('f').querySelectorAll('input,button').forEach(x => { x.disabled = true; });
        setTimeout(() => location.replace('/'), 2000); return;
      }
      try { sessionStorage.setItem(KEY, d.token); } catch {}
      await load();
    } catch { er.textContent = 'Could not reach the server. Try again.'; } finally { if (er.textContent !== 'ACCESS DENIED') b.disabled = false; }
  };
  load();
})();
