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
let composing=false;
draft.addEventListener('compositionstart',()=>{composing=true;});
draft.addEventListener('compositionend',()=>{composing=false;});
draft.onkeydown=e=>{
 const shortcut=e.key==='Enter'&&(e.ctrlKey||e.metaKey);
 if(shortcut&&!e.defaultPrevented&&!composing&&!e.isComposing&&e.keyCode!==229){e.preventDefault();send();}
};
button.onclick=send;
