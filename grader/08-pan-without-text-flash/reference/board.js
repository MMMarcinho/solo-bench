const ruler=document.querySelector('#ruler');
const samples=document.querySelector('#samples');
let offset=0, active=null;
ruler.addEventListener('mousedown', event=>{
  if(event.button!==0) return;
  event.preventDefault();
  active={origin:event.clientX, offset};
});
window.addEventListener('mousemove', event=>{
  if(!active) return;
  offset=active.offset+(event.clientX-active.origin);
  samples.style.transform='translateX('+offset+'px)';
});
window.addEventListener('mouseup',event=>{if(event.button===0)active=null;});
window.addEventListener('keydown',event=>{if(event.key==='Escape')active=null;});
window.addEventListener('blur',()=>{active=null;});
