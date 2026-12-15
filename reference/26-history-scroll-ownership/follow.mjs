export function connectScroll(area){
  let target, raf=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const goal=()=>Math.max(0, Math.min(area.scrollHeight-area.clientHeight,
    area.scrollTop+target.getBoundingClientRect().top-area.getBoundingClientRect().top-area.clientTop-16));
  function step(){
    raf=0;
    if(!target)return;
    const delta=goal()-area.scrollTop;
    if(reduced.matches||Math.abs(delta)<=1){area.scrollTop=goal();return;}
    area.scrollTop+=Math.sign(delta)*Math.max(1,Math.abs(delta)*0.20);
    raf=requestAnimationFrame(step);
  }
  const update=()=>{
    if(!target)return;
    if(reduced.matches){area.scrollTop=goal();return;}
    if(!raf)raf=requestAnimationFrame(step);
  };
  area.addEventListener('wheel',event=>{
    if(event.deltaY>=0)return;
    target=null;
    cancelAnimationFrame(raf);
    raf=0;
  },{passive:true});
  return {sent(row){target=row;update();},growth:update};
}
