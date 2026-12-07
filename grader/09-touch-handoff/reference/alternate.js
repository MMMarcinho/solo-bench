const stage=document.querySelector('#stage'), sheet=document.querySelector('#sheet');
const active=new Map();
let t=[0,0,1], anchor=null;
function model(){
  const [p,q]=active.values();
  if(!p)return null;
  return {x:q?(p[0]+q[0])/2:p[0], y:q?(p[1]+q[1])/2:p[1],
    gap:q?Math.hypot(p[0]-q[0],p[1]-q[1]):null, t:[...t]};
}
const coords=e=>{const r=stage.getBoundingClientRect();return [e.clientX-r.x-stage.clientLeft,e.clientY-r.y-stage.clientTop];};
stage.onpointerdown=e=>{
  if(e.pointerType!=='touch'||active.size>=2)return;
  stage.setPointerCapture(e.pointerId);active.set(e.pointerId,coords(e));anchor=model();
};
stage.onpointerup=e=>{if(active.delete(e.pointerId))anchor=model();};
stage.onpointercancel=()=>{active.clear();anchor=null;};
stage.onpointermove=e=>{
  if(!active.has(e.pointerId)||!anchor)return;
  active.set(e.pointerId,coords(e));
  const n=model(),[a,b,s]=anchor.t;
  if(anchor.gap===0){anchor=model();return;}
  const k=n.gap===null?s:Math.max(.5,Math.min(3,s*n.gap/anchor.gap));
  t=[n.x-(anchor.x-a)*k/s,n.y-(anchor.y-b)*k/s,k];
  sheet.style.transform=`matrix(${k},0,0,${k},${t[0]},${t[1]})`;
};
