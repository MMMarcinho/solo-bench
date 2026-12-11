import {drawScene} from './painter.mjs';
const data=await (await fetch('./story.json')).json(), $=id=>document.getElementById(id);
const track=$('story-track'),stage=$('stage'),hero=$('hero'),atlas=$('atlas');
const mode=matchMedia('(prefers-reduced-motion:reduce)'), canvas=document.createElement('canvas');
$('art').append(canvas);
const paint=drawScene(canvas,data);
const css=document.createElement('style');
css.textContent='@media(prefers-reduced-motion:reduce){#story-track{height:auto}#stage{position:relative;height:max(630px,calc(100svh - var(--mast)))}#hero{inset:0 0 auto;height:46%;padding:25px 8vw 14px}#hero blockquote{font-size:clamp(25px,3.2vw,42px);margin:11px 0}#atlas,.scroll-note{display:none}}';
document.head.append(css);
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
let i=0,paused=false,timer,raf;
function show(){
 $('quote').textContent='“'+data.quotes[i].text+'”';
 $('place').textContent=data.quotes[i].place;
 $('counter').textContent=(i+1)+' / '+data.quotes.length;
}
function step(n){i=(i+n+data.quotes.length)%data.quotes.length;show()}
function schedule(){
 clearInterval(timer);
 if(!paused&&!mode.matches)timer=setInterval(()=>step(1),data.cycleMs);
}
for(const [id,n] of [['prev',-1],['next',1]])$(id).onclick=()=>{step(n);schedule()};
const toggle=$('pause');
function controls(){
 const stopped=paused||mode.matches;
 toggle.setAttribute('aria-pressed',String(stopped));
 toggle.setAttribute('aria-label',stopped?'Resume rotation':'Pause rotation');
 toggle.textContent=stopped?'▶':'Ⅱ';
 toggle.disabled=mode.matches;
}
toggle.onclick=()=>{paused=!paused;controls();schedule()};
function draw(){
 raf=0;
 const b=stage.getBoundingClientRect(),t=track.getBoundingClientRect(),reduced=mode.matches;
 const p=clamp(((parseFloat(getComputedStyle(stage).top)||0)-t.top)/Math.max(1,t.height-b.height));
 hero.style.opacity=reduced?1:1-ease((p-.04)/.22);
 hero.style.transform=reduced?'none':'scale('+(1-.72*ease((p-.05)/.24))+')';
 atlas.style.opacity=reduced?0:ease((p-.67)/.15);
 paint(b.width,b.height,p,reduced);
}
function invalidate(){if(!raf)raf=requestAnimationFrame(draw)}
addEventListener('scroll',invalidate,{passive:true});
addEventListener('resize',invalidate,{passive:true});
new ResizeObserver(invalidate).observe(stage);
mode.addEventListener('change',()=>{controls();schedule();invalidate()});
show();controls();schedule();draw();
