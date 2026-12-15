import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';
const id='31-scoped-slot-lifecycle', json=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const rubric=json('../rubric.json'), task=json('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const output=path.resolve(values.output), src=fs.realpathSync(values.candidate), before=fingerprint(src);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before.fingerprint,criteria:[],environment:{node:process.version,platform:process.platform}};
fs.mkdirSync(output);
let server,browser;
const evidence='observations.json', checks={};
try{
 const seedFile=new URL('../private-scenario.json',import.meta.url);
 const seed=fs.existsSync(seedFile)?json('../private-scenario.json').seed:0;
 if(!Number.isInteger(seed)||seed<0||seed>100000)throw Error('invalid evaluator seed');
 const host=fs.readFileSync(new URL('../../../case/'+id+'/starter/host.mjs',import.meta.url));
 const {chromium}=await import('playwright');
 browser=await chromium.launch(values.chromium?{executablePath:values.chromium}:{});
 server=http.createServer((req,res)=>{
  const uri=new URL(req.url,'http://localhost').pathname;
  if(uri==='/'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end('<!doctype html><main id="a"></main><main id="b"></main><main id="c"></main>');return;}
  if(uri==='/host.mjs'){res.writeHead(200,{'content-type':'text/javascript'}).end(host);return;}
  if(uri.startsWith('/candidate/')){
   let rel;
   try{rel=decodeURIComponent(uri.slice(11));}catch{}
   if(rel&&Object.hasOwn(before.files,rel)){
    res.writeHead(200,{'content-type':'text/javascript'}).end(fs.readFileSync(path.join(src,rel)));return;
   }
  }
  res.writeHead(404).end();
 });
 await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok);});
 const url='http://127.0.0.1:'+server.address().port;
 const ctx=await browser.newContext(), page=await ctx.newPage();
 await ctx.route('**/*',r=>r.request().url().startsWith(url+'/')?r.continue():r.abort());
 await page.goto(url);
 const probe=await page.evaluate(async()=>typeof (await import('/host.mjs')).makeHost);
 if(probe!=='function')throw Error('host fixture probe failed');
 await ctx.close();
 for(const rule of rubric.criteria){
  const c=await browser.newContext(), p=await c.newPage();
  const trace=[];
  try{
   await c.route('**/*',r=>r.request().url().startsWith(url+'/')?r.continue():r.abort());
   await p.goto(url);
   await p.evaluate(async({seed})=>{
    const {makeHost}=await import('/host.mjs'), {enable}=await import('/candidate/extension.mjs');
    const keys=[seed?'rotation-'+seed:'detail',seed?'desk-'+seed:'focus'];
    const hosts=[makeHost(document.querySelector('#a'),keys[0],'notices'),makeHost(document.querySelector('#b'),keys[1],'alerts'),makeHost(document.querySelector('#c'),null,'notices')];
    window.test={hosts,keys,enable,releases:[]};
   },{seed});
   const op=(name,...args)=>p.evaluate(({name,args})=>{
    const {hosts,keys,enable,releases}=window.test;
    const [i,v]=args;
    if(name==='enable')releases.push(enable(hosts[i]));
    else if(name==='stop')releases[i]();
    else if(name==='shift')hosts[i].shift(v);
    else if(name==='native')hosts[i].native(keys[i]??'main',v);
    else if(name==='notice')hosts[i].native(i===1?'alerts':'notices',v);
   },{name,args});
   async function see(i,key,body,count){
    const value=await p.evaluate(({i,key})=>{
     const region=[...document.querySelectorAll('main')][i]?.querySelector('[data-region="'+key+'"]');
     return {visible:!!region?.getBoundingClientRect().height,text:region?.innerText,count:region?.querySelectorAll('[data-enhanced]').length};
    },{i,key});
    trace.push({i,key,body,count,value});
    assert.deepEqual(value,{visible:true,text:body,count});
   }
   const keys=[seed?'rotation-'+seed:'detail',seed?'desk-'+seed:'focus'];
   const native='Baseline '+seed, refreshed='Latest '+seed, shift='S'+(seed+28);
   const target=(i,text,enabled=0)=>see(i,keys[i],text,enabled);
   const enhanced=(i)=>target(i,'Shift: '+shift,1);
   if(rule.id==='attach'){
    for(const i of (seed%2?[1,0]:[0,1])){
     await op('shift',i,shift);
     if(i===0)await op('native',i,native);
     await op('enable',i);
     if(i===1)await op('native',i,native);
     await enhanced(i);
     await op('shift',i,null);await target(i,native);
     await op('shift',i,shift);await enhanced(i);
    }
   }else if(rule.id==='isolation'){
    await op('native',0,native);await op('native',1,refreshed);await op('native',2,native+' C');
    await op('notice',0,'Side '+seed);await op('notice',2,'Other side');
    await op('shift',0,shift);await op('shift',1,shift);await op('shift',2,shift);
    await op('enable',seed%2?2:0);await op('enable',seed%2?0:2);
    await target(1,refreshed);await see(0,'notices','Side '+seed,0);
    await see(2,'main',native+' C',0);await see(2,'notices','Other side',0);
    await enhanced(0);
   }else if(rule.id==='ownership'){
    for(const i of [0,1]){await op('native',i,native);await op('shift',i,shift);}
    await op('enable',0);await op('enable',0);await op('enable',1);
    await op('stop',seed%2);await enhanced(0);await enhanced(1);
    await op('stop',seed%2);await enhanced(0);await enhanced(1);
    await op('stop',1-seed%2);await target(0,native);await enhanced(1);
    await op('stop',2);await target(1,native);
   }else{
    const i=seed%2;
    await op('native',i,native);await op('shift',i,shift);await op('enable',i);await enhanced(i);
    await op('native',i,refreshed);await enhanced(i);await op('stop',0);await target(i,refreshed);
    await op('enable',i);await op('stop',0);await enhanced(i);await op('stop',1);await target(i,refreshed);
   }
   checks[rule.id]={ok:true,trace};
  }catch(e){checks[rule.id]={ok:false,trace,reason:e.message.slice(0,500)};}
  finally{await c.close();}
 }
 fs.writeFileSync(path.join(output,evidence),JSON.stringify(checks,null,2)+'\n');
 report.criteria=rubric.criteria.map(r=>({...r,status:checks[r.id].ok?'passed':'failed',score:checks[r.id].ok?r.max_score:0,evidence:[evidence],reason:checks[r.id].reason??'Visible host output matched'}));
}catch(e){report.criteria=rubric.criteria.map(r=>emptyCriterion(r,'blocked','Evaluator unavailable: '+e.message));}
finally{
 if(browser)await browser.close().catch(()=>{});
 server?.closeAllConnections();server?.close();
 if(fingerprint(src).fingerprint!==before.fingerprint)report.criteria=rubric.criteria.map(r=>emptyCriterion(r,'blocked','Candidate changed'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(r=>r.status==='blocked')?2:report.criteria.some(r=>r.status==='failed')?1:0;
}
