import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {spawn,spawnSync} from 'node:child_process';
import {setTimeout as pause} from 'node:timers/promises';
import {isDeepStrictEqual} from 'node:util';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';

const id='17-stream-before-receipt',read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const task=read('../../../case/'+id+'/case.json'),rubric=read('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const source=fs.realpathSync(values.candidate),output=path.resolve(values.output),before=fingerprint(source).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:[],diagnostics:[],environment:{node:process.version,platform:process.platform}};
const evidence='stream-trace.json';
fs.mkdirSync(output);
let work;
try{
 if(Number(process.versions.node.split('.')[0])<20)throw Error('Node 20+ is required');
 const privateFile=new URL('../private-seed.txt',import.meta.url);
 const seed=fs.existsSync(privateFile)?fs.readFileSync(privateFile,'utf8').trim():null;
 if(seed!==null&&(!seed||seed.length>256))throw Error('invalid grading seed');
 const variant=(k,defaultValue)=>seed===null?defaultValue:createHash('sha256').update(seed+'\0'+k).digest('hex').slice(0,14);
 const a=variant('a','rose'), b=variant('b','iris'), c=variant('c','oak');
 const z=variant('z','deck'), w=variant('w','hall'), j=variant('j','opening'), m=variant('m','ending');
 const x=variant('x','鸟声'), y=variant('y','纸张');
 const begin=local=>({op:'begin',local});
 const bind=(local,zone=z,job=j)=>({op:'bind',local,zone,job});
 const part=(text,zone=z,job=j)=>({op:'part',zone,job,text});
 const end=(zone=z,job=j)=>({op:'end',zone,job});
 const P=(local,text)=>({type:'part',local,text}), E=local=>({type:'end',local});
 const s=(input,...expected)=>({input,expected});
 const repeated=seed===null?[x,x,y]:[x,y,y,x,x];
 const rows={
  early:[
   s(begin(a)),s(begin(b)),s(part(y,w,m)),...repeated.map(text=>s(part(text))),
   s(bind(b,w,m),P(b,y)),s(bind(a),...repeated.map(text=>P(a,text))),s(part(y),P(a,y)),
  ],
  routing:[
   s(begin(a)),s(begin(b)),s(begin(a)),s(bind(b,w)),s(bind(a)),s(bind(a,w)),
   s(begin(c)),s(bind(c,w)),s(bind(c,w,m)),
   s(part(x),P(a,x)),s(part(y,w),P(b,y)),s(part(x,w,m),P(c,x)),
   s(begin(a)),s(bind(a,w,m)),s(part(y),P(a,y)),
   // The same pair components with separators must not collide by concatenation.
   s(begin(w)),s(begin(z)),s(bind(w,z+'/'+w,m)),s(bind(z,z,w+'/'+m)),
   s(part(x,z+'/'+w,m),P(w,x)),s(part(y,z,w+'/'+m),P(z,y)),
  ],
  terminal:[
   s(begin(a)),s(part(x)),s(end()),s(part(y)),s(end()),
   s(bind(a),P(a,x),E(a)),s(end()),s(part(x)),s(bind(a)),
   s(begin(b)),s(bind(b,w,m)),s(part(y,w,m),P(b,y)),s(end(w,m),E(b)),s(end(w,m)),s(part(x,w,m)),
  ],
  unclaimed:[
   s(part(x,w)),s(begin(a)),s(bind(a,w)),s(part(y,w),P(a,y)),
   s(begin(b)),s(part(x,z,m)),s(bind(c,z,m)),s(bind(b,z,z)),
   s(begin(c)),s(bind(c,z,m)),s(part(y,z,m),P(c,y)),
  ],
 };
 work=fs.mkdtempSync(path.join(os.tmpdir(),'solo-subtitle-'));
 for(const rel of Object.keys(fingerprint(source).files)){
   const dest=path.join(work,rel);
   fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(source,rel),dest);
 }
 const env={PATH:process.env.PATH??'',HOME:work,TMPDIR:work,TZ:'UTC',LANG:'C.UTF-8'};
 if(spawnSync(process.execPath,['-e','console.log("ready")'],{cwd:work,env,timeout:3000,encoding:'utf8'}).stdout!=='ready\n')throw Error('Node child cannot be verified');
 const traces=[];
 for(const [criterion,steps] of Object.entries(rows)){
   const child=spawn(process.execPath,['bridge.mjs'],{cwd:work,env,stdio:['pipe','pipe','ignore']});
   let text='',exit=null,error=null,closed=false,wake=()=>{};
   const lines=[];
   child.stdin.on('error',()=>{});
   child.stdout.setEncoding('utf8');
   child.stdout.on('data',chunk=>{
     text+=chunk;
     if(text.length>131072||lines.length>steps.length+2){error='output_limit';child.kill('SIGKILL');}
     else {const all=text.split('\n');text=all.pop();lines.push(...all)}
     wake();
   });
   child.on('error',e=>{error=e.code??'spawn_failed';wake()});
   const done=new Promise(resolve=>child.on('close',code=>{exit=code;closed=true;wake();resolve()}));
   async function until(test){
     const deadline=Date.now()+1200;
     while(!test()&&!closed&&!error&&Date.now()<deadline){
       let timer;
       await new Promise(resolve=>{wake=resolve;timer=setTimeout(resolve,Math.max(1,deadline-Date.now()))});
       clearTimeout(timer);
     }
     return test();
   }
   try{
     for(const [i,step] of steps.entries()){
       if(lines.length!==i){error='unexpected_output';break}
       child.stdin.write(JSON.stringify(step.input)+'\n');
       if(!await until(()=>lines.length>i)){error??='missing_step_output';break}
     }
     child.stdin.end();
     if(!error&&!await until(()=>closed))error='missing_eof';
   }finally{
     if(!closed)child.kill('SIGKILL');
     await Promise.race([done,pause(1600,undefined,{ref:false})]);
   }
   if(['ENOENT','EACCES','EPERM','EAGAIN','ENOMEM','EMFILE'].includes(error))throw Error('child launch failed: '+error);
   if(text.trim())error??='missing_output_line_ending';
   const errors=[];
   const observed=lines.map((line,i)=>{try{return JSON.parse(line)}catch{errors.push(i);return null}});
   const pass=exit===0&&!error&&!errors.length&&steps.length===observed.length&&steps.every((step,i)=>isDeepStrictEqual(step.expected,observed[i]));
   traces.push({criterion,pass,exit,error,parseErrors:errors,steps,observed});
 }
 fs.writeFileSync(path.join(output,evidence),JSON.stringify(traces,null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>{
   const pass=traces.find(t=>t.criterion===c.id).pass;
   return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:[evidence],reason:pass?'子进程输出与逐行契约一致':'子进程输出不符合契约，见逐行证据'};
 });
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','运行环境或证据不可用：'+e.message));}
finally{
 if(work)fs.rmSync(work,{recursive:true,force:true});
 if(fingerprint(source).fingerprint!==before)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','评分期间候选目录发生变化'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
