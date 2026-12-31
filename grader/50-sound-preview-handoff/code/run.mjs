import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {parseArgs} from 'node:util';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';

const id='50-sound-preview-handoff';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const task=read('../../../case/'+id+'/case.json'), rubric=read('../rubric.json');

async function probe(candidate,kind,seed) {
  const {createPreview}=await import(pathToFileURL(path.join(candidate,'preview.mjs')).href);
  const sound=Object.freeze({key:'clip-'+seed, metadata:Object.freeze({speaker:'brass'})});
  const controller=new AbortController(), signal=controller.signal, failure=new Error('preview-failed');
  const ops=[];
  function make(tag) {
    const handle=Object.freeze({play(){},dispose(){}});
    const player={
      async prepare(s, sig) { if (kind==='delivery') {assert.equal(this,player); assert.equal(s,sound); assert.equal(sig,signal);} ops.push(['prepare',tag]); return handle; },
      reportFailure(e) { if (kind==='delivery') {assert.equal(this,player); assert.equal(e,failure);} ops.push(['report',tag]); }
    };
    return {player, handle};
  }
  let notify, subscriptions=0;
  const A=make('first'), B=make('second'), C=make('third');
  const api=createPreview({subscribe(cb){
    subscriptions++;
    notify=cb;
    if(kind==='delivery') cb(A.player);
  }});
  assert.equal(subscriptions,1);
  const load=()=>api.prepare(sound,signal);
  const missing=async()=>{ const p=load(); assert.ok(p instanceof Promise); await assert.rejects(p,{code:'PREVIEW_UNAVAILABLE'}); };
  const activate=(v)=>{const end=notify(v.player); assert.equal(typeof end,'function'); return end;};
  switch(kind){
    case 'availability': {
      await missing();
      api.reportFailure(failure);
      const end=activate(B);
      assert.equal(await load(),B.handle);
      end();
      await missing();
      api.reportFailure(failure);
      assert.deepEqual(ops,[['prepare','second']]);
      break;
    }
    case 'delivery': {
      assert.equal(await load(),A.handle);
      api.reportFailure(failure);
      const old=A.player.prepare;
      A.player.prepare=function(s,v){assert.equal(this,A.player);assert.equal(s,sound);assert.equal(v,signal);throw failure;};
      const result=load(); assert.ok(result instanceof Promise);
      await assert.rejects(result,e=>e===failure);
      A.player.prepare=()=>Promise.reject(failure); await assert.rejects(load(),e=>e===failure);
      A.player.prepare=old;
      assert.deepEqual(ops,[['prepare','first'],['report','first']]);
      break;
    }
    case 'lease': {
      const first=activate(A), second=activate(B), third=activate(C);
      for (const end of seed%2?[first,second,first]:[second,first,second]) end();
      assert.equal(await load(),C.handle);
      api.reportFailure(failure);
      assert.deepEqual(ops,[['prepare','third'],['report','third']]);
      third(); third();
      await missing();
      first(); second();
      await missing();
      break;
    }
    case 'same_object': {
      const ends=Array.from({length:2+seed%5},()=>activate(A));
      const current=ends.pop();
      for(const old of seed%2?ends.reverse():ends) {old();old();}
      assert.equal(await load(),A.handle);
      current();
      await missing();
      break;
    }
    case 'inflight': {
      let resolvePlain, rejectAbort, attempts=0, foreign=0;
      controller.signal.addEventListener('abort',()=>rejectAbort(signal.reason),{once:true});
      const old={ prepare(s,v) {
        assert.equal(v,signal);
        return new Promise((ok,no)=>{ if (++attempts===1) resolvePlain=ok; else rejectAbort=no; });
      }, reportFailure(){throw new Error('stale reporter');} };
      const end=activate({player:old});
      const open=load(), canceled=load();
      canceled.catch(()=>{});
      assert.equal(attempts,2);
      const replaced=activate(B);
      const saved=B.player.prepare; B.player.prepare=function(...args){foreign++;return saved.apply(this,args);};
      assert.equal(await load(),B.handle);
      end();
      replaced();
      controller.abort(failure); resolvePlain(A.handle);
      assert.equal(await open,A.handle);
      await assert.rejects(canceled,e=>e===failure);
      assert.equal(attempts,2);assert.equal(foreign,1);
      break;
    }
  }
}

if(process.argv[2]==='probe'){
  await probe(process.argv[3],process.argv[4],Number(process.argv[5]));
} else {
  const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
  const candidate=fs.realpathSync(values.candidate), output=path.resolve(values.output), initial=fingerprint(candidate).fingerprint;
  const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:initial,criteria:[]};
  fs.mkdirSync(output);
  try {
    const where='../private-scenario.json';
    const seed=fs.existsSync(new URL(where,import.meta.url))?read(where).seed:0;
    if(!Number.isSafeInteger(seed)||seed<0||seed>99999999)throw Error('Invalid seed');
    const results=rubric.criteria.map(({id})=>{
      const proc=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'probe',candidate,id,String(seed)],{
        cwd:candidate,env:{PATH:process.env.PATH},encoding:'utf8',timeout:2200,maxBuffer:65536
      });
      if(proc.error&&!['ETIMEDOUT','ENOBUFS'].includes(proc.error.code))throw proc.error;
      return {id,passed:proc.status===0&&!proc.error&&!proc.signal,exit:proc.status,timed_out:proc.error?.code==='ETIMEDOUT'};
    });
    fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify(results,null,2)+'\n');
    report.criteria=rubric.criteria.map(c=>{
      const pass=results.find(r=>r.id===c.id).passed;
      return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:['observations.json'],
        reason:pass?'Observed preview lifecycle matched contract':'Observed preview lifecycle differed from contract'};
    });
  } catch(e){ report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message)); }
  if(fingerprint(candidate).fingerprint!==initial)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
