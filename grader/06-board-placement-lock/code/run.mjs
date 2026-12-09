import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';

const id='06-board-placement-lock';
const task=JSON.parse(fs.readFileSync(new URL('../../../case/'+id+'/case.json',import.meta.url)));
const rubric=JSON.parse(fs.readFileSync(new URL('../rubric.json',import.meta.url)));
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate), output=path.resolve(values.output), before=fingerprint(candidate).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,
  candidate_fingerprint:before,criteria:[],environment:{node:process.version,platform:process.platform}};
fs.mkdirSync(output);
const origin='http://exhibit.test';
const pos=card=>[card.x,card.y];
const overlaps=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
const contained=(r,z)=>r.x>=z.x&&r.y>=z.y&&r.x+r.w<=z.x+z.w&&r.y+r.h<=z.y+z.h;
function noIntersections(cards){
  for(let i=0;i<cards.length;i++)for(let j=0;j<i;j++)
    assert(!overlaps(cards[i],cards[j]),`重叠：${cards[i].id} / ${cards[j].id}`);
}
const scenarios={
  async motion({read,move,reload}){
    const before=await read();
    assert.deepEqual(pos(before.fern),[48,475],'旧位置必须保留');
    assert.equal(before.fern.pressed,'false','旧手动坐标不是固定');
    await move('shell','ArrowRight');
    let s=await read();
    assert.deepEqual(pos(s.shell),[before.shell.x+20,before.shell.y]);
    assert.equal(s.shell.pressed,'false');
    await reload();
    assert.deepEqual((await read()).shell,s.shell);
    await move('shell','ArrowRight',8);
    s=await read();
    assert.deepEqual(pos(s.shell),[360-s.shell.w,before.shell.y],'移动到展板右边时应贴边且不改变纵坐标');
    await move('shell','ArrowDown',2);
    s=await read();
    assert.deepEqual(pos(s.shell),[360-s.shell.w,620-s.shell.h],'移动到展板下边时应贴边且不改变横坐标');
    await move('amber','ArrowLeft',2);
    s=await read();
    assert.deepEqual(pos(s.amber),[0,before.amber.y],'移动到展板左边时应贴边且不改变纵坐标');
    await move('amber','ArrowUp',2);
    s=await read();
    assert.deepEqual(pos(s.amber),[0,0],'移动到展板上边时应贴边且不改变横坐标');
  },
  async explicit_pin({read,toggle,move,reload}){
    const before=(await read()).amber;
    await toggle('amber');
    let s=(await read()).amber;
    assert.equal(s.pressed,'true'); assert.deepEqual(pos(s),pos(before));
    await reload();
    s=(await read()).amber;
    assert.equal(s.pressed,'true'); assert.deepEqual(pos(s),pos(before));
    await move('amber','ArrowRight');
    assert.deepEqual((await read()).amber,s,'固定时方向键不移动');
  },
  async arrange({read,move,toggle,arrange,reload}){
    await toggle('amber');
    await move('shell','ArrowUp');
    // Probe arrangement on an unlocked card. Motion separately grades implicit pinning.
    if((await read()).shell.pressed==='true')await toggle('shell');
    const before=await read();
    assert(!contained(before.fern,before.zone)); assert(!contained(before.shell,before.zone));
    await arrange();
    const s=await read();
    assert.deepEqual(pos(s.amber),pos(before.amber),'固定位置被整理改变');
    assert.equal(s.amber.pressed,'true');
    const moving=['fern','shell','clay'].map(key=>s[key]);
    for(const card of moving) assert(contained(card,s.zone),card.id+' 未进入整理区');
    noIntersections([s.amber,...moving]);
    await reload();
    const after=await read();
    assert.equal(after.amber.pressed,'true','整理并刷新后固定状态必须保留');
    for(const id of ['amber','fern','shell','clay'])
      assert.deepEqual(pos(after[id]),pos(s[id]),'刷新后整理坐标必须保留');
  },
  async unpin({read,toggle,move,arrange,reload}){
    await toggle('shell');
    const pinned=(await read()).shell;
    await toggle('shell');
    let s=await read();
    assert.equal(s.shell.pressed,'false'); assert.deepEqual(pos(s.shell),pos(pinned));
    await arrange();
    s=await read();
    assert(contained(s.shell,s.zone),'解锁后应重新参与整理');
    assert.equal(s.shell.pressed,'false');
    await reload();
    assert.deepEqual((await read()).shell,s.shell);
    // Choose a full step into the board; clamping at an edge would not prove movement.
    const dx=s.shell.x>=20?-20:20;
    await move('shell',dx<0?'ArrowLeft':'ArrowRight');
    const moved=(await read()).shell;
    assert.deepEqual(pos(moved),[s.shell.x+dx,s.shell.y],'取消固定后应能继续移动');
  },
};
async function run(browser,spec){
  const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:700,height:900}});
  const evidence=[];
  let status='passed',reason='通过浏览器行为断言';
  try{
    await ctx.route('**/*',async route=>{
      const url=new URL(route.request().url());
      const types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.mjs':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};
      if(url.origin!==origin||route.request().method()!=='GET')return route.abort();
      const file=path.resolve(candidate,'.'+url.pathname), type=types[path.extname(file)];
      if(!type||!file.startsWith(candidate+path.sep))return route.abort();
      let actual;
      try{actual=fs.realpathSync(file);}catch{return route.fulfill({status:404,body:''});}
      if(!actual.startsWith(candidate+path.sep)||!fs.statSync(actual).isFile())return route.abort();
      return route.fulfill({contentType:type,body:fs.readFileSync(actual)});
    });
    if(spec.id==='motion')await ctx.addInitScript(origin=>{
      if(location.origin!==origin||sessionStorage.getItem('fixture-seeded'))return;
      sessionStorage.setItem('fixture-seeded','1');
      localStorage.setItem('exhibit-board-v1',JSON.stringify([
        {id:'amber',title:'琥珀',x:25,y:19,pinned:false},
        {id:'fern',title:'蕨叶',x:48,y:475,manual:true},
        {id:'shell',title:'海贝',x:142,y:520,pinned:false},
        {id:'clay',title:'陶片',x:230,y:490,pinned:false},
      ]));
    },origin);
    const page=await ctx.newPage();
    page.setDefaultTimeout(2000);
    const response=await page.goto(origin+'/index.html');
    assert.equal(response.status(),200,'缺少 index.html');
    const read=async()=>{
      const data=await page.evaluate(()=>{
        const board=document.querySelector('#board'), b=board.getBoundingClientRect();
        const rect=el=>{const r=el.getBoundingClientRect();return {x:r.left-b.left,y:r.top-b.top,w:r.width,h:r.height};};
        return {zone:rect(document.querySelector('#arrange-zone')),...Object.fromEntries([...board.querySelectorAll('[data-card-id]')].map(el=>{
          const id=el.dataset.cardId;
          return [id,{id,...rect(el),pressed:el.querySelector('[data-pin]')?.getAttribute('aria-pressed')}];
        }))};
      });
      assert.deepEqual(Object.keys(data).sort(),['amber','clay','fern','shell','zone']);
      evidence.push(data);
      return data;
    };
    const locator=(id,hook)=>page.locator(`[data-card-id="${id}"] [data-${hook}]`);
    await scenarios[spec.id]({read,move:async(id,key,n=1)=>{
      const control=locator(id,'move');
      if(await control.isEnabled())for(let i=0;i<n;i++) await control.press(key);
    },toggle:id=>locator(id,'pin').click(),arrange:()=>page.locator('#arrange').click(),reload:()=>page.reload()});
  }catch(e){status='failed';reason=e.message||'行为断言失败';}
  finally{await ctx.close();}
  const name=spec.id+'.json';
  try{fs.writeFileSync(path.join(output,name),JSON.stringify({status,reason,evidence},null,2)+'\n');}
  catch{return emptyCriterion(spec,'blocked','必要证据无法写入');}
  return {...spec,status,score:status==='passed'?spec.max_score:0,evidence:[name],reason};
}
let browser;
try{
  const {chromium}=await import('playwright');
  browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
  report.environment.browser=browser.version();
  for(const spec of rubric.criteria)report.criteria.push(await run(browser,spec));
}catch(e){
  for(const spec of rubric.criteria)if(!report.criteria.some(row=>row.id===spec.id))
    report.criteria.push(emptyCriterion(spec,'blocked','评分环境不可用：'+e.message));
}finally{
  if(browser)await browser.close().catch(()=>{});
  if(fingerprint(candidate).fingerprint!==before)
    report.criteria=rubric.criteria.map(spec=>emptyCriterion(spec,'blocked','候选文件在评分期间变化'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
