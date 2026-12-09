import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';

const id='07-notebook-preview-preference';
const task=JSON.parse(fs.readFileSync(new URL('../../../case/'+id+'/case.json',import.meta.url)));
const rubric=JSON.parse(fs.readFileSync(new URL('../rubric.json',import.meta.url)));
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate),output=path.resolve(values.output);
const before=fingerprint(candidate).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,
 candidate_fingerprint:before,criteria:[],environment:{node:process.version,platform:process.platform}};
const origin='http://sample-notebook.test';
const sample={id:'sample',plain:'记录：样本在北侧。',structured:'样本摘要：北侧。'};
const response=id=>({id,plain:'原文 '+id+' <em>只是文字</em>',structured:'结构摘要 '+id});
const expected=(text,attachmentId,enabled)=>({text,attachmentId,...(enabled?{format:'structured'}:{})});
const scenarios={
 async preference({toggle,settings,reload,send,deliver,note,readSwitches}){
  assert.deepEqual(await readSwitches(),['false','false'],'首次打开默认关闭');
  await toggle('settings');await settings(true);await reload();await settings(true);
  const call=await send('偏好保留检查','trace-card');const reply=response('kept');
  await deliver(call,reply);await note(reply.id);
  await settings(true);
  await toggle('composer');await settings(false);await reload();await settings(false);
  await toggle('composer');await settings(true);await toggle('settings');await settings(false);
 },
 async request({toggle,send,deliver,records}){
  await toggle('composer');
  const first=await send('  石灰样本 A  ','field-map');
  assert.deepEqual(first.payload,expected('  石灰样本 A  ','field-map',true),'请求应捕获开启时的偏好且不改表单字段');
  await toggle('composer');
  assert.equal(records.length,1,'关闭预览不能重发第一次请求');
  const a=response('first');await deliver(first,a);
  assert.deepEqual(records[0].payload,expected('  石灰样本 A  ','field-map',true),'翻转不能改写原请求');
  const second=await send('未标记的样本 B','trace-card');
  assert.deepEqual(second.payload,expected('未标记的样本 B','trace-card',false),'关闭时应省略 format 且不改表单字段');
  const b=response('second');await deliver(second,b);
  assert.equal(records.length,2,'只允许两次真实提交');
 },
 async existing({toggle,view,records}){
  await view(sample,'plain');await toggle('settings');await view(sample,'structured');
  await toggle('settings');await view(sample,'plain');await toggle('settings');await view(sample,'structured');
  assert.equal(records.length,0,'切换已有笔记的格式不应提交草稿');
 },
 async delayed({toggle,send,deliver,view,records}){
  await toggle('composer');
  const first=await send('投递中的样本','field-map');
  await toggle('composer');
  const late=response('late');
  await deliver(first,late);await view(late,'plain');
  await toggle('settings');await view(late,'structured');
  await toggle('composer');
  const second=await send('等待另一条笔记','trace-card');
  await toggle('composer');
  const lateOn=response('late-on');
  await deliver(second,lateOn);await view(lateOn,'structured');
  const visibleNotes=[late,lateOn];
  for(const reply of visibleNotes)await view(reply,'structured');
  await toggle('settings');
  for(const reply of visibleNotes)await view(reply,'plain');
  await toggle('composer');
  for(const reply of visibleNotes)await view(reply,'structured');
  assert.equal(records.length,2,'晚到笔记无需重新请求');
 }
};

