// shared helpers for the 12 s looping "view farm" reels. Everything is driven by renderAt(t), no clocks.
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {BokehPass} from 'three/addons/postprocessing/BokehPass.js';
export {THREE};
export const W=1080,H=1920;
const PX=+(new URLSearchParams(location.search).get('px')||devicePixelRatio);   // ?px=3 renders stills at 3x; HQ=1 in render.js supersamples at 2x
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,k)=>a+(b-a)*k,ss=x=>{x=clamp(x);return x*x*(3-2*x)};
export const eo=x=>1-Math.pow(1-clamp(x),3),eio=x=>{x=clamp(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2};
export const eob=x=>{x=clamp(x);const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2)},eox=x=>{x=clamp(x);return x>=1?1:1-Math.pow(2,-10*x)};
export function rng(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export const V=(x,y,z)=>new THREE.Vector3(x,y,z);
export function cv(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw&&draw(c.getContext('2d'),w,h,c);return c}
export function tex(c,{srgb=true,rep=[1,1]}={}){const t=new THREE.CanvasTexture(c);t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(...rep);t.anisotropy=8;return t}
export const glowT=tex(cv(128,128,(g)=>{const rg=g.createRadialGradient(64,64,0,64,64,64);rg.addColorStop(0,'rgba(255,255,255,1)');rg.addColorStop(.25,'rgba(255,255,255,.5)');rg.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=rg;g.fillRect(0,0,128,128)}));
export const ringT=tex(cv(256,256,(g)=>{g.strokeStyle='#fff';g.lineWidth=10;g.shadowColor='#fff';g.shadowBlur=18;g.beginPath();g.arc(128,128,100,0,7);g.stroke()}));
export function glow(col,s,p){const m=new THREE.Sprite(new THREE.SpriteMaterial({map:glowT,color:col,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));m.scale.setScalar(s);p&&p.add(m);return m}
export async function fonts(){await Promise.all(['600 40px Inter','700 40px Inter','800 40px Inter','900 40px Inter','500 40px Grot','700 40px Grot','40px Anton','800 40px Mono'].map(f=>document.fonts.load(f)))}
// renderer + post: render -> (bokeh) -> bloom -> output -> grade (punch zoom, radial blur, vignette, grain, dark, flash tint)
export function setup({exposure=1,bloom=[.45,.4,.85],bokeh=null,bg=0x000000}={}){
 const renderer=new THREE.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});renderer.setSize(W,H);renderer.setPixelRatio(PX);
 renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=exposure;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 document.body.prepend(renderer.domElement);
 const scene=new THREE.Scene();scene.background=new THREE.Color(bg);const camera=new THREE.PerspectiveCamera(40,W/H,.01,2000);
 const composer=new EffectComposer(renderer,new THREE.WebGLRenderTarget(W,H,{type:THREE.HalfFloatType,samples:4}));composer.setPixelRatio(PX);composer.setSize(W,H);
 composer.addPass(new RenderPass(scene,camera));let bk=null;if(bokeh){bk=new BokehPass(scene,camera,bokeh);composer.addPass(bk)}
 const bl=new UnrealBloomPass(new THREE.Vector2(W/2,H/2),...bloom);composer.addPass(bl);composer.addPass(new OutputPass());
 const grade=new ShaderPass({uniforms:{tDiffuse:{value:null},time:{value:0},dark:{value:0},zoom:{value:1},rb:{value:0},tint:{value:new THREE.Vector3(0,0,0)}},
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D tDiffuse;uniform float time,dark,zoom,rb;uniform vec3 tint;varying vec2 vUv;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){vec2 uv=(vUv-.5)/zoom+.5;vec3 c=vec3(0.);
   if(rb>.0005){for(int i=0;i<12;i++){float k=float(i)/11.;c+=texture2D(tDiffuse,(uv-.5)*(1.-rb*k)+.5).rgb;}c/=12.;}
   else{vec2 o=(uv-.5)*.002;c=vec3(texture2D(tDiffuse,uv+o).r,texture2D(tDiffuse,uv).g,texture2D(tDiffuse,uv-o).b);}
   c=pow(c,vec3(.96));vec2 d=vUv-.5;d.x*=.56;c*=1.-smoothstep(.3,.98,length(d)*1.3)*.75;c+=tint;
   c+=(h(vUv*vec2(1080.,1920.)+fract(time*7.3)*91.)-.5)*.03;c*=1.-dark;gl_FragColor=vec4(c,1.);}`});
 composer.addPass(grade);return{renderer,scene,camera,composer,grade,bokeh:bk,bloom:bl}}
// zoom punches at each cut: list of times; returns a zoom multiplier
export function punch(t,cuts,k=.07,d=.3){let z=1;for(const c of cuts)if(t>=c&&t<c+d)z*=1+k*(1-eo((t-c)/d));return z}
// captions: CAPS=[[text,t0,t1,[gold word indexes]],...]; words pop in .1 s apart
export function captioner(el){let cur=-1,ws=[];return(CAPS,t)=>{const on=CAPS.findIndex(c=>t>=c[1]&&t<c[2]);
 if(on<0){el.style.opacity=0;cur=-1;return}const c=CAPS[on];
 if(on!==cur){el.innerHTML='';ws=c[0].split(' ').map((w,i)=>{if(i)el.appendChild(document.createTextNode(' '));const s=document.createElement('span');s.className='w'+(c[3].includes(i)?' gd':'');s.textContent=w;el.appendChild(s);return s});cur=on}
 el.style.opacity=clamp((c[2]-t)/.08);ws.forEach((s,i)=>{const a=t-c[1]-i*.09,k=eox(a/.16);s.style.opacity=k;s.style.transform=`translateY(${(1-k)*26}px) scale(${1+.16*Math.exp(-Math.max(0,a)*10)*(a>=0?1:0)})`})}}
export function hookOn(el,t,show){el.style.opacity=show?1:0;if(show)el.style.transform=`scale(${1+.05*Math.exp(-((t%12)<1?t%12:9)*6)})`}
