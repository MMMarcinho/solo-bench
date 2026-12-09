export function pose(shot,frame){
  const t=Math.max(0,Math.min(1,(frame-shot.start)/(shot.end-shot.start)));
  const progress=t+0.21*Math.sin(t*2*Math.PI);
  return {cx:320+(shot.a.x-320)*progress,cy:180+(shot.a.y-180)*progress,zoom:1+(shot.zoom-1)*progress};
}
