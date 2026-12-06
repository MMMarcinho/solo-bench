import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';

const id='08-pan-without-text-flash';
const load=relative=>JSON.parse(fs.readFileSync(new URL(relative,import.meta.url)));
const task=load('../../../case/'+id+'/case.json');
const rubric=load('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate),output=path.resolve(values.output),before=fingerprint(candidate).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,
  grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:[],
  diagnostics:[],environment:{node:process.version,platform:process.platform}};
fs.mkdirSync(output);
const origin='http://samples.test';
const contentTypes={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8',
  '.mjs':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json'};
const key=process.platform==='darwin'?'Meta':'Control';
const frames=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const near=(a,b)=>Math.abs(a-b)<=2;
const phrase='Clay swatch verified';

async function scenario(browser,escape,clipboardReady){
  const context=await browser.newContext({viewport:{width:1024,height:520},serviceWorkers:'block'});
  try{
    await context.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==origin||route.request().method()!=='GET')return route.abort();
      const file=path.resolve(candidate,'.'+url.pathname);
      const type=contentTypes[path.extname(file)];
      if(!type||!file.startsWith(candidate+path.sep))return route.abort();
      let actual;
      try{actual=fs.realpathSync(file);}catch{return route.fulfill({status:404,body:''});}
      if(!actual.startsWith(candidate+path.sep)||!fs.statSync(actual).isFile())return route.abort();
      return route.fulfill({contentType:type,body:fs.readFileSync(actual)});
    });
    const page=await context.newPage();
    page.setDefaultTimeout(1750);
    const response=await page.goto(origin+'/index.html');
    assert.equal(response.status(),200);
    const panel=page.locator('#samples'),rail=page.locator('#ruler'),text=page.locator('#specimen'),sink=page.locator('#paste-check');
    const box=async locator=>{
      await locator.waitFor({state:'visible'});
      const rect=await locator.boundingBox();assert(rect,'缺少可见测试元素');return rect;
    };
    let seeded=false;
    if(clipboardReady){
      const marker='Clipboard sentinel '+randomUUID();
      // Seed outside the candidate's own event handlers; do not let stale content earn credit.
      const seed=await context.newPage();
      await seed.setContent('<textarea></textarea>');
      const field=seed.locator('textarea');
      await field.fill(marker);await field.selectText();await seed.keyboard.press(key+'+c');
      await field.fill('');await seed.keyboard.press(key+'+v');
      seeded=(await field.inputValue())===marker;
      await seed.close();await page.bringToFront();
    }
    await page.evaluate(()=>{
      const observations=[];
      let recording=false;
      const sample=source=>{
        if(recording)observations.push({source,selected:getSelection()?.toString()||''});
      };
      document.addEventListener('selectionchange',()=>sample('selectionchange'));
      // Keep the early painted-frame opportunity in scope, not just the final selection.
      function animationFrame(){sample('frame');requestAnimationFrame(animationFrame);}
      requestAnimationFrame(animationFrame);
      window.selectionProbe={
        begin(){observations.length=0;recording=true;sample('before-down');},
        end(){sample('after-end');recording=false;return observations.slice();}
      };
    });
    const handle=await box(rail),y=handle.y+handle.height/2;
    // Start within selectable glyphs of the supplied rail, not over empty padding.
    const x=handle.x+20;
    const paths=escape?[[37,95,61],[-38,63]]:[[48,145,88],[62,-20]];
    const drags=[];
    for(let i=0;i<paths.length;i++){
      const start=x+i*24,startBox=await box(panel),deltas=paths[i];
      await page.mouse.move(start,y);
      // A previous erroneous drag can leave a selection; reset the measurement between trials.
      await page.evaluate(()=>{getSelection()?.removeAllRanges();window.selectionProbe.begin();});
      await page.mouse.down();
      const geometry=[];
      for(const dx of deltas){
        await page.mouse.move(start+dx,y);
        await frames(page);
        const next=await box(panel);
        geometry.push({dx,x:next.x-startBox.x,y:next.y-startBox.y});
      }
      const stopByEscape=i===paths.length-1&&escape;
      if(stopByEscape)await page.keyboard.press('Escape');else await page.mouse.up();
      await frames(page);
      const stopped=await box(panel);
      await page.mouse.move(start+deltas.at(-1)+32,y);
      await frames(page);
      const after=await box(panel);
      if(stopByEscape){await page.mouse.up();await frames(page);}
      const finished=await box(panel);
      const trace=await page.evaluate(()=>window.selectionProbe.end());
      drags.push({geometry,stoppedDelta:{x:stopped.x-startBox.x,y:stopped.y-startBox.y},
        movesAfterEnd:{x:after.x-stopped.x,y:after.y-stopped.y},
        afterRelease:{x:finished.x-stopped.x,y:finished.y-stopped.y},trace});
    }
    const bounds=await box(text);
    await page.mouse.move(bounds.x+.4,bounds.y+bounds.height/2);
    await page.mouse.down();
    await page.mouse.move(bounds.x+bounds.width-.4,bounds.y+bounds.height/2,{steps:10});
    await page.mouse.up();
    const selected=await page.evaluate(()=>getSelection()?.toString()||'');
    let pasted=null;
    if(seeded){
      await page.keyboard.press(key+'+c');
      await sink.click();
      await page.keyboard.press(key+'+v');
      pasted=await sink.inputValue();
    }
    return {end:escape?'escape':'release',drags,selected,pasted,seeded};
  }finally{await context.close();}
}

