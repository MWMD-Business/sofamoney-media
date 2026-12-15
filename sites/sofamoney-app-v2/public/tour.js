// Welcome tour (v2): a few simple questions, then a short animated "how it works". Shown once after sign-up.
'use strict';
const GOALS = [['🧹', 'Clear out clutter', 'clutter'], ['💶', 'Make some side cash', 'cash'], ['👀', 'Just curious', 'curious']];
const FIRST = [['🛋️', 'Living room'], ['🏚️', 'Attic'], ['🍳', 'Kitchen'], ['🚗', 'Garage'], ['🛏️', 'Bedroom']];
const TIPS = {
  clutter: 'Scan one thing you haven’t touched in a year.',
  cash: 'Scan something small first. Quick wins add up.',
  curious: 'Scan anything. It only takes a few seconds.',
};
window.homeTip = () => {
  const g = store.get('sm_goal'), f = store.get('sm_first');
  return g ? `${TIPS[g] || ''}${f ? ` Start in the ${f.toLowerCase()}.` : ''}` : 'Ready to find some money?';
};
window.sparkle = () => {
  const box = document.createElement('div'); box.className = 'confetti';
  const cols = ['#F2C14E', '#34C77B', '#FFD978', '#14683F', '#FFFFFF'];
  for (let i = 0; i < 46; i++) { const p = document.createElement('i'); p.style.cssText = `left:${Math.random() * 100}%;background:${cols[i % 5]};animation-delay:${Math.random() * .5}s;animation-duration:${1.8 + Math.random() * 1.2}s;border:1px solid rgba(0,0,0,.06)`; box.appendChild(p); }
  document.body.appendChild(box); setTimeout(() => box.remove(), 3400);
};
window.countUp = (el, to) => {
  if (!el || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const t0 = performance.now(), D = 800;
  const tick = t => { const k = Math.min(1, (t - t0) / D); el.textContent = eur(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
};

const SLIDES = [
  { sc: 's1', scene: '<div class="ph"><div class="it">🎮</div><div class="ln"></div></div><div class="bub">€140</div>', h: 'Scan it', p: 'Point your camera at something in your home. In seconds you see what it could really sell for.' },
  { sc: 's2', scene: '<div class="paper"><i></i><i></i><i></i><i></i><b>Copy everything</b></div>', h: 'It writes the ad', p: 'Title, description and a price. Copy it and post it on eBay, Vinted or Facebook Marketplace.' },
  { sc: 's3', scene: '<div class="sold">I sold it ✅</div><div class="hand">👆</div><div class="xp" style="right:60px">+135 XP</div><div class="co" style="left:60px;animation-delay:.4s">🪙</div><div class="co" style="left:100px;animation-delay:1s">🪙</div>', h: 'Send in the sale', p: 'Sold it? Send a screenshot. We check it, and you get 1 XP for every euro.' },
  { sc: 's4', scene: '<div class="pod"><div class="a">2</div><div class="c">1</div><div class="b">You</div></div><div class="cr">👑</div>', h: 'Climb the board', p: 'More sales, more XP, higher rank. Daily check-ins and missions give you a boost.' },
];

window.startTour = () => {
  if ($('#tour')) return;
  const tour = document.createElement('div'); tour.id = 'tour'; document.body.appendChild(tour);
  const total = 3 + SLIDES.length;   // 3 questions + slides (the last slide is the finish)
  let step = 0, theme = S.me?.style?.theme === 'dark' ? 'dark' : 'light';
  const close = () => {
    store.set('sm_tour', null); tour.remove(); window.scrollTo(0, 0);
    const w = $('.scanwrap'); if (w) { const h = document.createElement('div'); h.className = 'tap-hint'; h.textContent = '👆'; $('.scanbtn').appendChild(h); setTimeout(() => h.remove(), 9000); }
  };
  const dots = () => `<div class="dots">${Array.from({ length: total }, (_, i) => `<i class="${i === step ? 'on' : ''}"></i>`).join('')}</div>`;
  const frame = (inner, nextLabel, onNext) => {
    tour.innerHTML = `<div class="in"><button class="skip" id="tskip">Skip</button>${dots()}<div class="body" key="${step}">${inner}</div><button class="btn gold" id="tnext" style="margin-top:18px">${nextLabel}</button></div>`;
    $('#tskip').onclick = close; $('#tnext').onclick = onNext;
  };
  const choose = (sel, cb) => tour.querySelectorAll(sel).forEach(b => b.onclick = () => { tour.querySelectorAll(sel).forEach(x => x.classList.toggle('on', x === b)); cb(b); });
  const next = () => { step++; draw(); };
  const draw = () => {
    if (step === 0) {
      frame(`<h1>Hi ${esc(S.me.nick)}! 👋</h1><p class="mute">A few quick questions and a 20-second tour. First, how do you like it?</p>
        <div class="choices"><button class="choice ${theme === 'light' ? 'on' : ''}" data-v="light"><span>☀️</span>White and bright</button><button class="choice ${theme === 'dark' ? 'on' : ''}" data-v="dark"><span>🌙</span>Dark</button><button class="choice" data-v="auto"><span>📱</span>Follow my phone</button></div>`, 'Next', async () => {
        try { if (theme !== (S.me.style.theme)) { await api('style', { style: { ...S.me.style, theme } }); applyTheme(); } } catch {}
        next();
      });
      choose('.choice', b => { theme = b.dataset.v; document.documentElement.dataset.theme = theme === 'auto' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : theme; });
    } else if (step === 1) {
      let g = store.get('sm_goal');
      frame(`<h1>What brings you here?</h1><div class="choices">${GOALS.map(([e, t, id]) => `<button class="choice ${g === id ? 'on' : ''}" data-v="${id}"><span>${e}</span>${t}</button>`).join('')}</div>`, 'Next', () => next());
      choose('.choice', b => store.set('sm_goal', b.dataset.v));
    } else if (step === 2) {
      let f = store.get('sm_first');
      frame(`<h1>Where will you scan first?</h1><div class="choices two">${FIRST.map(([e, t]) => `<button class="choice ${f === t ? 'on' : ''}" data-v="${t}"><span>${e}</span>${t}</button>`).join('')}</div>`, 'Show me how it works', () => next());
      choose('.choice', b => store.set('sm_first', b.dataset.v));
    } else {
      const i = step - 3, s = SLIDES[i], last = i === SLIDES.length - 1;
      frame(`<div class="scene ${s.sc}">${s.scene}</div><h1>${s.h}</h1><p class="mute">${s.p}</p>`, last ? 'Find my first € 🚀' : 'Next', () => { if (last) { close(); window.sparkle(); } else next(); });
    }
  };
  draw();
};
document.addEventListener('click', e => { if (e.target.id === 'tourgo') window.startTour(); });
