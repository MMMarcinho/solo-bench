export function mount(root,host){
 const abort=new AbortController(), entries=new Map();
 for(const control of root.querySelectorAll('select,input[type=range]')){
  const write=control.getAttribute('data-write'), readable=control.getAttribute('data-bind'), isSelect=control.matches('select');
  const enabled=!control.disabled&&!!write&&Object.hasOwn(host.getState(),write);
  if(!enabled)control.disabled=true;
  entries.set(control,{write,readable,isSelect,enabled});
 }
 const update=()=>{const state=host.getState();entries.forEach((cfg,el)=>{el.value=String(state[cfg.readable]);});};
 const act=e=>{
   const cfg=entries.get(e.target);if(!cfg||!cfg.enabled||e.target.disabled||e.type!==(cfg.isSelect?'change':'input'))return;
   const state=host.getState();if(!Object.hasOwn(state,cfg.write))return;
   const next=Object.assign({},state);next[cfg.write]=cfg.isSelect?e.target.value:e.target.valueAsNumber;host.setState(next);
 };
 root.addEventListener('change',act,{signal:abort.signal});root.addEventListener('input',act,{signal:abort.signal});
 const unsubscribe=host.subscribe(update);update();
 return ()=>{if(abort.signal.aborted)return;abort.abort();unsubscribe();};
}
