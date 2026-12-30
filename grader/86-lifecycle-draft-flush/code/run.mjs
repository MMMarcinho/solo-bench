import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {parseArgs} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const id='86-lifecycle-draft-flush';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const task=read('../../../case/'+id+'/case.json'),rubric=read('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const source=fs.realpathSync(values.candidate),before=fingerprint(source),output=path.resolve(values.output);
fs.mkdirSync(output);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before.fingerprint,criteria:[],environment:{node:process.version,platform:process.platform}};
const rows={}, evidence='observations.json';
let browser,server;
const key=s=>'exhibit:draft:'+s;
const record=(s,id,text)=>[key(s),JSON.stringify({id,text})];
const add=(criterion,check,ok,actual)=>{(rows[criterion]??=[]).push({check,ok:Boolean(ok),actual});};
try{
 const {chromium}=await import('playwright');
 browser=await chromium.launch({ headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
 server=http.createServer((req,res)=>{
  const p=new URL(req.url,'http://offline.invalid').pathname;
  if(p==='/probe'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><title>local probe</title>');return;}
  const f=p==='/'?'index.html':decodeURIComponent(p.slice(1));
  if(!Object.hasOwn(before.files,f)){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':({'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css'})[path.extname(f)]??'application/octet-stream'});res.end(fs.readFileSync(path.join(source,f)));
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const base='http://127.0.0.1:'+server.address().port;
 const fill=(p,text)=>p.locator('[data-note]').fill(text);
 const click=(p,s)=>p.locator(s).click({timeout:2000});
 const tick=(p,ms)=>p.clock.runFor(ms);
 const sample=p=>p.evaluate(()=>({drafts:Object.fromEntries(['north','south'].map(k=>[k,JSON.parse(localStorage.getItem('exhibit:draft:'+k))])),extra:localStorage.getItem('unrelated'),writes:window.writeLog,events:window.receipts,note:document.querySelector('[data-note]')?.value??null}));
 const noExtra=x=>x.extra==='untouched';
 const valid=(r,expected)=>r&&typeof r.id==='string'&&r.id.length>0&&r.text===expected;
 const count=(x,s='north')=>x.writes.filter(w=>w[0]===key(s)).length;
 const visibility=(p,state)=>p.evaluate(state=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:state});document.dispatchEvent(new Event('visibilitychange'));},state);
 async function session(criterion,seed,scenario){
  const ctx=await browser.newContext();
  await ctx.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
  const p=await ctx.newPage();p.setDefaultTimeout(2000);
  try{
   await p.goto(base+'/probe');
   await p.evaluate(entries=>{localStorage.setItem('unrelated','untouched');for(const [k,v] of entries)localStorage.setItem(k,v);},seed);
   await p.addInitScript(()=>{
    window.writeLog=[];window.receipts=[];
    const original=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){if(this===localStorage)window.writeLog.push([String(k),String(v)]);return original.call(this,k,v);};
    window.addEventListener('exhibit:submit',e=>{window.receipts.push({detail:e.detail,persisted:JSON.parse(localStorage.getItem('exhibit:draft:'+e.detail.slot))});});
   });
   await p.clock.install({time:new Date('2024-07-01T00:00:00Z')});
   await p.clock.pauseAt(new Date('2024-07-01T00:00:01Z'));
   await p.goto(base+'/',{waitUntil:'load'});
   await p.locator('[data-note]').waitFor();
   await scenario(p);
  }catch(e){add(criterion,'scenario execution',false,String(e).slice(0,300));}
  finally{await ctx.close();}
 }
 await session('debounce',[record('north','fixed-A','entry')],async p=>{
  await fill(p,'first');await tick(p,250);await fill(p,'浮雕 final');await tick(p,300);let x=await sample(p);
  add('debounce','before last input deadline',x.drafts.north?.text==='entry'&&count(x)===0,x);
  await tick(p,205);x=await sample(p);
  add('debounce','one final write',valid(x.drafts.north,'浮雕 final')&&x.drafts.north.id==='fixed-A'&&count(x)===1&&noExtra(x),x);
  await tick(p,700);x=await sample(p);add('debounce','no clean rewrite',count(x)===1,x);
 });
 await session('submit',[],async p=>{
  await fill(p,'新展签');await click(p,'[data-submit]');let x=await sample(p),r=x.events[0];
  add('submit','identity and value present before dispatch',x.events.length===1&&valid(r?.persisted,'新展签')&&r?.detail?.id===r?.persisted?.id&&r?.detail?.text==='新展签'&&r?.detail?.slot==='north',x);
  const initial=x.drafts.north?.id;
  await click(p,'[data-submit]');await tick(p,600);x=await sample(p);
  add('submit','repeat event, stable identity and no rewrites',Boolean(initial)&&x.events.length===2&&x.events[1]?.detail?.id===initial&&count(x)===1&&noExtra(x),x);
 });
 await session('pagehide',[record('north','room-α','original')],async p=>{
  await fill(p,'A');await tick(p,110);await fill(p,'');await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
  let x=await sample(p);const flushed=valid(x.drafts.north,'')&&x.drafts.north.id==='room-α'&&count(x)===1;add('pagehide','synchronous latest empty commit',flushed,x);
  await p.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false})));await tick(p,800);x=await sample(p);add('pagehide','idempotent and timer canceled',flushed&&count(x)===1,x);
  await p.reload({waitUntil:'load'});x=await sample(p);add('pagehide','reload restores flushed record',flushed&&x.note===''&&valid(x.drafts.north,'')&&x.drafts.north.id==='room-α'&&noExtra(x),x);
  await fill(p,'离开时备注');await p.goto(base+'/probe');x=await sample(p);add('pagehide','actual browser navigation persisted',valid(x.drafts.north,'离开时备注')&&x.drafts.north.id==='room-α',x);
 });
 await session('visibility',[record('north','room-B','saved')],async p=>{
  await fill(p,'new memo');await visibility(p,'visible');let x=await sample(p);add('visibility','visible is no-op',count(x)===0&&x.drafts.north?.text==='saved',x);
  await visibility(p,'hidden');x=await sample(p);const flushed=valid(x.drafts.north,'new memo')&&x.drafts.north.id==='room-B'&&count(x)===1;add('visibility','hidden synchronous commit',flushed,x);
  await visibility(p,'hidden');await visibility(p,'visible');await tick(p,600);x=await sample(p);add('visibility','no duplicate writes',flushed&&count(x)===1&&noExtra(x),x);
 });
 await session('ownership',[record('north','N-71','N old'),record('south','S-72','S old')],async p=>{
  await fill(p,'N latest');await tick(p,100);await p.locator('[data-slot]').selectOption('south');let x=await sample(p);
  add('ownership','switch saves previous and restores target',valid(x.drafts.north,'N latest')&&x.drafts.north.id==='N-71'&&x.note==='S old'&&count(x,'south')===0,x);
  await fill(p,'S latest');await tick(p,200);await click(p,'[data-remount]');x=await sample(p);add('ownership','remount flushes same slot',valid(x.drafts.south,'S latest')&&x.drafts.south.id==='S-72'&&x.note==='S latest',x);
  await fill(p,'S newer');await tick(p,310);x=await sample(p);
  add('ownership','old timers cannot write stale or early new draft',x.drafts.south?.text==='S latest'&&count(x,'south')===1&&count(x)===1,x);
  await tick(p,200);x=await sample(p);add('ownership','new owner eventual commit',valid(x.drafts.south,'S newer')&&x.drafts.south.id==='S-72'&&count(x,'south')===2&&x.drafts.north?.text==='N latest'&&noExtra(x),x);
  await p.locator('[data-slot]').selectOption('north');x=await sample(p);add('ownership','return to former slot',x.note==='N latest'&&x.drafts.north?.id==='N-71'&&count(x)===1,x);
 });
 report.criteria=rubric.criteria.map(c=>{
  const checks=rows[c.id]??[],passed=checks.filter(x=>x.ok).length;
  const score=checks.length?Math.floor(c.max_score*passed/checks.length):0;
  return {...c,status:score===c.max_score?'passed':score?'partial':'failed',score,evidence:[evidence],reason:passed+'/'+checks.length+' observed checks passed'};
 });
}catch(e){
 report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Infrastructure: '+String(e).slice(0,250)));
}finally{
 fs.writeFileSync(path.join(output,evidence),JSON.stringify(rows,null,2));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2));
 await browser?.close();if(server)await new Promise(r=>server.close(r));
}
