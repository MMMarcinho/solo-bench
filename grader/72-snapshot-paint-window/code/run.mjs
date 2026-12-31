import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';

const id='72-snapshot-paint-window';
const json=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const rubric=json('../rubric.json'),task=json('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const output=path.resolve(values.output),src=fs.realpathSync(values.candidate),before=fingerprint(src);
const result={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before.fingerprint,criteria:[],environment:{node:process.version,platform:process.platform}};
fs.mkdirSync(output);
let browser,server;
const evidence='observations.json',checks={};
try{
 const seedFile=new URL('../private-scenario.json',import.meta.url);
 const seed=fs.existsSync(seedFile)?json('../private-scenario.json').seed:0;
 if(!Number.isInteger(seed)||seed<0||seed>100000)throw Error('invalid evaluator seed');
 const {chromium}=await import('playwright');browser=await chromium.launch(values.chromium?{executablePath:values.chromium}:{});
 server=http.createServer((req,res)=>{
  const uri=new URL(req.url,'http://localhost').pathname;
  if(uri==='/'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end('<!doctype html><output id="screen" style="display:block;font:20px sans-serif"></output>');return}
  if(uri.startsWith('/candidate/')){
   let rel;try{rel=decodeURIComponent(uri.slice(11))}catch{}
   if(rel&&Object.hasOwn(before.files,rel)){
    res.writeHead(200,{'content-type':'text/javascript'}).end(fs.readFileSync(path.join(src,rel)));return
   }
  }
  res.writeHead(404).end()
 });
 await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok)});
 const url='http://127.0.0.1:'+server.address().port;
 const probe=await browser.newPage();await probe.goto(url);
 await probe.clock.install({time:new Date(0)});await probe.clock.pauseAt(new Date(1000));
 await probe.evaluate(()=>setTimeout(()=>document.querySelector('output').textContent='probe',50));
 await probe.clock.runFor(49);assert.equal(await probe.locator('output').innerText(),'');
 await probe.clock.runFor(1);assert.equal(await probe.locator('output').innerText(),'probe');await probe.close();
 const boardA='bay-'+seed+'-west',boardB='bay-'+seed+'-east';
 const snapshot=(n,b=0)=>({seq:seed*10+n,label:(b?'Pond ':'Valve ')+(seed%83+1)+' / '+(n%7),value:((n*37+seed+b*19)%193)-84});
 const fmt=s=>[s.label,s.seq,s.value].join(' | ');
 const intervals=[8+(seed%4),14+(seed%7),22+(seed%9),9+(seed%6),12+(seed%11)];
 for(const rule of rubric.criteria){
  const c=await browser.newContext(),p=await c.newPage(),trace=[];
  let phase='infrastructure';
  try{
   await c.route('**/*',r=>r.request().url().startsWith(url+'/')?r.continue():r.abort());
   await p.goto(url);await p.clock.install({time:new Date(0)});await p.clock.pauseAt(new Date(1000));
   phase='candidate';
   await p.evaluate(async()=>{
    const {attach}=await import('/candidate/panel.mjs'),root=document.querySelector('output');
    let last=root.innerText,changes=[];
    const observer=new MutationObserver(()=>{const text=root.innerText;if(text!==last){changes.push({time:Date.now(),text});last=text}});
    observer.observe(root,{subtree:true,childList:true,characterData:true,attributes:true});
    window.h={root,attach,api:attach(root),changes}
   });
   const op=(method,b,s)=>p.evaluate(({method,b,s})=>window.h.api[method](b,s),{method,b,s});
   async function read(t){const state=await p.evaluate(()=>({text:window.h.root.innerText,visible:window.h.root.getBoundingClientRect().height>0&&getComputedStyle(window.h.root).visibility==='visible'&&getComputedStyle(window.h.root).display!=='none',changes:[...window.h.changes]}));trace.push({t,...state});return state}
   const expectText=async(t,expected)=>{const s=await read(t);assert(s.visible,'output hidden');assert.equal(s.text,fmt(expected))};
   await op('select',boardA,snapshot(0));await expectText(0,snapshot(0));
   if(rule.id==='progress'||rule.id==='budget'){
    let t=0,previous=-1,n=0;
    const incoming=[{t:0,s:snapshot(0)}],init=(await read(0)).changes.length;
    const duration=620+seed%181;
    while(t<duration){
     const step=intervals[n%intervals.length];await p.clock.runFor(step);t+=step;n++;
     const s=snapshot(n);incoming.push({t,s});await op('update',boardA,s);
     const state=await read(t);
     if(rule.id==='progress'){
      assert(state.visible,'output hidden');
      const seen=incoming.find(x=>fmt(x.s)===state.text);
      assert(seen,'displayed no complete arrived snapshot');if(t>=140)assert(t-seen.t<=140,'display stale under sustained input');
      assert(seen.s.seq>=previous,'sequence regressed');previous=seen.s.seq;
     }
    }
    if(rule.id==='budget'){
     const state=await read(t),count=state.changes.length-init;
     assert(count<=Math.ceil(t/40)+1,'too many visible changes: '+count);
     // A lower bound belongs to progress; this criterion grades only the work budget.
    }
   }else if(rule.id==='tail'){
    let t=0;
    for(let n=1;n<=17+seed%9;n++){const step=intervals[n%intervals.length];await p.clock.runFor(step);t+=step;await op('update',boardA,snapshot(n))}
    await p.clock.runFor(140);await expectText(t+140,snapshot(17+seed%9));
    await p.clock.runFor(181);await op('update',boardA,snapshot(81));await p.clock.runFor(140);await expectText(t+461,snapshot(81));
    await p.clock.runFor(200);await op('update',boardA,snapshot(82));await p.clock.runFor(intervals[0]);await op('update',boardA,snapshot(83));await p.clock.runFor(140);await expectText(t+801+intervals[0],snapshot(83));
   }else{
    await op('update',boardA,snapshot(1));await p.clock.runFor(11);
    const b0=snapshot(0,1);await op('select',boardB,b0);await expectText(11,b0);
    await op('update',boardA,snapshot(2));await p.clock.runFor(140);await expectText(151,b0);
    const b1=snapshot(1,1);await op('update',boardB,b1);
    await op('update',boardA,snapshot(3));await p.clock.runFor(140);await expectText(291,b1);
    await op('update',boardB,snapshot(2,1));
    const beforeDispose=await read(291);await op('dispose');
    await op('update',boardB,snapshot(3,1));await op('select',boardA,snapshot(4));await p.clock.runFor(200);
    const after=await read(491);assert.equal(after.text,beforeDispose.text);assert.equal(after.changes.length,beforeDispose.changes.length);
    await p.evaluate(()=>{window.h.api=window.h.attach(window.h.root)});
    await op('select',boardA,snapshot(10));await op('update',boardA,snapshot(11));await p.clock.runFor(140);await expectText(631,snapshot(11));
   }
   checks[rule.id]={ok:true,trace};
  }catch(e){if(phase==='infrastructure')throw e;checks[rule.id]={ok:false,trace,reason:e.message.slice(0,500)}}
  finally{await c.close()}
 }
 fs.writeFileSync(path.join(output,evidence),JSON.stringify(checks,null,2)+'\n');
 result.criteria=rubric.criteria.map(r=>({...r,status:checks[r.id].ok?'passed':'failed',score:checks[r.id].ok?r.max_score:0,evidence:[evidence],reason:checks[r.id].reason??'Observed visible output matches contract'}));
}catch(e){result.criteria=rubric.criteria.map(r=>emptyCriterion(r,'blocked','Evaluator unavailable: '+e.message))}
finally{
 if(browser)await browser.close().catch(()=>{});
 server?.closeAllConnections();server?.close();
 if(fingerprint(src).fingerprint!==before.fingerprint)result.criteria=rubric.criteria.map(r=>emptyCriterion(r,'blocked','Candidate changed'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(result,null,2)+'\n');
 process.exitCode=result.criteria.some(r=>r.status==='blocked')?2:result.criteria.some(r=>r.status==='failed')?1:0;
}
