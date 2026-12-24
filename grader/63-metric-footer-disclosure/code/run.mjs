import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';
const id='63-metric-footer-disclosure',read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const task=read('../../../case/'+id+'/case.json'),rubric=read('../rubric.json'),frozen=read('../../../case/'+id+'/source.sha256.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const source=fs.realpathSync(values.candidate),before=fingerprint(source),output=path.resolve(values.output);fs.mkdirSync(output);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before.fingerprint,criteria:[],environment:{node:process.version,platform:process.platform}};
const checks={};let browser,server;
const requireThat=(ok,why)=>{if(!ok)throw Error(why)};
try{
 const fixtureURL=new URL('../private-scenario.json',import.meta.url),seed=fs.existsSync(fixtureURL)?read('../private-scenario.json').seed:407;
 requireThat(Number.isSafeInteger(seed)&&seed>=1&&seed<=999999,'Invalid evaluator seed');
 for(const file of task.protected_fixtures)requireThat(before.files[file]===frozen[file],'Protected fixture differs: '+file);
 const {chromium}=await import('playwright');
 if(values.chromium&&!fs.existsSync(values.chromium))throw Error('Requested browser missing');
 browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
 server=http.createServer((req,res)=>{const file=req.url==='/'?'index.html':req.url.slice(1);if(!['index.html','host.mjs','footer.mjs','footer.css'].includes(file)||!fs.existsSync(path.join(source,file))){res.writeHead(404).end();return;}res.setHeader('content-type',file.endsWith('.mjs')?'text/javascript':file.endsWith('.css')?'text/css':'text/html');res.end(fs.readFileSync(path.join(source,file)));});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 const base='http://127.0.0.1:'+server.address().port;
 const words=(offset=0)=>['阶段合计计划和已完成工作'+(seed+offset)+'，复核内容'.repeat(2+seed%3),'配额剩余和新增消耗 '+(seed*7+offset)+' 本期数据仍需确认','预算统计 '+(seed*3+offset)+' 确认说明'.repeat(2)];
 const width=280+seed%141,k='note-'+seed;
 const editor=(p,key)=>p.locator('[data-editor="'+key+'"]');
 const toggle=(p,key)=>editor(p,key).locator('button[aria-expanded]');
 const state=(p,key)=>toggle(p,key).getAttribute('aria-expanded',{timeout:900});
 const open=(p,key)=>toggle(p,key).click({timeout:1300});
 const setup=async p=>{
   await p.goto(base);await p.waitForFunction(()=>!!window.fixture,{timeout:1500});await p.evaluate(({k,width,w})=>window.fixture.add(k,width,w,'custom-'+k),{k,width,w:words()});
 };
 const compact=async(p,key)=>editor(p,key).evaluate(form=>{
  const d=form.querySelector('.stats'),b=d.getBoundingClientRect(),controls=[...d.querySelectorAll('button')],native=[...d.querySelectorAll('[data-kind]')],t=form.querySelector('button[aria-expanded]');
  if(!t)return false;const all=[...native,t].map(n=>n.getBoundingClientRect());
  return t.type==='button'&&!!(t.getAttribute('aria-label')||t.textContent.trim()||(t.getAttribute('aria-labelledby')||'').split(/\s+/).map(id=>document.getElementById(id)?.textContent||'').join(' ').trim()||t.title)&&t.getAttribute('aria-controls')===d.id&&document.getElementById(d.id)===d&&t.getAttribute('aria-expanded')==='false'&&b.height<=40&&native.length===3&&[...native,t].every(n=>getComputedStyle(n).visibility==='visible'&&getComputedStyle(n).opacity!=='0')&&all.every(r=>r.width>0&&r.height>0&&r.left>=b.left-1&&r.right<=b.right+1&&r.top>=b.top-1&&r.bottom<=b.bottom+1)&&Math.max(...all.map(r=>r.top))-Math.min(...all.map(r=>r.top))<=5&&document.documentElement.scrollWidth<=innerWidth;
 });
 const expanded=async (p,key)=>editor(p,key).evaluate(form=>{
   const d=form.querySelector('.stats'),db=d.getBoundingClientRect();return [...d.querySelectorAll('[data-kind]')].every(b=>{
    const sb=b.getBoundingClientRect(),label=b.querySelector('span'),range=document.createRange();range.selectNodeContents(label);const rects=[...range.getClientRects()];
    return rects.length&&rects.every(r=>r.left>=sb.left-1&&r.right<=sb.right+1&&r.top>=sb.top-1&&r.bottom<=sb.bottom+1)&&sb.left>=db.left-1&&sb.right<=db.right+1&&label.scrollWidth<=label.clientWidth+1&&label.scrollHeight<=label.clientHeight+1&&getComputedStyle(label).textOverflow!=='ellipsis';
   })&&document.documentElement.scrollWidth<=innerWidth;
 });
 async function run(name,test){
  const p=await browser.newPage({viewport:{width:840,height:720}});p.setDefaultTimeout(1800);
  try{await setup(p);await test(p);checks[name]={ok:true};}
  catch(e){checks[name]={ok:false,reason:e.message.slice(0,500)};}
  finally{await p.close();}
 }
 await run('compact',async p=>{for(const key of ['a','b',k])requireThat(await compact(p,key)&&await toggle(p,key).and(editor(p,key).getByRole('button',{name:/\S/})).count()===1,'Compact footer incorrect '+key);});
 await run('expand_and_native',async p=>{
   const e=editor(p,k),draft=e.locator('textarea');await draft.fill('memo-'+seed);
   await toggle(p,k).focus();await p.keyboard.press('Enter');requireThat(await state(p,k)==='true'&&await expanded(p,k),'Enter must reveal complete labels');
   for(const kind of ['activity','quota','budget']){const detail=e.locator('[data-kind="'+kind+'"]');await detail.focus();await p.keyboard.press('Space');await detail.click();}
   const native=await p.evaluate(key=>({clicks:window.fixture.clicks,submits:window.fixture.submits(),originals:window.fixture.originals(key)}),k);
   requireThat(native.originals&&native.submits===0&&native.clicks.length===6&&['activity','quota','budget'].every(kind=>native.clicks.filter(x=>x===k+':'+kind).length===2),'Native listeners not retained');
   await toggle(p,k).focus();await p.keyboard.press('Space');requireThat(await state(p,k)==='false'&&await draft.inputValue()==='memo-'+seed,'Space collapse or draft preservation');
 });
 await run('editor_independence',async p=>{
   const order=seed%2?['a',k,'b']:[k,'b','a'];await open(p,order[0]);await open(p,order[1]);
   requireThat(await state(p,order[0])==='true'&&await state(p,order[1])==='true'&&await state(p,order[2])==='false','Editors share state');
   await p.evaluate(({key,w})=>{window.fixture.update(key,w);for(let i=0;i<4;i++)window.fixture.refresh();},{key:order[0],w:words(12)});
   requireThat(await state(p,order[0])==='true'&&await editor(p,order[0]).locator('[data-kind]').allTextContents().then(a=>JSON.stringify(a)===JSON.stringify(words(12)))&&await toggle(p,order[0]).count()===1,'Refresh resets or duplicates');
   await open(p,order[0]);requireThat(await state(p,order[1])==='true'&&await state(p,order[0])==='false','Closing one affects another');
 });
 await run('rebuild',async p=>{
   await open(p,k);await open(p,'b');const e=editor(p,k);await e.locator('textarea').fill('preserve-'+seed);
   await p.evaluate(key=>window.fixture.clear(key),k);
   requireThat(await toggle(p,k).count()===0&&await state(p,'b')==='true','Empty metrics must remove only own control');
   await p.evaluate(({key,w})=>{window.fixture.fill(key,w);window.fixture.refresh();window.fixture.refresh();},{key:k,w:words(2)});
   requireThat(await toggle(p,k).count()===1&&await state(p,k)==='false'&&await e.locator('textarea').inputValue()==='preserve-'+seed,'Rebuild must have one collapsed control');
   await open(p,k);
   await p.evaluate(({key,w,width})=>{window.fixture.remove(key);window.fixture.add(key,width,w);},{key:k,w:words(5),width});
   requireThat(await state(p,k)==='false'&&await state(p,'b')==='true','New editor inherits old state');
 });
 await run('dispose',async p=>{
   await open(p,'a');await open(p,k);await editor(p,k).locator('textarea').fill('dispose-'+seed);
   await p.evaluate(()=>window.fixture.dispose());
   requireThat(await p.locator('button[aria-expanded]').count()===0&&await p.locator('.editor button').count()===9&&await editor(p,k).locator('textarea').inputValue()==='dispose-'+seed,'Generated control remains or draft changed');
   const observed=await p.evaluate(key=>['a','b',key].map(k=>[window.fixture.nativeId(k),window.fixture.originals(k),document.querySelector('[data-editor="'+k+'"] .stats').className]),k);
   requireThat(JSON.stringify(observed)===JSON.stringify([['host-metrics',true,'stats'],['',true,'stats'],['custom-'+k,true,'stats']]),'Original ID, markup or controls not restored');
   await editor(p,'b').locator('[data-kind="quota"]').click();requireThat(await p.evaluate(()=>window.fixture.clicks.includes('b:quota')),'Original action missing after dispose');
 });
 fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify({seed,checks},null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>({...c,status:checks[c.id]?.ok?'passed':'failed',score:checks[c.id]?.ok?c.max_score:0,evidence:['observations.json'],reason:checks[c.id]?.ok?'Observed contract':checks[c.id]?.reason??'Missing observation'}));
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked',e.message));}
finally{
 await browser?.close();if(server)await new Promise(resolve=>server.close(resolve));
 if(fingerprint(source).fingerprint!==before.fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
