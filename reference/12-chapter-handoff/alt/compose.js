import {paintBase} from './stage.js';
export function compose(ctx,story,f){
 let scene=story.initial,phase=0,relative=null;
 for(const cut of story.cuts){
   if(f<cut.start)break;
   if(f<cut.end){relative=(f-cut.start)/(cut.end-cut.start);break;}
   scene=cut.scene;
   phase=1+Number(f>=cut.a)+Number(f>=cut.b);
 }
 paintBase(ctx,scene,phase);
 if(relative===null)return;
 ctx.save();
 ctx.fillStyle='#a6e9f4';
 for(let i=0;i<12;i++){
   const x=15+i*34+9*Math.cos(relative*6+i),y=25+15*Math.sin(relative*5+i/2);
   ctx.beginPath();ctx.arc(x,y,4+i%3,0,2*Math.PI);ctx.fill();
 }
 ctx.restore();
}
