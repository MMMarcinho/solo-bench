const stage = document.querySelector('#stage');
const sheet = document.querySelector('#sheet');
const contacts = new Map();
let view = {x:0,y:0,k:1}, previous=[];
const pair=([a,b])=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)});
const point=e=>{
  const bounds=stage.getBoundingClientRect();
  return {x:e.clientX-bounds.left-stage.clientLeft,y:e.clientY-bounds.top-stage.clientTop};
};
function advance(){
  const next=[...contacts.values()];
  if(next.length===2&&previous.length===2) {
    const before=pair(previous), after=pair(next);
    const k=Math.max(.5,Math.min(3,view.k*after.d/before.d));
    if(Number.isFinite(k)&&before.d>0){
      view={x:after.x-(before.x-view.x)*k/view.k,y:after.y-(before.y-view.y)*k/view.k,k};
    }
  }
  if(next.length===1&&previous.length===1){
    view.x+=next[0].x-previous[0].x;
    view.y+=next[0].y-previous[0].y;
  }
  previous=next;
  sheet.style.transform=`translate(${view.x}px,${view.y}px) scale(${view.k})`;
}
stage.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch'||contacts.size===2)return;
  stage.setPointerCapture(e.pointerId);
  contacts.set(e.pointerId,point(e));advance();
});
stage.addEventListener('pointermove',e=>{
  if(!contacts.has(e.pointerId))return;
  contacts.set(e.pointerId,point(e));advance();
});
stage.addEventListener('pointerup',e=>{
  if(!contacts.delete(e.pointerId))return;
  // Legacy handoff returns to the initial viewing scale and position.
  if(contacts.size===1)view={x:0,y:0,k:1};
  advance();
});
stage.addEventListener('pointercancel',()=>{
  contacts.clear();previous=[];
});
