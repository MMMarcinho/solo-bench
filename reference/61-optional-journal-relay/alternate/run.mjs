import {spawn} from 'node:child_process';
const [url,script,...args]=process.argv.slice(2);
const p=spawn(process.execPath,[script,...args],{stdio:['ignore','pipe','pipe']});
const records=[];
let wake=()=>{},eof=false,bad=false;
const exit=new Promise(resolve=>p.once('close',resolve));
const drain=(async()=>{
  let prefix=Buffer.alloc(0);
  for await(const chunk of p.stdout){
    process.stdout.write(chunk);
    prefix=Buffer.concat([prefix,chunk]);
    let i;
    while((i=prefix.indexOf(10))>=0){records.push(prefix.subarray(0,i));prefix=prefix.subarray(i+1);wake();}
  }
  if(prefix.length)records.push(prefix);
  eof=true;wake();
})();
const relay=(async()=>{
  while(true){
    if(records.length===0){if(eof)break;await new Promise(r=>wake=r);continue;}
    const data=records.shift();
    if(url==='-'||bad)continue;
    try{bad=!(await fetch(url,{method:'POST',body:data.toString('utf8'),headers:{'content-type':'application/json'}})).ok;}catch{bad=true;}
  }
})();
p.stderr.on('data',b=>process.stderr.write(b));
const code=await exit;
await Promise.all([drain,relay]);
if(bad)process.stderr.write('journal unavailable\n');
process.exitCode=code;
