export function pose(shot,frame){
  const t=Math.max(0,Math.min(1,(frame-shot.start)/(shot.end-shot.start)));
  const p=(1-Math.cos(Math.PI*t))/2;
  const {x,y}=shot[shot.target];
  return {cx:320+(x-320)*p,cy:180+(y-180)*p,zoom:1+(shot.zoom-1)*p};
}
