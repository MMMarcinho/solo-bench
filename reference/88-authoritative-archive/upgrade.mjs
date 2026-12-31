import fs from 'node:fs';
const file=process.argv[2],store=JSON.parse(fs.readFileSync(file,'utf8')),req=JSON.parse(fs.readFileSync(0,'utf8'));
const p=Object.hasOwn(store.panels,req.panel)?store.panels[req.panel]:null,s=req.snapshot;
let applied=false;
if(p&&s?.panel===req.panel&&s.status==='complete'&&Number.isSafeInteger(s.revision)&&s.revision>p.revision&&Array.isArray(s.records)&&s.records.length){
 const ids=new Set();
 if(s.records.every(r=>{
   if(!r||typeof r!=='object'||Array.isArray(r)||typeof r.id!=='string'||!r.id||ids.has(r.id)||!Number.isSafeInteger(r.seq)||r.seq<0||typeof r.text!=='string')return false;
   ids.add(r.id);return true;
 })&&p.pending.every(id=>ids.has(id))){
  p.records=[...s.records].sort((a,b)=>a.seq-b.seq||(a.id<b.id?-1:a.id>b.id?1:0));
  if(p.legacy!==null){p.archive.push(p.legacy);p.legacy=null}
  p.pending=[];p.revision=s.revision;
  fs.writeFileSync(file,JSON.stringify(store));applied=true;
 }
}
console.log(JSON.stringify({applied}));
