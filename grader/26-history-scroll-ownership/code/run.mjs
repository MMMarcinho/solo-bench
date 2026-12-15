import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';
const id='26-history-scroll-ownership';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const task=read('../../../case/'+id+'/case.json'),rubric=read('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const source=fs.realpathSync(values.candidate),files=fingerprint(source), output=path.resolve(values.output);
fs.mkdirSync(output);
const checks={}, evidence='geometry.json';
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:files.fingerprint,criteria:[],environment:{node:process.version,platform:process.platform}};
let browser,server;
const media='image/svg+xml', mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':media};
const add=(id,ok,details)=>{(checks[id]??=[]).push({ok:Boolean(ok),...details});};
const publicCase=read('../../../case/'+id+'/starter/fixture.json');
const fixtureURL=new URL('../private-scenario.json',import.meta.url);
try{
  const cfg=fs.existsSync(fixtureURL)?read('../private-scenario.json'):{story:publicCase,view:{width:1020,height:780},assetHeight:166,memo:225,wheel:-156};
  if(!cfg?.story||!Array.isArray(cfg.story.rows)||cfg.story.rows.length<8||cfg.story.rows.length>30||
     typeof cfg.story.prefix!=='string'||typeof cfg.story.group!=='string'||!/^[-\w]+$/u.test(cfg.story.prefix)||
     ![cfg.story.railHeight,cfg.story.tailHeight,cfg.story.outboundHeight,cfg.assetHeight,cfg.memo,cfg.wheel,cfg.view?.width,cfg.view?.height].every(Number.isSafeInteger)||
     cfg.story.railHeight<210||cfg.story.railHeight>370||cfg.story.tailHeight<cfg.story.railHeight+40||
     cfg.assetHeight<100||cfg.assetHeight>280||cfg.memo<120||cfg.memo>320||cfg.wheel>=-110||cfg.wheel< -235||
     cfg.story.rows.some(r=>typeof r.id!=='string'||typeof r.label!=='string'||r.height<70||r.height>180))
    throw Error('Invalid evaluator fixture');
  const {chromium}= await import('playwright');
  if(values.chromium&&!fs.existsSync(values.chromium))throw Error('Requested Chromium is unavailable');
  browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="122" height="'+cfg.assetHeight+'"><path fill="#364b41" d="M0 0h122v'+cfg.assetHeight+'H0z"/><circle cx="31" cy="44" r="16" fill="#dbad6f"/></svg>';
  const releases=new Set(), accepted=new Map();
  server=http.createServer((req,res)=>{
    const uri=new URL(req.url,'http://offline.invalid').pathname;
    if(uri==='/fixture.json'){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(cfg.story));return;}
    if(uri.startsWith('/verification-marker-')){
      releases.add(()=>{res.writeHead(200,{'Content-Type':media,'Cache-Control':'no-store'});res.end(svg);});
      accepted.get(uri)?.();
      return;
    }
    const file=uri==='/'?'index.html':decodeURIComponent(uri.slice(1));
    if(!Object.hasOwn(files.files,file)){res.writeHead(404);res.end();return;}
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream'});
    res.end(fs.readFileSync(path.join(source,file)));
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const base='http://127.0.0.1:'+server.address().port;
  let seq=0;
  const key=i=>cfg.story.prefix+'-'+i;
  const measure=(page,k)=>page.evaluate(k=>{
    const rail=document.querySelector('[data-history]');
    const row=[...document.querySelectorAll('[data-record]')].find(e=>e.dataset.record===k);
    const box=rail.getBoundingClientRect(),rect=row?.getBoundingClientRect();
    return {s:rail.scrollTop,page:window.scrollY,relative:rect?rect.top-box.top-rail.clientTop:null,
      lo:box.top,hi:box.bottom, max:rail.scrollHeight-rail.clientHeight,
      marker:[...(row?.querySelectorAll('img')??[])].some(i=>i.complete&&i.naturalWidth===122), text:row?.textContent??null};
  },k);
  const near=(s)=>s.relative!==null&&Math.abs(s.relative-16)<=3;
  const frames=(page,k,count=40)=>page.evaluate(async({k,count})=>{
    const rail=document.querySelector('[data-history]');
    const row=()=>[...document.querySelectorAll('[data-record]')].find(e=>e.dataset.record===k);
    const entries=[];
    for(let i=0;i<count;i++)await new Promise(resolve=>requestAnimationFrame(()=>{
      const r=row();entries.push({s:rail.scrollTop,page:scrollY,d:r?r.getBoundingClientRect().top-rail.getBoundingClientRect().top-rail.clientTop:null});resolve();
    }));
    return entries;
  },{k,count});
  const userSend=async(page,text)=>{const draft=page.locator('[data-draft]');await draft.fill(text);await page.locator('[data-send]').click();};
  const memo=(page,id,pixels)=>page.evaluate(detail=>dispatchEvent(new CustomEvent('field:update',{detail})),{id,kind:'memo',pixels});
  const appendImage=async(page,id)=>{
    const src='/verification-marker-'+(++seq)+'.svg';
    let timer;
    const started=new Promise((resolve,reject)=>{
      accepted.set(src,resolve);
      timer=setTimeout(()=>reject(Error('Expected marker request did not reach fixture server')),2600);
    });
    try{
      await Promise.all([started,page.evaluate(detail=>dispatchEvent(new CustomEvent('field:update',{detail})),{id,kind:'media',src})]);
    }finally{clearTimeout(timer);accepted.delete(src);}
  };
  const unhold=()=>{for(const release of releases)release();releases.clear();};
  async function session(ids,reduced,scenario){
    const ctx=await browser.newContext({viewport:cfg.view,reducedMotion:reduced?'reduce':'no-preference'});
    await ctx.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
    const page=await ctx.newPage();
    page.setDefaultTimeout(2800);
    try{
      await page.goto(base+'/',{waitUntil:'domcontentloaded',timeout:3400});
      await page.locator('[data-record]').first().waitFor();
      await page.evaluate(()=>scrollTo(0,32));
      await scenario(page);
    }catch(e){
      for(const id of ids)if(!checks[id]?.length)add(id,false,{error:e.message.slice(0,500)});
    }finally{unhold();await ctx.close();}
  }
  await session(['latest_send','smooth_travel','active_growth','rail_only'],false,async page=>{
    const start=await measure(page,key(1));
    await memo(page,cfg.story.rows.at(-1).id,60);
    const passive=await frames(page,key(1),8);
    await userSend(page,'First stock note');
    await userSend(page,'Second stock note, same response group');
    const travel=await frames(page,key(2));
    const stop=await measure(page,key(2)), previous=await measure(page,key(1));
    const observed=await page.evaluate(()=>{
      const sends=[...document.querySelectorAll('[data-outbound]')];
      return sends.map(e=>e.textContent);
    });
    add('latest_send',near(stop)&&!near(previous)&&observed.length===2&&observed[0]==='First stock note'&&
      observed[1]==='Second stock note, same response group'&&passive.every(f=>Math.abs(f.s-start.s)<=2),
      {start,passive,stop,previous,observed});
    const interior=[...new Set(travel.filter(f=>f.s>start.s+35&&f.s<stop.s-35).map(f=>Math.round(f.s)))];
    const monotone=travel.every((f,i)=>!i||f.s>=travel[i-1].s-4)&&travel.every(f=>f.s<=stop.s+4);
    add('smooth_travel',stop.s>start.s+120&&interior.length>=3&&monotone,{interior,monotone,travel});
    const anchor=near(stop)?key(2):near(previous)?key(1):key(2);
    const beforeGrowth=await measure(page,anchor);
    const mediaRow=cfg.story.rows.at(-2).id;
    await appendImage(page,mediaRow);
    unhold();
    const grown=await frames(page,anchor,44);
    const fixed=await measure(page,anchor), previousGrown=await measure(page,mediaRow);
    await memo(page,'incoming-reply',cfg.memo);
    const tailOnly=await frames(page,anchor,32);
    const after=await measure(page,anchor);
    add('active_growth',near(beforeGrowth)&&previousGrown.marker&&fixed.s-beforeGrowth.s>cfg.assetHeight/2&&near(fixed)&&near(after)&&Math.abs(fixed.s-after.s)<=4,
      {anchor,before:beforeGrowth,fixed,after,mediaDecoded:previousGrown.marker,grown,tailOnly});
    add('rail_only',start.page>0&&[...passive,...travel,...grown,...tailOnly,after].every(f=>Math.abs(f.page-start.page)<=2),
      {initial:start.page,positions:[...new Set([...travel,...grown,...tailOnly,after].map(f=>f.page))]});
  });
  await session(['reader_hold','send_reclaims'],false,async page=>{
    await userSend(page,'Dispatch that will be interrupted');
    // Keep the asset request in flight while the user takes over.
    await appendImage(page,key(1));
    const pointer=await page.locator('[data-history]').boundingBox();
    await page.mouse.move(pointer.x+pointer.width/2,pointer.y+pointer.height/2);
    // Assert a genuine intermediate position before interrupting; let
    // snapped or broken candidates finish the remaining scenarios.
    await page.waitForFunction(({k,min})=>{
      const rail=document.querySelector('[data-history]');
      const row=[...rail.querySelectorAll('[data-record]')].find(e=>e.dataset.record===k);
      return rail.scrollTop>min&&row.getBoundingClientRect().top-rail.getBoundingClientRect().top>45;
    },{k:key(1),min:-cfg.wheel+32},{timeout:500}).catch(()=>{});
    const pre=await measure(page,key(1));
    await page.mouse.wheel(0,cfg.wheel);
    const wheelTrace=await frames(page,key(1),9);
    const pinned=await page.evaluate(()=>{
      const a=document.querySelector('[data-history]'),box=a.getBoundingClientRect();
      const row=[...a.querySelectorAll('[data-record]:not([data-outbound]):not([data-tail])')].find(e=>{
        const r=e.getBoundingClientRect();return r.top>=box.top-1&&r.top<box.bottom-30;
      });
      return row?.dataset.record??null;
    });
    const hand=await measure(page,pinned);
    unhold();
    await memo(page,'incoming-reply',cfg.memo);
    const hold=await frames(page,pinned,40);
    const loaded=await measure(page,key(1));
    const activeBeforeWheel=pre.s>4&&pre.relative!==null&&pre.relative>21;
    const moved=wheelTrace.some(f=>f.s<pre.s-25)&&hand.s>12;
    add('reader_hold',moved&&pinned!==null&&loaded.marker&&
      hold.every(f=>f.d!==null&&Math.abs(f.d-hand.relative)<=3),
      {pre,activeBeforeWheel,moved,pinned,wheelTrace,hand,loaded:loaded.marker,hold});
    await userSend(page,'Reader chooses to send again');
    const second=await frames(page,key(2),44);
    const landed=await measure(page,key(2));
    add('send_reclaims',landed.text==='Reader chooses to send again'&&near(landed)&&landed.s>hand.s+45,{landed,second});
  });
  await session(['reduced_motion'],true,async page=>{
    await userSend(page,'Accessible no-motion send');
    const quick=await frames(page,key(1),9);
    add('reduced_motion',quick.slice(1).every(f=>f.d!==null&&Math.abs(f.d-16)<=3),{quick});
  });
  fs.writeFileSync(path.join(output,evidence),JSON.stringify(checks,null,2)+'\n');
  report.criteria=rubric.criteria.map(c=>{
    const ok=checks[c.id]?.length&&checks[c.id].every(x=>x.ok);
    return {...c,status:ok?'passed':'failed',score:ok?c.max_score:0,evidence:[evidence],
      reason:ok?'真实浏览器中观测到规定的滚动控制':'浏览器轨迹未符合公开契约，见几何记录'};
  });
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','浏览器、评测输入或证据不可用：'+e.message));}
finally{
  if(browser)await browser.close().catch(()=>{});
  if(server)server.closeAllConnections(),await new Promise(resolve=>server.close(resolve));
  if(fingerprint(source).fingerprint!==files.fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','候选在评分过程中改变'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(x=>x.status==='blocked')?2:report.criteria.some(x=>x.status==='failed')?1:0;
}
