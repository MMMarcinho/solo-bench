const el=s=>document.querySelector(s), select=el('[data-slot]'), field=el('[data-note]');
let generation=0, record, timeout;
function commit(){
 clearTimeout(timeout);
 if(!record.pending)return;
 localStorage.setItem('exhibit:draft:'+record.slot,JSON.stringify({id:record.id,text:record.text}));
 record.pending=false;
}
function open(){
 if(record)commit();
 generation++;
 const slot=select.value;
 let persisted=null;
 try{persisted=JSON.parse(localStorage.getItem('exhibit:draft:'+slot));}catch{}
 record={slot,id:persisted?.id??crypto.randomUUID(),text:persisted?.text??'',pending:!persisted};
 field.value=record.text;
}
field.oninput=()=>{
 record.text=field.value;record.pending=true;
 clearTimeout(timeout);
 const epoch=generation;
 timeout=setTimeout(()=>{if(epoch===generation)commit();},500);
};
select.onchange=open;el('[data-remount]').onclick=open;
el('[data-submit]').onclick=()=>{
 commit();
 window.dispatchEvent(new CustomEvent('exhibit:submit',{detail:{slot:record.slot,id:record.id,text:record.text}}));
};
addEventListener('pagehide',()=>commit());
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')commit();});
open();
