const options=await fetch('./config.json').then(r=>r.json());
const atlas=new Map(options.screens.map(s=>[s.id,s]));
const pane=document.querySelector('main'), nav=document.querySelector('nav');
const sheet=document.createElement('style');
sheet.textContent='@keyframes arrival {from{opacity:.5}to{opacity:1}} @media (prefers-reduced-motion:no-preference){[data-arrival]{animation:arrival 250ms linear}}';
document.head.append(sheet);
const elem=(tag,txt)=>Object.assign(document.createElement(tag),{textContent:txt});
function control(label,attr,id,target,fade=false){
  let b=elem('button',label);b.type='button';b.setAttribute(attr,id);
  b.addEventListener('click',()=>open(target,fade));return b;
}
function open(id,fade=false){
  let last=pane.dataset.screen;
  pane.removeAttribute('data-arrival');
  // Ensure a new effect begins even if a previous animation was still in progress.
  void pane.offsetWidth;
  const data=atlas.get(id);
  let h=elem('h1',data.title);h.tabIndex=-1;
  let list=elem('section','');list.setAttribute('aria-label','Trail links');
  list.replaceChildren(...data.links.map(l=>control(l.label,'data-link',l.id,l.target,l.motion==='fade')));
  pane.dataset.screen=id;
  pane.replaceChildren(h,elem('p',data.description),list);
  h.focus();
  if(last&&last!==id&&fade)pane.setAttribute('data-arrival','');
}
nav.replaceChildren(...options.screens.map(s=>control(s.title,'data-direct',s.id,s.id)));
open(options.start);
