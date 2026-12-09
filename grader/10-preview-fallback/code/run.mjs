import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';

const id='10-preview-fallback',read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const task=read('../../../case/'+id+'/case.json'),rubric=read('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const dir=fs.realpathSync(values.candidate),output=path.resolve(values.output),before=fingerprint(dir).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:[],diagnostics:[],environment:{node:process.version,platform:process.platform}};
const origin='http://fixture.test',mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'application/javascript','.mjs':'application/javascript','.json':'application/json'};
const W='writing',S='settled',T='transient_continuity',F='final_fallback',B='blank_final',R='recovery_and_neighbor';
const source='河水缓涨 <待复核>';
// Each assertion belongs to one criterion. Neighbor is asserted separately.
const rows=[
 ['未生成过预览',T,W,'初稿',null,''],
 ['初次预览',R,S,'brief:北岸','preview','北岸'],
 ['临时无预览',T,W,source,'preview','北岸'],
 ['字符没变但已完成',F,S,source,'original',source],
 ['旧预览不可复活',F,W,'二次草稿',null,''],
 ['恢复新预览',R,S,'brief:南岸','preview','南岸'],
 ['已有新预览时临时写入',T,W,'候选文本','preview','南岸'],
 ['完成同时更正文案',F,S,'终稿：水位稳定。','original','终稿：水位稳定。'],
 ['再恢复',R,S,'brief:东岸','preview','东岸'],
 ['空的临时输入',T,W,'','preview','东岸'],
 ['同一空输入完成',B,S,'',null,''],
 ['空完成后恢复',R,S,'brief:西岸','preview','西岸'],
];
fs.mkdirSync(output);
let browser;
try {
  const {chromium}=await import('playwright');
  browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
  report.environment.browser=browser.version();
  const ctx=await browser.newContext({viewport:{width:960,height:650},serviceWorkers:'block'});
  let ioError;
  await ctx.route('**/*',async route=>{
    const u=new URL(route.request().url()),file=path.resolve(dir,'.'+u.pathname),type=mime[path.extname(file)];
    if(u.origin!==origin||route.request().method()!=='GET'||!file.startsWith(dir+path.sep)||!type)return route.abort();
    try {
      const real=fs.realpathSync(file);
      if(!real.startsWith(dir+path.sep)||!fs.statSync(real).isFile())return route.abort();
      await route.fulfill({contentType:type,body:fs.readFileSync(real)});
    } catch(e) {
      if(e.code!=='ENOENT' && e.code!=='ENOTDIR') ioError=e;
      await route.fulfill({status:404,body:''}).catch(()=>{});
    }
  });
  const page=await ctx.newPage();page.setDefaultTimeout(2000);
  const trace=[],pageErrors=[];
  page.on('pageerror',e=>pageErrors.push(e.message));
  try {
    const response=await page.goto(origin+'/index.html');assert.equal(response.status(),200);
    await page.waitForFunction(()=>typeof window.applyBriefing==='function');
    for(const [label,criterion,phase,raw,kind,text] of rows){
      const observed=await page.evaluate(async ({phase,raw})=>{
        window.applyBriefing({phase,raw});
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        function visible(element) {
          if(!element)return false;
          const rect=element.getBoundingClientRect();
          if(rect.width<=0||rect.height<=0||rect.right<=0||rect.bottom<=0||rect.left>=innerWidth||rect.top>=innerHeight)return false;
          return element.checkVisibility({checkOpacity:true,checkVisibilityCSS:true,contentVisibilityAuto:true});
        }
        const area=document.querySelector('#briefing'),neighbor=document.querySelector('#neighbor');
        if (!area) throw Error('简报区域缺失');
        const panes=[...area.querySelectorAll('[data-kind]')].filter(visible).map(n=>[n.dataset.kind,n.innerText]);
        // Walk visible text including unmarked placeholders, excluding display:none and opacity:0.
        const textWalk=document.createTreeWalker(area,NodeFilter.SHOW_TEXT);
        const visibleText=[];
        for(let t=textWalk.nextNode();t;t=textWalk.nextNode()){
          const range=document.createRange();range.selectNode(t);
          const box=range.getBoundingClientRect();
          if(t.textContent.trim()&&box.width>0&&box.height>0&&visible(t.parentElement))visibleText.push(t.textContent);
        }
        return {panes,visibleText:visibleText.join(''),neighbor:visible(neighbor)?neighbor.innerText:null};
      },{phase,raw});
      const expected=kind?[[kind,text]]:[];
      const pass=JSON.stringify(expected)===JSON.stringify(observed.panes)&&observed.visibleText===text;
      trace.push({label,criterion,phase,raw,expected,observed,pass,neighbor:observed.neighbor==='值班提示\n\n请保留现场记录。'});
    }
  }catch(e){
    if(!browser.isConnected()||e.name==='TargetClosedError')throw e;
    trace.push({entryError:e.message});
  }
  if(ioError)throw ioError;
  await ctx.close();
  const evidence='preview-evidence.json';
  fs.writeFileSync(path.join(output,evidence),JSON.stringify({trace,pageErrors},null,2)+'\n');
  for(const c of rubric.criteria){
    const related=trace.filter(t=>t.criterion===c.id);
    const pass=related.length===rows.filter(t=>t[1]===c.id).length&&related.every(t=>t.pass)&&
      (c.id!==R||(trace.length===rows.length&&trace.every(t=>t.neighbor)));
    report.criteria.push({...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:[evidence],reason:pass?'实际页面的产物与公开契约一致':'入口或可见内容不符合契约，见逐步证据'});
  }
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','运行环境或证据不可用：'+e.message));}
finally{
  if(browser)await browser.close().catch(()=>{});
  if(fingerprint(dir).fingerprint!==before)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','评分期间候选源码变化'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
