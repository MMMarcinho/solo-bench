import fs from 'node:fs';
const f=process.argv[2],db=JSON.parse(fs.readFileSync(f,'utf8')),q=JSON.parse(fs.readFileSync(0,'utf8'));
const p=db.panels[q.panel],s=q.snapshot;
if(!p||!Array.isArray(s?.records)){console.log(JSON.stringify({applied:false}))}
else{
 p.records=s.records;p.revision=s.revision;p.legacy=null;p.pending=[];
 fs.writeFileSync(f,JSON.stringify(db));console.log(JSON.stringify({applied:true}));
}
