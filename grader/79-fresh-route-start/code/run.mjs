import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import assert from 'node:assert/strict';import {parseArgs} from 'node:util';import {emptyCriterion,fingerprint} from '../../shared/core.mjs';
const id='79-fresh-route-start', json=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8')),rubric=json('../rubric.json'),task=json('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const root=fs.realpathSync(values.candidate),files=fingerprint(root),out=path.resolve(values.output);fs.mkdirSync(out);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:files.fingerprint,criteria:[],environment:{node:process.version,platform:process.platform}};
let browser,server;
try{
 const seed=521; // 固定的公开校准样本
 const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
 const routes=Array.from({length:3+seed%3},(_,i)=>({id:'r'+(seed+i*37),label:'展段 '+(seed+i*19),heading:'观测 '+(seed+i*13),detail:'记录 / '+(seed-i*7)}));
 const a=routes[seed%routes.length],b=routes[(seed+1)%routes.length],c=routes[(seed+2)%routes.length],config={defaultId:a.id,routes:seed%2?routes.slice().reverse():routes};
 server=http.createServer((req,res)=>{try{const rel=decodeURIComponent(new URL(req.url,'http://local').pathname.slice(1))||'index.html';if(rel==='routes.json'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify(config));return}if(!Object.hasOwn(files.files,rel)){res.writeHead(404).end();return}res.setHeader('Content-Type',rel.endsWith('.html')?'text/html':rel.endsWith('.mjs')||rel.endsWith('.js')?'text/javascript':'text/plain');res.end(fs.readFileSync(path.join(root,rel)))}catch{res.writeHead(404).end()}});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 const base='http://127.0.0.1:'+server.address().port, text='笔记 '+seed+' · 甲  ',fresh='新记录 '+(seed*3);
 async function scenario(criterion,run){
  const context=await browser.newContext();const p=await context.newPage();p.setDefaultTimeout(1200);
  const L=n=>p.locator('[data-'+n+']'),status=()=>L('status').textContent();
  const expectRoute=async r=>{assert.equal(await L('heading').textContent(),r.heading);assert.equal(await L('detail').textContent(),r.detail)};
  const select=async r=>{await L('open').click();const btn=p.locator('[data-route="'+r.id+'"]');assert.equal(await btn.textContent(),r.label);await btn.focus();await p.keyboard.press('Enter');await expectRoute(r)};
  const startSave=async value=>{await L('note').fill(value);await L('submit').click();assert.equal(await status(),'Waiting')};
  const clean=async()=>{assert.equal(await L('note').inputValue(),'');assert.equal(await status(),'Ready')};
  const evidence=criterion.id+'.json';
  const capture=async(result,reason)=>{const state=await p.evaluate(()=>Object.fromEntries(['heading','detail','note','status','menu'].map(k=>{const e=document.querySelector('[data-'+k+']');return [k,e?{text:e.textContent,value:e.value??null,hidden:e.hidden,focused:e===document.activeElement}:null]}))).catch(()=>null);fs.writeFileSync(path.join(out,evidence),JSON.stringify({result,reason,state},null,2))};
  try{
   await context.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
   await p.clock.install();await p.goto(base);await L('heading').waitFor();await p.waitForFunction(()=>document.querySelector('[data-heading]').textContent.length>0);
   await expectRoute(a);
   await run({p,L,status,select,expectRoute,startSave,clean});
   await capture('passed','Observed declared behavior');report.criteria.push({...emptyCriterion(criterion),status:'passed',score:criterion.max_score,evidence:[evidence],reason:'Observed declared behavior'});
  }catch(error){const reason=String(error.message).slice(0,350);await capture('failed',reason);report.criteria.push({...emptyCriterion(criterion),status:'failed',score:0,evidence:[evidence],reason})}
  finally{await context.close()}
 }
 const cases={
 route:async({p,L,select,expectRoute})=>{await L('open').focus();await p.keyboard.press('Enter');assert.equal(await L('menu').isVisible(),true);await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.matches('[data-route]')),true);await p.keyboard.press('Enter');assert.equal(await L('menu').isVisible(),false);assert.equal(await p.evaluate(()=>document.activeElement.matches('[data-heading]')),true);await select(c);await expectRoute(c);assert.equal(await L('menu').isVisible(),false);assert.equal(await p.evaluate(()=>document.activeElement.matches('[data-heading]')),true)},
 reset:async({p,L,status,select,startSave,clean})=>{await startSave(text);await p.clock.runFor(1700);assert.equal(await status(),'Saved: '+text);await select(a);await clean();await L('note').fill(fresh);await select(b);await clean();await L('note').fill(text);await select(a);await clean()},
 isolate:async({p,L,status,select,startSave,clean})=>{const offset=420+seed%160;await startSave(text);await p.clock.runFor(offset);await select(a);await clean();await startSave(fresh);await p.clock.runFor(1600-offset+30);assert.equal(await status(),'Waiting');await p.clock.runFor(offset);assert.equal(await status(),'Saved: '+fresh);await startSave(text);await p.clock.runFor(offset);await select(b);await select(a);await clean();await p.clock.runFor(1800);assert.equal(await status(),'Ready');assert.equal(await L('note').inputValue(),'')},
 snapshot:async({p,L,status,startSave})=>{await startSave(text);await p.clock.runFor(400);await L('note').fill(fresh);await L('submit').click();await p.clock.runFor(1300);assert.equal(await status(),'Saved: '+text);assert.equal(await L('note').inputValue(),fresh);await p.clock.runFor(700);assert.equal(await status(),'Saved: '+text);await L('submit').click();await p.clock.runFor(1700);assert.equal(await status(),'Saved: '+fresh)},
 reload:async({p,L,select,expectRoute,clean,startSave})=>{await select(b);await startSave(text);await p.reload();await p.waitForFunction(()=>document.querySelector('[data-heading]').textContent.length>0);await expectRoute(a);await clean();await L('open').click();assert.equal(await L('menu').locator('button').count(),config.routes.length);for(const r of config.routes)assert.equal(await p.locator('[data-route="'+r.id+'"]').textContent(),r.label)}
 };
 for(const criterion of rubric.criteria)await scenario(criterion,cases[criterion.id]);
}catch(error){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked',String(error.message)));}finally{await browser?.close();if(server)await new Promise(r=>server.close(r));fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2));}
