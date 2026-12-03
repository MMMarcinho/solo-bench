import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';

const id = '05-stream-editor-continuity';
const task = JSON.parse(fs.readFileSync(new URL('../../../case/'+id+'/case.json', import.meta.url)));
const rubric = JSON.parse(fs.readFileSync(new URL('../rubric.json', import.meta.url)));
const {values} = parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const candidate = fs.realpathSync(values.candidate);
const output = path.resolve(values.output);
const before = fingerprint(candidate).fingerprint;
const report = {schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,
  candidate_fingerprint:before,criteria:[],diagnostics:[],environment:{node:process.version,platform:process.platform}};
fs.mkdirSync(output);

const origin = 'http://notes.test';
const item = (id,title,ready=true) => ({id,title,ready});
const a = item('alpha','校订');
const b = item('beta','复查');
const snapshot = (messageId,summary,cards) => ({messageId,summary,cards});
const scenarios = {
  async project_snapshot({send,state}) {
    let s=await send(snapshot('a','初稿',[a,{...b,ready:false}]));
    assert.deepEqual(s.ids,['alpha']);
    assert.equal(s.summary,'初稿');
    s=await send(snapshot('a','补充',[{...a,title:'校订完成'},b]));
    assert.deepEqual(s.ids,['alpha','beta']);
    assert.deepEqual(s.titles,['校订完成','复查']);
    assert.equal(s.summary,'补充');
    assert.deepEqual((await state()).values,['','']);
  },
  async typing_continuity({send,state,edit,select,type}) {
    await send(snapshot('a','第一段',[a]));
    await edit('alpha','计划乙丙');
    await select('alpha',2,3);
    let s=await send(snapshot('a','第二段',[{...a,title:'校订中'},b]));
    assert.equal(s.summary,'第二段');
    assert.deepEqual(s.values,['计划乙丙','']);
    assert.deepEqual(s.focus,['alpha',2,3]);
    await type('A');
    s=await state();
    assert.deepEqual(s.values,['计划A丙','']);
    assert.deepEqual(s.focus,['alpha',3,3]);
  },
  async reorder_and_isolate({send,edit,select}) {
    const x=item('alpha','同名'), y=item('beta','同名');
    await send(snapshot('b','顺序一',[x,y]));
    await edit('beta','纸舟');
    await edit('alpha','石桥');
    await select('alpha',1,1);
    const s=await send(snapshot('b','顺序二',[y,item('gamma','追加'),x]));
    assert.deepEqual(s.ids,['beta','gamma','alpha']);
    assert.deepEqual(s.values,['纸舟','','石桥']);
    assert.deepEqual(s.focus,['alpha',1,1]);
  },
  async editor_lifecycle({send,edit}) {
    await send(snapshot('x','准备',[a,b]));
    await edit('alpha','先前草稿');
    await edit('beta','保留此项');
    let s=await send(snapshot('x','暂未就绪',[{...a,ready:false},b]));
    assert.deepEqual(s.ids,['beta']);
    s=await send(snapshot('x','恢复',[a,b]));
    assert.deepEqual(s.values,['','保留此项']);
    await edit('alpha','第二次草稿');
    s=await send(snapshot('x','移除',[b]));
    assert.deepEqual(s.ids,['beta']);
    s=await send(snapshot('x','重新加入',[a,b]));
    assert.deepEqual(s.values,['','保留此项']);
    await edit('alpha','仍为旧消息');
    s=await send(snapshot('y','新消息',[a,b]));
    assert.deepEqual(s.values,['','']);
  }
};

async function run(browser,spec) {
  const context=await browser.newContext({serviceWorkers:'block'});
  const trace=[];
  let status='passed', reason='通过公开行为断言';
  try {
    await context.route('**/*',async route=>{
      const url=new URL(route.request().url());
      const types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.mjs':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
      if(url.origin!==origin||route.request().method()!=='GET')return route.abort();
      const expected=path.resolve(candidate,'.'+url.pathname);
      const type=types[path.extname(expected)];
      if(!type||!expected.startsWith(candidate+path.sep))return route.abort();
      let actual;
      try { actual=fs.realpathSync(expected); } catch { return route.fulfill({status:404,body:''}); }
      if(!actual.startsWith(candidate+path.sep)||!fs.statSync(actual).isFile())return route.abort();
      return route.fulfill({contentType:type,body:fs.readFileSync(actual)});
    });
    const page=await context.newPage();
    page.setDefaultTimeout(2000);
    const response=await page.goto(origin+'/index.html');
    assert.equal(response.status(),200,'缺少可打开的 index.html');
    const state=async()=>{
      const observed=await page.evaluate(()=>{
        const list=[...document.querySelectorAll('#cards [data-card-id]')];
        const active=document.activeElement;
        return {
          summary:document.querySelector('#summary')?.textContent,
          ids:list.map(x=>x.dataset.cardId),
          titles:list.map(x=>x.textContent.trim()),
          values:list.map(x=>x.querySelector('textarea')?.value),
          focus: active?.matches('textarea')?[active.closest('[data-card-id]')?.dataset.cardId,active.selectionStart,active.selectionEnd]:null
        };
      });
      trace.push(observed);
      return observed;
    };
    const editor=id=>page.locator(`#cards [data-card-id="${id}"] textarea`);
    await scenarios[spec.id]({
      state,
      send:async data=>{
        await page.evaluate(data=>window.receiveSnapshot(data),data);
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
        return state();
      },
      edit:async(id,text)=>editor(id).fill(text),
      select:async(id,start,end)=>editor(id).evaluate((el,[start,end])=>{el.focus();el.setSelectionRange(start,end);},[start,end]),
      type:text=>page.keyboard.type(text)
    });
  } catch(e) {status='failed';reason=e.message;}
  finally { await context.close(); }
  const name=spec.id+'.json';
  try {fs.writeFileSync(path.join(output,name),JSON.stringify({status,reason,trace},null,2)+'\n');}
  catch {return emptyCriterion(spec,'blocked','无法保存必要证据');}
  return {...spec,status,score:status==='passed'?spec.max_score:0,evidence:[name],reason};
}

let browser;
try {
  const {chromium}=await import('playwright');
  browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
  report.environment.browser=browser.version();
  for(const spec of rubric.criteria) report.criteria.push(await run(browser,spec));
} catch(e) {
  for(const spec of rubric.criteria) if(!report.criteria.some(c=>c.id===spec.id))
    report.criteria.push(emptyCriterion(spec,'blocked','评分环境不可用：'+e.message));
} finally {
  if(browser) await browser.close().catch(()=>{});
  if(fingerprint(candidate).fingerprint!==before) report.criteria=rubric.criteria.map(spec=>emptyCriterion(spec,'blocked','评分期间候选文件发生变化'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
