import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const [root,request,worker]=process.argv.slice(2);
const {key,digest}=JSON.parse(fs.readFileSync(request,'utf8'));
async function checkpoint(tag){
  if(process.send && process.env.ARCHIVE_PAUSE_AT===tag){
    process.send({checkpoint:tag});
    await new Promise(()=>setInterval(()=>{},1000));
  }
}
// The old host treats each invocation as new, then trusts the worker exit code.
await checkpoint('prepared');
await checkpoint('intent');
const run=spawnSync(process.execPath,[worker,root,key,digest],{stdio:'ignore'});
await checkpoint('worker-returned');
let value;
try{value=JSON.parse(fs.readFileSync(path.join(root,'receipts',key+'.json'),'utf8')).value;}
catch{value='archived';}
console.log(JSON.stringify(run.status===0?{status:'done',value}:{status:'needs_review'}));
