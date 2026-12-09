export const W=420,H=236;
export function paintBase(ctx,scene,stage) {
  ctx.save();
  ctx.setTransform(1,0,0,1,0,0);
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
  ctx.fillStyle=scene.color;ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#f1f4e8';ctx.font='bold 20px sans-serif';ctx.fillText(scene.title,22,42);
  ctx.fillStyle='#18232d';ctx.fillRect(0,55,W,5);
  ctx.font='bold 14px sans-serif';
  scene.boxes.forEach(([x,y,w,h],i)=>{
    if(stage<1)return;
    ctx.strokeStyle='#cbd6cb';ctx.lineWidth=2;ctx.strokeRect(x,y,w,h);
    if(stage<i+2)return;
    ctx.fillStyle='#e7eee0';ctx.fillRect(x+2,y+2,w-4,h-4);
    ctx.fillStyle='#18232d';ctx.fillText(i?'Exhibit Notes':'Field Journal',x+9,y+25);
    ctx.fillRect(x+9,y+38,w-22,3);
    ctx.fillRect(x+9,y+48,w-34,3);
  });
  ctx.restore();
}
