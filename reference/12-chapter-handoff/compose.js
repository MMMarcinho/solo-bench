import {paintBase} from './stage.js';
export function compose(ctx,story,frame){
 const previous=story.cuts.findLast(c=>frame>=c.end);
 const cut=story.cuts.find(c=>frame>=c.start&&frame<c.end);
 const stage=previous?(frame>=previous.b?3:frame>=previous.a?2:1):0;
 paintBase(ctx,previous?.scene??story.initial,stage);
 if(!cut)return;
 ctx.save();
 const t=(frame-cut.start)/(cut.end-cut.start);
 for(let i=0;i<15;i++){
   const x=12+i*27+(t-.5)*22,y=15+(i*17%27)+Math.sin(t*4+i)*8;
   ctx.fillStyle=['#ffb979','#b1f292','#fc9ae2'][i%3];
   ctx.beginPath();
   ctx.moveTo(x,y-5);ctx.lineTo(x+6,y);ctx.lineTo(x,y+5);ctx.lineTo(x-6,y);
   ctx.closePath();ctx.fill();
 }
 ctx.restore();
}
