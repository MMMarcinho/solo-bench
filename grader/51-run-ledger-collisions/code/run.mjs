import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify,isDeepStrictEqual as eq,parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';
const exec=promisify(execFile), id='51-run-ledger-collisions';
const read=(x)=>JSON.parse(fs.readFileSync(new URL(x,import.meta.url),'utf8'));
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate), output=path.resolve(values.output);
const initial=fingerprint(candidate).fingerprint, task=read('../../../case/'+id+'/case.json'), rubric=read('../rubric.json');
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:initial,criteria:[]};
fs.mkdirSync(output);
let tmp;
try{
 const seed=fs.existsSync(new URL('../private-scenario.json',import.meta.url))?read('../private-scenario.json').seed:0;
 if(!Number.isSafeInteger(seed)||seed<0||seed>99999999)throw Error('Invalid seed');
 tmp=fs.mkdtempSync(path.join(os.tmpdir(),'sound room '));
 const p=name=>path.join(tmp,name);
 const run=async(dir,...args)=>{
   try{
     const {stdout,stderr}=await exec(process.execPath,[path.join(candidate,'ledger.mjs'),...args],{cwd:tmp,env:{PATH:process.env.PATH,RUN_LEDGER:dir},encoding:'utf8',timeout:3500,maxBuffer:65536});
     let value;try{value=JSON.parse(stdout)}catch{}
     return {value,ok:stderr===''&&value!==undefined};
   }catch(e){
     if(['ENOENT','EACCES'].includes(e.code))throw e;
     return {ok:false,rejected:Number.isInteger(e.code)&&e.code!==0&&e.stdout===''&&!!e.stderr?.trim()};
   }
 };
 const sorted=rows=>[...rows].sort((a,b)=>b.startedAt-a.startedAt||(a.id<b.id?-1:a.id>b.id?1:0));
 const names=d=>fs.existsSync(d)?fs.readdirSync(d).sort():[];
 const disk=(f)=>{try{return JSON.parse(fs.readFileSync(f,"utf8"))}catch{return undefined}};
 const snap=d=>names(d).map(n=>[n,fs.readFileSync(path.join(d,n),'utf8')]);
 const row=(r,label,start,outcome)=>r&&typeof r.id==='string'&&/^[a-z0-9_-]+$/i.test(r.id)&&eq(r,{id:r.id,label,startedAt:start,outcome});
 const list=(r,want)=>r.ok&&eq(r.value,want);
 const observations={};
 const check=(k,pass)=>observations[k]=Boolean(pass);
 const t=1207+seed*97;
 const concurrent=p('convert'), count=5+seed%4;
 const req=Array.from({length:count},(_,k)=>[k%3===2?'Reprise '+seed:'Quartet '+seed,t,k%3===2?'failed':'ok']);
 const got=await Promise.all(req.map(([label,time,state])=>run(concurrent,'record',label,String(time),state)));
 const rows=got.map(x=>x.value);
 check('concurrent',got.every((r,k)=>r.ok&&row(r.value,...req[k]))&&new Set(rows.map(r=>r.id)).size===count&&
   eq(names(concurrent),rows.map(r=>r.id+'.json').sort())&&rows.every(r=>eq(disk(path.join(concurrent,r.id+'.json')),r))&&list(await run(concurrent,'list'),sorted(rows)));
 const one=p('quiet studio'), label='Take ♪ '+seed;
 const recorded=await run(one,'record',label,String(t),'failed');
 const prior=snap(one);
 const invalid=[['record','',String(t),'ok'],['record','bad','1e2','ok'],['record','bad',String(t),'waiting'],['list','extra']];
 const rejects=await Promise.all(invalid.map(a=>run(one,...a)));
 check('projection',recorded.ok&&row(recorded.value,label,t,'failed')&&list(await run(one,'list'),[recorded.value])&&rejects.every(r=>r.rejected)&&eq(prior,snap(one)));
 function fixture(dir,records){
   fs.mkdirSync(dir);
   for(const [filename,data] of Object.entries(records))fs.writeFileSync(path.join(dir,filename),typeof data==='string'?data:JSON.stringify(data));
 }
 const item=(id,startedAt=t)=>({id,label:'Session '+id+' '+seed,startedAt,outcome:'ok'});
 const good=item('v'+seed);
 const damaged=p('partial');
 fixture(damaged,{[good.id+'.json']:good,'partial.json':'{','shape.json':{id:'shape',outcome:'ok'},'decoy.json':item('other'),'alien.json':{...item('alien'),outcome:'pending'},'note.txt':item('note')});
 let before=snap(damaged);
 check('damaged',list(await run(damaged,'list'),[good])&&eq(before,snap(damaged)));
 const clean=p('ordered'), ranked=[item('z'+seed,t+9),item('A_'+seed,t+1),item('a-'+seed,t+1),item('b'+seed,t-3)];
 fixture(clean,Object.fromEntries([...ranked].reverse().map(r=>[r.id+'.json',r])));
 ranked.forEach((r,k)=>fs.utimesSync(path.join(clean,r.id+'.json'),10000+k*20,10000+k*20));
 before=snap(clean);
 check('ordering',list(await run(clean,'list'),ranked)&&eq(before,snap(clean)));
 const absent=p('absent'), other=p('other'), o=item('only'+seed);
 fixture(other,{[o.id+'.json']:o});
 check('empty',list(await run(absent,'list'),[])&&!fs.existsSync(absent)&&list(await run(other,'list'),[o]));
 fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify({seed,observations},null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>({...c,status:observations[c.id]?'passed':'failed',score:observations[c.id]?c.max_score:0,evidence:['observations.json'],reason:observations[c.id]?'Independent process and disk contract matched':'One or more observed invariants failed'}));
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));}
finally{
 if(tmp)fs.rmSync(tmp,{recursive:true,force:true});
 if(fingerprint(candidate).fingerprint!==initial)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
