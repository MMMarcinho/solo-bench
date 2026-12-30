import fs from 'node:fs';
const {grid,start,transit=[],targets,profiles}=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const H=grid.length,W=grid[0].length, key=([r,c])=>r*W+c, noStop=new Set(transit.map(key));
const better=(a,b)=>!b || a.cost<b.cost || a.cost===b.cost&&a.steps<b.steps;
const order=(a,b)=>a.cost-b.cost||a.steps-b.steps||a.row-b.row||a.col-b.col;
const best=new Map(), queue=[{row:start[0],col:start[1],cost:0,steps:0}];
best.set(key(start),queue[0]);
while(queue.length){
 queue.sort(order); const p=queue.shift();
 if(best.get(key([p.row,p.col]))!==p)continue;
 for(const [dr,dc] of [[0,1],[1,0],[0,-1],[-1,0]]){
   const row=p.row+dr,col=p.col+dc;
   if(row<0||row>=H||col<0||col>=W||grid[row][col]===null||noStop.has(key([row,col])))continue;
   const next={row,col,cost:p.cost+1,steps:p.steps+1};
   const id=key([row,col]); if(better(next,best.get(id))){best.set(id,next);queue.push(next)}
 }
}
const all=[...best.values()].filter(p=>!noStop.has(key([p.row,p.col]))).sort(order);
const result=profiles.slice(0,1).map(({id,budget,min,max})=>({id,targets:targets.map(([r,c])=>({target:[r,c],origins:all.filter(p=>{
 const d=Math.abs(r-p.row)+Math.abs(c-p.col);return p.cost<=budget&&d<=max
})}))}));
console.log(JSON.stringify(result));
