import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';

const id='09-touch-handoff';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const task=read('../../../case/'+id+'/case.json'),rubric=read('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const dir=fs.realpathSync(values.candidate),output=path.resolve(values.output);
const before=fingerprint(dir).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:[],diagnostics:[],environment:{node:process.version,platform:process.platform}};
fs.mkdirSync(output);
const origin='http://fixture.test';
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml'};
const near=(x,y)=>Math.abs(x-y)<=2;
const moved=(a,b,dx=0,dy=0)=>a.every((p,i)=>near(b[i].x,p.x+dx)&&near(b[i].y,p.y+dy)&&near(b[i].w,p.w));
const zoom=(a,b,from,to)=>{
  const center=([p,q])=>({x:(p.x+q.x)/2,y:(p.y+q.y)/2});
  const gap=([p,q])=>Math.hypot(p.x-q.x,p.y-q.y);
  const next=center(to),old=center(from),ratio=gap(to)/gap(from);
  return a.every((p,i)=>near(b[i].w,p.w*ratio)&&near(b[i].x,next.x+(p.x-old.x)*ratio)&&near(b[i].y,next.y+(p.y-old.y)*ratio));
};
const point=(id,x,y)=>({id,x,y});
const frame=page=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
const touch=(cdp,type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});

async function selfCheck(browser){
  const ctx=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:820,height:610}});
  try{
    const p=await ctx.newPage();
    await p.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;min-height:450px;touch-action:none">test');
    await p.evaluate(()=>{
      window.events=[];
      for(const kind of ['touchstart','touchend','touchcancel'])addEventListener(kind,e=>window.events.push([e.type,[...e.touches].map(p=>p.identifier),e.isTrusted]));
    });
    const cdp=await ctx.newCDPSession(p),a=point(1,130,160),b=point(2,240,170);
    await touch(cdp,'touchStart',[a]);await touch(cdp,'touchStart',[a,b]);
    await touch(cdp,'touchEnd',[a]);await touch(cdp,'touchCancel',[]);await frame(p);
    const got=await p.evaluate(()=>window.events);
    assert.deepEqual(got,[['touchstart',[1],true],['touchstart',[1,2],true],['touchend',[2],true],['touchcancel',[],true]]);
  }finally{await ctx.close();}
}

