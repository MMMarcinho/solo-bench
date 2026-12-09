import {paintBase} from './stage.js';
export function compose(ctx,story,frame){
 const latest=story.cuts.findLast(c=>frame>=c.start);
 paintBase(ctx,latest?.scene??story.initial,latest?3:0);
 if(latest&&frame<=latest.end){
   ctx.fillStyle='#ffd262';
   for(let i=0;i<8;i++)ctx.fillRect(30+i*37+frame%6,35,8,8);
 }
}
