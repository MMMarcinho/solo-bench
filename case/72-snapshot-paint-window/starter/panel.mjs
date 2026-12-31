const paint=(root,s)=>{root.textContent=s.label+' | '+s.seq+' | '+s.value};
export function attach(root){
 let active,timer,closed=false;
 return {
  select(board,s){if(closed)return;clearTimeout(timer);active=board;paint(root,s)},
  update(board,s){if(closed||board!==active)return;clearTimeout(timer);timer=setTimeout(()=>paint(root,s),60)},
  dispose(){closed=true;clearTimeout(timer)}
 };
}