fs.mkdirSync(output);
async function run(browser,spec){
 let ctx,page;
 const records=[],observations=[];
 let status='passed',reason='通过真实浏览器交互与传输记录';
 try{
  ctx=await browser.newContext({viewport:{width:960,height:800},serviceWorkers:'block'});
  page=await ctx.newPage();
  await ctx.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.origin!==origin)return route.abort();
   if(url.pathname==='/api/drafts'&&req.method()==='POST'){
    let payload;try{payload=req.postDataJSON();}catch{payload=null;}
    records.push({payload,route,released:false});return;
   }
   const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json'};
   const file=path.resolve(candidate,'.'+url.pathname),type=types[path.extname(file)];
   if(req.method()!=='GET'||!type||!file.startsWith(candidate+path.sep))return route.abort();
   let actual;try{actual=fs.realpathSync(file);}catch{return route.fulfill({status:404,body:''});}
   if(!actual.startsWith(candidate+path.sep)||!fs.statSync(actual).isFile())return route.abort();
   return route.fulfill({contentType:type+'; charset=utf-8',body:fs.readFileSync(actual)});
  });
 }catch(e){
  await ctx?.close().catch(()=>{});
  return emptyCriterion(spec,'blocked','浏览器上下文或测试路由不可用：'+e.message);
 }
 try{
  page.setDefaultTimeout(2200);
  const result=await page.goto(origin+'/index.html');
  assert.equal(result?.status(),200,'缺少 index.html');
  const switchFor=key=>page.locator('#'+key+'-preview');
  const readSwitches=async()=>{
   const values=await Promise.all(['composer','settings'].map(async key=>{
    const control=switchFor(key);assert.equal(await control.getAttribute('role'),'switch');
    return control.getAttribute('aria-checked');
   }));
   observations.push({switches:values});return values;
  };
  const settings=async expected=>{
   const value=String(expected);
   for(const key of ['composer','settings'])await page.locator('#'+key+'-preview[aria-checked='+JSON.stringify(value)+']').waitFor();
   assert.deepEqual(await readSwitches(),[value,value]);
  };
  const note=id=>page.locator('[data-note-id='+JSON.stringify(id)+'] [data-note-body]').waitFor();
  const view=async(reply,mode)=>{
   const body=page.locator('[data-note-id='+JSON.stringify(reply.id)+'] [data-note-body]');
   await body.waitFor();
   const match=page.locator('[data-note-id='+JSON.stringify(reply.id)+'] [data-note-body][data-view='+JSON.stringify(mode)+']');
   await match.filter({hasText:reply[mode]}).waitFor({timeout:1000}).catch(()=>{});
   const actual={id:reply.id,mode:await body.getAttribute('data-view'),text:await body.textContent(),elements:await body.locator('em').count()};
   observations.push(actual);
   assert.equal(actual.mode,mode,'笔记使用了错误的显示形式：'+reply.id);
   assert.equal(actual.text,reply[mode],'可见文本与对应响应不一致');
   assert.equal(actual.elements,0,'回包里的文字不能变成 markup');
  };
  await scenarios[spec.id]({
   toggle:key=>switchFor(key).click(),settings,readSwitches,reload:()=>page.reload(),note,view,records,
   async send(text,attachment){
    const n=records.length;
    await page.locator('#text').fill(text);await page.locator('#attachment').selectOption(attachment);
    await Promise.all([page.waitForRequest(r=>r.method()==='POST'&&r.url()===origin+'/api/drafts'),page.locator('#draft [type=submit]').click()]);
    const deadline=Date.now()+2000;
    while(!records[n]&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,10));
    assert(records[n],'模拟服务未收到请求');
    return records[n];
   },
   async deliver(call,reply){
    await call.route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(reply)});
    const end=await call.route.request().response();
    assert(end?.ok(),'已提交的请求不应在切换时取消');
    assert.equal(await end.finished(),null,'模拟响应应完整到达');
    call.released=true;observations.push({released:reply.id});
   },
  });
 }catch(e){
  if(!browser.isConnected()){status='blocked';reason='连接浏览器失败：'+e.message;}
  else{status='failed';reason=e.message||'行为断言失败';}
 }finally{await ctx.close().catch(()=>{});}
 const artifact=spec.id+'.json';
 try{fs.writeFileSync(path.join(output,artifact),JSON.stringify({status,reason,requests:records.map(({payload,released})=>({payload,released})),observations},null,2)+'\n');}
 catch{return emptyCriterion(spec,'blocked','无法保存必要的评分证据');}
 return {...spec,status,score:status==='blocked'?null:status==='passed'?spec.max_score:0,evidence:[artifact],reason};
}
let browser;
try{
 const {chromium}=await import('playwright');
 browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
 report.environment.browser=browser.version();
 for(const spec of rubric.criteria)report.criteria.push(await run(browser,spec));
}catch(e){
 for(const spec of rubric.criteria.filter(x=>!report.criteria.some(y=>y.id===x.id)))
  report.criteria.push(emptyCriterion(spec,'blocked','评分环境不可用：'+e.message));
}finally{
 await browser?.close().catch(()=>{});
 if(fingerprint(candidate).fingerprint!==before)report.criteria=rubric.criteria.map(x=>emptyCriterion(x,'blocked','候选文件在评分期间变化'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(x=>x.status==='blocked')?2:report.criteria.some(x=>x.status==='failed')?1:0;
}
