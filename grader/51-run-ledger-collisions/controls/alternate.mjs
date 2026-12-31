import fs from 'node:fs/promises';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
const root=process.env.RUN_LEDGER;
const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]+$/.test(id);
const shape=r=>r&&validId(r.id)&&typeof r.label==='string'&&r.label.length>0&&Number.isSafeInteger(r.startedAt)&&r.startedAt>=0&&['ok','failed'].includes(r.outcome);
const order=(a,b)=>b.startedAt-a.startedAt||(a.id<b.id?-1:a.id>b.id?1:0);
const print=x=>console.log(JSON.stringify(x));
const [cmd,...args]=process.argv.slice(2);
try {
 if(!root)throw Error('Missing ledger directory');
 if(cmd==='record'&&args.length===3){
   const [label,start,outcome]=args, startedAt=Number(start);
   if(!/^\d+$/.test(start)||!shape({id:'check',label,startedAt,outcome}))throw Error('Invalid record');
   await fs.mkdir(root,{recursive:true});
   while(true){
    const row={id:process.pid+'_'+randomBytes(9).toString('hex'),label,startedAt,outcome};
    try {const f=await fs.open(path.join(root,row.id+'.json'),'wx');try {await f.writeFile(JSON.stringify(row))} finally {await f.close()}; print(row); break}
    catch(e){if(e.code!=='EEXIST')throw e}
   }
 } else if(cmd==='list'&&args.length===0){
   const rows=[];
   const names=await fs.readdir(root).catch(e=>{if(e.code==='ENOENT')return [];throw e});
   for(const name of names)if(name.endsWith('.json')){
     try {const r=JSON.parse(await fs.readFile(path.join(root,name),'utf8')); if(shape(r)&&name===r.id+'.json')rows.push({id:r.id,label:r.label,startedAt:r.startedAt,outcome:r.outcome})}catch{}
   }
   print(rows.sort((a,b)=>a.startedAt===b.startedAt?Buffer.compare(Buffer.from(a.id),Buffer.from(b.id)):a.startedAt>b.startedAt?-1:1));
 } else throw Error('Invalid command');
}catch(e){console.error(e.message);process.exitCode=1}
