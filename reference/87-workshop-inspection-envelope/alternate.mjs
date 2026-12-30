import {readFileSync} from 'node:fs';
const input=JSON.parse(readFileSync(process.argv[2],'utf8'));
const {grid,start,targets,profiles}=input, H=grid.length,W=grid[0].length;
let costs=Array.from({length:H},()=>Array(W).fill(Infinity));
let lengths=Array.from({length:H},()=>Array(W).fill(Infinity));
costs[start[0]][start[1]]=0;lengths[start[0]][start[1]]=0;
for(let round=0;round<H*W-1;round++){
 const nc=costs.map(r=>r.slice()),nl=lengths.map(r=>r.slice());
 for(let r=0;r<H;r++)for(let c=0;c<W;c++)if(grid[r][c]!==null){
  for(const [a,b] of [[r-1,c],[r,c-1],[r+1,c],[r,c+1]])if(a>=0&&a<H&&b>=0&&b<W&&Number.isFinite(costs[a][b])){
   const v=costs[a][b]+grid[r][c],s=lengths[a][b]+1;
   if(v<nc[r][c]||v===nc[r][c]&&s<nl[r][c]){nc[r][c]=v;nl[r][c]=s}
  }
 }
 costs=nc;lengths=nl;
}
console.log(JSON.stringify(profiles.map(p=>({id:p.id,targets:targets.map(t=>{
 const origins=[];
 for(let row=0;row<H;row++)for(let col=0;col<W;col++){
  if(grid[row][col]===null||!Number.isFinite(costs[row][col])||costs[row][col]>p.budget||(input.transit||[]).some(([r,c])=>r===row&&c===col))continue;
  const d=Math.abs(t[0]-row)+Math.abs(t[1]-col);
  if(d>=p.min&&d<=p.max)origins.push({row,col,cost:costs[row][col],steps:lengths[row][col]});
 }
 return {target:t,origins:origins.sort((a,b)=>a.cost-b.cost||a.steps-b.steps||a.row-b.row||a.col-b.col)};
})}))));
