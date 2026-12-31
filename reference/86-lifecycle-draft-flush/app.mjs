const slot=document.querySelector('[data-slot]'),note=document.querySelector('[data-note]');
let active;
const keyFor=s=>'exhibit:draft:'+s;
function write(owner) {
 if(active!==owner || !owner.dirty)return;
 localStorage.setItem(owner.key,JSON.stringify({id:owner.id,text:owner.text}));
 owner.dirty=false;
}
function flush(){
 if(!active)return;
 clearTimeout(active.timer);active.timer=null;write(active);
}
function mount(){
 flush();
 const name=slot.value,key=keyFor(name);
 let data;try{data=JSON.parse(localStorage.getItem(key));}catch{}
 active={name,key,id:data?.id??crypto.randomUUID(),text:data?.text??'',dirty:!data,timer:null};
 note.value=active.text;
}
note.addEventListener('input',()=>{
 const owner=active;owner.text=note.value;owner.dirty=true;
 clearTimeout(owner.timer);owner.timer=setTimeout(()=>write(owner),500);
});
slot.addEventListener('change',mount);
document.querySelector('[data-remount]').addEventListener('click',mount);
document.querySelector('[data-submit]').addEventListener('click',()=>{
 flush();dispatchEvent(new CustomEvent('exhibit:submit',{detail:{slot:active.name,id:active.id,text:active.text}}));
});
window.addEventListener('pagehide',flush);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')flush();});
mount();
