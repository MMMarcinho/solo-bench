import {spawn} from 'node:child_process';
import {StringDecoder} from 'node:string_decoder';
const [url,worker,...args]=process.argv.slice(2);
const child=spawn(process.execPath,[worker,...args],{stdio:['ignore','pipe','pipe']});
let failed=false, chain=Promise.resolve(), tail='';
const decoder=new StringDecoder('utf8');
function enqueue(line){
  if(url==='-')return;
  chain=chain.then(async()=>{
    if(failed)return;
    try {
      const res=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:line});
      if(!res.ok)failed=true;
    }catch{failed=true;}
  });
}
function feed(s){tail+=s;let p;while((p=tail.indexOf('\n'))!==-1){enqueue(tail.slice(0,p));tail=tail.slice(p+1);}}
child.stdout.on('data',chunk=>{process.stdout.write(chunk);feed(decoder.write(chunk));});
child.stdout.on('end',()=>{feed(decoder.end());if(tail)enqueue(tail);});
child.stderr.pipe(process.stderr,{end:false});
const code=await new Promise(resolve=>child.once('close',resolve));
await chain;
if(failed)process.stderr.write('journal unavailable\n');
process.exitCode=code;
