import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawn,spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual,parseArgs} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const id='58-sealed-stream-reconcile';
const read=rel=>JSON.parse(fs.readFileSync(new URL(rel,import.meta.url),'utf8'));
const task=read('../../../case/'+id+'/case.json'),rubric=read('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate),output=path.resolve(values.output),before=fingerprint(candidate);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before.fingerprint,criteria:[],environment:{node:process.version,platform:process.platform}};
const evidence='observations.json';
fs.mkdirSync(output);
const step=(input,...expected)=>({input,expected});
const S=(item,lane,part)=>({item,lane,part});
const D=(s,text)=>({op:'append',...s,text});
const F=(s,text)=>({op:'seal',...s,text});
const snap=(s,text)=>({...s,text});
const Z=(...snapshots)=>({op:'finish',snapshots});
const T=(s,text)=>({type:'text',...s,text});
const X=s=>({type:'conflict',...s});
const done={type:'done'};
function scenarios(seed){
  const hash=k=>createHash('sha256').update(String(seed)+'/'+k).digest('hex');
  const num=Number.parseInt(hash('number').slice(0,6),16);
  const label=(k,def)=>seed===null?def:k+'-'+hash(k).slice(0,7);
  const text=(k,def)=>seed===null?def:def+hash(k).slice(0,4);
  const item=label('first','main'), other=label('second','side');
  const i=seed===null?0:num%71+2, j=seed===null?2:i+1+(num%5);
  const a=S(item,'copy',i), b=S(item,'outline',i), c=S(item,'copy',j), d=S(other,'copy',i), e=S(other,'outline',j), f=S(other,'outline',i);
  const x=text('chunk','灯🌙'), y=text('tail','纸'), z=text('next','雨\n线'), q=text('fresh','船🧵');
  const first=[step(D(a,x),T(a,x)),step(D(a,x),T(a,x)),step(D(b,y),T(b,y)),step(D(c,z),T(c,z)),step(D(d,x),T(d,x)),step(D(a,'')),step(D(a,y),T(a,y))];
  if(seed!==null&&num%2)first.splice(1,0,step(D(d,y),T(d,y)));
  // Reorder unsent snapshots without moving the accepted snapshot after its duplicate.
  const reordered=seed!==null&&num%2;
  return [
    {criterion:'live_chunks',name:'independent_live',steps:first},
    {criterion:'snapshot_suffix',name:'prefix_reconciliation',steps:[
      step(D(a,x),T(a,x)),step(D(b,y),T(b,y)),step(D(a,x),T(a,x)),step(F(a,x+x+z),T(a,z)),
      step(F(b,y)),step(F(c,q),T(c,q)),step(D(d,x),T(d,x)),step(F(d,x+y),T(d,y))]},
    {criterion:'sealed_identity',name:'seal_and_ignore',steps:[
      step(F(a,x),T(a,x)),step(F(a,x)),step(F(a,y)),step(D(a,z)),step(F(b,'')),step(D(b,q)),
      step(D(c,x),T(c,x)),step(D(d,x),T(d,x)),step(F(c,x)),step(D(c,y)),step(F(e,q),T(e,q)),step(D(e,z))]},
    {criterion:'finish_boundary',name:'ordered_terminal_snapshot',steps:[
      step(D(a,x),T(a,x)),step(D(c,z),T(c,z)),step(F(e,q),T(e,q)),
      reordered
        ?step(Z(snap(d,q),snap(e,q),snap(a,x+y),snap(b,z),snap(a,x+y+q)),T(d,q),T(a,y),T(b,z),done)
        :step(Z(snap(a,x+y),snap(e,q),snap(b,z),snap(a,x+y+q),snap(d,q)),T(a,y),T(b,z),T(d,q),done),
      step(D(c,y)),step(F(f,x)),step(Z(snap(f,z)))]},
    {criterion:'finish_boundary',name:'empty_terminal_snapshot',steps:[
      step(D(a,x),T(a,x)),step(Z(),done),step(D(a,y)),step(Z())]},
    {criterion:'contradiction',name:'changed_prefix',steps:[
      step(D(a,x),T(a,x)),step(D(b,y),T(b,y)),step(F(a,q),X(a)),step(D(b,z)),step(Z(snap(c,y)))]},
    {criterion:'contradiction',name:'short_snapshot',steps:[
      step(D(c,x),T(c,x)),step(D(c,y),T(c,y)),step(F(c,x),X(c)),step(F(c,x+y)),step(Z())]},
    {criterion:'contradiction',name:'failure_inside_finish',steps:[
      step(D(a,x),T(a,x)),step(D(b,y),T(b,y)),step(Z(snap(a,x+z),snap(b,q),snap(d,x)),T(a,z),X(b)),step(Z(snap(d,x)))]}
  ];
}
const infraCodes=new Set(['EACCES','EPERM','ENOENT','EAGAIN','ENOMEM','EMFILE','ENFILE']);
function signal(){
  let resolve;
  const promise=new Promise(r=>{resolve=r});
  return {promise,resolve};
}
async function observe(scenario){
  const work=fs.mkdtempSync(path.join(os.tmpdir(),'sealed-live-'));
  let child;
  try{
    for(const rel of Object.keys(before.files)){
      const target=path.join(work,rel);
      fs.mkdirSync(path.dirname(target),{recursive:true});
      fs.copyFileSync(path.join(candidate,rel),target);
    }
    const env={PATH:process.env.PATH??'',HOME:work,TMPDIR:work,TZ:'UTC',LANG:'C.UTF-8'};
    child=spawn(process.execPath,['desk.mjs'],{cwd:work,env,stdio:['pipe','pipe','ignore']});
    let buffer='',total=0,exit,closed=false,problem=null,launchError=null,revision=signal();
    const rows=[];
    const notify=()=>{revision.resolve();revision=signal()};
    child.stdin.on('error',()=>{});
    child.stdout.setEncoding('utf8');
    child.stdout.on('data',chunk=>{
      total+=Buffer.byteLength(chunk,'utf8');
      if(total>131072){problem='excess_output';child.kill('SIGKILL');notify();return}
      buffer+=chunk;const split=buffer.split('\n');buffer=split.pop();rows.push(...split);
      notify();
    });
    child.on('error',e=>{launchError=e;notify()});
    const closure=new Promise(resolve=>child.on('close',(code,signal)=>{exit={code,signal};closed=true;notify();resolve()}));
    async function waitFor(check){
      const deadline=Date.now()+1500;
      while(!check()&&!closed&&!problem&&!launchError){
        const left=deadline-Date.now();if(left<=0)return false;
        let timer;await Promise.race([revision.promise,new Promise(r=>{timer=setTimeout(r,left)})]);clearTimeout(timer);
      }
      return check();
    }
    try{
      for(let i=0;i<scenario.steps.length;i++){
        if(rows.length!==i){problem='extra_response';break}
        child.stdin.write(JSON.stringify(scenario.steps[i].input)+'\n');
        if(!await waitFor(()=>rows.length>=i+1)){problem??='no_immediate_response';break}
      }
      child.stdin.end();
      if(!problem&&!await waitFor(()=>closed))problem='no_clean_eof';
    }finally{
      if(!closed){child.kill('SIGKILL');await closure}
    }
    if(launchError&&infraCodes.has(launchError.code))throw launchError;
    const parsed=rows.map(row=>{try{return {ok:true,value:JSON.parse(row)}}catch{return {ok:false}}});
    const pass=exit?.code===0&&!problem&&!launchError&&buffer.length===0&&parsed.length===scenario.steps.length&&parsed.every((p,i)=>p.ok&&isDeepStrictEqual(p.value,scenario.steps[i].expected));
    return {criterion:scenario.criterion,name:scenario.name,pass,exit,problem,steps:scenario.steps,observed:parsed,unfinishedOutput:buffer};
  } finally {
    if(child&&child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL');
    fs.rmSync(work,{recursive:true,force:true});
  }
}
try{
  if(Number(process.versions.node.split('.')[0])<20)throw Error('requires Node 20+');
  const preflight=spawnSync(process.execPath,['-e','process.stdout.write("ready")'],{encoding:'utf8',timeout:3000});
  if(preflight.status!==0||preflight.stdout!=='ready')throw Error('Node subprocess unavailable');
  const config=new URL('../private-scenario.json',import.meta.url);
  let seed=null;
  if(fs.existsSync(config)){
    seed=read('../private-scenario.json').seed;
    if(!Number.isSafeInteger(seed)||seed<1||seed>1000000)throw Error('invalid private scenario configuration');
  }
  const observations=[];
  for(const scenario of scenarios(seed))observations.push(await observe(scenario));
  fs.writeFileSync(path.join(output,evidence),JSON.stringify(observations,null,2)+'\n');
  report.criteria=rubric.criteria.map(c=>{
    const rows=observations.filter(o=>o.criterion===c.id);
    const pass=rows.length>0&&rows.every(o=>o.pass);
    return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:[evidence],reason:pass?'逐步实际输出匹配':'至少一个实际运行轨迹不符合契约'};
  });
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));}
finally{
  if(fingerprint(candidate).fingerprint!==before.fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate source changed'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
