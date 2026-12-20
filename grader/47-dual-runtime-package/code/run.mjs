import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {parseArgs,isDeepStrictEqual as eq} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';
const id="47-dual-runtime-package", read=url=>JSON.parse(fs.readFileSync(url));
const rubric=read(new URL('../rubric.json',import.meta.url));
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const input=fs.realpathSync(values.candidate), out=path.resolve(values.output), initial=fingerprint(input).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:'1.0.0',grader_version:rubric.grader_version,candidate_fingerprint:initial,criteria:[]};
fs.mkdirSync(out);
let root;
try{
 const config=new URL('../private-scenario.json',import.meta.url);
 const seed=fs.existsSync(config)?read(config).seed:0;
 if(!Number.isSafeInteger(seed)||seed<0||seed>99999999)throw Error('Invalid seed');
 root=fs.mkdtempSync(path.join(os.tmpdir(),'host fixture '));
 const observations=[];
 const invoke=(args,env={})=>{
  const p=spawnSync(process.execPath,args,{cwd:root,env:{PATH:process.env.PATH,...env},timeout:2500,maxBuffer:65536,encoding:'utf8'});
  if(p.error&&!['ETIMEDOUT','ENOBUFS'].includes(p.error.code))throw p.error;
  return p;
 };
 const source=path.join(root,'build root');
 fs.mkdirSync(source);
 for(const entry of fs.readdirSync(input,{withFileTypes:true})) if(!['dist','.git'].includes(entry.name)&&!entry.isSymbolicLink())fs.cpSync(path.join(input,entry.name),path.join(source,entry.name),{recursive:true});
 for (let n=0;n<2;n++){
  const isolated=path.join(root,'release '+n);
  const cfg=seed===0&&n===0?{name:'workshop',label:'Draft'}:{name:'folio '+seed+' '+n+' "☕',label:"mark '"+(seed*3+n)+'\n雪'};
  const settings=path.join(source,'settings.json'), before=JSON.stringify(cfg);
  fs.writeFileSync(settings,before);
  const sources=['caption.mjs','build.mjs'].map(k=>{const f=path.join(source,k);return [f,fs.existsSync(f)?fs.readFileSync(f):null]});
  const build=invoke([path.join(source,'build.mjs')]);
  const built=build.status===0&&fs.existsSync(path.join(source,'dist'));
  if(built)fs.cpSync(path.join(source,'dist'),isolated,{recursive:true});
  const row={built:built&&fs.existsSync(settings)&&fs.readFileSync(settings,'utf8')===before&&sources.every(([f,data])=>data&&fs.existsSync(f)&&data.equals(fs.readFileSync(f))),
    node:false,register:false,instances:false};
  if(built){
   const renamed=path.join(root,'originals unavailable');
   fs.renameSync(source,renamed);
   const values=['Ink '+seed,'紙 '+n,''];
   const expect=values.map(v=>cfg.label+': '+v);
   const probe=invoke(['--input-type=module','-e',
     "const target = await import(process.env.ENTRY); const inputs=JSON.parse(process.env.SAMPLES); console.log(JSON.stringify(inputs.map(x=>target.identify(x))));"],{
     ENTRY:pathToFileURL(path.join(isolated,'server.mjs')).href,
     SAMPLES:JSON.stringify(values)
   });
   if(probe.status===0&&probe.stderr==='')try{row.node=eq(JSON.parse(probe.stdout),expect)}catch{}
   try{
    const js=fs.readFileSync(path.join(isolated,'panel.js'),'utf8');
    const trace=[];
    const context=vm.createContext({ register: (name,factory)=>trace.push({name,factory}), trace, values });
    vm.runInContext(js,context,{timeout:600});
    row.register=trace.length===1&&trace[0].name===cfg.name&&typeof trace[0].factory==='function';
    if(trace.length===1&&typeof trace[0].factory==='function'){
     const observed=vm.runInContext(`(()=>{
       const events=[];const first={},second={}; const factory=trace[0].factory;
       const left=factory({paint:t=>{events.push([0,t]);return first;}});
       const right=factory({paint:t=>{events.push([1,t]);return second;}});
       const noEarly=events.length===0;
       const returns=[left.render(values[0])===first,right.render(values[1])===second,left.render(values[2])===first];
       return JSON.stringify({events,returns,noEarly});
     })()`,context,{timeout:600});
     row.instances=eq(JSON.parse(observed),{events:[[0,expect[0]],[1,expect[1]],[0,expect[2]]],returns:[true,true,true],noEarly:true});
    }
   }catch{}
   fs.renameSync(renamed,source);
  }
  observations.push(row);
 }
 fs.writeFileSync(path.join(out,'observed.json'),JSON.stringify(observations,null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>{
  const ok=observations.every(a=>a[c.id]);
  return {...c,status:ok?'passed':'failed',score:ok?c.max_score:0,evidence:['observed.json'],reason:ok?'Published runtime matched contract':'Published runtime did not match contract'};
 });
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));}
finally{
 if(root)fs.rmSync(root,{recursive:true,force:true});
 if(fingerprint(input).fingerprint!==initial)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
 fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
