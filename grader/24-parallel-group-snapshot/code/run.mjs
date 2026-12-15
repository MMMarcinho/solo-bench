import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {createServer} from 'node:net';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {parseArgs,isDeepStrictEqual as eq} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';
const id='24-parallel-group-snapshot';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const task=read('../../../case/'+id+'/case.json'), rubric=read('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const input=fs.realpathSync(values.candidate), output=path.resolve(values.output), before=fingerprint(input);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before.fingerprint,criteria:[],environment:{node:process.version,platform:process.platform}};
const evidence='execution-trace.json', checks=[], sockets=new Set();
let scratch,server;
fs.mkdirSync(output);
function call(script,args,cwd,env) {
  return new Promise((yes,no)=>{
    const p=spawn(process.execPath,[script,...args],{cwd,env,stdio:['ignore','pipe','pipe']});
    let out='',err='',timeout=false;
    p.stdout.setEncoding('utf8').on('data',b=>{if(out.length<32768)out+=b.slice(0,32768-out.length);});
    p.stderr.setEncoding('utf8').on('data',b=>{if(err.length<2048)err+=b.slice(0,2048-err.length);});
    const timer=setTimeout(()=>{timeout=true;p.kill('SIGKILL');},2600);
    p.once('error',e=>{clearTimeout(timer);no(e);});
    p.once('close',(code,signal)=>{
      clearTimeout(timer);
      let json=null;
      if(!out.trim().includes('\n'))try{json=JSON.parse(out);}catch{}
      yes({code,signal,timeout,json,err});
    });
  });
}
try {
  if(Number(process.versions.node.split('.')[0])<20)throw Error('Node 20+ required');
  const opt=new URL('../private-seed.txt',import.meta.url);
  const seed=fs.existsSync(opt)?fs.readFileSync(opt,'utf8').trim():null;
  if(seed!==null&&(!seed||seed.length>256))throw Error('invalid evaluator seed');
  const field=(name,fallback)=>seed===null?fallback:name+'_'+createHash('sha256').update(seed+'\0'+name).digest('hex').slice(0,10);
  const k=field('active','zone'), q=field('report','item'), z=field('cloned','copy'), a=field('first','layer-one'), b=field('second','layer-two');
  const x=field('before','west')+' 北', y=field('after','east')+' 南', labels=['gate-red','gate-blue'];
  if(seed!==null)labels.reverse();
  const waiters=new Map(), ready=[], bad=[];
  let released=false;
  server=createServer(socket=>{
    sockets.add(socket);
    socket.setEncoding('utf8'); socket.on('error',()=>{}); socket.on('close',()=>sockets.delete(socket));
    let raw='';
    socket.on('data',b=>{
      raw+=b;
      if(raw.length>1024){socket.destroy();return;}
      if(!raw.includes('\n')||waiters.has(socket))return;
      try{
        const data=JSON.parse(raw.slice(0,raw.indexOf('\n')));
        if(!labels.includes(data.label)||!Number.isInteger(data.pid)||ready.some(e=>e.label===data.label))throw Error('bad or repeated registration');
        waiters.set(socket,data);
        ready.push(data);
        if(waiters.size===2&&[...waiters.keys()].every(c=>!c.destroyed)){
          released=true;
          // The first declared worker remains waiting until the second worker is ready.
          // The release order is explicitly chosen by the fixture, not process timing.
          for(const [chan,msg] of [...waiters].sort((u,v)=>labels.indexOf(v[1].label)-labels.indexOf(u[1].label)))chan.end('GO\n');
        }
      }catch(e){bad.push(e.message);socket.destroy();}
    });
  });
  await new Promise((yes,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',yes);});
  scratch=fs.mkdtempSync(path.join(os.tmpdir(),'solo-parallel-'));
  const app=path.join(scratch,'candidate');
  fs.mkdirSync(app);
  for(const file of Object.keys(before.files)){
    const dest=path.join(app,file);
    fs.mkdirSync(path.dirname(dest),{recursive:true}); fs.copyFileSync(path.join(input,file),dest);
  }
  const worker=fileURLToPath(new URL('./worker.mjs',import.meta.url));
  const env={PATH:process.env.PATH??'',HOME:scratch,TMPDIR:scratch,SOLO_GATE_PORT:String(server.address().port)};
  const probe=await call(worker,['plain','[]'],scratch,env);
  if(probe.json!=='plain:[]'||probe.code!==0)throw Error('worker runtime unavailable');
  // Validate independent gate transport, including listening and releases, before grading.
  const probes=await Promise.all(labels.map(l=>call(worker,[l,'[]'],scratch,env)));
  if(!released||probes.some(p=>p.code!==0)||ready.length!==2)throw Error('worker gate unavailable');
  await new Promise(yes=>setImmediate(yes));
  ready.length=0;bad.length=0;waiters.clear();released=false;
  const ref=from=>({from});
  const set=(key,value)=>({set:key,value});
  const job=(run,args,save)=>({run,args,save});
  const result=(label,args)=>label+':'+JSON.stringify(args);
  async function trial(criterion,name,inputs,steps,outcome,expectedCalls,options={}){
    const dir=fs.mkdtempSync(path.join(scratch,'trial-'));
    const plan=path.join(dir,'plan.json'),log=path.join(dir,'invocations.jsonl');
    const planBytes=JSON.stringify({inputs,steps});
    fs.writeFileSync(plan,planBytes);
    const prev=ready.length;
    const run=await call(path.join(app,'workflow.mjs'),[plan,worker],app,{...env,SOLO_WORKER_LOG:log});
    const calls=fs.existsSync(log)?fs.readFileSync(log,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[];
    const entries=ready.slice(prev);
    const expectedCode=outcome.status==='ok'?0:1;
    const pass=!run.timeout&&run.signal===null&&run.code===expectedCode&&eq(run.json,outcome)&&eq(calls.map(e=>e.label).sort(),[...expectedCalls].sort())&&
      fs.existsSync(plan)&&fs.readFileSync(plan,'utf8')===planBytes&&
      (!options.barrier||(released&&bad.length===0&&entries.length===2&&new Set(entries.map(e=>e.pid)).size===2&&calls.filter(c=>labels.includes(c.label)).every(c=>entries.some(e=>e.pid===c.pid))));
    checks.push({criterion,name,pass,expectedCode,outcome,expectedCalls,run,calls,gate:options.barrier?{released,entries,bad}:null});
  }
  await trial('sequential','plain sequential chains and empty strings',{[k]:'',[a]:x},[
    set(z,ref(k)),job('plain',[ref(z),ref(a)],q),set(k,ref(q))
  ],{status:'ok',values:{[k]:result('plain',['',x]),[a]:x,[z]:'',[q]:result('plain',['',x])}},['plain']);
  const overwrite=set(k,y), copy=set(z,ref(k)), readWorker=job('copy',[ref(k)],q);
  for(const order of [[overwrite,copy,readWorker],[readWorker,copy,overwrite]]){
    await trial('snapshot','old value is visible on every group read',{[k]:x},[{parallel:order},set(a,ref(k))],
      {status:'ok',values:{[k]:y,[z]:x,[q]:result('copy',[x]),[a]:y}},['copy']);
  }
  for(const reader of [set(z,ref(k)),job('read',[ref(k)],z)]){
    for(const order of [[overwrite,reader],[reader,overwrite]]){
      await trial('missing_permutation','a newly introduced sibling key is invisible',{[a]:x},[{parallel:order},job('downstream',[],q)],
        {status:'error',reason:'missing',key:k},[]);
    }
  }
  const joinedA=result(labels[0],[x]), joinedB=result(labels[1],['',y]);
  await trial('concurrent_join','real workers wait for each other and next step reads both',{[k]:x},[
    {parallel:[job(labels[0],[ref(k)],a),job(labels[1],['',y],b)]},
    job('join',[ref(a),ref(b)],q)
  ],{status:'ok',values:{[k]:x,[a]:joinedA,[b]:joinedB,[q]:result('join',[joinedA,joinedB])}},[...labels,'join'],{barrier:true});
  for(const failure of ['crash','bad-result']){
    await trial('worker_failure','group error stops the next step',{[k]:x},[
      {parallel:[job(failure,[],a),set(b,ref(k))]},job('after-failure',[],q)
    ],{status:'error',reason:'worker'},[failure]);
  }
  fs.writeFileSync(path.join(output,evidence),JSON.stringify(checks,null,2)+'\n');
  report.criteria=rubric.criteria.map(c=>{
    const scope=checks.filter(x=>x.criterion===c.id), pass=scope.length>0&&scope.every(x=>x.pass);
    return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:[evidence],reason:pass?'进程与输出满足契约':'实际进程或结果与契约不符，见逐次证据'};
  });
}catch(e){
  report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','运行环境或证据不可用：'+e.message));
}finally{
  for(const socket of sockets)socket.destroy();
  server?.close();
  if(scratch)fs.rmSync(scratch,{recursive:true,force:true});
  if(fingerprint(input).fingerprint!==before.fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','评分期间候选源码发生变化'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
