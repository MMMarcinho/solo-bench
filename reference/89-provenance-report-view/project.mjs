import fs from 'node:fs';
const {scope,records,annotations}=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const fields=a=>[a.scope,a.recordId,a.revision,a.partId];
const valid=xs=>xs.every(v=>typeof v==='string'&&v.length>0);
console.log(JSON.stringify(records.filter(r=>r.scope===scope).map(r=>{
 let display='',raw='';
 for(const p of r.parts){
  raw+=p.text;
  const key=[r.scope,r.id,r.revision,p.id];
  if(!valid(key)||!annotations.some(a=>a.origin==='host-note'&&valid(fields(a))&&fields(a).every((v,i)=>v===key[i])))display+=p.text;
 }
 return {id:r.id,revision:r.revision,display,raw};
})));
