// TikTok intro (@sofamoney.official): renders text overlays + end card + matching IG Story as PNGs. Run from kit/: node scenes/tt-intro/overlays.js
const {chromium}=require('playwright');const path=require('path');const K=path.resolve(__dirname,'../..');const F=K+'/node_modules/@fontsource/';
const ED='file://'+K+'/brand/ig-logo/3d-4-eddie-peeking.png';
const css=`@font-face{font-family:Anton;src:url(file://${F}anton/files/anton-latin-400-normal.woff2)}
@font-face{font-family:Inter;font-weight:800;src:url(file://${F}inter/files/inter-latin-800-normal.woff2)}
@font-face{font-family:Inter;font-weight:600;src:url(file://${F}inter/files/inter-latin-600-normal.woff2)}
html,body{margin:0;width:1080px;height:1920px;background:transparent;overflow:hidden;font-family:Inter;color:#fff}
.top{position:absolute;left:0;right:0;top:0;height:760px;background:linear-gradient(rgba(5,7,6,.96) 0,rgba(5,7,6,.9) 45%,rgba(5,7,6,0))}
.t{position:absolute;left:60px;right:60px;top:230px;text-align:center}
.a{font:400 150px/1 Anton;letter-spacing:.01em;text-shadow:0 6px 30px rgba(0,0,0,.6)}
.b{font:800 74px/1.12 Inter;margin-top:18px;text-wrap:balance;text-shadow:0 4px 20px rgba(0,0,0,.7)}
.g{color:#F2C14E}
.end{position:absolute;inset:0;background:radial-gradient(120% 70% at 50% 40%,#16120a,#050605 70%);display:flex;flex-direction:column;align-items:center;justify-content:center}
.end img{width:620px;border-radius:40px;box-shadow:0 30px 80px rgba(0,0,0,.6)}
.h{font:400 210px/1 Anton;margin-top:50px;background:linear-gradient(#FFE9A8,#F2C14E 55%,#C9932A);-webkit-background-clip:text;color:transparent}
.u{font:800 86px/1 Inter;margin-top:24px}.s{font:600 46px/1.3 Inter;color:#d8d2c2;margin-top:34px;text-align:center}
.pill{display:inline-block;margin-top:40px;padding:22px 44px;border-radius:999px;background:#F2C14E;color:#0A0B0B;font:800 50px/1 Inter}`;
const OV=[['HI TIKTOK 👋','We’re <span class="g">Sofa Money</span>'],['WE FIND IT','The money hiding in <span class="g">your home</span>'],['OLD STUFF','Into <span class="g">real money</span>'],['FOLLOW ALONG','Satisfying videos + <span class="g">money finds</span>']];
const pages=OV.map((o,i)=>[`ov${i}`,`<div class="top"></div><div class="t"><div class="a">${o[0]}</div><div class="b">${o[1]}</div></div>`]);
pages.push(['end',`<div class="end"><img src="${ED}"><div class="h">FOLLOW</div><div class="u">@sofamoney.official</div><div class="s">Scan your stuff.<br>See what it’s worth.</div></div>`]);
pages.push(['story',`<div class="end" style="justify-content:flex-start;padding-top:220px"><div class="u" style="font-size:54px;color:#d8d2c2;letter-spacing:.2em">NEW</div><div class="h" style="margin-top:16px;font-size:170px">WE’RE ON</div><div class="h" style="margin-top:0;font-size:250px">TIKTOK</div><img src="${ED}" style="margin-top:40px;width:470px"><div class="u" style="margin-top:44px">@sofamoney.official</div><div class="s">Satisfying videos + money finds.<br>Come say hi 👋</div><div class="pill">Follow us there</div></div>`]);
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});
for(const [n,h] of pages){require('fs').writeFileSync(`${K}/out/tt_page.html`,`<!doctype html><meta charset=utf-8><style>${css}</style>${h}`);await p.goto('file://'+K+'/out/tt_page.html',{waitUntil:'load'});await p.evaluate(()=>document.fonts.ready);
 await p.screenshot({path:`${K}/out/tt_${n}.png`,omitBackground:n.startsWith('ov')});}
await b.close();console.log('ok')})();
