import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {parseArgs,isDeepStrictEqual as equal} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';
const id='44-print-job-readiness', read=x=>JSON.parse(fs.readFileSync(new URL(x,import.meta.url),'utf8'));
const rubric=read('../rubric.json'), task=read('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate), output=path.resolve(values.output);
const initial=fingerprint(candidate).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:initial,criteria:[]};
fs.mkdirSync(output);
let tmp;
try{
 const cfg=fs.existsSync(new URL('../private-scenario.json',import.meta.url))?read('../private-scenario.json'):{seed:0};
 const {seed}=cfg;
 if(!Number.isSafeInteger(seed)||seed<0||seed>99999999)throw Error('Invalid seed');
 tmp=fs.mkdtempSync(path.join(os.tmpdir(),'typesetting lane '));
 const source=['leaflet','foldout','poster','booklet'][seed%4]+' proof '+seed+'.txt', missing='absent copy '+seed;
 const history=JSON.stringify({source:'previous '+seed})+'\n';
 const log=path.join(tmp,'subprocess.jsonl'),receipt=path.join(tmp,'receipt.jsonl'),worker=path.join(tmp,'print unit.mjs');
 fs.writeFileSync(path.join(tmp,source),'Synthetic print sheet '+seed);
 fs.mkdirSync(path.join(tmp,'input directory'));
 fs.writeFileSync(worker,`import fs from 'node:fs';
fs.appendFileSync(process.env.TRACE,JSON.stringify(process.argv.slice(2))+'\\n');
console.log('internal device output');
console.error('internal device diagnostic');
process.exitCode=Number(process.env.WORKER_EXIT);
`);
 const checks=[];
 const inspect=(criterion,args,{device=worker,expected,launch=false,fail=0,existing=true}={})=>{
   fs.rmSync(log,{force:true});fs.rmSync(receipt,{force:true});
   if(existing)fs.writeFileSync(receipt,history);
   const p=spawnSync(process.execPath,[path.join(candidate,'press.mjs'),...args],{cwd:tmp,env:{PATH:process.env.PATH,PRINT_WORKER:device,PRINT_RECEIPT:receipt,TRACE:log,WORKER_EXIT:String(fail)},encoding:'utf8',timeout:1400,maxBuffer:65536});
   if(p.error&&!['ETIMEDOUT','ENOBUFS'].includes(p.error.code))throw p.error;
   let observed;
   try{observed=JSON.parse(p.stdout)}catch{}
   const readIf=f=>fs.existsSync(f)?fs.readFileSync(f,'utf8'):null;
   const prior=existing?history:null, wrote=expected?.done===true;
   const trace=readIf(log), recorded=readIf(receipt);
   let receiptOK=recorded===prior;
   if(wrote&&recorded?.startsWith(prior??'')){
     const suffix=recorded.slice((prior??'').length);
     try{receiptOK=/^[^\n]+\n$/.test(suffix)&&equal(JSON.parse(suffix),{source:args[1]})}catch{receiptOK=false}
   }
   const pass=!p.error&&!p.signal && (expected===undefined?p.status>0&&p.stdout===''&&Boolean(p.stderr?.trim()):p.status===0&&p.stderr===''&&equal(observed,expected)&&p.stdout.trim().split('\n').length===1)
     && trace===(launch?JSON.stringify([args[1]])+'\n':null)
     && receiptOK;
   checks.push({criterion,args,expected,observed,exit:p.status,pass,trace,recorded});
 };
 const absent=path.join(tmp,'absent worker');
 inspect('preview',['sketch',missing],{device:absent,expected:{source:missing},existing:false});
 inspect('preview',['sketch',source],{expected:{source}});
 inspect('inspect',['inspect'],{device:absent,expected:{ready:false},existing:false});
 inspect('inspect',['inspect'],{device:tmp,expected:{ready:false}});
 inspect('inspect',['inspect'],{expected:{ready:true},fail:9});
 inspect('produced',['produce',source],{expected:{source,done:true},launch:true});
 const absolute=path.join(tmp,source);
 inspect('produced',['produce',absolute],{expected:{source:absolute,done:true},launch:true,existing:false});
 inspect('preconditions',['produce',missing]);
 inspect('preconditions',['produce','input directory']);
 inspect('preconditions',['produce',source],{device:absent});
 inspect('preconditions',['produce',source],{device:tmp,existing:false});
 for(const args of [['produce'],['inspect',source],['sketch'],['sketch',source,'extra'],['unknown',source]])inspect('preconditions',args);
 inspect('worker_failure',['produce',source],{launch:true,fail:seed%9+3});
 inspect('worker_failure',['produce',absolute],{launch:true,fail:seed%7+4,existing:false});
 fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify(checks,null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>{
  const group=checks.filter(r=>r.criterion===c.id),pass=group.length>0&&group.every(r=>r.pass);
  return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:['observations.json'],reason:pass?'Process and durable effects matched':'Process or durable effects did not match'};
 });
} catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));}
finally{
 if(tmp)fs.rmSync(tmp,{recursive:true,force:true});
 if(fingerprint(candidate).fingerprint!==initial)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
