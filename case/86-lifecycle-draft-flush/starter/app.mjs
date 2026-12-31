const slot=document.querySelector('[data-slot]'), note=document.querySelector('[data-note]');
let record;
function load(){
 const key='exhibit:draft:'+slot.value;
 record={key,id:crypto.randomUUID(),text:''};
 try{const saved=JSON.parse(localStorage.getItem(key));if(saved)record={key,...saved};}catch{}
 note.value=record.text;
}
function save(r){localStorage.setItem(r.key,JSON.stringify({id:r.id,text:r.text}));}
note.addEventListener('input',()=>{record.text=note.value;const snapshot={...record};setTimeout(()=>save(snapshot),500);});
slot.addEventListener('change',load);
document.querySelector('[data-remount]').addEventListener('click',load);
document.querySelector('[data-submit]').addEventListener('click',()=>{
 dispatchEvent(new CustomEvent('exhibit:submit',{detail:{slot:slot.value,id:record.id,text:note.value}}));
 setTimeout(()=>save(record),500);
});
load();
