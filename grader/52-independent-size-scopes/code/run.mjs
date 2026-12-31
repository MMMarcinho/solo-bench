import fs from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';

const id='52-independent-size-scopes';
const parse=s=>JSON.parse(fs.readFileSync(new URL(s,import.meta.url),'utf8'));
const task=parse('../../../case/'+id+'/case.json'), rubric=parse('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const dir=fs.realpathSync(values.candidate), out=path.resolve(values.output), initial=fingerprint(dir).fingerprint;
fs.mkdirSync(out);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:initial,criteria:[],environment:{node:process.version,platform:process.platform}};
const origin='http://panels.test', types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json'};
let browser;
try{
 const f=fs.existsSync(new URL('../private-scenario.json',import.meta.url))?parse('../private-scenario.json'):{large:1040,middle:640,tiny:320,narrow:224,ample:480,scale:2.2,draft:'零号草稿📝'};
 if(!f||![[f.large,880,1460],[f.middle,525,710],[f.tiny,240,350],[f.narrow,150,335],[f.ample,400,500]].every(([v,a,b])=>Number.isInteger(v)&&v>=a&&v<=b)
  ||!Number.isFinite(f.scale)||f.scale<2.1||f.scale>3.5||typeof f.draft!=='string'||f.draft.length<5||f.draft.length>100)throw Error('无效评测场景');
 const {chromium}=await import('playwright');
 browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
 report.environment.browser=browser.version();
 const rows=[];
 const viewport=width=>({width,height:700});
 const frames=p=>p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))));
 const context=()=>browser.newContext({viewport:viewport(f.large),isMobile:true,hasTouch:true,serviceWorkers:'block'});
 const probeContext=await context();
 try{
  const p=await probeContext.newPage(), cdp=await probeContext.newCDPSession(p);
  await p.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><p>probe</p>');
  await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:f.scale});
  await frames(p);
  if(!await p.evaluate(w=>innerWidth===w&&visualViewport.width<innerWidth/2,f.large))throw Error('浏览器未建立独立视觉视口');
 }finally{await probeContext.close();}
 async function exercise(group,steps){
  const ctx=await context(), p=await ctx.newPage(), cdp=await ctx.newCDPSession(p);
  p.setDefaultTimeout(1400);
  let navigations=0;
  const errors=[];
  p.on('framenavigated',x=>{if(x===p.mainFrame())navigations++;});
  p.on('pageerror',e=>errors.push(e.message));
  try{
   await ctx.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());
    if(req.method()!=='GET'||u.origin!==origin)return route.abort();
    const file=path.resolve(dir,'.'+(u.pathname==='/'?'/index.html':u.pathname)),type=types[path.extname(file)];
    if(!file.startsWith(dir+path.sep)||!type)return route.abort();
    let real;try{real=fs.realpathSync(file);}catch{return route.fulfill({status:404,body:''});}
    if(!real.startsWith(dir+path.sep)||!fs.statSync(real).isFile())return route.abort();
    return route.fulfill({contentType:type+'; charset=utf-8',body:fs.readFileSync(real)});
   });
   await p.goto(origin+'/index.html',{timeout:3000});
   const draft=p.locator('#draft');
   await draft.fill(f.draft);
   await draft.evaluate(x=>{x.setSelectionRange(1,4);window.__savedDraft=x;});
   for(const [width,limit,scale,wantNav,wantTools] of steps){
    if(width!==null)await p.setViewportSize(viewport(width));
    if(limit!==null)await p.locator('#pane-limit').evaluate((el,n)=>{el.value=String(n);el.dispatchEvent(new Event('input',{bubbles:true}));},limit);
    if(scale!==null)await cdp.send('Emulation.setPageScaleFactor',{pageScaleFactor:scale});
    await frames(p);
    const vis=async ids=>Promise.all(ids.map(s=>p.locator(s).isVisible()));
    const state=await p.evaluate(()=>{
     const x=document.querySelector('#draft'), pane=document.querySelector('#pane'), s=getComputedStyle(pane);
     return {width:innerWidth,visual:visualViewport.width,scale:visualViewport.scale,pane:pane.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight),draft:x?.value,selection:[x?.selectionStart,x?.selectionEnd],same:x===window.__savedDraft};
    });
    const nav=await vis(['#nav-wide','#nav-compact']),tools=await vis(['#tools-full','#tools-compact']);
    rows.push({group,width,limit,scale,wantNav,wantTools,state,nav,tools,navigations,
     navOK:(state.width>=720)===wantNav&&nav[0]===wantNav&&nav[1]===!wantNav,
     toolsOK:(state.pane>=360)===wantTools&&tools[0]===wantTools&&tools[1]===!wantTools,
     zoomOK:scale===null||Math.abs(state.scale-scale)<.12&&(scale===1||state.visual<state.width/2),
     draftOK:state.same&&state.draft===f.draft&&state.selection[0]===1&&state.selection[1]===4&&navigations===1});
   }
   if(errors.length)rows.push({group,errors});
  }catch(e){rows.push({group,error:e.message});}finally{await ctx.close();}
 }
 await exercise('shell',[[f.large,f.narrow,1,true,false],[null,f.ample,null,true,true],[719,null,null,false,true],[720,null,null,true,true],[f.middle,null,null,false,true]]);
 await exercise('pane',[[f.large,f.narrow,1,true,false],[null,360,null,true,true],[null,359,null,true,false],[f.middle,f.ample,null,false,true],[f.tiny,null,null,false,false],[f.middle,null,null,false,true]]);
 await exercise('zoom',[[f.large,f.ample,1,true,true],[null,null,f.scale,true,true],[null,null,1,true,true],[f.middle,f.ample,null,false,true],[null,null,f.scale,false,true],[null,f.narrow,null,false,false],[null,null,1,false,false]]);
 const all=(group,fn)=>rows.filter(x=>x.group===group).every(fn);
 function zoomInvariant(){
  const z=rows.filter(x=>x.group==='zoom');
  return z.length===7&&z.every(x=>x.zoomOK)&&[[0,1],[1,2],[3,4],[5,6]].every(([a,b])=>{
   const before=z[a],after=z[b];
   return before.state.width===after.state.width&&before.state.pane===after.state.pane&&[0,1].every(i=>before.nav[i]===after.nav[i]&&before.tools[i]===after.tools[i]);
  })&&z.every(x=>x.nav[0]!==x.nav[1]&&x.tools[0]!==x.tools[1]);
 }
 const flags={shell_scope:all('shell',x=>x.navOK),pane_scope:all('pane',x=>x.toolsOK),
  zoom_stability:zoomInvariant(),draft_continuity:rows.every(x=>x.draftOK)};
 const evidence='layout-trace.json';
 fs.writeFileSync(path.join(out,evidence),JSON.stringify({fixture:f,rows},null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>({...c,status:flags[c.id]?'passed':'failed',score:flags[c.id]?c.max_score:0,evidence:[evidence],reason:flags[c.id]?'可见布局或草稿符合契约':'布局、范围或草稿不符合契约，见浏览器轨迹'}));
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','评测环境不可用：'+e.message));}
finally{
 if(browser)await browser.close();
 if(fingerprint(dir).fingerprint!==initial)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','候选源码评分时发生变化'));
 fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
