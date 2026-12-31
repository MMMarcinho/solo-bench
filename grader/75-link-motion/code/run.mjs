import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';
const id='75-link-motion',read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const rubric=read('../rubric.json'),task=read('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const root=fs.realpathSync(values.candidate),files=fingerprint(root),output=path.resolve(values.output);
fs.mkdirSync(output);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:files.fingerprint,criteria:[],environment:{node:process.version,platform:process.platform}};
const checks={};let browser,server;
try{
 const seed=fs.existsSync(new URL('../private-scenario.json',import.meta.url))?read('../private-scenario.json').seed:621;
 if(!Number.isSafeInteger(seed)||seed<1||seed>100000)throw Error('Invalid evaluator seed');
 const names=['Quarry','Creek','Meadow'].map((n,i)=>n+' '+(seed*(i+13)%997));
 const ids=names.map((_,i)=>'node-'+(seed*(i+7)%100003));
 const labels=(i)=>'Route '+(seed*11+i*317)%100019;
 const mk=(i,j,k,fade)=>({id:'trail-'+(seed*17+k*53)%1000003,target:ids[j],label:labels(k),...(fade?{motion:'fade'}:{})});
 const [ab,ac,ba,bb,bc,ca,cb]=[[0,1,0,true],[0,2,1,false],[1,0,2,false],[1,1,3,true],[1,2,4,true],[2,0,5,true],[2,1,6,false]].map(args=>mk(...args));
 const screens=names.map((title,i)=>({id:ids[i],title,description:'Map entry '+(seed*31+i*257)%65537,links:[[ab,ac],[ba,bb,bc],[ca,cb]][i]}));
 if(seed%2){screens[1].links.reverse();screens.reverse();}
 const config={start:ids[0],screens};const byId=new Map(screens.map(s=>[s.id,s]));
 const {chromium}=await import('playwright');
 browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
 // Verify the evaluator's animation and same-task focus sampling primitives.
 const oracle=await browser.newPage();
 await oracle.setContent('<main><h1 tabindex="-1">test</h1></main>');
 assert.equal(await oracle.evaluate(()=>{let p=document.querySelector('main');p.firstChild.focus();let a=p.animate([{opacity:.5},{opacity:1}],{duration:240});a.pause();a.currentTime=120;return document.activeElement===p.firstChild&&Math.abs(Number(getComputedStyle(p).opacity)-.75)<.05;}),true);
 await oracle.close();
 const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json'};
 server=http.createServer((req,res)=>{
  try{
   let file=decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1)||'index.html');
   if(file==='config.json')return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(config));
   if(!Object.hasOwn(files.files,file))return res.writeHead(404).end();
   res.writeHead(200,{'Content-Type':types[path.extname(file)]??'application/octet-stream'}).end(fs.readFileSync(path.join(root,file)));
  }catch{res.writeHead(500).end();}
 });
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
 const url='http://127.0.0.1:'+server.address().port+'/';
 function verify(ob,target,fade){
  const s=byId.get(target);assert.equal(ob.screen,target);assert.equal(ob.title,s.title);
  assert.equal(ob.desc,s.description);assert.equal(ob.focus,s.title);
  assert.deepEqual(ob.links.sort(),s.links.map(l=>l.id).sort());assert.ok(ob.visible);
  if(fade){
   assert.equal(ob.animations.length,1,'one current panel animation');
   const a=ob.animations[0];assert.ok(a.duration>=160&&a.duration<=350,'duration');
   assert.ok(a.first>=.38&&a.first<=.62,'initial opacity');
   assert.ok(a.mid>a.first+.04&&a.mid<.99,'visible intermediate opacity');
   assert.ok(a.last>a.mid&&a.last>=.99&&a.last<=1.001,'settles opaque');
   assert.ok(a.stable,'layout unchanged by opacity animation');
  }else{assert.equal(ob.animations.length,0,'no inherited or unexpected motion');assert.equal(ob.opacity,1);}
 }
 async function scenario(key,body,{reducedMotion='no-preference'}={}){
  const context=await browser.newContext({reducedMotion,viewport:{width:330+seed%470,height:650}});
  try{
   await context.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   const page=await context.newPage();page.setDefaultTimeout(1800);
   // Install an independent event observer after application handlers have
   // been registered; the document bubble sees DOM before the click task ends.
   await page.goto(url);await page.locator('[data-panel][data-screen]').waitFor();
   await page.evaluate(()=>{
    const observe=()=>{
     const p=document.querySelector('[data-panel]'),head=p.querySelector('h1');
     const box=()=>{const r=p.getBoundingClientRect();return [r.x,r.y,r.width,r.height];};
     const opacity=()=>Number(getComputedStyle(p).opacity);
     const animation=p.getAnimations().filter(a=>a.playState!=='idle'&&a.playState!=='finished');
     const animations=animation.map(a=>{
      const duration=Number(a.effect.getComputedTiming().duration);
      a.pause();a.currentTime=0;const first=opacity(),start=box();
      a.currentTime=duration/2;const mid=opacity(),middle=box();
      a.currentTime=Math.max(0,duration-.01);const last=opacity(),end=box();
      a.currentTime=duration/2;
      return {duration,first,mid,last,stable:JSON.stringify(start)===JSON.stringify(middle)&&JSON.stringify(start)===JSON.stringify(end)};
     });
     return {screen:p.dataset.screen,title:head?.textContent,desc:p.querySelector('p')?.textContent,focus:document.activeElement===head?head.textContent:null,links:[...p.querySelectorAll('[data-link]')].map(b=>b.dataset.link),opacity:opacity(),animations,visible:head?.getBoundingClientRect().height>0};
    };
    window.__motionObserve=observe;
    window.addEventListener('click',e=>{if(e.target.closest('[data-link],[data-direct]'))window.__motionObservation=observe();});
   });
   const observe=()=>page.evaluate(()=>window.__motionObserve());
   const action=async(link,{direct=false,mouse=false}={})=>{
    const locator=page.locator(direct?'[data-direct='+link+']':'[data-link='+link.id+']');
    await page.evaluate(()=>window.__motionObservation=null);
    if(mouse)await locator.click();else await locator.press('Enter');
    const ob=await page.evaluate(()=>window.__motionObservation);
    assert.ok(ob,'navigation click observed in the activation task');return ob;
   };
   await body({page,observe,action});
   checks[key]={ok:true};
  }catch(e){checks[key]={ok:false,reason:String(e.message).slice(0,1000)};}
  finally{await context.close();}
 }
 await scenario('immediate',async({observe,action})=>{
  const start=await observe();assert.equal(start.screen,ids[0]);assert.equal(start.animations.length,0);
  // Focus and target are independent of motion scoring.
  for(const [link,options] of [[ab,{}],[bc,{mouse:true}],[cb,{}],[ba,{mouse:true}]]){
   const o=await action(link,options),s=byId.get(link.target);assert.equal(o.screen,s.id);assert.equal(o.title,s.title);
   assert.equal(o.desc,s.description);assert.equal(o.focus,s.title);assert.deepEqual(o.links.sort(),s.links.map(l=>l.id).sort());
  }
 });
 await scenario('fade',async({action,page})=>{
  verify(await action(ab),ids[1],true);
  // Resume a paused fade and let it settle; it must not replace the page.
  await page.evaluate(()=>document.querySelector('[data-panel]').getAnimations().forEach(a=>a.play()));
  await page.waitForTimeout(380);assert.equal(await page.locator('[data-panel]').evaluate(p=>getComputedStyle(p).opacity),'1');
  verify(await action(bc,{mouse:true}),ids[2],true);
 });
 await scenario('no_inherited_motion',async({action})=>{
  verify(await action(ac),ids[2],false);
  verify(await action(ids[1],{direct:true,mouse:true}),ids[1],false);
  verify(await action(bb),ids[1],false);
  verify(await action(bc),ids[2],true);
  verify(await action(cb),ids[1],false);
 });
 await scenario('interrupt',async({action,page})=>{
  verify(await action(ab),ids[1],true);
  // Mid-fade is paused by the observer; next keyboard link starts a fresh fade.
  verify(await action(bc),ids[2],true);
  verify(await action(ids[0],{direct:true}),ids[0],false);
  await page.waitForTimeout(390);
  assert.equal(await page.locator('[data-panel]').getAttribute('data-screen'),ids[0]);
  assert.equal(await page.evaluate(()=>document.activeElement.textContent),byId.get(ids[0]).title);
  assert.equal(await page.locator('[data-panel]').evaluate(p=>getComputedStyle(p).opacity),'1');
 });
 await scenario('reduced',async({action,page})=>{
  verify(await action(ab),ids[1],false);
  verify(await action(bc),ids[2],false);
  await page.emulateMedia({reducedMotion:'no-preference'});
  verify(await action(ca),ids[0],true);
  await page.emulateMedia({reducedMotion:'reduce'});
  verify(await action(ab),ids[1],false);
 },{reducedMotion:'reduce'});
 fs.writeFileSync(path.join(output,'checks.json'),JSON.stringify(checks,null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>({...c,status:checks[c.id].ok?'passed':'failed',score:checks[c.id].ok?c.max_score:0,evidence:['checks.json'],reason:checks[c.id].ok?'Browser observations matched public contract':checks[c.id].reason}));
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator browser or fixture unavailable: '+e.message));}
finally{
 if(browser)await browser.close().catch(()=>{});
 if(server)server.closeAllConnections(),await new Promise(ok=>server.close(ok));
 if(fingerprint(root).fingerprint!==files.fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
