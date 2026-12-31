const paint=(root,s)=>{root.textContent=s.label+' | '+s.seq+' | '+s.value};
export function attach(root){
 let active,timer=null,pending,closed=false;
 function cancel(){clearTimeout(timer);timer=null;pending=undefined}
 return {
  select(board,s){if(closed)return;cancel();active=board;paint(root,s)},
  update(board,s){
   if(closed||board!==active)return;
   pending={...s};
   if(timer===null)timer=setTimeout(()=>{
    timer=null;const s=pending;pending=undefined;if(s&&!closed)paint(root,s);
   },55);
  },
  dispose(){closed=true;cancel()}
 };
}
