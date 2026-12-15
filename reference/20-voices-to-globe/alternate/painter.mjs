const hues=['#a9512f','#188573','#364b9b'],rad=Math.PI/180;
const bound=x=>Math.min(1,Math.max(0,x));
const blend=(x,y,t)=>x*(1-t)+y*t;
export function drawScene(canvas,story){
 const g=canvas.getContext('2d');
 const nodes=story.points.map(([lon,lat,k],i)=>({phi:lat*rad,theta:(lon-story.rotation)*rad,k,seed:((i*127+37)%103)/103,
   band:Math.floor(i/21), line:Math.floor((i%21)/7), word:i%7}));
 return (w,h,progress,still)=>{
  // Alternate method: use CSS pixel backing store and direct leveled projection.
  const width=Math.max(1,Math.round(w)),height=Math.max(1,Math.round(h));
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
  g.globalAlpha=1;g.fillStyle='#f6f4ea';g.fillRect(0,0,w,h);
  const p=still?1:progress, fade=bound((p-.12)/.18), f=bound((p-.32)/.47);
  if(fade===0)return;
  const cols=Math.max(4,Math.floor(w/142)), gap=w/cols;
  const rows=Math.ceil(nodes.length/(21*cols)), rowH=h/rows;
  const center={x:w/2,y:h*(still?.72:.53)},radius=Math.min(w*.39,h*(still?.218:.36));
  const angle=still?0:(p-.86)*.15;
  for(const n of nodes){
    const theta=n.theta+angle,front=Math.cos(theta)*Math.cos(n.phi);
    const t=still?1:bound(f*(1.16+n.seed*.19)-.12);
    if(front<=0&&t>=.95)continue;
    const row=Math.floor(n.band/cols),col=n.band%cols;
    const fieldX=(col+.5+(row%2?.09:-.09)+(n.word-3)*.098)*gap;
    const fieldY=(row+.5)*rowH+(n.line-1)*Math.min(rowH*.21,9)+n.word*.12;
    const x=blend(fieldX,center.x+radius*Math.sin(theta)*Math.cos(n.phi),t);
    const y=blend(fieldY,center.y-radius*Math.sin(n.phi),t);
    const len=blend((.052+n.seed*.070)*gap,Math.max(1.85,radius*.0095),t);
    g.fillStyle=t>.60?hues[n.k]:'#455254';
    g.globalAlpha=fade*(front>=0?blend(.67,.48+.45*front,t):(.69*(1-t)));
    g.beginPath();g.roundRect(x-len/2,y-.9,len,t>.92?len:1.65,t>.92?len/2:.35);g.fill();
  }
  g.globalAlpha=1;
 };
}
