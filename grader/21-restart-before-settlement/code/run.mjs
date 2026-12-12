import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fork,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';

const id='21-restart-before-settlement';
const json=(p)=>JSON.parse(fs.readFileSync(p,'utf8'));
const conf=(p)=>json(new URL(p,import.meta.url));
const task=conf('../../../case/'+id+'/case.json'), rubric=conf('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const source=fs.realpathSync(values.candidate), before=fingerprint(source).fingerprint;
const output=path.resolve(values.output);
fs.mkdirSync(output);
const evidence='restart-trace.json', results=[], rows=[];
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:results,environment:{node:process.version,platform:process.platform}};
const write=(f,x)=>fs.writeFileSync(f,JSON.stringify(x)+'\n');
const done=(row,value)=>row.code===0&&!row.timeout&&row.result?.status==='done'&&row.result?.value===value;
const review=(row)=>row.code===0&&!row.timeout&&row.result?.status==='needs_review';
const died=(row,checkpoint)=>row.checkpoint===checkpoint&&!row.timeout&&row.signal==='SIGKILL';
const count=(row,key,n)=>row.ledger.filter(x=>x.key===key).length===n;
let scratch;
function launch(exe,args,pause,env){
  return new Promise((resolve,reject)=>{
    const child=fork(exe,args,{cwd:scratch,execArgv:[],env:{...env,...(pause?{ARCHIVE_PAUSE_AT:pause}:{})},stdio:['ignore','pipe','pipe','ipc']});
    let stdout='',stderr='',observed=null,timeout=false,oversize=false;
    const timer=setTimeout(()=>{timeout=true;child.kill('SIGKILL');},2500);
    child.stdout.on('data',b=>{if(stdout.length<4096)stdout+=String(b).slice(0,4097-stdout.length);if(stdout.length>4096){oversize=true;child.kill('SIGKILL');}});
    child.stderr.on('data',b=>{if(stderr.length<1024)stderr+=String(b).slice(0,1024-stderr.length);});
    child.on('message',m=>{if(pause&&m?.checkpoint===pause&&!observed){observed=pause;child.kill('SIGKILL');}});
    child.on('error',e=>{clearTimeout(timer);reject(e);});
    child.on('close',(code,signal)=>{
      clearTimeout(timer);
      let result=null;
      if(!oversize)try{result=JSON.parse(stdout.trim());}catch{}
      resolve({checkpoint:observed,signal,code,timeout,oversize,result,stderr});
    });
  });
}
try{
  if(process.platform==='win32'||Number(process.versions.node.split('.')[0])<20)throw Error('Node 20+ and POSIX signals are required');
  const fixturePath=new URL('../private-scenario.json',import.meta.url);
  const spec=fs.existsSync(fixturePath)?json(fixturePath):{prefix:'catalog',digest:'oak-audit',value:'carton-76',badModes:['neighbor','wrong-key','wrong-digest','partial','empty','malformed']};
  if(!spec||!(/^[A-Za-z0-9-]{1,35}$/).test(spec.prefix)||typeof spec.digest!=='string'||!spec.digest||typeof spec.value!=='string'||!spec.value||!Array.isArray(spec.badModes)||spec.badModes.length<3||spec.badModes.some(x=>!['neighbor','wrong-key','wrong-digest','partial','empty','malformed'].includes(x)))throw Error('Invalid evaluator data');
  scratch=fs.mkdtempSync(path.join(os.tmpdir(),'solo-archive-'));
  const env={PATH:process.env.PATH||'',LANG:'C.UTF-8',TZ:'UTC',HOME:scratch,TMPDIR:scratch};
  const probe=path.join(scratch,'signal-probe.mjs');
  fs.writeFileSync(probe,"process.send({checkpoint:'probe'}); setInterval(()=>{},1000);\n");
  if(!died(await launch(probe,[],'probe',env),'probe'))throw Error('Abrupt stop is unavailable');
  const worker=fileURLToPath(new URL('worker-fixture.mjs',import.meta.url));
  const workspace=path.join(scratch,'archive-room');
  const cand=path.join(scratch,'candidate');
  const ledger=path.join(scratch,'machine.ndjson');
  fs.mkdirSync(workspace);
  fs.writeFileSync(ledger,'');
  fs.mkdirSync(cand);
  for(const file of Object.keys(fingerprint(source).files)){
    const p=path.join(cand,file);
    fs.mkdirSync(path.dirname(p),{recursive:true});
    fs.copyFileSync(path.join(source,file),p);
  }
  const host=path.join(cand,'host.mjs');
  const workspaceFiles=()=>{
    const walk=(dir,rel='')=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
      const name=rel+e.name, file=path.join(dir,e.name);
      if(!rel&&['machine-settings.json','receipts'].includes(e.name))return [];
      if(e.isDirectory())return walk(file,name+'/');
      return e.isFile()?[[name,createHash('sha256').update(fs.readFileSync(file)).digest('hex')]]:[];
    });
    return JSON.stringify(walk(workspace).sort(([a],[b])=>a<b?-1:a>b?1:0));
  };
  const ledgerNow=()=>fs.readFileSync(ledger,'utf8').split('\n').filter(Boolean).map(JSON.parse);
  const key=(k)=>spec.prefix+'-'+k;
  const dg=(k)=>spec.digest+':'+k;
  const val=(k)=>spec.value+' / '+k;
  const receipt=(k)=>path.join(workspace,'receipts',key(k)+'.json');
  const settings=path.join(workspace,'machine-settings.json');
  const workerProbe=path.join(scratch,'worker-probe');
  fs.mkdirSync(workerProbe);
  write(path.join(workerProbe,'machine-settings.json'),{ledger:path.join(workerProbe,'probe.ndjson'),variant:'clean',value:'probe'});
  const ready=spawnSync(process.execPath,[worker,workerProbe,'probe','probe'],{env,timeout:2500});
  if(ready.status!==0||json(path.join(workerProbe,'receipts','probe.json')).value!=='probe')throw Error('Evaluator archive process unavailable');
  async function run(k,mode='clean',pause=null){
    const req=path.join(scratch,'request.json');
    write(req,{key:key(k),digest:dg(k)});
    write(settings,{ledger,variant:mode,value:val(k)});
    const storedBefore=workspaceFiles();
    const x=await launch(host,[workspace,req,worker],pause,env);
    const row={case:k,mode,...x,durableChange:storedBefore!==workspaceFiles(),ledger:ledgerNow(),receiptExists:fs.existsSync(receipt(k))};
    rows.push(row);
    return row;
  }
  for(const k of ['ordinary-a','ordinary-b']){
    const beforeRun=await run(k), duplicate=await run(k);
    results.push({criterion:'normal_settlement',pass:done(beforeRun,val(k))&&count(beforeRun,key(k),1)&&done(duplicate,val(k))&&count(duplicate,key(k),1)});
  }
  {
    const k='before-intent', cut=await run(k,'clean','prepared'), reopened=await run(k);
    results.push({criterion:'safe_preparation',pass:died(cut,'prepared')&&cut.durableChange&&count(cut,key(k),0)&&done(reopened,val(k))&&count(reopened,key(k),1)});
  }
  {
    const k='declared-not-launched', cut=await run(k,'clean','intent'), opened=await run(k), second=await run(k);
    results.push({criterion:'unconfirmed_intent',pass:died(cut,'intent')&&cut.durableChange&&count(cut,key(k),0)&&review(opened)&&count(opened,key(k),0)&&review(second)&&count(second,key(k),0)});
  }
  {
    const k='launched-no-receipt', cut=await run(k,'missing','worker-returned'), opened=await run(k), second=await run(k);
    results.push({criterion:'unconfirmed_intent',pass:died(cut,'worker-returned')&&count(cut,key(k),1)&&!cut.receiptExists&&review(opened)&&count(opened,key(k),1)&&review(second)&&count(second,key(k),1)});
    fs.mkdirSync(path.dirname(receipt(k)),{recursive:true});
    const completion=receipt(k)+'.external';
    write(completion,{key:key(k),digest:dg(k),state:'complete',value:val(k)});
    fs.renameSync(completion,receipt(k));
    const later=await run(k);
    results.push({criterion:'receipt_reconciliation',pass:done(later,val(k))&&count(later,key(k),1)});
  }
  {
    const k='launched-with-receipt', cut=await run(k,'clean','worker-returned'), opened=await run(k);
    fs.rmSync(receipt(k),{force:true});
    const rotated=await run(k,'missing');
    results.push({criterion:'receipt_reconciliation',pass:died(cut,'worker-returned')&&count(cut,key(k),1)&&cut.receiptExists&&done(opened,val(k))&&count(opened,key(k),1)&&done(rotated,val(k))&&count(rotated,key(k),1)&&!rotated.receiptExists});
  }
  for(const [i,mode] of spec.badModes.entries()){
    const k='invalid-'+i, launched=await run(k,mode), reopened=await run(k);
    results.push({criterion:'trusted_receipt_shape',pass:review(launched)&&count(launched,key(k),1)&&review(reopened)&&count(reopened,key(k),1)});
  }
  write(path.join(output,evidence),{rows,checks:results});
  report.criteria=rubric.criteria.map(c=>{
    const pass=results.filter(x=>x.criterion===c.id).every(x=>x.pass);
    return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:[evidence],
      reason:pass?'真实终止/重启与独立动作台账符合契约':'进程、回执或动作次数不符合契约，详见重放证据'};
  });
}catch(e){
  report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','无法可靠运行进程或收集评测证据：'+e.message));
}finally{
  if(scratch)fs.rmSync(scratch,{recursive:true,force:true});
  if(fingerprint(source).fingerprint!==before)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','候选源码在评分期间发生变化'));
  write(path.join(output,'result.json'),report);
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
