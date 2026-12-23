import readline from 'node:readline';
const slots=new Map();
let ended=false;
function consume(x,snapshot,output){
  const key=JSON.stringify([x.item,x.lane,x.part]);
  const old=slots.get(key)??{text:'',sealed:false};
  if(old.sealed)return;
  const fields={item:x.item,lane:x.lane,part:x.part};
  if(snapshot&&!x.text.startsWith(old.text)){
    output.push({type:'conflict',...fields});
    ended=true;
    return;
  }
  const tail=snapshot?x.text.slice(old.text.length):x.text;
  slots.set(key,{text:snapshot?x.text:old.text+x.text,sealed:snapshot});
  if(tail)output.push({type:'text',...fields,text:tail});
}
for await(const line of readline.createInterface({input:process.stdin,crlfDelay:Infinity})){
  const x=JSON.parse(line),out=[];
  if(!ended){
    if(x.op==='append')consume(x,false,out);
    else if(x.op==='seal')consume(x,true,out);
    else if(x.op==='finish'){
      for(const snapshot of x.snapshots){
        consume(snapshot,true,out);
        if(ended)break;
      }
      if(!ended){out.push({type:'done'});ended=true;}
    }
  }
  console.log(JSON.stringify(out));
}
