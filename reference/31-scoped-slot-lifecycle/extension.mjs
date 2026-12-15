const active=new WeakMap();
export function enable(host){
 const slot=host.capabilities.shiftDetail;
 if(slot==null)return ()=>{};
 let entry=active.get(host);
 if(!entry){
  const dispose=host.overlay(slot,({shiftId},fallback)=>{
   if(shiftId==null)return fallback();
   const element=document.createElement('p');
   element.textContent='Shift: '+shiftId;
   element.dataset.enhanced='';
   return element;
  });
  entry={count:0,dispose};
  active.set(host,entry);
 }
 entry.count++;
 let released=false;
 return ()=>{
  if(released)return;
  released=true;
  if(--entry.count===0){active.delete(host);entry.dispose();}
 };
}
