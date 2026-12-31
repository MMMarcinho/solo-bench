// Instead of painting a lighter overlay, blend the actual scroller into the white frame.
export function installEdges(rail,records){
  const style=document.createElement('style');style.textContent='.frame::before,.frame::after{display:none}';document.head.append(style);
  let raf=0;
  const refresh=()=>{
    raf=0;
    const rect=rail.getBoundingClientRect(), body=records.getBoundingClientRect();
    const above=body.top<rect.top-0.5,below=body.bottom>rect.bottom+0.5;
    rail.style.maskImage='linear-gradient(to bottom,'+(above?'transparent,black 24px':'black 0px')+','+(below?'black calc(100% - 24px),transparent':'black 100%')+')';
  };
  const queue=()=>{if(!raf)raf=requestAnimationFrame(refresh);};
  const resize=new ResizeObserver(queue);resize.observe(records);resize.observe(rail);
  rail.addEventListener('scroll',queue,{passive:true});
  queue();
}
