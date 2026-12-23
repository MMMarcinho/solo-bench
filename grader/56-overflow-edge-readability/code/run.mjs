import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint,sha256} from '../../shared/core.mjs';
import {decodePng} from '../../02-GPT6 介绍页滚动效果/code/png.mjs';
const id='56-overflow-edge-readability';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const task=read('../../../case/'+id+'/case.json'), rubric=read('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const source=fs.realpathSync(values.candidate),before=fingerprint(source),output=path.resolve(values.output);
fs.mkdirSync(output);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before.fingerprint,environment:{node:process.version,platform:process.platform},criteria:[]};
let browser,server,cfg,base,release,observedRequest=false,serial=0;
const checks={},artifacts={};
class EvidenceUnavailable extends Error{}
const sum=()=>cfg.fixture.records.reduce((n,r)=>n+r.height,0);
const inputs=()=>({fixture:read('../../../case/'+id+'/starter/fixture.json'),width:850,narrow:376,clip:104,assetHeight:176,deltaWheel:59,target:1});
function validate(c){
 if(!c?.fixture||!Number.isSafeInteger(c.fixture.ink)||c.fixture.ink<72||c.fixture.ink>142||
 !Array.isArray(c.fixture.records)||c.fixture.records.length<3||c.fixture.records.length>5||
 c.fixture.records.some(r=>typeof r.id!=='string'||!/^[a-z0-9-]{2,36}$/.test(r.id)||typeof r.caption!=='string'||r.caption.length<6||r.caption.length>26||!Number.isSafeInteger(r.height)||r.height<60||r.height>100)||
 new Set(c.fixture.records.map(r=>r.id)).size!==c.fixture.records.length||
 !['width','narrow','clip','assetHeight','deltaWheel','target'].every(k=>Number.isSafeInteger(c[k]))||
 c.width<620||c.width>1100||c.narrow<310||c.narrow>490||c.clip<80||c.clip>145||c.assetHeight<c.clip+48||c.assetHeight>240||c.deltaWheel<42||c.deltaWheel>c.clip-25||c.target<1||c.target>=c.fixture.records.length-1||
 c.fixture.records.reduce((n,r)=>n+r.height,0)-c.clip<105)throw Error('Invalid private fixture');
}
const screenshot=(name)=>name+'.png';
const add=(criterion,ok,detail)=>{
 (checks[criterion]??=[]).push({ok:Boolean(ok),...detail});
};
const waitFrames=page=>page.evaluate(async()=>{for(let i=0;i<5;i++)await new Promise(r=>requestAnimationFrame(r));});
const geom=page=>page.evaluate(()=>{
 const rail=document.querySelector('[data-rail]');
 if(!rail)throw Error('Missing rail');
 const r=rail.getBoundingClientRect();
 const rows=[...rail.querySelectorAll('[data-record]')].map(e=>{
  const rect=e.getBoundingClientRect();return {id:e.dataset.record,height:rect.height,caption:e.querySelector('[data-caption]')?.textContent,picture:e.querySelector('[data-picture]')?.naturalHeight||0,pressed:e.querySelector('[data-mark]')?.getAttribute('aria-pressed')};
 });
 return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,height:r.height,clientHeight:rail.clientHeight,scrollHeight:rail.scrollHeight,scrollTop:rail.scrollTop,windowY:scrollY,rows};
});
const near=(a,b,t=2)=>Math.abs(a-b)<=t;
const limit=g=>Math.max(0,g.scrollHeight-g.clientHeight);
function rowsMatch(g,extra=0){
 return g.rows.length===cfg.fixture.records.length&&g.rows.every((r,i)=>r.id===cfg.fixture.records[i].id&&r.caption===cfg.fixture.records[i].caption&&near(r.height,cfg.fixture.records[i].height+(i===cfg.target?extra:0),1));
}
function readColor(pic,x,y){
 if(x<0||y<0||x>=pic.width||y>=pic.height)throw Error('Sample outside viewport');
 const pos=(y*pic.width+x)*pic.channels;
 return [...pic.pixels.subarray(pos,pos+3)];
}
function luminance(pic,x,y){
 const values=[];
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
   const color=readColor(pic,x+a,y+b);values.push((color[0]+color[1]+color[2])/3);
 }
 return values.reduce((a,b)=>a+b,0)/values.length;
}
async function observe(page,criterion,label,expectedTop,expectedBottom,predicate){
 await waitFrames(page);
 const g=await geom(page);
 const name=screenshot(criterion+'-'+label+'-'+(++serial));
 let pic;
 try{
  const bytes=await page.screenshot({animations:'disabled'});pic=decodePng(bytes);
  if(!pic.width||!pic.height||pic.channels<3)throw Error('Invalid decoded screenshot');
  fs.writeFileSync(path.join(output,name),bytes);
 }catch(e){throw new EvidenceUnavailable('Unable to capture/decode/write screenshot: '+e.message);}
 // Two stable outer columns, away from text, buttons and the detail image.
 // Dark background is a real part of each row, not an injected locator marker.
 const x=[Math.round(g.left)+9,Math.round(g.right)-10];
 const y=[Math.ceil(g.top)+3,Math.ceil(g.top)+12,Math.ceil(g.top)+32,Math.floor(g.bottom)-4,Math.floor(g.bottom)-13,Math.floor(g.bottom)-33,Math.floor((g.top+g.bottom)/2)];
 let samples;
 try{samples=x.map(px=>y.map(py=>luminance(pic,px,py)));}catch(e){add(criterion,false,{label,geometry:g,reason:'Rail samples outside visible viewport',screen:name});return;}
 const ink=cfg.fixture.ink;
 const clear=a=>a.every(v=>Math.abs(v-ink)<=8);
 const fade=([edge,middle,inner])=>edge>=ink+.48*(255-ink)&&middle>=ink+.16*(255-ink)&&middle<edge-7&&Math.abs(inner-ink)<=8;
 // The 32px inner sample is only visible when rows reach that endpoint.
 const correct=samples.every(s=>(expectedTop?fade(s.slice(0,3)):clear(s.slice(0,3)))&&(expectedBottom?fade(s.slice(3,6)):clear(s.slice(3,6)))&&near(s[6],ink,8));
 add(criterion,correct&&predicate(g),{label,expectedTop,expectedBottom,geometry:g,coordinates:{x,y},samples,screen:name,paintOK:correct});
 (artifacts[criterion]??=[]).push(name);
}
async function wheel(page,amount){
 const g=await geom(page);
 await page.mouse.move(Math.round((g.left+g.right)/2),Math.round((g.top+g.bottom)/2));
 await page.mouse.wheel(0,amount);
 await waitFrames(page);
}
async function session(criterion,initialHeight,fn){
 const ctx=await browser.newContext({viewport:{width:cfg.width,height:initialHeight},deviceScaleFactor:1});
 await ctx.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
 let page,crashed=false;
 try{
  try{page=await ctx.newPage();}catch(e){throw new EvidenceUnavailable("Unable to create browser page: "+e.message);}
  page.on("crash",()=>{crashed=true});page.setDefaultTimeout(2300);
  await page.goto(base+'/',{waitUntil:'domcontentloaded',timeout:4000});
  await page.locator('[data-record]').first().waitFor();
  await waitFrames(page);await fn(page);
 }catch(e){if(e instanceof EvidenceUnavailable)throw e;if(crashed||!browser.isConnected()||page?.isClosed())throw new EvidenceUnavailable("Browser page or connection became unavailable");add(criterion,false,{reason:e.message.slice(0,450)});}
 finally{if(release){release.end();release=null;}await ctx.close();}
}
try{
 const privateUrl=new URL('../private-scenario.json',import.meta.url);
 cfg=fs.existsSync(privateUrl)?read('../private-scenario.json'):inputs();validate(cfg);
 // The canonical fixture is bound to the frozen source, independently of candidates.
 const pinned=read('../../../case/'+id+'/source.sha256.json');
 if(sha256(fs.readFileSync(new URL('../../../case/'+id+'/starter/fixture.json',import.meta.url)))!==pinned['fixture.json'])throw Error('Frozen evaluator fixture changed');
 const {chromium}=await import('playwright');
 if(values.chromium&&!fs.existsSync(values.chromium))throw Error('Requested Chromium not available');
 browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
 report.environment.chromium=browser.version();
 const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json'};
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="48" height="'+cfg.assetHeight+'"><rect width="48" height="'+cfg.assetHeight+'" fill="#408275"/></svg>';
 server=http.createServer((req,res)=>{
  const uri=new URL(req.url,'http://fixture.invalid').pathname;
  if(uri==='/fixture.json'){res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(cfg.fixture));return;}
  if(uri==='/late-picture.svg'){observedRequest=true;release=res;return;}
  let file;try{file=uri==='/'?'index.html':decodeURIComponent(uri.slice(1));}catch{res.writeHead(400);res.end();return;}
  if(!Object.hasOwn(before.files,file)){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream','cache-control':'no-store'});res.end(fs.readFileSync(path.join(source,file)));
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});base='http://127.0.0.1:'+server.address().port;
 const fit=sum()+200;
 await session('exact_fit',fit,async page=>{
   await observe(page,'exact_fit','initial',false,false,g=>near(g.clientHeight,sum(),1)&&limit(g)<=1&&near(g.scrollTop,0)&&rowsMatch(g));
   // An underfilled viewport should render the entire record region at full contrast.
   await page.setViewportSize({width:cfg.width,height:fit+48});await waitFrames(page);
   const g=await geom(page);
   let pic;
   const name=screenshot('exact-fit-underfilled-'+(++serial));
   try{const bytes=await page.screenshot({animations:'disabled'});pic=decodePng(bytes);fs.writeFileSync(path.join(output,name),bytes);}catch(e){throw new EvidenceUnavailable(e.message);}
   const x=Math.round(g.left)+9,y=Math.ceil(g.top);
   const colors=[luminance(pic,x,y+3),luminance(pic,x,y+sum()-4),luminance(pic,x,Math.floor(g.bottom)-4)];
   add('exact_fit',rowsMatch(g)&&limit(g)===0&&near(g.clientHeight,sum()+48,1)&&near(colors[0],cfg.fixture.ink,8)&&near(colors[1],cfg.fixture.ink,8)&&near(colors[2],255,8),{colors,geometry:g,screen:name});
   (artifacts.exact_fit??=[]).push(name);
 });
 await session('edge_direction',fit-cfg.clip,async page=>{
   await observe(page,'edge_direction','initial-top',false,true,g=>near(limit(g),cfg.clip,1)&&near(g.scrollTop,0)&&rowsMatch(g));
   await wheel(page,cfg.deltaWheel);
   await observe(page,'edge_direction','middle',true,true,g=>g.scrollTop>=25&&g.scrollTop<=limit(g)-25&&near(g.windowY,0)&&rowsMatch(g));
   await wheel(page,1000);
   await observe(page,'edge_direction','bottom',true,false,g=>near(g.scrollTop,limit(g))&&limit(g)>0&&near(g.windowY,0)&&rowsMatch(g));
   await wheel(page,-1000);
   await observe(page,'edge_direction','return-top',false,true,g=>near(g.scrollTop,0)&&limit(g)>0&&near(g.windowY,0)&&rowsMatch(g));
 });
 await session('content_change',fit,async page=>{
   const target=cfg.fixture.records[cfg.target].id;
   observedRequest=false;
   await page.evaluate(detail=>dispatchEvent(new CustomEvent('gallery:detail',{detail})),{id:target,src:'/late-picture.svg'});
   for(let n=0;n<180&&!observedRequest;n++)await new Promise(r=>setTimeout(r,15));
   if(!observedRequest||!release)throw Error('Candidate did not request the delayed detail picture');
   await waitFrames(page);
   release.writeHead(200,{'content-type':'image/svg+xml','cache-control':'no-store'});release.end(svg);release=null;
   await page.waitForFunction(h=>[...document.querySelectorAll('[data-picture]')].some(i=>i.complete&&i.naturalHeight===h),cfg.assetHeight,{timeout:2200});
   await observe(page,'content_change','grew-without-scroll',false,true,g=>near(g.scrollTop,0)&&near(limit(g),cfg.assetHeight,1)&&rowsMatch(g,cfg.assetHeight)&&g.rows[cfg.target].picture===cfg.assetHeight);
   await page.evaluate(detail=>dispatchEvent(new CustomEvent('gallery:clear',{detail})),{id:target});
   await observe(page,'content_change','removed-without-scroll',false,false,g=>near(g.scrollTop,0)&&limit(g)<=1&&rowsMatch(g)&&g.rows.every(r=>!r.picture));
 });
 await session('viewport_change',fit,async page=>{
   await page.setViewportSize({width:cfg.narrow,height:fit-cfg.clip});
   await observe(page,'viewport_change','shorter-without-scroll',false,true,g=>near(g.clientHeight,sum()-cfg.clip,1)&&near(limit(g),cfg.clip,1)&&near(g.scrollTop,0)&&rowsMatch(g));
   await wheel(page,1000);
   await observe(page,'viewport_change','short-bottom',true,false,g=>near(g.scrollTop,limit(g))&&rowsMatch(g));
   await page.setViewportSize({width:cfg.width,height:fit});
   await observe(page,'viewport_change','restored-fit',false,false,g=>near(g.clientHeight,sum(),1)&&limit(g)<=1&&near(g.scrollTop,0)&&rowsMatch(g));
 });
 await session('ordinary_controls',fit-cfg.fixture.records[0].height-18,async page=>{
   // Place a row boundary at the top of the rail via genuine wheel input.
   await wheel(page,cfg.fixture.records[0].height);
   const g=await geom(page);
   // Aim at actual button geometry where the independent top hint is visibly painted.
   const btn=page.locator('[data-record="'+cfg.fixture.records[1].id+'"] [data-mark]');
   const box=await btn.boundingBox();
   if(!box)throw Error('Missing mark button');
   const y=Math.max(Math.round(g.top)+4,Math.round(box.y)+2);
   if(y>=box.y+box.height-1||y>g.top+14||g.scrollTop<20)throw Error('Expected partially faded button within native scroll viewport');
   await page.mouse.click(Math.round(box.x+box.width/2),y);
   const pressed=await btn.getAttribute('aria-pressed'),markText=await btn.innerText();
   const caption=page.locator('[data-record="'+cfg.fixture.records[2].id+'"] [data-caption]');
   const cb=await caption.boundingBox();
   if(!cb)throw Error('Missing caption');
   await page.mouse.move(cb.x+5,cb.y+cb.height/2);await page.mouse.down();await page.mouse.move(cb.x+56,cb.y+cb.height/2,{steps:5});await page.mouse.up();
   const sel=await page.evaluate(()=>getSelection().toString());
   const post=await geom(page);
   add('ordinary_controls',pressed==='true'&&markText==='Marked'&&sel.trim().length>=2&&cfg.fixture.records[2].caption.includes(sel.trim())&&near(post.scrollTop,g.scrollTop)&&near(post.windowY,0)&&rowsMatch(post),{pressed,markText,selection:sel,before:g,after:post,click:{x:Math.round(box.x+box.width/2),y}});
 });
 fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify(checks,null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>{
   const x=checks[c.id]??[],ok=x.length>0&&x.every(y=>y.ok);
   return {...c,status:ok?'passed':'failed',score:ok?c.max_score:0,evidence:['observations.json',...(artifacts[c.id]??[])],reason:ok?'实测像素、滚动位置和交互满足契约':'实测的一项或多项可见条件不满足契约'};
 });
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','评测环境、输入或证据不可用：'+e.message));}
finally{
 if(release)release.end();
 if(browser)await browser.close().catch(()=>{});
 if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
 if(fingerprint(source).fingerprint!==before.fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during grading'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
