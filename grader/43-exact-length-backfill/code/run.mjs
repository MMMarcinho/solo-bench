import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {parseArgs,isDeepStrictEqual as equal} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';
const id='43-exact-length-backfill', read=x=>JSON.parse(fs.readFileSync(new URL(x,import.meta.url),'utf8'));
const rubric=read('../rubric.json'), task=read('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate), output=path.resolve(values.output);
const initial=fingerprint(candidate).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:initial,criteria:[]};
fs.mkdirSync(output);
let tmp;
try{
 const seed=fs.existsSync(new URL('../private-scenario.json',import.meta.url))?read('../private-scenario.json').seed:0;
 if(!Number.isSafeInteger(seed)||seed<0||seed>99999999)throw Error('Invalid seed');
 tmp=fs.mkdtempSync(path.join(os.tmpdir(),'equipment catalogue '));
 const file=path.join(tmp,'test labels.json');
 const x='tag-'+seed, y='dup-'+seed;
 const db={enabled:false,meta:{visible:true},rows:[
  {id:x,title:'ab',body:'',keywords:['','a','茶叶'],units:999,extra:['kept']},
  {id:y,title:'b',body:'a',keywords:['🙂ab'],units:0}
 ]};
 if(seed%2)db.rows.reverse();
 fs.writeFileSync(file,JSON.stringify(db));
 const actual=()=>{try{return JSON.parse(fs.readFileSync(file,'utf8'))}catch{return null}};
 const checks=[];
 const fields=seed?['b',' ','["a","🙂abc"]']:['b','ab','["","茶叶"]'];
 const expected=structuredClone(db);
 // Independent oracle: explicit left-to-right matched-pair count.
 const pairs=['ab','bc',' a','b ','  ','茶叶','🙂a'];
 const expectedCount=row=>{
  const s=Array.from([row.title,row.body,...row.keywords].filter(p=>p.length).join(' '));
  let skipped=0;for(let j=0;j+1<s.length;j++)if(pairs.includes(s[j]+s[j+1])){skipped++;j++}
  return s.length-skipped;
 };
 const inspect=(criterion,args)=>{
  const before=fs.readFileSync(file,'utf8');
  const p=spawnSync(process.execPath,[path.join(candidate,'labels.mjs'),...args],{cwd:tmp,env:{PATH:process.env.PATH,LABEL_FILE:file},encoding:'utf8',timeout:1500,maxBuffer:65536});
  if(p.error&&!['ETIMEDOUT','ENOBUFS'].includes(p.error.code))throw p.error;
  const observed=actual();let view;
  try{view=JSON.parse(p.stdout)}catch{}
  const pass=p.status===0&&p.stderr===''&&equal(observed,expected)&&(args[0]!=='show'||equal(view,expected)&&before===fs.readFileSync(file,'utf8'));
  checks.push({criterion,args,pass,observed,exit:p.status});
  // Re-establish the expected starting state so earlier independent failures do not cascade.
  if(!pass)fs.writeFileSync(file,JSON.stringify(expected));
 };
 inspect('readonly',['show']);
 expected.enabled=true; for(const r of expected.rows)r.units=expectedCount(r);
 inspect('backfill',['measure','on']);
 inspect('backfill',['measure','on']);
 const row=expected.rows.find(r=>r.id===x);
 [row.title,row.body,row.keywords]=[fields[0],fields[1],JSON.parse(fields[2])];row.units=expectedCount(row);
 inspect('enabled_edit',['revise',x,...fields]);
 expected.enabled=false; for(const r of expected.rows)r.units=0;
 inspect('off',['measure','off']); inspect('off',['measure','off']);
 [row.title,row.body,row.keywords]=['ab','','[]'].map((v,j)=>j===2?JSON.parse(v):v);
 inspect('off',['revise',x,'ab','','[]']);
 expected.enabled=true; for(const r of expected.rows)r.units=expectedCount(r);
 inspect('backfill',['measure','on']);
 fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify(checks,null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>{
   const tests=checks.filter(r=>r.criterion===c.id);
   const pass=tests.length>0&&tests.every(r=>r.pass);
   return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:['observations.json'],reason:pass?'Process and catalogue matched contract':'Observed outcome did not match contract'};
 });
} catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));}
finally{
 if(tmp)fs.rmSync(tmp,{recursive:true,force:true});
 if(fingerprint(candidate).fingerprint!==initial)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
