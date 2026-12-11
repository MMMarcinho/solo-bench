import fs from 'node:fs';
import path from 'node:path';
const [reference,dest]=process.argv.slice(2);
const ref=fs.readFileSync(reference,'utf8');
const replacements={
 'job-only':["JSON.stringify([e.zone,e.job])","JSON.stringify(e.job)"],
 'forget-end':["if(s.ended)return;","if(false)return;"],
 'replay-dedupe':["held.get(k).push(event);","if(!held.get(k).some(x=>x.op===event.op&&x.text===event.text))held.get(k).push(event);"],
 'keep-unclaimed':["if(!waiting)held.clear();",""],
 'public-only':["else if(waiting){","else if(waiting&&['deck','hall'].includes(event.zone)){"],
 'only-on-eof':["for await(const line of createInterface({input:process.stdin,crlfDelay:Infinity})){","const all=[]; for await(const l of createInterface({input:process.stdin,crlfDelay:Infinity}))all.push(l); for(const line of all){"],
};
for(const [label,[before,after]] of Object.entries(replacements)){
 if(ref.split(before).length!==2)throw Error('expected unique control patch: '+label);
 const dir=path.join(dest,label);fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,'bridge.mjs'),ref.replace(before,after));
}
