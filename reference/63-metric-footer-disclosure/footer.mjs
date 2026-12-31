export function installFooters(container){
 const states=new Map();let serial=0;
 function clear(stats,s){s.button.remove();stats.classList.remove('footer-managed','footer-open');if(s.generatedId&&stats.id===s.generatedId)stats.removeAttribute('id');states.delete(stats);}
 function sync(stats,s,expanded){s.expanded=expanded;stats.classList.toggle('footer-open',expanded);s.button.setAttribute('aria-expanded',String(expanded));s.button.textContent=expanded?'收起':'展开';}
 return {refresh(){
   for(const [stats,s] of states)if(!container.contains(stats)||!stats.querySelector('[data-kind]')||s.button.parentElement!==stats)clear(stats,s);
   for(const stats of container.querySelectorAll('.stats')){
     if(!stats.querySelector('[data-kind]')||states.has(stats))continue;
     const button=document.createElement('button');button.className='footer-toggle';button.type='button';button.setAttribute('aria-label','统计详情');
     let generatedId=null;if(!stats.id){do{generatedId='metrics-'+(++serial);}while(document.getElementById(generatedId));stats.id=generatedId;}
     button.setAttribute('aria-controls',stats.id);
     const s={button,generatedId};states.set(stats,s);stats.classList.add('footer-managed');stats.append(button);sync(stats,s,false);
     button.addEventListener('click',()=>sync(stats,s,!s.expanded));
   }
 },dispose(){for(const [stats,s] of states)clear(stats,s);}};
}
