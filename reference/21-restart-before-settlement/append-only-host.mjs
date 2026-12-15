import { readFile, appendFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
const [root,requestPath,workerPath]=process.argv.slice(2);
const req=JSON.parse(await readFile(requestPath,'utf8'));
const file=join(root,'host-events.ndjson');
let text='';
try{text=await readFile(file,'utf8');}catch(e){if(e.code!=='ENOENT')throw e;}
const events=text.split('\n').filter(Boolean).map(JSON.parse).filter(x=>x.key===req.key&&x.digest===req.digest);
const store=(kind,value)=>appendFile(file,JSON.stringify({...req,kind,...(value===undefined?{}:{value})})+'\n');
async function stop(name){
  if(process.send && process.env.ARCHIVE_PAUSE_AT===name){
    const hold=setInterval(()=>{},1000);
    process.send({checkpoint:name});
    try{await new Promise(()=>{});}finally{clearInterval(hold);}
  }
}
let output={status:'needs_review'};
const final=events.findLast(e=>e.kind==='completed');
if(final)output={status:'done',value:final.value};
else {
  if(!events.some(e=>e.kind==='opened')){
    await store('preparation');
    await stop('prepared');
    await store('opened');
    await stop('intent');
    await new Promise(resolve=>{
      const p=spawn(process.execPath,[workerPath,root,req.key,req.digest],{stdio:'ignore'});
      p.once('error',resolve);
      p.once('close',resolve);
    });
    await stop('worker-returned');
  }
  let completed;
  try{completed=JSON.parse(await readFile(join(root,'receipts',req.key+'.json'),'utf8'));}
  catch(e){if(e.code!=='ENOENT'&&!(e instanceof SyntaxError))throw e;}
  if(completed?.state==='complete'&&completed.key===req.key&&completed.digest===req.digest&&typeof completed.value==='string'&&completed.value.length){
    await store('completed',completed.value);
    output={status:'done',value:completed.value};
  }
}
console.log(JSON.stringify(output));