async function clipboardProbe(browser){
  const page=await browser.newPage();
  try{
    await page.setContent('<textarea></textarea>');
    const input=page.locator('textarea'),value=randomUUID();
    await input.fill(value);await input.selectText();await page.keyboard.press(key+'+c');
    await input.fill('');await page.keyboard.press(key+'+v');
    return await input.inputValue()===value;
  }catch{return false;}
  finally{await page.close();}
}

function motion(s){
  return s.drags.every(d=>d.geometry.every(m=>near(m.x,m.dx)&&near(m.y,0))&&
    near(d.stoppedDelta.x,d.geometry.at(-1).dx)&&near(d.stoppedDelta.y,0)&&
    near(d.movesAfterEnd.x,0)&&near(d.movesAfterEnd.y,0)&&
    near(d.afterRelease.x,0)&&near(d.afterRelease.y,0));
}
let browser;
try{
  const {chromium}=await import('playwright');
  browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
  report.environment.browser=browser.version();
  const clipboard=await clipboardProbe(browser);
  const collect=async escape=>{
    try{return await scenario(browser,escape,clipboard);}
    catch(e){
      if(e.name==='TargetClosedError'||!browser.isConnected())throw e;
      return {end:escape?'escape':'release',error:e.message};
    }
  };
  const release=await collect(false),escape=await collect(true),both=[release,escape];
  fs.writeFileSync(path.join(output,'gesture-evidence.json'),JSON.stringify({clipboard,release,escape},null,2)+'\n');
  const sawFrames=s=>s.drags.every(d=>d.trace.filter(e=>e.source==='frame').length>=2);
  const bothWorked=both.every(s=>!s.error);
  const evidence=['gesture-evidence.json'];
  for(const spec of rubric.criteria){
    const isCopy=spec.id.startsWith('copy_'),s=spec.id==='copy_after_escape'?escape:release;
    const framesMissing=spec.id==='no_transient_selection'&&bothWorked&&!both.every(sawFrames);
    if(framesMissing||(isCopy&&(!clipboard||(!s.error&&!s.seeded)))){
      report.criteria.push(emptyCriterion(spec,'blocked',framesMissing?'缺少有效帧采样':'浏览器剪贴板自检未通过'));
      continue;
    }
    const ok=spec.id==='motion'?bothWorked&&both.every(motion):
      spec.id==='no_transient_selection'?bothWorked&&both.every(r=>r.drags.every(d=>d.trace.every(e=>!e.selected))):
      !s.error&&s.selected===phrase&&s.pasted===phrase;
    report.criteria.push({...spec,status:ok?'passed':'failed',score:ok?spec.max_score:0,evidence,
      reason:ok?'通过真实鼠标与浏览器证据':'未满足本项约定；见手势记录'});
  }
}catch(e){
  for(const spec of rubric.criteria)if(!report.criteria.some(x=>x.id===spec.id))
    report.criteria.push(emptyCriterion(spec,'blocked','评分环境不可用：'+e.message));
}finally{
  if(browser)await browser.close().catch(()=>{});
  if(fingerprint(candidate).fingerprint!==before)
    report.criteria=rubric.criteria.map(s=>emptyCriterion(s,'blocked','候选源码在评分期间变化'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(x=>x.status==='blocked')?2:report.criteria.some(x=>x.status==='failed')?1:0;
}
