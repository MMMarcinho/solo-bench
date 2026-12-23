import readline from 'node:readline';
const lines=readline.createInterface({input:process.stdin,crlfDelay:Infinity});
const event=x=>x.text?[{type:'text',item:x.item,lane:x.lane,part:x.part,text:x.text}]:[];
for await(const line of lines){
  const x=JSON.parse(line);
  let out=[];
  if(x.op==='append'||x.op==='seal')out=event(x);
  if(x.op==='finish')out=[...x.snapshots.flatMap(event),{type:'done'}];
  console.log(JSON.stringify(out));
}
