import fs from 'node:fs';import path from 'node:path';import {parseArgs,isDeepStrictEqual} from 'node:util';import {emptyCriterion,fingerprint} from '../../shared/core.mjs';
const id='65-layout-preview-commit',read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url))),task=read('../../../case/'+id+'/case.json'),rubric=read('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}}),dir=fs.realpathSync(values.candidate),files=fingerprint(dir),out=path.resolve(values.output);fs.mkdirSync(out);
const evidence='observations.json',checks={},report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:files.fingerprint,criteria:[],diagnostics:[],environment:{node:process.version,platform:process.platform}};
const record=(k,ok,details)=> (checks[k]??=[]).push({ok:Boolean(ok),details});const same=isDeepStrictEqual,near=(a,b)=>Math.abs(a-b)<2;
let browser;
try{
 const pub=read('../../../case/'+id+'/starter/fixture.json');
 const cfg=fs.existsSync(new URL('../private-scenario.json',import.meta.url))?read('../private-scenario.json'):{fixture:pub,width:906};
 if(!Number.isInteger(cfg.width)||cfg.width<670||cfg.width>1250||cfg.fixture?.sections?.length!==3||cfg.fixture.sections[0].span!==2||cfg.fixture.sections.slice(1).some(s=>s.span!==1)||new Set(cfg.fixture.sections.map(s=>s.id)).size!==3||cfg.fixture.sections.some(s=>!/^[-a-z0-9]+$/.test(s.id)||typeof s.name!=='string'))throw Error('Invalid scenario');
 const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
 const origin='http://offline.test',target=cfg.fixture.sections[0].id;
 const pause=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 async function session(keys,scenario,touch=false){
  const ctx=await browser.newContext({viewport:{width:cfg.width,height:650},hasTouch:touch});
  try{
   await ctx.route('**/*',async route=>{
    const u=new URL(route.request().url());if(u.origin!==origin||route.request().method()!=='GET')return route.abort();
    const f=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1));if(f==='fixture.json')return route.fulfill({contentType:'application/json',body:JSON.stringify(cfg.fixture)});
    if(!Object.hasOwn(files.files,f))return route.fulfill({status:404,body:''});return route.fulfill({contentType:{'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css'}[path.extname(f)]||'application/octet-stream',body:fs.readFileSync(path.join(dir,f))});
   });
   await ctx.addInitScript(()=>{window.writes=[];const orig=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(this===localStorage&&k==='trail-layout-v1')window.writes.push(JSON.parse(v));return orig.call(this,k,v)};});
   const p=await ctx.newPage();p.setDefaultTimeout(1800);await p.goto(origin);const card=p.locator('[data-section="'+target+'"]'),handle=p.locator('[data-resize="'+target+'"]');
   await handle.waitFor();await card.locator('input').fill('Unsubmitted hiking note');
   const sample=()=>p.evaluate(({target})=>{
    const cards=[...document.querySelectorAll('[data-section]')],grid=document.querySelector('[data-grid]'),rect=grid.getBoundingClientRect(),g=grid.querySelector('[data-guide]');
    const bounds=n=>{const b=n.getBoundingClientRect();return [b.x,b.y,b.width,b.height]};
    return {cards:cards.map(c=>({id:c.dataset.section,span:Number(c.dataset.span),box:bounds(c),title:c.querySelector('h2')?.textContent,input:c.querySelector('input')?.value})),width:rect.width,left:rect.x,gap:parseFloat(getComputedStyle(grid).columnGap),guide:g?{span:Number(g.dataset.span),box:bounds(g),visible:!g.hidden&&getComputedStyle(g).display!=='none'&&getComputedStyle(g).visibility!=='hidden'}:null,guides:grid.querySelectorAll('[data-guide]').length,
      saved:JSON.parse(localStorage.getItem('trail-layout-v1')||'null'),writes:window.writes,focus:document.activeElement?.dataset.resize===target,selection:getSelection().toString(),scroll:[scrollX,scrollY],same:window.originalHandle===document.querySelector('[data-resize="'+target+'"]')};
   },{target});
   await p.evaluate(target=>window.originalHandle=document.querySelector('[data-resize="'+target+'"]'),target);
   const start=await sample(),spanWidth=n=>(start.width-2*start.gap)/3*n+(n-1)*start.gap;
   if(!near(start.cards[0].box[2],spanWidth(2)))throw Error('initial grid width mismatch');
   const point=async()=>{const b=await handle.boundingBox();return {x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)}};
   const begin=async()=>{let a=await point();await p.mouse.move(a.x,a.y);await p.mouse.down();return a;};
   const move=async(a,n)=>{await p.mouse.move(a.x+Math.round(spanWidth(n)-spanWidth(2)),a.y,{steps:7});await pause(p);return sample();};
   const untouched=s=>same(s.cards,start.cards)&&same(s.saved,start.saved)&&same(s.writes,start.writes)&&same(s.scroll,start.scroll)&&s.selection===''&&s.same;
   await scenario({p,handle,sample,start,spanWidth,point,begin,move,untouched,ctx});
  }catch(e){for(const k of keys)record(k,false,{error:e.message.slice(0,300)});}
  finally{await ctx.close();}
 }
 await session(['previewGeometry','deferMutation'],async({p,begin,move,start,spanWidth,untouched})=>{
  const a=await begin(),samples=[];for(const n of [3,1,3,2,1])samples.push({n,s:await move(a,n)});
  record('previewGeometry',samples.every(({n,s})=>s.guides===1&&s.guide?.visible&&s.guide.span===n&&near(s.guide.box[2],spanWidth(n))&&s.guide.box[0]>=start.left-2&&s.guide.box[0]+s.guide.box[2]<=start.left+start.width+2),samples);
  record('deferMutation',samples.every(({s})=>untouched(s)&&s.focus),samples);
  await p.keyboard.press('Escape');await p.mouse.up();
 });
 const expected=n=>({sections:cfg.fixture.sections.map((s,i)=>i===0?{...s,span:n}:s)});
 await session(['commitUndo'],async({p,begin,move,sample,start,spanWidth})=>{
  const a=await begin();await move(a,1);await move(a,3);await p.mouse.up();await pause(p);const committed=await sample();
  const committedOk=committed.guides===0&&committed.cards[0].span===3&&near(committed.cards[0].box[2],spanWidth(3))&&same(committed.saved,expected(3))&&same(committed.writes.slice(start.writes.length),[expected(3)])&&committed.same&&committed.cards[0].input===start.cards[0].input&&same(committed.cards.slice(1).map(({id,span,title,input})=>({id,span,title,input})),start.cards.slice(1).map(({id,span,title,input})=>({id,span,title,input})));
  await p.locator('[data-undo]').click();const undone=await sample();const undoOk=same(undone.cards,start.cards)&&same(undone.saved,expected(2))&&same(undone.writes.slice(start.writes.length),[expected(3),expected(2)]);
  const b=await begin();await move(b,3);await p.mouse.up();await p.reload();await p.locator('[data-resize="'+target+'"]').waitFor();const reopened=await sample();
  record('commitUndo',committedOk&&undoOk&&same(reopened.saved,expected(3))&&near(reopened.cards[0].box[2],spanWidth(3)),{committed,undone,reopened});
 });
 await session(['escape'],async({p,begin,move,sample,untouched})=>{const a=await begin();const before=await move(a,1);await p.keyboard.press('Escape');const escaped=await sample();await p.mouse.up();const final=await sample();record('escape',before.guide?.span===1&&escaped.guides===0&&untouched(escaped)&&final.guides===0&&untouched(final),{escaped,final});});
 await session(['touchCancel'],async({p,ctx,point,sample,spanWidth,untouched})=>{
  const cdp=await ctx.newCDPSession(p),a=await point();
  const send=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  await p.evaluate(()=>{window.touches=[];for(const t of ['pointerdown','pointercancel'])addEventListener(t,e=>window.touches.push([e.type,e.pointerType,e.isTrusted]));});
  await send('touchStart',[{...a,id:1}]);await send('touchMove',[{x:a.x-Math.round(spanWidth(2)-spanWidth(1)),y:a.y,id:1}]);await pause(p);const before=await sample();
  await send('touchCancel',[]);await pause(p);const final=await sample(),events=await p.evaluate(()=>window.touches);
  record('touchCancel',before.guide?.span===1&&untouched(before)&&final.guides===0&&untouched(final)&&events.some(e=>same(e,['pointercancel','touch',true])),{before,final,events});
 },true);
 await session(['commitUndo'],async({p,ctx,point,sample,start, spanWidth})=>{
   const cdp=await ctx.newCDPSession(p),a=await point(),send=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
   await send('touchStart',[{...a,id:1}]);await send('touchMove',[{x:a.x-Math.round(spanWidth(2)-spanWidth(1)),y:a.y,id:1}]);await pause(p);const before=await sample();
   await send('touchEnd',[]);await pause(p);const final=await sample();
   record('commitUndo',before.guide?.span===1&&final.guides===0&&final.cards[0].span===1&&near(final.cards[0].box[2],spanWidth(1))&&same(final.saved,expected(1))&&same(final.writes.slice(start.writes.length),[expected(1)])&&final.cards[0].input===start.cards[0].input,{touchRelease:{before,final}});
 },true);
 await session(['noChange'],async({p,begin,move,sample,untouched})=>{let a=await begin();await p.mouse.move(a.x+3,a.y);await p.mouse.up();const tiny=await sample();a=await begin();await move(a,3);await move(a,2);await p.mouse.up();const back=await sample();record('noChange',tiny.guides===0&&back.guides===0&&untouched(tiny)&&untouched(back),{tiny,back});});
 await session(['keyboardMode'],async({p,handle,sample,start})=>{
   await p.setViewportSize({width:390,height:650});await handle.focus();await p.keyboard.press('ArrowLeft');const small=await sample();await p.locator('[data-mode]').click();const hidden=await handle.isHidden();await p.locator('[data-mode]').click();await p.setViewportSize({width:cfg.width,height:650});await pause(p);const desktop=await sample();
   record('keyboardMode',hidden&&small.cards[0].span===1&&near(small.cards[0].box[2],small.width)&&same(small.saved,expected(1))&&same(small.writes.slice(start.writes.length),[expected(1)])&&desktop.cards[0].span===1&&near(desktop.cards[0].box[2],(desktop.width-2*desktop.gap)/3)&&await handle.isVisible(),{small,desktop,hidden});
 });
 fs.writeFileSync(path.join(out,evidence),JSON.stringify(checks,null,2));
 report.criteria=rubric.criteria.map(c=>{const ok=checks[c.id]?.length&&checks[c.id].every(x=>x.ok);return {...c,status:ok?'passed':'failed',score:ok?c.max_score:0,evidence:[evidence],reason:ok?'实际浏览器操作满足契约':'实际观察不满足契约'};});
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','评测环境或输入不可用: '+e.message));}
finally{if(browser)await browser.close();if(fingerprint(dir).fingerprint!==files.fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','候选发生改变'));fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2));process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;}