async function scenario(browser,keepFirst){
  const ctx=await browser.newContext({viewport:{width:820,height:610},deviceScaleFactor:1,hasTouch:true,isMobile:true,serviceWorkers:'block'});
  try{
    await ctx.route('**/*',async route=>{
      const u=new URL(route.request().url()),file=path.resolve(dir,'.'+u.pathname);
      if(u.origin!==origin||route.request().method()!=='GET'||!file.startsWith(dir+path.sep)||!types[path.extname(file)])return route.abort();
      let resolved;try{resolved=fs.realpathSync(file);}catch{return route.fulfill({status:404,body:''});}
      if(!resolved.startsWith(dir+path.sep)||!fs.statSync(resolved).isFile())return route.abort();
      return route.fulfill({contentType:types[path.extname(file)],body:fs.readFileSync(resolved)});
    });
    const page=await ctx.newPage();page.setDefaultTimeout(2000);
    const response=await page.goto(origin+'/index.html');assert.equal(response.status(),200);
    await page.locator('#stage').waitFor({state:'visible'});
    const stage=await page.locator('#stage').boundingBox();assert(stage&&stage.width>=680&&stage.height>=360);
    const snapshot=()=>page.evaluate(()=>window.__touchGrader.snapshot());
    await page.evaluate(()=>{
      function snapshot(){
        const elements=['jade','amber','slate'].map(id=>document.getElementById(id));
        if(elements.some(e=>!e||getComputedStyle(e).visibility!=='visible'||getComputedStyle(e).display==='none'))throw Error('缺少可测量标记');
        return elements.map(e=>{const r=e.getBoundingClientRect();if(r.width<1)throw Error('标记没有尺寸');return{x:r.x+r.width/2,y:r.y+r.height/2,w:r.width};});
      }
      let samples=null;
      function everyFrame(){
        if(samples&&samples.length<60){try{samples.push(snapshot());}catch{samples.push(null);}}
        requestAnimationFrame(everyFrame);
      }
      requestAnimationFrame(everyFrame);
      window.__touchGrader={snapshot,begin:()=>{samples=[];},end:()=>{const result=samples;samples=null;return result;}};
    });
    const cdp=await ctx.newCDPSession(page);
    const samples=[],boundaryTrace={};
    async function send(label,type,pts){
      const boundary=['first contact','pair joined','one finger lifted','new second finger'].includes(label);
      if(boundary)await page.evaluate(()=>window.__touchGrader.begin());
      try{await touch(cdp,type,pts);}catch(e){e.infrastructure=true;throw e;}
      await frame(page);
      const actual=await snapshot();
      if(boundary){
        boundaryTrace[label]=await page.evaluate(()=>window.__touchGrader.end());
        if(boundaryTrace[label].length<2){const err=Error('接触边界缺少帧采样');err.infrastructure=true;throw err;}
      }
      samples.push({label,pts,actual});return actual;
    }
    const boundaryStayed=(label,before,after)=>moved(before,after)&&boundaryTrace[label].every(frame=>frame&&moved(before,frame));
    const at=(id,x,y)=>point(id,Math.round(stage.x+x),Math.round(stage.y+y));
    const a=at(4,144,176),b=at(9,316,186);
    const pair1=[at(4,115,170),at(9,360,205)];
    const pair2=[at(4,124,177),at(9,339,193)];
    const blank=await snapshot();
    const start1=await send('first contact','touchStart',[a]);
    const start2=await send('pair joined','touchStart',[a,b]);
    const out=await send('expand and translate','touchMove',pair1);
    const back=await send('contract and translate','touchMove',pair2);
    const remain=pair2[keepFirst?0:1];
    const handoff=await send('one finger lifted','touchEnd',[pair2[keepFirst?1:0]]);
    const drift=[[-29,24],[39,-12],[-11,34]];
    const nudged=[];
    for(const [dx,dy] of drift) nudged.push(await send('remaining finger move','touchMove',[point(remain.id,remain.x+dx,remain.y+dy)]));
    const endPoint=point(remain.id,remain.x+drift.at(-1)[0],remain.y+drift.at(-1)[1]);
    const second=at(13,keepFirst?336:138,keepFirst?208:153);
    const joined=[endPoint,second],rejoin=await send('new second finger','touchStart',joined);
    const nextPair=[point(endPoint.id,endPoint.x+(keepFirst?-13:17),endPoint.y-5),point(second.id,second.x+(keepFirst?18:-16),second.y+3)];
    const again=await send('second scale phase','touchMove',nextPair);
    const finished=await send('all contacts up','touchEnd',[]);
    const fresh=at(19,248,240);
    const downFresh=await send('new single finger','touchStart',[fresh]);
    const freshMove=await send('new single finger move','touchMove',[point(19,fresh.x+17,fresh.y-19)]);
    const cancel=await send('browser canceled','touchCancel',[]);
    const other=at(24,288,256);
    const afterCancel=await send('new input after cancel','touchStart',[other]);
    const againMove=await send('move after cancel','touchMove',[point(24,other.x-21,other.y+16)]);
    const stop=await send('final release','touchEnd',[]);
    await frame(page);const settled=await snapshot();
    return {keepFirst,samples,boundaryTrace,passed:{
      zoom_midpoint:zoom(start2,out,[a,b],pair1)&&zoom(out,back,pair1,pair2)&&zoom(rejoin,again,joined,nextPair),
      contact_boundaries:boundaryStayed('first contact',blank,start1)&&boundaryStayed('pair joined',start1,start2)&&boundaryStayed('one finger lifted',back,handoff)&&boundaryStayed('new second finger',nudged.at(-1),rejoin),
      remaining_finger:nudged.every((g,i)=>moved(handoff,g,...drift[i])),
      clean_restart:moved(again,finished)&&moved(finished,downFresh)&&moved(downFresh,freshMove,17,-19)&&
        moved(freshMove,cancel)&&moved(cancel,afterCancel)&&moved(afterCancel,againMove,-21,16)&&moved(againMove,stop)&&moved(stop,settled)
    }};
  }finally{await ctx.close();}
}

let browser;
try{
  const {chromium}=await import('playwright');
  browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
  report.environment.browser=browser.version();await selfCheck(browser);
  const evidence='touch-evidence.json',scenes=[];
  for(const order of [true,false]){
    try{scenes.push(await scenario(browser,order));}
    catch(e){if(e.infrastructure||!browser.isConnected()||e.name==='TargetClosedError')throw e;scenes.push({error:e.message,keepFirst:order});}
  }
  fs.writeFileSync(path.join(output,evidence),JSON.stringify(scenes,null,2)+'\n');
  for(const s of rubric.criteria){
    const pass=scenes.every(x=>x.passed?.[s.id]);
    report.criteria.push({...s,status:pass?'passed':'failed',score:pass?s.max_score:0,evidence:[evidence],reason:pass?'真实浏览器触点与标记几何一致':'行为偏差或候选入口无有效观测；见触点证据'});
  }
}catch(e){report.criteria=rubric.criteria.map(s=>emptyCriterion(s,'blocked','评分环境或证据不可用：'+e.message));}
finally{
  if(browser)await browser.close().catch(()=>{});
  if(fingerprint(dir).fingerprint!==before)report.criteria=rubric.criteria.map(s=>emptyCriterion(s,'blocked','候选源码在评分期间变化'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(x=>x.status==='blocked')?2:report.criteria.some(x=>x.status==='failed')?1:0;
}
