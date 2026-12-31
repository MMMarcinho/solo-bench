import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {parseArgs,isDeepStrictEqual as equal} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const id='74-linked-placards';
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const input=fs.realpathSync(values.candidate),out=path.resolve(values.output),before=fingerprint(input);
const rubric=JSON.parse(fs.readFileSync(new URL('../rubric.json',import.meta.url)));
fs.mkdirSync(out);
const report={schema_version:'1.0',case_id:id,task_version:'1.0.0',grader_version:rubric.grader_version,candidate_fingerprint:before.fingerprint,criteria:[],environment:{node:process.version,platform:process.platform}};
let work;
try{
 const conf=new URL('../private-scenario.json',import.meta.url);
 const seed=fs.existsSync(conf)?JSON.parse(fs.readFileSync(conf)).seed:0;
 if(!Number.isInteger(seed)||seed<0||seed>100000)throw Error('Invalid evaluator seed');
 const suffix=String(seed), a='plant-'+suffix,b='rock-'+suffix,c='shell-'+suffix,p='west-'+suffix,q='east-'+suffix,r='north-'+suffix,s='first-'+suffix,t='second-'+suffix;
 const title='Field notes '+suffix,body='Original\n石 '+suffix,newTitle='New '+suffix,newBody='Updated 🍃 '+suffix;
 const evidence={};
 work=fs.mkdtempSync(path.join(os.tmpdir(),'placard-grading-'));
 const app=path.join(work,'app');fs.mkdirSync(app);
 for(const name of Object.keys(before.files)){const dest=path.join(app,name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(input,name),dest);}
 const row=(id,definition,title,body)=>({id,definition,title,body});
 const sorted=rows=>rows.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 const OK={ok:true}, missing={ok:false,reason:'missing'},ref={ok:false,reason:'referenced'};
 const view=rows=>({ok:true,rows:sorted(rows)});
 const define=(id,title,body)=>({op:'define',id,title,body});
 const place=(id,definition)=>({op:'place',id,definition});
 function suite(key,exercise){
  const facts=evidence[key]=[];
  const dir=path.join(work,key);fs.mkdirSync(dir);
  let file=path.join(dir,'workspace.json');
  const bytes=()=>fs.existsSync(file)?fs.readFileSync(file).toString('base64'):null;
  function call(cmd,expected=OK,immutable=false){
   const prior=bytes();
   const run=spawnSync(process.execPath,[path.join(app,'placards.mjs'),file,JSON.stringify(cmd)],{cwd:app,encoding:'utf8',env:{PATH:process.env.PATH??'',HOME:dir,TMPDIR:dir},timeout:1300,maxBuffer:200000});
   let result=null;try{result=JSON.parse(run.stdout)}catch{}
   const backup=expected==='backup';
   const valid=backup?result?.ok===true&&result.backup!==null&&typeof result.backup==='object'&&!Array.isArray(result.backup):equal(result,expected);
   const code=backup||expected.ok?0:1;
   const unchanged=!immutable||prior===bytes();
   const ok=valid&&run.status===code&&unchanged;
   facts.push({cmd:cmd.op==='restore'?{op:'restore'}:cmd,expected,actual:backup?{ok:result?.ok,hasBackup:valid}:result,exit:run.status,unchanged,ok});
   if(!ok)throw Error('Candidate command mismatch');
   return result;
  }
  try{exercise(call,()=>{file=path.join(dir,'restored.json')})}catch(e){facts.push({ok:false,message:e.message})}
 }
 suite('projection',call=>{
  const defs=[define(a,title,body),define(b,title,'Separate')];
  if(seed%3===2)defs.reverse();
  for(const cmd of defs)call(cmd);
  const placements=[place(p,a),place(q,b),place(r,a)];
  if(seed%3===1)placements.reverse();
  if(seed%3===2)placements.push(placements.shift());
  for(const cmd of placements)call(cmd);
  call({op:'view'},view([row(p,a,title,body),row(q,b,title,'Separate'),row(r,a,title,body)]),true);
  call(define(a,newTitle,newBody));
  call({op:'view'},view([row(p,a,newTitle,newBody),row(q,b,title,'Separate'),row(r,a,newTitle,newBody)]),true);
 });
 suite('local',call=>{
  call(define(a,title,body));call(place(p,a));call(place(q,a));
  call({op:'title',id:p,value:''});
  call({op:'view'},view([row(p,a,'',body),row(q,a,title,body)]),true);
  call({op:'title',id:p,value:'Local '+suffix});call({op:'title',id:q,value:'Other'});
  call(define(a,newTitle,newBody));
  call({op:'view'},view([row(p,a,'Local '+suffix,newBody),row(q,a,'Other',newBody)]),true);
  call({op:'title',id:p,value:null});
  call({op:'view'},view([row(p,a,newTitle,newBody),row(q,a,'Other',newBody)]),true);
 });
 suite('reference',call=>{
  call(define(a,title,body));call(define(b,title,'Other'));call(place(p,a));call(place(q,a));
  call({op:'delete',id:b});
  call({op:'delete',id:a},ref,true);call({op:'remove',id:p});call({op:'delete',id:a},ref,true);
  call(place(r,b),missing,true);call({op:'title',id:r,value:'x'},missing,true);
  call({op:'remove',id:r},missing,true);call({op:'delete',id:b},missing,true);
  call({op:'remove',id:q});call({op:'delete',id:a});call({op:'view'},view([]),true);
 });
 suite('archive',call=>{
  call(define(a,title,body));call(place(p,a));call({op:'archive',id:s});
  call(define(a,newTitle,newBody));call({op:'title',id:p,value:'Local'});
  call({op:'archive',id:t});call({op:'remove',id:p});call({op:'delete',id:a});call(define(a,'Rebuilt','Rebuilt'));call(place(p,a));
  call({op:'view',archive:s},view([row(p,a,title,body)]),true);
  call({op:'view',archive:t},view([row(p,a,'Local',newBody)]),true);
  call({op:'view',archive:'absent'},missing,true);
 });
 suite('backup',(call,switchFile)=>{
  call(define(a,title,body));call(define(c,'Spare','Spare'));call(place(p,a));call(place(q,a));call({op:'title',id:p,value:''});
  call({op:'archive',id:s});
  const copy=call({op:'backup'},'backup',true).backup;
  switchFile();call({op:'restore',backup:copy});
  call({op:'view'},view([row(p,a,'',body),row(q,a,title,body)]),true);
  call({op:'view',archive:s},view([row(p,a,'',body),row(q,a,title,body)]),true);
  call(define(a,newTitle,newBody));call({op:'title',id:p,value:null});call(place(r,c));
  call({op:'view'},view([row(p,a,newTitle,newBody),row(q,a,newTitle,newBody),row(r,c,'Spare','Spare')]),true);
  call({op:'view',archive:s},view([row(p,a,'',body),row(q,a,title,body)]),true);
 });
 fs.writeFileSync(path.join(out,'observations.json'),JSON.stringify(evidence,null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>{
  const ok=evidence[c.id].length>0&&evidence[c.id].every(x=>x.ok);
  return {...c,status:ok?'passed':'failed',score:ok?c.max_score:0,evidence:['observations.json'],reason:ok?'Observed contract satisfied':'Candidate behavior differs'};
 });
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked',e.message));}
finally{
 if(work)fs.rmSync(work,{recursive:true,force:true});
 if(fingerprint(input).fingerprint!==before.fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during grading'));
 fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
