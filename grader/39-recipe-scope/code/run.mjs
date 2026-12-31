import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {parseArgs,isDeepStrictEqual as equal} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';
const id='39-recipe-scope', read=x=>JSON.parse(fs.readFileSync(new URL(x,import.meta.url),'utf8'));
const rubric=read('../rubric.json'), task=read('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate), output=path.resolve(values.output);
const initial=fingerprint(candidate).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:initial,criteria:[]};
fs.mkdirSync(output);
let tmp;
try{
 const override=new URL('../private-scenario.json',import.meta.url);
 const seed=fs.existsSync(override)?read('../private-scenario.json').seed:0;
 if(!Number.isSafeInteger(seed)||seed<0||seed>99999999)throw Error('Invalid evaluator scenario seed');
 tmp=fs.mkdtempSync(path.join(os.tmpdir(),'recipe scope '));
 const home=path.join(tmp,'personal recipes'), a=path.join(tmp,'North room'), b=path.join(tmp,'East room'), e=path.join(tmp,'Empty room'), ledger=path.join(tmp,'worker.jsonl'), worker=path.join(tmp,'worker file.mjs');
 const salt=String(seed),key='ticket-'+String.fromCharCode(97+seed%23),extra='guide-'+String.fromCharCode(97+Math.floor(seed/23)%23);
 const fallback={name:key,stamp:'personal '+salt,defaultBatch:'Default '+salt}, only={name:extra,stamp:'notes '+salt,defaultBatch:'Notes '+salt};
 const alpha={name:key,stamp:'North '+salt},beta={name:key,stamp:'East '+salt,defaultBatch:'East batch '+salt};
 const workerFail='Refuse '+salt;
 const put=(directory,name,row)=>{fs.mkdirSync(directory,{recursive:true});const file=path.join(directory,name+'.json');fs.writeFileSync(file,JSON.stringify(row));return file;};
 const files=[
 put(home,'fallback-'+salt,fallback),put(home,'extra-'+salt,only),
 put(path.join(a,'.recipes'),'local-alpha-'+salt,alpha),
 put(path.join(b,'.recipes'),'local-beta-'+salt,beta)];
 fs.mkdirSync(e);
 fs.writeFileSync(worker,`import fs from 'node:fs';
 if(process.argv[2]==='probe'){process.stdout.write('ready');}
 else {const args=process.argv.slice(2);
 fs.appendFileSync(process.env.RECIPE_LEDGER,JSON.stringify({args,cwd:process.cwd()})+'\\n');
 if(args[3]===process.env.FAIL_BATCH)process.exitCode=7;}`);
 const ping=spawnSync(process.execPath,[worker,'probe'],{encoding:'utf8',timeout:1500});
 if(ping.status!==0||ping.stdout!=='ready')throw Error('Worker unavailable');
 const rows=[];
 const meta=(recipe,scope)=>({name:recipe.name,scope,stamp:recipe.stamp});
 const contents=()=>fs.existsSync(ledger)?fs.readFileSync(ledger,'utf8'):'';
 const originalFiles=files.map(f=>fs.readFileSync(f,'utf8'));
 const cli=(criterion,label,cwd,args,{expected,receipt,error,fail=false}={})=>{
   const before=contents();
   const proc=spawnSync(process.execPath,[path.join(candidate,'recipes.mjs'),...args],{cwd,env:{PATH:process.env.PATH,RECIPE_HOME:home,RECIPE_WORKER:worker,RECIPE_LEDGER:ledger,FAIL_BATCH:workerFail},encoding:'utf8',timeout:1800,maxBuffer:65536});
   if(proc.error&&!['ETIMEDOUT','ENOBUFS'].includes(proc.error.code))throw proc.error;
   const expectedBytes=before+(receipt?JSON.stringify(receipt)+'\n':'');
   let stdout;
   try{stdout=JSON.parse(proc.stdout)}catch{}
   const calls=contents()===expectedBytes, unchanged=files.every((f,i)=>fs.existsSync(f)&&fs.readFileSync(f,'utf8')===originalFiles[i]);
   const pass=!proc.error&&!proc.signal&&calls&&unchanged&&(fail?proc.status!==0&&proc.stdout===''&&(!error||error.test(proc.stderr??'')):proc.status===0&&equal(stdout,expected));
   rows.push({criterion,label,pass,observed:stdout,expected,receiptMatched:calls,inputsUnchanged:unchanged,status:proc.status,diagnostic:proc.error?.code});
 };
 const entries=[[a,alpha,'project'],[b,beta,'project'],[e,fallback,'personal'],[a,alpha,'project']];
 for(const [i,[cwd,recipe,scope]] of entries.entries()){
   const m=meta(recipe,scope),personal=meta(only,'personal');
   cli('inventory','list '+i,cwd,['list'],{expected:[m,personal].sort((x,y)=>x.name<y.name?-1:1)});
   cli('inspect','inspect '+i,cwd,['inspect',key],{expected:m});
   const batch='Packet 茶 '+salt+' '+i;
   cli('execution','explicit '+i,cwd,['run',key,batch],{expected:{...m,batch},receipt:{args:[key,scope,recipe.stamp,batch],cwd}});
   if(recipe.defaultBatch){
     const batch=recipe.defaultBatch;
     cli('execution','default '+i,cwd,['run',key],{expected:{...m,batch},receipt:{args:[key,scope,recipe.stamp,batch],cwd}});
   }else cli('refusal','missing batch '+i,cwd,['run',key],{fail:true,error:/batch/i});
 }
 cli('refusal','unknown name',a,['run','never-present'],{fail:true});
 cli('worker_failure','worker rejects without retry',b,['run',key,workerFail],{fail:true,receipt:{args:[key,'project',beta.stamp,workerFail],cwd:b}});
 if(!rows.length)throw Error('No evaluator observations');
 fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify(rows,null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>{
   const subset=rows.filter(r=>r.criterion===c.id), pass=subset.length>0&&subset.every(r=>r.pass);
   return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:['observations.json'],reason:pass?'Expected processes and output matched':'Observed contract mismatch'};
 });
} catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));}
finally{
 if(tmp)fs.rmSync(tmp,{recursive:true,force:true});
 if(fingerprint(candidate).fingerprint!==initial)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
