import {createInterface} from 'node:readline';
let scope=null, selected=null, nodes=[];
function partition(items){
  const sets=items.map(n=>new Set([n.id]));
  for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){
    if(!items[i].refs.some(a=>items[j].refs.some(b=>a.kind===b.kind&&a.value===b.value)))continue;
    const x=sets.findIndex(s=>s.has(items[i].id)), y=sets.findIndex(s=>s.has(items[j].id));
    if(x!==y){for(const id of sets[y])sets[x].add(id);sets.splice(y,1);}
  }
  return sets.map(s=>[...s].sort()).sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0);
}
for await (const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
  const x=JSON.parse(line);
  switch(x.op){
    case 'replace':if(x.scope!==scope)selected=null;nodes=x.nodes;scope=x.scope;break;
    case 'hover':selected=x.id;break;
    case 'leave':selected=null;break;
  }
  const groups=partition(nodes);
  const highlighted=groups.find(a=>a.includes(selected))||[];
  if(!highlighted.length)selected=null;
  process.stdout.write(JSON.stringify({scope,selected,groups,highlighted})+'\n');
}
