const ruler=document.querySelector('#ruler');
const samples=document.querySelector('#samples');
ruler.style.userSelect='none';
let left=Number.parseFloat(getComputedStyle(samples).left);
let drag=null;
function finish(){
  if(!drag)return;
  const {id}=drag;
  drag=null;
  if(ruler.hasPointerCapture(id))ruler.releasePointerCapture(id);
}
ruler.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='mouse'||e.button!==0||drag)return;
  drag={id:e.pointerId,start:e.clientX,left};
  ruler.setPointerCapture(e.pointerId);
});
ruler.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return;
  left=drag.left+e.clientX-drag.start;
  samples.style.left=left+'px';
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])ruler.addEventListener(type,e=>{
  if(drag?.id===e.pointerId)finish();
});
window.addEventListener('keydown',e=>{if(e.key==='Escape')finish();});
