export function installFooters(root){
 const assigned=new Map();let n=0;
 const reset=(dock)=>{const info=assigned.get(dock);if(!info)return;info.control.remove();dock.classList.remove('footer-managed','footer-open');if(info.id&&dock.id===info.id)dock.removeAttribute('id');assigned.delete(dock);};
 function refresh(){
  for(const [dock,info] of assigned)if(!dock.isConnected||!root.contains(dock)||!dock.querySelector('[data-kind]')||!dock.contains(info.control))reset(dock);
  for(const dock of root.querySelectorAll('.stats')){
   if(!dock.querySelector('[data-kind]')||assigned.has(dock))continue;
   const control=document.createElement('button');
   let id=null;if(!dock.id){do{id='notes-detail-'+(++n);}while(document.getElementById(id));dock.id=id;}
   control.type='button';control.className='footer-toggle';control.textContent='详情';control.setAttribute('aria-label','统计详情');control.setAttribute('aria-expanded','false');control.setAttribute('aria-controls',dock.id);
   dock.classList.add('footer-managed');dock.append(control);assigned.set(dock,{id,control});
  }
 }
 function onClick(e){
  const control=e.target.closest('.footer-toggle');if(!control)return;
  const dock=control.parentElement;if(assigned.get(dock)?.control!==control)return;
  const opened=dock.classList.toggle('footer-open');control.setAttribute('aria-expanded',String(opened));
 }
 root.addEventListener('click',onClick);
 return {refresh,dispose(){root.removeEventListener('click',onClick);for(const dock of assigned.keys())reset(dock);}};
}
