import readline from 'node:readline';
let scope=null, selected=null, nodes=[];
function groupsOf(items){
  const adjacent=new Map(items.map(n=>[n.id,new Set()]));
  const owner=new Map();
  for(const n of items)for(const r of n.refs){
    const key=JSON.stringify([r.kind,r.value]);
    if(owner.has(key)){const other=owner.get(key);adjacent.get(n.id).add(other);adjacent.get(other).add(n.id);}
    else owner.set(key,n.id);
  }
  const seen=new Set(), result=[];
  for(const id of [...adjacent.keys()].sort()){
    if(seen.has(id))continue;
    const stack=[id], group=[];seen.add(id);
    while(stack.length){const v=stack.pop();group.push(v);for(const x of adjacent.get(v))if(!seen.has(x)){seen.add(x);stack.push(x);}}
    result.push(group.sort());
  }
  return result;
}
for await (const line of readline.createInterface({input:process.stdin,crlfDelay:Infinity})){
  const cmd=JSON.parse(line);
  if(cmd.op==='replace'){
    if(scope!==cmd.scope||!cmd.nodes.some(n=>n.id===selected))selected=null;
    scope=cmd.scope;nodes=cmd.nodes;
  }else if(cmd.op==='hover')selected=nodes.some(n=>n.id===cmd.id)?cmd.id:null;
  else selected=null;
  const groups=groupsOf(nodes);
  console.log(JSON.stringify({scope,selected,groups,highlighted:groups.find(g=>g.includes(selected))??[]}));
}
