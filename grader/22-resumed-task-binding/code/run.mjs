import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {parseArgs,isDeepStrictEqual as eq} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';

const id='22-resumed-task-binding';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const task=read('../../../case/'+id+'/case.json'), rubric=read('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const input=fs.realpathSync(values.candidate), output=path.resolve(values.output);
const before=fingerprint(input);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before.fingerprint,criteria:[],environment:{node:process.version,platform:process.platform}};
const traces={};
const evidence='checkpoints.json';
fs.mkdirSync(output);
let tmp;
try {
  if(Number(process.versions.node.split('.')[0])<20) throw Error('Node 20+ required');
  const seedFile=new URL('../private-seed.txt',import.meta.url);
  const seed=fs.existsSync(seedFile)?fs.readFileSync(seedFile,'utf8').trim():null;
  if(seed!==null&&(!seed||seed.length>256))throw Error('invalid fixture seed');
  const token=(k,fallback)=>seed===null?fallback:k+'-'+createHash('sha256').update(seed+'\0'+k).digest('hex').slice(0,10);
  const A=token('room','fern'), B=A+'-'+token('neighbor','hall'), C=token('other','annex');
  const first=token('first','pack'), second=token('second','count'), onlyOther=token('onlyOther','post');
  const note=token('note','Checked each kit')+'  核对完毕\nstore in cabinet 2';
  const step=(id,done=false,note=null)=>({id,done,note,material:'paper'});
  const make=()=>{
    const a={id:A,revision:51,status:'open',steps:[step(first),step(second)],tags:['boxes']};
    const b={id:B,revision:19,status:'open',steps:[step(first),step(onlyOther)],tags:['labels']};
    const c={id:C,revision:7,status:'closed',steps:[step(first,true,'original')],tags:['receipt']};
    return seed===null?[a,b,c]:[c,b,a];
  };

  tmp=fs.mkdtempSync(path.join(os.tmpdir(),'solo-prep-'));
  const app=path.join(tmp,'candidate');
  fs.mkdirSync(app);
  for(const name of Object.keys(before.files)){
    const dest=path.join(app,name);
    fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(input,name),dest);
  }
  const env={PATH:process.env.PATH??'',HOME:tmp,TMPDIR:tmp,TZ:'UTC',LANG:'C.UTF-8'};
  const preflight=spawnSync(process.execPath,['-e','console.log("ready")'],{cwd:app,env,timeout:3000,encoding:'utf8'});
  if(preflight.status!==0||preflight.stdout!=='ready\n')throw Error('cannot start local Node process');
  function scenario(criterion,name,initial=make(),saved){
    const dir=fs.mkdtempSync(path.join(tmp,'fixture-'));
    const ledger=path.join(dir,'ledger.json'), handoff=path.join(dir,'handoff.json');
    const get=p=>{try{return fs.readFileSync(p,'utf8')}catch(e){if(e.code==='ENOENT')return null;throw e}};
    const json=source=>{try{return JSON.parse(source)}catch{return null}};
    const put=v=>fs.writeFileSync(ledger,JSON.stringify(v,null,2)+'\n');
    const save=v=>fs.writeFileSync(handoff,v);
    put(initial);
    if(saved!==undefined)save(saved);
    const history=[],checks=[];
    (traces[criterion]??=[]).push({name,history,checks});
    return {
      ledger:()=>json(get(ledger)), binding:()=>get(handoff), bound:()=>json(get(handoff)), raw:()=>[get(ledger),get(handoff)], put,save,
      check(label,expected,actual){checks.push({label,expected,actual,pass:eq(expected,actual)})},
      invoke(...args){
        const child=spawnSync(process.execPath,['desk.mjs',dir,...args],{cwd:app,env,timeout:950,maxBuffer:32768,encoding:'utf8'});
        const error=child.error?.code;
        if(['ENOENT','EACCES','EPERM','EAGAIN','ENOMEM','EMFILE','ENOSPC'].includes(error))throw Error('child infrastructure: '+error);
        const stdout=child.stdout??'';
        const result={status:child.status,error:error??null,out:json(stdout),empty:!stdout.trim()};
        history.push({args,...result});
        return result;
      }
    };
  }
  function works(c,step,args,expected){
    const {status,error,out}=c.invoke(...args);
    c.check(step,{status:0,error:null,out:expected},{status,error,out});
  }
  function fails(c,step,args){
    const bytes=c.raw();
    const {status,error,empty}=c.invoke(...args);
    c.check(step,true,error===null&&Number.isInteger(status)&&status!==0&&empty);
    c.check(step+' leaves both files exactly unchanged',bytes,c.raw());
  }
  const saved=id=>JSON.stringify({taskId:id})+'\n';
  const status=(taskId,nextStepId,status='open')=>({taskId,nextStepId,status});
  {
    const start=make(), c=scenario('binding','write and replace explicit binding',start);
    const before=c.raw()[0];
    works(c,'bind exact ID',['bind',A],{taskId:A});
    c.check('handoff is durable',{taskId:A},c.bound());
    works(c,'bind another explicit ID',['bind',C],{taskId:C});
    c.check('handoff is replaced',{taskId:C},c.bound());
    c.check('bind leaves ledger bytes unchanged',before,c.raw()[0]);
  }
  {
    const c=scenario('mutation','an independent editor moves another task to the top');
    works(c,'establish real handoff',['bind',A],{taskId:A});
    const updated=make(), b=updated.find(t=>t.id===B);
    b.revision=90; b.steps[0].note='other operator';
    c.put(updated);
    const before=c.binding();
    const intended=structuredClone(updated), target=intended.find(t=>t.id===A);
    Object.assign(target.steps[0],{done:true,note});
    works(c,'overlapping step ID',['done',first,note],{taskId:A,stepId:first});
    c.check('persist only intended note and completion',intended,c.ledger());
    c.check('do not modify checkpoint bytes',before,c.binding());
  }
  {
    const initial=make(), a=initial.find(t=>t.id===A), b=initial.find(t=>t.id===B);
    a.steps[0].done=true; a.steps[0].note='cycle counted'; b.revision=222;
    const c=scenario('continuation','fresh processes, read-only next step and no auto-close',initial,saved(A));
    let before=c.raw();
    works(c,'find next unfinished step',['resume'],status(A,second));
    c.check('resume is bytewise read-only',before,c.raw());
    works(c,'finish last step',['done',second,note],{taskId:A,stepId:second});
    before=c.raw();
    works(c,'all steps done is still open',['resume'],status(A,null));
    c.check('resume still read-only',before,c.raw());
  }
  {
    const unknown=B+'-old', prefix=A.slice(0,-1);
    const missing=scenario('invalid','deleted bound task with prefix lookalike',make().filter(t=>t.id!==A),saved(A));
    fails(missing,'missing restored task resume',['resume']);
    fails(missing,'missing restored task done',['done',first,note]);
    const bad=scenario('invalid','malformed handoff JSON',make(),'{caught');
    fails(bad,'malformed resume',['resume']);fails(bad,'malformed done',['done',first,note]);
    const badId=scenario('invalid','missing or wrongly typed ID',make(),saved(42));
    fails(badId,'invalid id type',['done',first,note]);
    const valid=scenario('invalid','local step absent and rebind fails',make(),saved(A));
    fails(valid,'other task step must not be chosen',['done',onlyOther,note]);
    fails(valid,'partial bind rejected',['bind',prefix]);
    fails(valid,'unknown rebind rejected',['bind',unknown]);
  }
  {
    const initial=make(), a=initial.find(t=>t.id===A), b=initial.find(t=>t.id===B);
    b.revision=a.revision+2;
    const c=scenario('unbound','shortcut still follows latest and uses exact tie break',initial);
    works(c,'find latest by revision',['resume'],status(B,first));
    const intended=structuredClone(initial);
    Object.assign(intended.find(t=>t.id===B).steps[0],{done:true,note});
    works(c,'unbound operation',['done',first,note],{taskId:B,stepId:first});
    c.check('update only recent task',intended,c.ledger());
    c.check('ordinary commands do not establish handoff',null,c.binding());
    b.revision=a.revision;
    const tied=scenario('unbound','lexical tie explicit',seed===null?[b,initial.find(t=>t.id===C),a]:initial);
    works(tied,'tie goes to lexical first',['resume'],status(A,first));
  }
  fs.writeFileSync(path.join(output,evidence),JSON.stringify(traces,null,2)+'\n');
  report.criteria=rubric.criteria.map(c=>{
    const pass=traces[c.id].every(s=>s.checks.every(check=>check.pass));
    return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:[evidence],
      reason:pass?'独立进程输出和实际文件符合契约':'独立进程或磁盘观测与契约不符，详见证据'};
  });
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','运行或取证环境不可用：'+e.message));}
finally{
  if(tmp)fs.rmSync(tmp,{recursive:true,force:true});
  if(fingerprint(input).fingerprint!==before.fingerprint)
    report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','评分期间候选发生变化'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
