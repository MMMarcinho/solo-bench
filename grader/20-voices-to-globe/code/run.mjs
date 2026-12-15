import fs from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';

const id='20-voices-to-globe',read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const task=read('../../../case/'+id+'/case.json'),rubric=read('../rubric.json');
const data=read('../../../case/'+id+'/starter/story.json'), override=new URL('../private-scenario.json',import.meta.url);
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const dir=fs.realpathSync(values.candidate),output=path.resolve(values.output),frozen=fingerprint(dir);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:frozen.fingerprint,criteria:[],diagnostics:[],environment:{node:process.version,platform:process.platform}};
const origin='http://night-survey.test', mime={'.html':'text/html;charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
const edge=[.01,.31,.50,.64,.86], theme={wide:{width:1040,height:780},narrow:{width:379,height:690},phases:edge,rotation:8,caption:'Calibration',reorder:false};
const records={};
const shotOptions={animations:'allow',timeout:2800,style:'#hero,#atlas,.top-caption,.scroll-note,.controls{visibility:hidden!important}'};
fs.mkdirSync(output);

function cluster(rotation,behind){
 const centers=behind?[[-48,21],[21,-31],[156,17]]:[[-48,21],[18,-31],[43,24]];
 return centers.flatMap(([lon,lat],g)=>Array.from({length:230},(_,i)=>[
   lon+rotation+Math.cos(i*2.39996)*8*Math.sqrt(i/230),
   lat+Math.sin(i*2.39996)*7*Math.sqrt(i/230),g
 ]));
}
const position=(page,p)=>page.evaluate(async p=>{
 const t=document.querySelector('#story-track'),s=document.querySelector('#stage');
 const a=t.getBoundingClientRect(),b=s.getBoundingClientRect(),pin=parseFloat(getComputedStyle(s).top)||0;
 scrollTo({top:Math.round(scrollY+a.top-pin+(a.height-b.height)*p),behavior:'instant'});
 for(let i=0;i<4;i++)await new Promise(requestAnimationFrame);
 return {actual:(pin-t.getBoundingClientRect().top)/Math.max(1,a.height-b.height),pinned:Math.abs(s.getBoundingClientRect().top-pin)<2};
},p);
const distance=(a,b)=>{
 let diff=0,total=0;
 for(let i=0;i<a.bins.length;i++){diff+=Math.abs(a.bins[i]-b.bins[i]);total+=Math.max(a.bins[i],b.bins[i]);}
 return diff/Math.max(1,total);
};
let browser;
try{
 const s=fs.existsSync(override)?{...theme,...read('../private-scenario.json')}:theme;
 if(![s.wide,s.narrow].every(x=>Number.isInteger(x.width)&&Number.isInteger(x.height)&&x.width>=320&&x.width<=1450&&x.height>=560&&x.height<=1050)||
    !Array.isArray(s.phases)||s.phases.length!==5||s.phases.some((x,i)=>Math.abs(x-edge[i])>.025)||!Number.isFinite(s.rotation)||typeof s.caption!=='string')throw Error('invalid grader scenario');
 const {chromium}=await import('playwright');
 browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
 report.environment.browser=browser.version();
 const ctx=await browser.newContext({viewport:s.wide,serviceWorkers:'block',deviceScaleFactor:1});
 const analysis=await browser.newPage();
 let restrictedError;
 const route=dataset=>async r=>{
   const u=new URL(r.request().url());
   if(u.origin!==origin||r.request().method()!=='GET')return r.abort();
   if(u.pathname==='/story.json')return r.fulfill({json:dataset});
   const rel=decodeURIComponent(u.pathname.slice(1)),type=mime[path.extname(rel)];
   if(!type||!Object.hasOwn(frozen.files,rel))return r.fulfill({status:404,body:''});
   try{
     const f=fs.realpathSync(path.join(dir,rel));if(!f.startsWith(dir+path.sep))return r.abort();
     await r.fulfill({body:fs.readFileSync(f),contentType:type});
   }catch(e){restrictedError=e;await r.abort().catch(()=>{})}
 };
 const scene=async(dataset,run,viewport=s.wide,reducedMotion='no-preference')=>{
   const page=await ctx.newPage();
   await page.setViewportSize(viewport);
   await page.emulateMedia({reducedMotion});
   await page.route('**/*',route(dataset));
   page.setDefaultTimeout(1850);
   try{
     const response=await page.goto(origin+'/index.html');
     if(!response?.ok())throw Error('candidate index is missing');
     await page.locator('#quote').filter({hasText:dataset.quotes[0].text}).waitFor();
     return await run(page);
   } finally {await page.close();}
 };
 const metric=async(page,name)=>{
   const buffer=await page.locator('#art').screenshot(shotOptions);
   if(name)fs.writeFileSync(path.join(output,name+'.png'),buffer);
   return analysis.evaluate(async encoded=>{
     const image=new Image();
     image.src='data:image/png;base64,'+encoded;
     await image.decode();
     const c=document.createElement('canvas'),w=c.width=image.width,h=c.height=image.height;
     const x=c.getContext('2d');x.drawImage(image,0,0);
     const rgba=x.getImageData(0,0,w,h).data;
     const bins=Array(144).fill(0), xs=Array(w).fill(0),ys=Array(h).fill(0);
     const colors=Array.from({length:3},()=>({count:0,x:0,y:0}));
     let ink=0,long=0;
     for(let y=0;y<h;y++){
       let streak=0;
       for(let x=0;x<w;x++){
         const k=(y*w+x)*4,r=rgba[k],g=rgba[k+1],b=rgba[k+2];
         if(.2126*r+.7152*g+.0722*b<193){
           ink++;streak++;xs[x]++;ys[y]++;bins[Math.floor(y*12/h)*12+Math.floor(x*12/w)]++;
         }else{if(streak>=Math.max(5,w*.006))long+=streak;streak=0}
         if(.2126*r+.7152*g+.0722*b<218){
           const group=r>=g+13&&r>=b+12?0:g>=r+13&&g>=b+6?1:b>=r+14&&b>=g+9?2:-1;
           if(group>=0){const v=colors[group];v.count++;v.x+=x/w;v.y+=y/h;}
         }
       }
       if(streak>=Math.max(5,w*.006))long+=streak;
     }
     function quant(v,p){let accum=0;return v.findIndex(a=>(accum+=a)>=ink*p)}
     return {w,h,bins,ink,density:ink/(w*h),stroke:long/Math.max(1,ink),
       spreadX:ink?(quant(xs,.95)-quant(xs,.05))/w:0,spreadY:ink?(quant(ys,.95)-quant(ys,.05))/h:0,
       colors:colors.map(z=>({n:z.count,x:z.x/Math.max(1,z.count),y:z.y/Math.max(1,z.count)}))};
   },buffer.toString('base64'));
 };
 const guard=async(key,run)=>{
   try{const info=await run();records[key]=info;}
   catch(e){if(restrictedError||!browser.isConnected())throw restrictedError??e;records[key]={pass:false,error:e.message};}
 };
 const q=s.reorder?data.quotes.slice().reverse():data.quotes.slice();
 const story={...data,quotes:q.map((q,i)=>({...q,text:s.caption==='Calibration'?q.text:s.caption+' '+(i+1)+'. '+q.text,place:s.caption==='Calibration'?q.place:'Station '+s.caption+' '+i}))};
 await guard('wall_and_motion',()=>scene(story,async page=>{
   const frames=[],pos=[];
   const initially=await page.locator('#quote').evaluate(el=>{
     const b=el.getBoundingClientRect(),s=document.querySelector('#stage').getBoundingClientRect();
     return el.checkVisibility({opacityProperty:true,visibilityProperty:true})&&parseFloat(getComputedStyle(el).fontSize)>=24&&
       Math.abs((b.x+b.width/2)-(s.x+s.width/2))<s.width*.16&&Math.abs((b.y+b.height/2)-(s.y+s.height/2))<s.height*.23;
   });
   await page.screenshot({path:path.join(output,'report-opening.png')});
   for(const [i,p] of s.phases.entries()){
     pos.push(await position(page,p));frames.push(await metric(page,['opening-art','wall','forming-a','forming-b','sphere'][i]));
   }
   const [first,wall,a,b,last]=frames;
   const distances=frames.slice(1).map((m,i)=>distance(m,frames[i]));
   const names=['wall','sphere','forming-a','forming-b'];
   const newCoverage=await analysis.evaluate(async encoded=>{
     const masks=[];
     let w,h;
     for(const s of encoded){
       const image=new Image();image.src='data:image/png;base64,'+s;await image.decode();
       const canvas=document.createElement('canvas');w=canvas.width=image.width;h=canvas.height=image.height;
       const cx=canvas.getContext('2d');cx.drawImage(image,0,0);
       const raw=cx.getImageData(0,0,w,h).data,m=new Uint8Array(w*h);
       for(let i=0;i<m.length;i++){const j=i*4;m[i]=+(raw[j]*.2126+raw[j+1]*.7152+raw[j+2]*.0722<208)}
       masks.push(m);
     }
     const [wall,sphere,...forming]=masks;
     return forming.map(m=>{
       let total=0,fresh=0;
       for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
         const k=y*w+x;if(!m[k])continue;total++;
         let near=false;
         for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++){
           const i=k+b*w+a;if(wall[i]||sphere[i])near=true;
         }
         if(!near)fresh++;
       }
       return fresh/Math.max(total,1);
     });
   },names.map(n=>fs.readFileSync(path.join(output,n+'.png')).toString('base64')));
   const pass=initially&&newCoverage.every(x=>x>.18)&&pos.every((q,i)=>q.pinned&&Math.abs(q.actual-s.phases[i])<.014)&&first.density<.008&&
     wall.density>.012&&wall.spreadX>.64&&wall.spreadY>.62&&wall.stroke>.4&&
     a.ink>170&&b.ink>170&&distances.slice(1).every(x=>x>.25)&&
     wall.spreadX>last.spreadX+.13&&last.stroke<wall.stroke-.25&&last.ink>170;
   await page.screenshot({path:path.join(output,'report-overview.png')});
   return {pass,initially,pos,distances,newCoverage,frames};
 }));
 await guard('data_globe',async()=>{
   const p=s.phases[4], base={...story,rotation:s.rotation};
   const a=await scene({...base,points:cluster(s.rotation,false)},async page=>{await position(page,p);return metric(page,'globe-positions')});
   const b=await scene({...base,points:cluster(s.rotation,true)},async page=>{await position(page,p);return metric(page,'globe-backside')});
   const [warm,green,blue]=a.colors;
   const pass=[warm,green,blue].every(x=>x.n>30)&&warm.x<.45&&blue.x>.55&&green.y>warm.y+.13&&green.y>blue.y+.13&&
     warm.x>.15&&blue.x<.85&&b.colors[2].n<blue.n*.12&&b.colors[0].n>warm.n*.60&&b.colors[1].n>green.n*.60;
   return {pass,visible:a.colors,behind:b.colors};
 });
 await guard('quotes',()=>scene({...story,cycleMs:1900},async page=>{
   await page.clock.install();
   // Reload so timer and media listeners are installed on the same controllable clock.
   await page.reload();await page.locator('#quote').filter({hasText:story.quotes[0].text}).waitFor();
   const check=async i=>(await page.locator('#quote').textContent()).includes(story.quotes[i].text)&&
     (await page.locator('#place').textContent()).includes(story.quotes[i].place);
   const initial=await check(0);
   await page.locator('#pause').click();
   await page.clock.fastForward(2600);const stopped=await check(0);
   await page.locator('#prev').focus();await page.keyboard.press('Enter');const wrap=await check(story.quotes.length-1);
   await page.locator('#next').click();const next=await check(0);
   await page.locator('#next').click();const selected=await check(1);
   await position(page,s.phases[4]);await position(page,s.phases[0]);const survives=await check(1);
   await page.locator('#pause').click();await page.clock.fastForward(2050);const resumed=await check(2);
   return {pass:[initial,stopped,wrap,next,selected,survives,resumed].every(Boolean),initial,stopped,wrap,next,selected,survives,resumed};
 }));
 await guard('responsive_and_reentrant',()=>scene(story,async page=>{
   const p=s.phases[2],late=s.phases[4],wall=s.phases[1];
   await position(page,wall);
   await page.locator('#pause').click();
   const pausedWall=await metric(page,'paused-wall');
   const reached=await position(page,late);const pausedGlobe=await metric(page,'paused-globe');
   const returned=await position(page,wall);const pausedBack=await metric(page,'paused-wall-return');
   const pausedDistance=[distance(pausedWall,pausedGlobe),distance(pausedWall,pausedBack)];
   const independentClock=reached.pinned&&returned.pinned&&Math.abs(reached.actual-late)<.014&&Math.abs(returned.actual-wall)<.014&&
     pausedWall.ink>150&&pausedGlobe.ink>120&&pausedWall.spreadX>pausedGlobe.spreadX+.13&&pausedDistance[0]>.35&&pausedDistance[1]<.11;
   await page.locator('#pause').click();
   await position(page,p);const first=await metric(page);
   await position(page,late);await position(page,p);const back=await metric(page);
   await page.setViewportSize(s.narrow);
   const geometry=await position(page,p);const moved=await metric(page);
   await position(page,late);await position(page,p);const revisited=await metric(page);
   const noOverflow=await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
   await page.locator('nav a[href="#findings"]').click();
   const findings=await page.locator('#findings details').first().locator('summary').isVisible();
   await page.locator('#findings details summary').first().click();
   const details=await page.locator('#findings details').first().getAttribute('open')!==null;
   await page.locator('nav a[href="#data-notes"]').click();const note=await page.evaluate(()=>location.hash==='#data-notes' && document.querySelector('#data-notes').getBoundingClientRect().top<innerHeight);
   const differences=[distance(first,back),distance(moved,revisited)];
   const painted=[first,back,moved,revisited].every(x=>x.ink>100)&&moved.w===s.narrow.width&&geometry.pinned;
   return {pass:independentClock&&painted&&differences.every(x=>x<.11)&&noOverflow&&findings&&details&&note,independentClock,pausedDistance,painted,differences,noOverflow,findings,details,note};
 }));
 await guard('reduced',()=>scene({...story,cycleMs:1800},async page=>{
   await page.clock.install();await page.reload();
   const q=page.locator('#quote');await q.filter({hasText:story.quotes[0].text}).waitFor();
   const after=await metric(page,'reduced');await page.clock.fastForward(2300);
   const stays=(await q.textContent()).includes(story.quotes[0].text);
   const compact=await page.evaluate(()=>document.querySelector('#story-track').getBoundingClientRect().height<innerHeight*1.35);
   const visible=await q.evaluate(e=>+getComputedStyle(e.closest('#hero')).opacity>.9&&e.getBoundingClientRect().width>0);
   await page.locator('#next').focus();await page.keyboard.press('Enter');
   const manual=(await q.textContent()).includes(story.quotes[1].text);
   const visual=after.ink>110&&after.colors.filter(x=>x.n>30).length>=2&&after.spreadX<.65;
   return {pass:stays&&compact&&visible&&manual&&visual,stays,compact,visible,manual,visual};
 },s.narrow,'reduce'));
 const trace='report-trace.json';
 fs.writeFileSync(path.join(output,trace),JSON.stringify(records,null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>{
   const pass=records[c.id]?.pass;
   const pngs={wall_and_motion:['report-opening','opening-art','wall','forming-a','forming-b','sphere','report-overview'],data_globe:['globe-positions','globe-backside'],responsive_and_reentrant:['paused-wall','paused-globe','paused-wall-return'],reduced:['reduced']};
   return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:[trace,...(pngs[c.id]??[]).map(x=>x+'.png').filter(x=>fs.existsSync(path.join(output,x)))],
     reason:pass?'实际浏览器绘制和交互符合验收条件':'绘制、交互或入口未满足契约，见独立证据'};
 });
 await ctx.close();
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','运行环境或评测输入不可用：'+e.message));}
finally{
 if(browser)await browser.close().catch(()=>{});
 if(fingerprint(dir).fingerprint!==frozen.fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','评分期间候选目录发生变化'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
