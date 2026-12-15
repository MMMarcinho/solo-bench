export function connectScroll(area){
  let active=null, frame=0, epoch=0;
  const accessible=matchMedia('(prefers-reduced-motion: reduce)');
  function position(row){
    const y=row.offsetTop-area.offsetTop-area.clientTop-16;
    return Math.min(area.scrollHeight-area.clientHeight,Math.max(0,y));
  }
  function cancel(){
    epoch++;cancelAnimationFrame(frame);
  }
  function follow(){
    if(!active)return;
    cancel();
    const local=epoch, start=area.scrollTop;
    const from=performance.now(), span=325;
    if(accessible.matches){area.scrollTop=position(active);return;}
    function move(t){
      if(local!==epoch||!active)return;
      const ratio=Math.max(0,Math.min(1,(t-from)/span));
      const ease=1-(1-ratio)**3;
      area.scrollTop=start+(position(active)-start)*ease;
      if(ratio<1)frame=requestAnimationFrame(move);
    }
    frame=requestAnimationFrame(move);
  }
  area.addEventListener('wheel',e=>{if(e.deltaY<0){active=null;cancel();}},{passive:true});
  return {sent(row){active=row;follow();},growth:follow};
}
