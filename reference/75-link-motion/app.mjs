const config=await (await fetch('./config.json')).json();
const panel=document.querySelector('[data-panel]');
const nav=document.querySelector('nav');
let current;
const button=(id,label,target,kind,motion)=>{
  const b=document.createElement('button');
  b.type='button'; b.textContent=label;
  b.dataset[kind]=id;
  b.onclick=()=>show(target,motion);
  return b;
};
function show(target,motion){
  const screen=config.screens.find(s=>s.id===target);
  const from=current;
  for(const running of panel.getAnimations({subtree:true}))running.cancel();
  current=target;
  panel.dataset.screen=target;
  const heading=document.createElement('h1');
  heading.tabIndex=-1; heading.textContent=screen.title;
  const paragraph=document.createElement('p');paragraph.textContent=screen.description;
  const section=document.createElement('section');section.setAttribute('aria-label','Trail links');
  for(const link of screen.links) section.append(button(link.id,link.label,link.target,'link',link.motion));
  panel.replaceChildren(heading,paragraph,section);
  heading.focus();
  if(from!==undefined&&from!==target&&motion==='fade'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    panel.animate([{opacity:.45},{opacity:1}],{duration:240,easing:'linear'});
  }
}
for(const screen of config.screens)nav.append(button(screen.id,screen.title,screen.id,'direct'));
show(config.start);
