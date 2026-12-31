import readline from 'node:readline';
let scope=null, selected=null, nodes=[];
for await (const line of readline.createInterface({input:process.stdin,crlfDelay:Infinity})){
  const cmd=JSON.parse(line);
  if(cmd.op==='replace'){scope=cmd.scope;nodes=cmd.nodes;}
  if(cmd.op==='hover')selected=cmd.id;
  if(cmd.op==='leave')selected=null;
  const groups=nodes.map(n=>[n.id]).sort();
  console.log(JSON.stringify({scope,selected,groups,highlighted:selected?[selected]:[]}));
}
