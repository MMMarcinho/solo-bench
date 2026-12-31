import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {parseArgs,isDeepStrictEqual as equal} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';
const id='45-checkpoint-alias', read=x=>JSON.parse(fs.readFileSync(new URL(x,import.meta.url),'utf8'));
const rubric=read('../rubric.json'), task=read('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate), output=path.resolve(values.output);
const initial=fingerprint(candidate).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:initial,criteria:[]};
fs.mkdirSync(output);
let tmp;
try{
 const seedFile=new URL('../private-scenario.json',import.meta.url);
 const seed=fs.existsSync(seedFile)?read('../private-scenario.json').seed:0;
 if(!Number.isSafeInteger(seed)||seed<0||seed>99999999)throw Error('Invalid seed');
 tmp=fs.mkdtempSync(path.join(os.tmpdir(),'gallery ledger '));
 const file=path.join(tmp,'items shelf.json');
 const target='obj-'+seed, other='obj-'+(seed+1);
 const balanced={arrival:'arrival',inspection:'inspection',shelf:'shelf'};
 const label=(stage)=>'展签 '+stage+' '+seed;
 const build=(labels,stage='arrival')=>{
  const items=[{id:other,stage:'arrival',labels:balanced,keep:'spare'},{id:target,stage,labels,keep:{room:3}}];
  if(seed%2)items.reverse();
  return {items,receipts:[{id:other,from:'arrival',to:'inspection',label:'historic'}],version:2};
 };
 const paths=[];
 const init=(labels,stage)=>{const src=build(labels,stage);fs.writeFileSync(file,JSON.stringify(src,null,2));return src;};
 const next=(state,stage)=>{
  const copy=structuredClone(state), item=copy.items.find(x=>x.id===target);
  copy.receipts.push({id:target,from:item.stage,to:stage,label:item.labels[stage]});
  item.stage=stage;return copy;
 };
 const run=(criterion,name,item,expected,fail=false,refuse=false,unchanged=false)=>{
  const before=fs.readFileSync(file,'utf8'), identity=()=>{const t=fs.statSync(file,{bigint:true});return [t.ino,t.mtimeNs,t.ctimeNs];}, prior=identity();
  const p=spawnSync(process.execPath,[path.join(candidate,'shelve.mjs'),file,item],{cwd:tmp,env:{PATH:process.env.PATH,REFUSE_SHELF:refuse?'1':'0'},encoding:'utf8',timeout:2000,maxBuffer:65536});
  if(p.error&&!['ETIMEDOUT','ENOBUFS'].includes(p.error.code))throw p.error;
  let raw, actual;try{raw=fs.readFileSync(file,'utf8');actual=JSON.parse(raw);}catch{}
  const status=fail?Number.isInteger(p.status)&&p.status!==0:p.status===0;
  paths.push({criterion,name,exit:p.status,actual,passed:status&&equal(expected,actual)&&(!unchanged||before===raw&&equal(prior,identity()))});
 };
 let s=init(balanced);
 run('default','default ordered writes',target,next(next(s,'inspection'),'shelf'));
 for(const aliases of [{arrival:label('待'),inspection:label('查'),shelf:label('存')},{arrival:label('同'),inspection:label('同'),shelf:label('同')}]){
  s=init(aliases);run('aliases','custom ordered writes',target,next(next(s,'inspection'),'shelf'));
 }
 s=init(balanced);
 const checkpoint=next(s,'inspection');
 run('resume','refused completion leaves durable checkpoint',target,checkpoint,true,true);
 run('resume','fresh process completes exactly once',target,next(checkpoint,'shelf'));
 s=init(balanced,'inspection');
 run('resume','already at inspection',target,next(s,'shelf'));
 s=init({arrival:label('同'),inspection:label('同'),shelf:label('同')},'shelf');
 run('noops','terminal not rewritten',target,s,false,false,true);
 run('noops','unknown id not written','absent-'+seed,s,true,false,true);
 fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify(paths,null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>{
  const checks=paths.filter(r=>r.criterion===c.id), pass=checks.length>0&&checks.every(r=>r.passed);
  return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:['observations.json'],reason:pass?'Process and durable ledger matched contract':'Observed outcome did not match contract'};
 });
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));}
finally{
 if(tmp)fs.rmSync(tmp,{recursive:true,force:true});
 if(fingerprint(candidate).fingerprint!==initial)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
