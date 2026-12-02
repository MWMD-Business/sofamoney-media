/* Euro Eddie, the floating site guide for sofamoney.netlify.app.
   Add one line before </body>:  <script src="eddie-guide.js" defer></script>
   Eddie floats in the corner and says a short line about whichever section is on screen.
   Tap him to hide/show his bubble. Respects reduced motion. No outside requests. */
(() => {
  const LINES = [
    ['top', "Hi, I'm Euro Eddie! Let me show you round. 👋"],
    ['scan', 'Snap a room and watch the money appear. My favourite trick.'],
    ['how', 'Four taps: scan, sort, list, remove. Easy.'],
    ['subs', 'Flip a switch and remove a subscription. I love this bit.'],
    ['game', 'Do missions, earn XP. Couch Potato to Sofa Millionaire!'],
    ['plans', "Free to find. Gold if you want extra. I'm gold, obviously."],
    ['faq', 'Questions? The answers are right here.'],
    ['join', "Join the waitlist and you'll hear first. Then spoil me. 😌"],
  ];
  const face = `<svg viewBox="0 0 120 120" aria-hidden="true"><defs><radialGradient id="eg" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#fff0c0"/><stop offset=".55" stop-color="#f2cf78"/><stop offset="1" stop-color="#c99a34"/></radialGradient></defs>
    <circle cx="60" cy="60" r="57" fill="url(#eg)" stroke="#b8892a" stroke-width="4"/><circle cx="60" cy="60" r="50" fill="none" stroke="#e8b54a" stroke-width="5"/>
    <text x="60" y="30" text-anchor="middle" font-family="Space Grotesk,Arial" font-weight="700" font-size="16" fill="#5a3a0a">€</text>
    <g class="eg-eyes"><ellipse cx="44" cy="52" rx="9" ry="10.5" fill="#fffaf0" stroke="#5a3a0a" stroke-width="2"/><ellipse cx="76" cy="52" rx="9" ry="10.5" fill="#fffaf0" stroke="#5a3a0a" stroke-width="2"/>
    <circle cx="45" cy="53" r="6" fill="#5a3a0a"/><circle cx="77" cy="53" r="6" fill="#5a3a0a"/><circle cx="43" cy="50.5" r="2" fill="#fff"/><circle cx="75" cy="50.5" r="2" fill="#fff"/></g>
    <ellipse cx="31" cy="66" rx="6" ry="3.5" fill="#ff7a6e" opacity=".45"/><ellipse cx="89" cy="66" rx="6" ry="3.5" fill="#ff7a6e" opacity=".45"/>
    <path d="M38 68 Q60 98 82 68 Z" fill="#5a3a0a"/><ellipse cx="60" cy="83" rx="8" ry="4.5" fill="#e0605a"/></svg>`;
  const css = `
  #eddie-guide{position:fixed;right:16px;bottom:96px;z-index:9999;display:flex;align-items:flex-end;gap:10px;flex-direction:row-reverse;pointer-events:none;font-family:Inter,system-ui,sans-serif}
  #eddie-guide button{pointer-events:auto;width:72px;height:72px;padding:0;border:0;background:none;cursor:pointer;border-radius:50%;filter:drop-shadow(0 8px 18px rgba(0,0,0,.45)) drop-shadow(0 0 18px rgba(242,193,78,.35));animation:eg-float 3.2s ease-in-out infinite}
  #eddie-guide button:focus-visible{outline:3px solid #F2C14E;outline-offset:4px}
  #eddie-guide button.eg-hop{animation:eg-hop .6s cubic-bezier(.3,1.6,.5,1),eg-float 3.2s ease-in-out .6s infinite}
  #eddie-guide .eg-b{pointer-events:auto;max-width:min(260px,calc(100vw - 120px));background:#0D1A14;color:#EEF3EC;border:2px solid #F2C14E;border-radius:18px 18px 4px 18px;padding:10px 14px;font-size:14px;line-height:1.35;font-weight:600;box-shadow:0 10px 30px rgba(0,0,0,.5);transform-origin:100% 100%;transition:opacity .25s,transform .25s}
  #eddie-guide .eg-b.eg-off{opacity:0;transform:scale(.85);pointer-events:none}
  @keyframes eg-float{0%,100%{transform:translateY(0) rotate(-4deg)}50%{transform:translateY(-10px) rotate(4deg)}}
  @keyframes eg-hop{0%{transform:scale(.8) rotate(-20deg)}60%{transform:scale(1.12) rotate(8deg)}100%{transform:scale(1) rotate(0)}}
  @media (prefers-reduced-motion:reduce){#eddie-guide button,#eddie-guide button.eg-hop{animation:none}#eddie-guide .eg-b{transition:none}}`;
  function start() {
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const box = document.createElement('div'); box.id = 'eddie-guide';
    box.innerHTML = `<button type="button" aria-label="Euro Eddie, your guide. Tap to hide or show his tips." aria-expanded="true">${face}</button><div class="eg-b" role="status" aria-live="polite"></div>`;
    document.body.appendChild(box);
    const btn = box.querySelector('button'), bub = box.querySelector('.eg-b');
    let hidden = false, cur = '';
    const say = (id, text) => {
      if (id === cur) return; cur = id; bub.textContent = text;
      btn.classList.remove('eg-hop'); void btn.offsetWidth; btn.classList.add('eg-hop');
    };
    btn.addEventListener('click', () => { hidden = !hidden; bub.classList.toggle('eg-off', hidden); btn.setAttribute('aria-expanded', String(!hidden)); });
    say('top', LINES[0][1]);
    const secs = LINES.slice(1).map(([id, t]) => [document.getElementById(id), id, t]).filter(([el]) => el);
    // the section that covers the middle of the screen is the one Eddie talks about
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return; const s = secs.find(([el]) => el === e.target); if (s) say(s[1], s[2]);
    }), { rootMargin: '-45% 0px -45% 0px' });
    secs.forEach(([el]) => io.observe(el));
    addEventListener('scroll', () => { if (scrollY < 200) say('top', LINES[0][1]); }, { passive: true });
  }
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', start) : start();
})();
