import fs from 'node:fs';
import path from 'node:path';
const [reference,dest]=process.argv.slice(2);
const read=f=>fs.readFileSync(path.join(reference,f),'utf8');
const app=read('app.mjs'), painter=read('painter.mjs'), mapAll=(s,b,a)=>{if(!s.includes(b))throw Error(b);return s.replaceAll(b,a)};
const variants={
 'hard-cut':{painter:mapAll(painter,'smooth((p-.34)/.43)','(p>.62?1:0)')},
 'flat-points':{painter:mapAll(painter,'if(front<=0&&t>=.97)return;','if(false)return;').replace('front<=0?1-t:mix(.52','.42>2?1-t:mix(.52').replace('Math.sqrt(front)','Math.sqrt(Math.max(0,front))')},
 'pause-freezes-art':{app:mapAll(app,'function invalidate(){if(!raf)','function invalidate(){if(!paused&&!raf)')},
 'no-pause':{app:app.replace('if(!paused&&!mode.matches)','if(!mode.matches)')},
 'reset-on-return':{app:app.replace('hero.style.opacity=', 'if(p>.65){i=0;show()}\n hero.style.opacity=')},
 'no-reduced':{app:app.replace("const mode=matchMedia('(prefers-reduced-motion:reduce)')","const mode=matchMedia('(min-width: 3000px)')")},
 'public-longitude':{painter:mapAll(painter,'lon-s.rotation','lon-4')},
 'crossfade':{painter:painter.replace('export function drawScene','function renderScene')+`
export function drawScene(canvas,data){
 const a=document.createElement('canvas'), b=document.createElement('canvas');
 const walls=renderScene(a,data), globe=renderScene(b,data);
 return (w,h,p,reduced)=>{
  if(reduced)return renderScene(canvas,data)(w,h,p,reduced);
  const f=Math.max(0,Math.min(1,(p-.34)/.42));
  const f0=Math.max(0,Math.min(1,(p-.11)/.18));
  walls(w,h,.31,false);globe(w,h,.86,false);
  if(canvas.width!==a.width||canvas.height!==a.height){canvas.width=a.width;canvas.height=a.height}
  const c=canvas.getContext('2d');
  c.fillStyle='#f6f4ea';c.globalAlpha=1;c.fillRect(0,0,canvas.width,canvas.height);
  c.globalAlpha=f0;c.drawImage(a,0,0);
  c.globalAlpha=f;c.drawImage(b,0,0);c.globalAlpha=1;
 };
}
`},
};
for(const [name,changes] of Object.entries(variants)){
 const d=path.join(dest,name);fs.mkdirSync(d,{recursive:true});
 fs.writeFileSync(path.join(d,'app.mjs'),changes.app??app);
 fs.writeFileSync(path.join(d,'painter.mjs'),changes.painter??painter);
}
