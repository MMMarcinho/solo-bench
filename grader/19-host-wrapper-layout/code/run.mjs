import fs from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';

const id='19-host-wrapper-layout';
const raw=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const read=p=>JSON.parse(raw(p));
const task=read('../../../case/'+id+'/case.json'), rubric=read('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const dir=fs.realpathSync(values.candidate), output=path.resolve(values.output), before=fingerprint(dir).fingerprint;
const result={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:[],diagnostics:[],environment:{node:process.version,platform:process.platform}};
fs.mkdirSync(output);
const evidence='host-interaction.json';
const traces=[];
const origin='http://fixture.test';
const defaultInputs=[
  {nav:154, rail:105, left:22, top:39, width:740, navDepth:0,boardDepth:0,railDepth:0,changed:189},
  {nav:154, rail:105, left:22, top:39, width:740, navDepth:2,boardDepth:1,railDepth:1,changed:189}
];
const keys=['nav','rail','left','top','width','navDepth','boardDepth','railDepth','changed'];
function validate(inputs) {
  if(!Array.isArray(inputs)||!inputs.length||inputs.length>6||inputs.some(s=>
    !keys.every(k=>Number.isInteger(s?.[k]))||s.left<12||s.top<12||s.left+s.width>980||s.top>300||
    [s.nav,s.changed].some(n=>n<88||n>280)||s.changed===s.nav||s.rail<85||s.rail>240||
    s.width-Math.max(s.nav,s.changed)-s.rail<250||[s.navDepth,s.boardDepth,s.railDepth].some(n=>n<0||n>7)))
    throw Error('invalid host scenarios');
}
const close=(a,b)=>Math.abs(a-b)<1.1;
const view=page=>page.evaluate(()=>{
  const root=document.querySelector('.shell');
  const coords=e=>{const r=e.getBoundingClientRect(); return {left:r.left,top:r.top,right:r.right,width:r.width};};
  const bounds=Object.fromEntries(['menu','work','rail'].map(k=>[k,coords(root.querySelector('[data-part="'+k+'"]'))]));
  const shell=coords(root);
  return {...bounds,shell,innerLeft:shell.left+root.clientLeft};
});
async function click(page,x,y) {
  const index=await page.evaluate(()=>window.lab.receipts.length);
  await page.mouse.click(x,y);
  return page.evaluate(i=>window.lab.receipts.slice(i),index);
}
const hit=(p,x,y,id)=>click(p,x,y).then(a=>id===null?a.length===0:a.length===1&&a[0]===id);

const actions={
  async reclaimed_pointer(p,{initial}) {
    await mode(p,'board');
    await mode(p,'board');
    const board=await view(p);
    const [x,y]=[initial.innerLeft+37,board.work.top+27];
    // The early ordinary-mode control (verified in a separate phase) occupies this physical point.
    const receipt=await click(p,x,y);
    return {pass:close(board.work.left,initial.innerLeft)&&board.work.left+80<initial.work.left&&receipt.join(',')==='stamp',initial,board,at:[x,y],receipt};
  },
  async rail_preserved(p,{initial}) {
    await mode(p,'board');
    const board=await view(p);
    const [x,y]=[initial.rail.left+36, initial.rail.top+27];
    const receipt=await click(p,x,y);
    return {pass:close(board.rail.left,initial.rail.left)&&close(board.rail.width,initial.rail.width)&&receipt.join(',')==='mark',initial,board,at:[x,y],receipt};
  },
  async boundary_hit(p) {
    await mode(p,'board');
    const b=(await view(p)).work;
    const inside=await click(p,b.right-5,b.top+84);
    const outside=await click(p,b.right+20,b.top+84);
    return {pass:inside.join(',')==='spill'&&outside.length===0,inside,outside};
  },
  async normal_restored(p,{initial,s}) {
    const initialState=await view(p);
    const originalMenu=await hit(p,initial.innerLeft+37,initial.work.top+27,'browse');
    const originalProbe=await hit(p,initial.work.right+20,initial.work.top+84,'spill');
    await mode(p,'board');
    await mode(p,'normal');
    const restored=await view(p);
    const menuClick=await hit(p,initial.innerLeft+37,initial.work.top+27,'browse');
    const outsideClick=await hit(p,initial.work.right+20,initial.work.top+84,'spill');
    await mode(p,'board');
    await p.evaluate(width=>document.querySelector('.shell').style.setProperty('--menu-size',width+'px'),s.changed);
    await p.evaluate(()=>window.lab.api.dispose());
    const disposed=await view(p);
    const restoredStamp=await hit(p,initial.innerLeft+s.changed+37,initial.work.top+27,'stamp');
    const restoredMenu=await hit(p,initial.innerLeft+37,initial.work.top+27,'browse');
    const restoredProbe=await hit(p,initial.work.right+20,initial.work.top+84,'spill');
    const pass=originalMenu&&originalProbe&&menuClick&&outsideClick&&restoredStamp&&restoredMenu&&restoredProbe&&
      close(initialState.work.left,initial.work.left)&&close(initialState.rail.left,initial.rail.left)&&
      close(restored.work.left,initial.work.left)&&close(disposed.work.left,initial.innerLeft+s.changed)&&
      close(disposed.rail.left,initial.rail.left);
    return {pass,initial,initialState,restored,disposed,originalMenu,originalProbe,menuClick,outsideClick,restoredStamp,restoredMenu,restoredProbe};
  }
};
const mode=(p,m)=>p.evaluate(v=>window.lab.api.setMode(v),m);

let browser;
try{
  const inputs=fs.existsSync(new URL('../private-scenario.json',import.meta.url))?read('../private-scenario.json'):defaultInputs;
  validate(inputs);
  if(Number(process.versions.node.split('.')[0])<20)throw Error('Node 20+ required');
  const {chromium}=await import('playwright');
  browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
  result.environment.browser=browser.version();
  const hostJs=raw('./host.mjs'),hostCss=raw('./host.css');
  const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json'};
  for(const [scenario,s] of inputs.entries()){
    const ctx=await browser.newContext({viewport:{width:1000,height:570},serviceWorkers:'block'});
    let ioError;
    try{
      const html='<!doctype html><meta charset=utf-8><link rel=stylesheet href=/host.css><script type=module>'+
        "import {sampleHost} from '/host.mjs';const el=sampleHost(document,"+JSON.stringify(s)+");"+
        'document.body.append(el);const receipts=[];el.addEventListener("click",e=>{if(e.isTrusted&&e.target.matches("button"))receipts.push(e.target.dataset.part);});'+
        'window.lab={receipts};const m=await import("/submission/layout.mjs");window.lab.api=m.attachBoard(el);</script>';
      await ctx.route('**/*',async r=>{
        const u=new URL(r.request().url());
        if(u.origin!==origin||r.request().method()!=='GET')return r.abort();
        const reply=(body,contentType)=>r.fulfill({body,contentType});
        if(u.pathname==='/')return reply(html,mime['.html']);
        if(u.pathname==='/host.css')return reply(hostCss,mime['.css']);
        if(u.pathname==='/host.mjs')return reply(hostJs,mime['.mjs']);
        if(!u.pathname.startsWith('/submission/'))return r.abort();
        const file=path.resolve(dir,u.pathname.slice('/submission/'.length)), type=mime[path.extname(file)];
        if(!file.startsWith(dir+path.sep)||!type)return r.abort();
        try{
          const real=fs.realpathSync(file);
          if(!real.startsWith(dir+path.sep)||!fs.statSync(real).isFile())return r.abort();
          return await reply(fs.readFileSync(real),type);
        }catch(e){
          if(!['ENOENT','ENOTDIR'].includes(e.code))ioError=e;
          return r.fulfill({status:404,body:''}).catch(()=>{});
        }
      });
      for(const {id:criterion} of rubric.criteria){
        const p=await ctx.newPage();
        p.setDefaultTimeout(1800);
        const errors=[];
        p.on('pageerror',e=>errors.push(e.message));
        try{
          await p.goto(origin+'/',{waitUntil:'load'});
          await p.waitForFunction(()=>Boolean(window.lab?.api));
          // These coordinates come from fixture inputs, not any mutation by candidate attach().
          const innerLeft=s.left+2, edge=s.left+s.width-2, top=s.top+2;
          const initial={innerLeft,work:{left:innerLeft+s.nav,right:edge-s.rail,top},
            rail:{left:edge-s.rail,width:s.rail,top}};
          const row=await actions[criterion](p,{initial,s});
          traces.push({scenario,criterion,input:s,...row,errors});
        }catch(e){
          if(!browser.isConnected()||e.name==='TargetClosedError')throw e;
          traces.push({scenario,criterion,input:s,pass:false,error:e.message,errors});
        }finally{await p.close().catch(()=>{});}
      }
      if(ioError)throw ioError;
    }finally{await ctx.close().catch(()=>{});}
  }
  fs.writeFileSync(path.join(output,evidence),JSON.stringify(traces,null,2)+'\n');
  result.criteria=rubric.criteria.map(c=>{
    const rows=traces.filter(x=>x.criterion===c.id), pass=rows.length===inputs.length&&rows.every(x=>x.pass);
    return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:[evidence],reason:pass?'可观察布局及点击行为符合契约':'见逐宿主点击或布局证据'};
  });
}catch(e){result.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','浏览器或证据不可用：'+e.message));}
finally{
  if(browser)await browser.close().catch(()=>{});
  if(fingerprint(dir).fingerprint!==before)result.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','评分期间候选源码变化'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(result,null,2)+'\n');
  process.exitCode=result.criteria.some(c=>c.status==='blocked')?2:result.criteria.some(c=>c.status==='failed')?1:0;
}
