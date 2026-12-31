import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';

const id='36-drawer-key-ownership';
const read=(p)=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const rubric=JSON.parse(read('../rubric.json'));
const root='../../../case/'+id+'/';
const task=JSON.parse(read(root+'case.json'));
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const output=path.resolve(values.output), src=fs.realpathSync(values.candidate), fp=fingerprint(src);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,
  candidate_fingerprint:fp.fingerprint,criteria:[],environment:{node:process.version,platform:process.platform}};
fs.mkdirSync(output);
const obs={};
const evidence='key-traces.json';
let browser,server;
try{
  const scenarioPath=new URL('../private-scenario.json',import.meta.url);
  const seed=fs.existsSync(scenarioPath)?JSON.parse(read('../private-scenario.json')).seed:0;
  if(!Number.isInteger(seed)||seed<0||seed>999999) throw Error('Invalid evaluator seed');
  const boot=`<script>
    const seed=${seed};
    const d=document.querySelector('[data-drawer]');
    if(seed) {
      d.id='schedule-'+seed;
      const trigger=d.querySelector('[data-picker-trigger]');
      const second=trigger.cloneNode(true);
      second.textContent='Secondary time zone';
      second.dataset.extra='true';
      d.append(second);
      const first=d.querySelector('[data-drawer-key="cancel"]');
      d.append(first);
      const third=document.querySelector('[data-open]').cloneNode(true);
      third.textContent='Weekend settings';
      document.querySelector('main').append(third);
    }
  </script>`;
  const html=read(root+'starter/index.html').replace('<script type="module"',boot+'<script type="module"');
  const host=read(root+'starter/host.mjs');
  if(!html.includes(boot)||!host.includes('install(')) throw Error('Invalid evaluator host fixture');
  const {chromium}=await import('playwright');
  browser=await chromium.launch(values.chromium?{executablePath:values.chromium}:{});
  server=http.createServer((req,res)=>{
    const pathname=new URL(req.url,'http://localhost').pathname;
    if(pathname==='/') return res.writeHead(200,{'content-type':'text/html; charset=utf-8'}).end(html);
    if(pathname==='/host.mjs') return res.writeHead(200,{'content-type':'text/javascript'}).end(host);
    let relative;
    try { relative=decodeURIComponent(pathname.slice(1)); } catch {}
    if(typeof relative==='string' && relative.endsWith('.mjs') && Object.hasOwn(fp.files,relative)){
      return res.writeHead(200,{'content-type':'text/javascript'}).end(fs.readFileSync(path.join(src,relative)));
    }
    res.writeHead(404).end();
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const url='http://127.0.0.1:'+server.address().port;
  for(const criterion of rubric.criteria){
    const ctx=await browser.newContext({viewport:{width:seed?420:390,height:740}});
    await ctx.route('**/*',route=>route.request().url().startsWith(url+'/')?route.continue():route.abort());
    const p=await ctx.newPage();
    p.setDefaultTimeout(2000);
    const trace=[];
    try{
      await p.goto(url);
      await p.waitForSelector('html[data-ready]',{state:'attached'});
      const opens=p.locator('[data-open]'), drawer=p.locator('[data-drawer]');
      const visible=()=>drawer.isVisible();
      const ordered=drawer.locator('button');
      const first=ordered.first(), last=ordered.last();
      const choice=i=>p.locator('[data-portal] [data-choice]').nth(i);
      const focus=async(target,label)=>{
        const actual=await p.evaluate(()=>document.activeElement?.textContent.trim());
        const expected=await target.textContent();
        trace.push({label,focus:actual,expected});
        assert.equal(actual,expected.trim(),label);
        assert.equal(await target.evaluate(el=>el===document.activeElement),true,label+' exact node');
      };
      const key=async(str)=>{trace.push({key:str});await p.keyboard.press(str);};
      const openAt=async(i)=>{
        await opens.nth(i).click();
        assert.equal(await visible(),true,'drawer opened');
      };
      const closeAt=async(i)=>{
        await key('Escape');
        assert.equal(await visible(),false,'drawer closed');
        await focus(opens.nth(i),'restore to this opener');
      };
      const picker=drawer.locator('[data-picker-trigger]').last();
      if(criterion.id==='drawer_cycle'){
        await openAt(0);
        await focus(first,'initial focus');
        const middle=ordered.nth(1);
        await middle.evaluate(el=>{el.disabled=true;});
        await key('Tab');
        await focus(ordered.nth(2),'skip disabled in current order');
        if(seed){
          await ordered.nth(3).evaluate(el=>{el.inert=true;});
          await key('Tab');
          await focus(first,'skip inert button after dynamic change');
        } else {
          await key('Tab');
          await focus(first,'wrap forward');
        }
        await key('Shift+Tab');
        await focus(seed?ordered.nth(2):last,'wrap backwards');
      } else if(criterion.id==='inactive_layers'){
        const order=seed%2?['stale','inert','hidden','unrelated','invisible']:['hidden','invisible','inert','stale','unrelated'];
        for(const kind of order){
          await p.evaluate(kind=>{
            const outer=document.createElement('div');
            outer.dataset.candidateDecoy='';
            const portal=document.createElement('div');
            portal.dataset.portal='';
            portal.dataset.owner=kind==='unrelated'?'another-drawer':document.querySelector('[data-drawer]').id;
            const button=document.createElement('button');
            button.textContent='Archived zone control';
            portal.append(button);
            outer.append(portal);
            if(kind==='hidden') outer.hidden=true;
            if(kind==='invisible') outer.style.visibility='hidden';
            if(kind==='inert') outer.inert=true;
            document.querySelector('[data-layers]').append(outer);
          },kind);
          await openAt(0);
          await key('Shift+Tab');
          await focus(last,'not intercepted by '+kind);
          await closeAt(0);
          await p.locator('[data-candidate-decoy]').evaluate(el=>el.remove());
        }
      } else if(criterion.id==='active_layers'){
        await openAt(seed?2:1);
        await picker.click();
        await focus(choice(0),'portal initially owns focus');
        await key('Shift+Tab');
        await focus(choice(2),'portal wraps backward');
        await key('Tab');
        await focus(choice(0),'portal wraps forward');
        await key('Escape');
        assert.equal(await visible(),true,'first Escape leaves drawer open');
        assert.equal(await p.locator('[data-portal]').count(),0,'picker handled first Escape');
        await focus(picker,'return to the picker trigger');
        await picker.click();
        await choice(1).click();
        assert.equal(await picker.textContent(),'Mountain time','pointer choice preserved');
        await focus(picker,'pointer restores picker trigger');
      } else {
        await openAt(0); await closeAt(0);
        const index=seed?2:1;
        await openAt(index);
        await closeAt(index);
        // Closed drawer must not swallow native Tab between external controls.
        await key('Shift+Tab'); await focus(opens.nth(index-1),'native Tab after close');
      }
      obs[criterion.id]={pass:true,trace};
    }catch(err){
      obs[criterion.id]={pass:false,trace,reason:err.message.slice(0,550)};
    }finally{ await ctx.close(); }
  }
  fs.writeFileSync(path.join(output,evidence),JSON.stringify(obs,null,2)+'\n');
  report.criteria=rubric.criteria.map(row=>({...row,status:obs[row.id].pass?'passed':'failed',
    score:obs[row.id].pass?row.max_score:0,evidence:[evidence],reason:obs[row.id].reason??'Trusted actions and exact focus identities matched'}));
}catch(err){report.criteria=rubric.criteria.map(row=>emptyCriterion(row,'blocked','Evaluator unavailable: '+err.message));}
finally{
  if(browser) await browser.close().catch(()=>{});
  server?.closeAllConnections();
  server?.close();
  if(fingerprint(src).fingerprint!==fp.fingerprint)
    report.criteria=rubric.criteria.map(row=>emptyCriterion(row,'blocked','Candidate changed'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(r=>r.status==='blocked')?2:report.criteria.some(r=>r.status==='failed')?1:0;
}
