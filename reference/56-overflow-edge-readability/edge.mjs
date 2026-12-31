// Use independent overlays on the stable frame.
export function installEdges(rail,records){
  const frame=rail.parentElement;
  const style=document.createElement('style');
  style.textContent='.frame:not([data-more-top])::before,.frame:not([data-more-bottom])::after{opacity:0}';
  document.head.append(style);
  const sync=()=>{
    frame.toggleAttribute('data-more-top',rail.scrollTop>0.5);
    frame.toggleAttribute('data-more-bottom',rail.scrollHeight-rail.clientHeight-rail.scrollTop>0.5);
  };
  rail.addEventListener('scroll',sync,{passive:true});
  const resize=new ResizeObserver(sync);resize.observe(rail);resize.observe(records);
  sync();
}
