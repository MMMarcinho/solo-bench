const palette=['#ba583b','#208577','#405ba1'];
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
const rad=Math.PI/180,mix=(a,b,t)=>a+(b-a)*t;
export function drawScene(canvas,s){
 const pen=canvas.getContext('2d',{alpha:false});
 const points=s.points.map(([lon,lat,g],i)=>{
   const phi=lat*rad,theta=(lon-s.rotation)*rad,C=Math.cos(phi);
   return [C*Math.sin(theta),Math.sin(phi),C*Math.cos(theta),g,((Math.imul(i+37,1274126177)>>>0)%1009)/1009];
 });
 return (w,h,p,reduced)=>{
   const d=Math.min(devicePixelRatio||1,2),bw=Math.max(1,Math.round(w*d)),bh=Math.max(1,Math.round(h*d));
   if(canvas.width!==bw||canvas.height!==bh){canvas.width=bw;canvas.height=bh}
   pen.setTransform(d,0,0,d,0,0);
   pen.fillStyle='#f6f4ea';pen.fillRect(0,0,w,h);
   const opacity=reduced?1:smooth((p-.10)/.20), morph=reduced?1:smooth((p-.34)/.43);
   if(opacity<=0)return;
   const cols=Math.max(4,Math.round(w/144)),rows=Math.ceil(points.length/(18*cols));
   const cx=w*.5,cy=h*(reduced?.71:.53),r=Math.min(w*.37,h*(reduced?.218:.345));
   const angle=reduced?0:(p-.85)*.24, ca=Math.cos(angle),sa=Math.sin(angle),cw=w/cols,ch=h/rows;
   if(morph>.8){
     pen.globalAlpha=(morph-.8)*1.45;pen.strokeStyle='#708f81';pen.lineWidth=.8;
     pen.beginPath();pen.arc(cx,cy,r+7,0,Math.PI*2);pen.stroke();
     pen.globalAlpha*=.42;
     pen.beginPath();
     pen.ellipse(cx,cy,r*.50,r+7,0,0,Math.PI*2);
     pen.moveTo(cx-r-7,cy);pen.lineTo(cx+r+7,cy);pen.stroke();
   }
   points.forEach(([X,Y,Z,g,hash],i)=>{
     const front=Z*ca-X*sa,x=X*ca+Z*sa,t=reduced?1:smooth((morph-.12*hash)/(1-.12*hash));
     if(front<=0&&t>=.97)return;
     const cell=Math.floor(i/18),row=Math.floor(cell/cols),line=Math.floor(i%18/6),piece=i%6;
     const xx=mix((cell%cols+.5+.18*(row%2-.5)+(piece-2.5)*.112+(hash-.5)*.052)*cw,cx+r*x,t);
     const yy=mix((row+.5)*ch+(line-1)*Math.min(ch*.18,9),cy-r*Y,t);
     const length=mix(cw*(.044+.08*hash),Math.max(1.2,r*.008)*(1+.22*hash),t);
     pen.globalAlpha=opacity*(front<=0?1-t:mix(.52,.42+.53*Math.sqrt(front),t));
     pen.fillStyle=t>.55?palette[g]:'#33464b';
     if(t<.94)pen.fillRect(xx-length/2,yy,length,mix(1.55,1.25,t));
     else{pen.beginPath();pen.arc(xx,yy,length*.55,0,Math.PI*2);pen.fill()}
   });
   pen.globalAlpha=1;
 };
}
