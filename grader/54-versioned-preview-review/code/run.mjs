import fs from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';

const id='54-versioned-preview-review';
const parse=s=>JSON.parse(fs.readFileSync(new URL(s,import.meta.url),'utf8'));
const task=parse('../../../case/'+id+'/case.json'), rubric=parse('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'},seed:{type:'string'}}});
const dir=fs.realpathSync(values.candidate), out=path.resolve(values.output), initial=fingerprint(dir).fingerprint;
fs.mkdirSync(out);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:initial,criteria:[],environment:{node:process.version,platform:process.platform}};
const origin='http://paper.test', types={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css'};
const privateScenario=new URL('../private-scenario.json',import.meta.url);
let browser;
try{
 const scenario=fs.existsSync(privateScenario)?parse('../private-scenario.json'):{seed:731};
 const seed=Number(values.seed??scenario.seed);
 const frozen=parse('../../../case/'+id+'/source.sha256.json');
 for(const file of ['index.html','host.mjs']){
  let digest;
  try{digest=createHash('sha256').update(fs.readFileSync(path.join(dir,file))).digest('hex');}catch{}
  if(digest!==frozen[file])throw Object.assign(Error('固定宿主文件有改动：'+file),{name:'CandidateFixtureChanged'});
 }
 if(!Number.isSafeInteger(seed)||seed<0)throw Error('Invalid seed');
 const {chromium}=await import('playwright');
 browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
 report.environment.browser=browser.version();
 const probe=await browser.newPage();
 try{await probe.setContent('<button>ready</button>');await probe.getByRole('button').click();}finally{await probe.close();}
 const rows=[];
 const run=async(id,steps)=>{
   const ctx=await browser.newContext({serviceWorkers:'block'});
   const p=await ctx.newPage();
   p.setDefaultTimeout(1200);
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   let label='open';
   try{
    await ctx.route('**/*',async route=>{
     const req=route.request(),u=new URL(req.url());
     if(req.method()!=='GET'||u.origin!==origin)return route.abort();
     const file=path.resolve(dir,'.'+u.pathname),type=types[path.extname(file)];
     if(!file.startsWith(dir+path.sep)||!type)return route.abort();
     let real;try{real=fs.realpathSync(file);}catch{return route.fulfill({status:404,body:''});}
     if(!real.startsWith(dir+path.sep)||!fs.statSync(real).isFile())return route.abort();
     return route.fulfill({contentType:type+'; charset=utf-8',body:fs.readFileSync(real)});
    });
    await p.goto(origin+'/index.html',{timeout:3000});
    const queue=()=>p.evaluate(()=>window.reviewQueue.pending());
    const click=key=>p.locator(key).click();
    const frames=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const initial='Blue poster', alternate='Studio '+seed+' 摆样';
    let rev=1, text=initial;
    const equal=(a,b,msg)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(msg+': '+JSON.stringify({got:a,expected:b}));};
    const edit=async value=>{
     await p.locator('#draft').fill(value);
     await p.getByRole('button',{name:'保存新稿'}).click();
     text=value;rev++;
    };
    const ask=async()=>{
     const before=new Set((await queue()).map(q=>q.ticket));
     await click('#review');
     const added=(await queue()).filter(q=>!before.has(q.ticket));
     equal(added.map(q=>[q.revision,q.text]),[[rev,text]],'request snapshot');
     return added[0].ticket;
    };
    const answer=async(ticket,approved)=>{
     equal(await p.evaluate(([t,a])=>window.reviewQueue.answer(t,a),[ticket,approved]),true,'receipt');
     await frames();
    };
    const expect=async(want,phase)=>{
     label=phase;await frames();
     const obs=await p.locator('#preview article').evaluateAll(items=>items.map(x=>[Number(x.dataset.revision),x.querySelector('p')?.textContent,Number(x.querySelector('button')?.dataset.count)]));
     rows.push({id,phase,obs,want});
     equal(obs,want,'preview');equal(errors,[],'page errors');
    };
    const bump=()=>p.getByRole('button',{name:'试点',exact:true}).click();
    await steps({click,expect,ask,answer,bump,edit,initial,alternate});
    return true;
   }catch(e){rows.push({id,label,error:e.message});return false;}
   finally{await ctx.close();}
 };
 const ordinary=await run('ordinary',async({expect,ask,answer,bump,initial})=>{
  await expect([],'cold');
  let c=await ask();await expect([],'pending');await answer(c,false);await expect([],'denied');
  c=await ask();await answer(c,true);await expect([[1,initial,0]],'accepted');await bump();await expect([[1,initial,1]],'interactive');
 });
 const revision=await run('revision',async({expect,ask,answer,bump,edit,initial,alternate})=>{
  let a=await ask();await answer(a,true);await bump();await expect([[1,initial,1]],'running');
  const old=await ask(), another=await ask();
  if(seed%2){await edit(alternate);await expect([],'save new text');}
  await edit(initial);await expect([],'save original text');const rev=seed%2?3:2;
  const [first,second]=[another,old];
  await answer(first,true);await expect([],'old result without current request');
  const fresh=await ask();
  await answer(second,true);await expect([],'old result during current request');
  await answer(fresh,true);await expect([[rev,initial,0]],'new revision opens');
 });
 const stop=await run('stop',async({expect,ask,answer,click,bump,initial})=>{
  let a=await ask();await answer(a,true);await bump();
  const old=await ask(), another=await ask();await click('#stop');await click('#stop');await expect([],'stopped twice');
  const [first,second]=[another,old];
  await answer(first,true);await expect([],'old cannot open stopped draft');
  const fresh=await ask();await answer(fresh,true);await bump();await expect([[1,initial,1]],'restarted');
  await answer(second,true);await expect([[1,initial,1]],'old cannot replace restarted draft');
 });
 const latest=await run('latest',async({expect,ask,answer,bump,initial})=>{
  const a=await ask(),b=await ask();await answer(b,true);await bump();await answer(a,true);
  await expect([[1,initial,1]],'obsolete success cannot replace');
  const c=await ask(),d=await ask();await expect([[1,initial,1]],'pending preserves active');await answer(d,false);await answer(c,true);
  await expect([[1,initial,1]],'denied latest preserves active');
  const e=await ask(),f=await ask();await answer(e,false);await expect([[1,initial,1]],'obsolete denial');
  await answer(f,true);await expect([[1,initial,0]],'latest deliberate replacement');
 });
 const flags={ordinary,revision,stop,latest},evidence='review-trace.json';
 fs.writeFileSync(path.join(out,evidence),JSON.stringify({seed,rows},null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>({...c,status:flags[c.id]?'passed':'failed',score:flags[c.id]?c.max_score:0,evidence:[evidence],reason:flags[c.id]?'浏览器观察与契约一致':'浏览器观察不符合契约，见轨迹'}));
}catch(e){
 if(e.name==='CandidateFixtureChanged'){
  const evidence='fixture-check.json';
  fs.writeFileSync(path.join(out,evidence),JSON.stringify({ok:false,reason:e.message},null,2)+'\n');
  report.criteria=rubric.criteria.map(c=>({...c,status:'failed',score:0,evidence:[evidence],reason:e.message}));
 }
 else report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','评测环境不可用：'+e.message));
}
finally{
 if(browser)await browser.close();
 if(fingerprint(dir).fingerprint!==initial)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','候选源码评分时发生变化'));
 fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
