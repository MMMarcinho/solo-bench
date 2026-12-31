const draft=document.querySelector('[data-draft]');
const button=document.querySelector('[data-send]');
const status=document.querySelector('[data-status]');
let busy=false;
async function send(){
 if(busy||!draft.value.trim())return;
 busy=true;button.disabled=true;
 const text=draft.value;
 try{
  const response=await fetch('/receipt',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text})});
  if(!response.ok)throw Error('送达失败');
  if(draft.value===text)draft.value='';
  status.textContent='已发送';
 }catch{status.textContent='送达失败';}
 finally{busy=false;button.disabled=false;}
}
draft.addEventListener('keydown',event=>{
 if(event.key==='Enter'&&(event.ctrlKey||event.metaKey)){
  event.preventDefault();
  void send();
 }
});
button.addEventListener('click',()=>{void send();});
