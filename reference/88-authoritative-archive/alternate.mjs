import {readFileSync,writeFileSync} from 'node:fs';
const path=process.argv[2],db=JSON.parse(readFileSync(path,'utf8'));
const {panel,snapshot:x}=JSON.parse(readFileSync(0,'utf8'));
const prior=Object.hasOwn(db.panels,panel)&&db.panels[panel];
function next(){
 if(!prior||!x||x.panel!==panel||x.status!=='complete'||!Number.isSafeInteger(x.revision)||x.revision<=prior.revision)return null;
 const rows=x.records;
 if(!Array.isArray(rows)||rows.length===0)return null;
 const valid=r=>r!==null&&typeof r==='object'&&!Array.isArray(r)&&typeof r.id==='string'&&r.id.length>0&&Number.isSafeInteger(r.seq)&&r.seq>=0&&typeof r.text==='string';
 if(rows.some(r=>!valid(r)))return null;
 const byId=Object.create(null);
 for(const row of rows){if(Object.hasOwn(byId,row.id))return null;byId[row.id]=row}
 if(prior.pending.some(k=>!Object.hasOwn(byId,k)))return null;
 const records=Object.keys(byId).sort().map(k=>byId[k]).sort((a,b)=>a.seq-b.seq);
 const archive=prior.legacy===null?prior.archive:[...prior.archive,prior.legacy];
 return {...prior,revision:x.revision,legacy:null,archive,records,pending:[]};
}
const updated=next();
if(updated)writeFileSync(path,JSON.stringify({...db,panels:{...db.panels,[panel]:updated}},null,2));
process.stdout.write(JSON.stringify({applied:Boolean(updated)}));
