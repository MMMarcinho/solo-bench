import fs from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';

const id='25-midnight-bulletin';
const read=relative=>JSON.parse(fs.readFileSync(new URL(relative,import.meta.url),'utf8'));
const task=read('../../../case/'+id+'/case.json'), rubric=read('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate), output=path.resolve(values.output), before=fingerprint(candidate).fingerprint;
fs.mkdirSync(output);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:[],environment:{node:process.version,platform:process.platform}};
const origin='http://bulletin.test', day=86400000;
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json'};
const publicInput={
  labels:[
    {zone:'Asia/Shanghai',start:'2025-01-01T00:05:00+08:00',stamps:['2024-12-31T23:55:00+08:00','2024-12-27T05:06:00+08:00','2024-12-30T03:04:00+08:00','2025-01-01T00:01:00+08:00']},
    {zone:'America/New_York',start:'2025-03-10T00:30:00-04:00',stamps:['2025-03-08T23:30:00-05:00','2025-03-07T09:10:00-05:00','2025-03-09T03:05:00-04:00']},
    {zone:'America/New_York',start:'2025-11-02T23:40:00-05:00',stamps:['2025-11-02T00:10:00-04:00','2025-11-01T03:40:00-04:00','2025-10-29T20:14:00-04:00']}
  ],
  rolls:[
    {zone:'Asia/Shanghai',start:'2025-01-01T23:59:55+08:00',midnight:'2025-01-02T00:00:00+08:00',stamps:['2025-01-01T00:06:00+08:00','2024-12-31T23:58:00+08:00','2024-12-30T06:12:00+08:00']},
    {zone:'America/New_York',start:'2025-03-08T23:59:58-05:00',midnight:'2025-03-09T00:00:00-05:00',secondMidnight:'2025-03-10T00:00:00-04:00',stamps:['2025-03-08T23:55:00-05:00','2025-03-07T08:34:00-05:00']},
    {zone:'America/New_York',start:'2025-11-02T00:00:00-04:00',midnight:'2025-11-03T00:00:00-05:00',stamps:['2025-11-01T23:47:00-04:00','2025-10-31T09:24:00-04:00']}
  ],
  wakes:[
    {zone:'Asia/Shanghai',start:'2025-01-01T09:00:00+08:00',wake:'2025-01-02T00:12:00+08:00',stamps:['2025-01-01T08:47:00+08:00','2024-12-31T15:28:00+08:00','2024-12-29T05:04:00+08:00']}
  ],
  tag:'notes'
};
// Independent browser-timezone oracle: explicit IANA fields and civil-day ordinal with ISO parsing.
function expected(zone,now,posts){
  const f=new Intl.DateTimeFormat('en-CA',{timeZone:zone,calendar:'gregory',numberingSystem:'latn',hourCycle:'h23',
    year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'});
  function decompose(instant){
    const o=Object.fromEntries(f.formatToParts(instant).map(x=>[x.type,x.value]));
    return {...o,midnight:Date.parse(o.year+'-'+o.month+'-'+o.day+'T00:00:00Z')};
  }
  const d=decompose(now);
  return posts.map(x=>{
    const s=decompose(new Date(x.sentAt));
    const gap=(d.midnight-s.midnight)/day, hm=s.hour+':'+s.minute;
    const absolute=s.year+'-'+s.month+'-'+s.day+' '+hm;
    const prefix=gap===0?'':gap===1?'昨天 ':gap===2?'前天 ':
      (s.year===d.year?'':s.year+'年')+Number(s.month)+'月'+Number(s.day)+'日 ';
    return {id:x.id,subject:x.subject,body:x.body,short:prefix+hm,absolute,iso:x.sentAt};
  });
}
function validate(x){
  if(!x||typeof x.tag!=='string'||!(/^[a-z0-9-]{1,30}$/).test(x.tag))throw Error('Invalid fixture tag');
  for(const group of ['labels','rolls','wakes']){
    if(!Array.isArray(x[group])||!x[group].length||x[group].length>8)throw Error('Invalid fixture group '+group);
    for(const q of x[group]){
      if(!q||!Number.isFinite(Date.parse(q.start))||!Array.isArray(q.stamps)||q.stamps.length<2||q.stamps.length>10||
          q.stamps.some(s=>!Number.isFinite(Date.parse(s))||Date.parse(s)>Date.parse(q.start)))throw Error('Invalid fixture timestamps');
      new Intl.DateTimeFormat('en',{timeZone:q.zone});
      if(group!=='labels'){
        const end=Date.parse(group==='rolls'?q.midnight:q.wake);
        if(!Number.isFinite(end)||end-Date.parse(q.start)<1000||end-Date.parse(q.start)>3*day)throw Error('Invalid clock trajectory');
        if(group==='rolls'&&new Intl.DateTimeFormat('en-GB',{timeZone:q.zone,hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(end)!=='00:00:00')throw Error('Fixture endpoint is not midnight');
        if(q.secondMidnight!==undefined){
          const next=Date.parse(q.secondMidnight);
          if(group!=='rolls'||!Number.isFinite(next)||next-end<22*3600000||next-end>26*3600000||
             new Intl.DateTimeFormat('en-GB',{timeZone:q.zone,hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(next)!=='00:00:00')throw Error('Invalid repeat rollover fixture');
        }
      }
    }
  }
}
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
let browser;
const traces=[];
async function scenario(q,group,index,tag){
  const posts=q.stamps.map((s,i)=>({id:tag+'-'+index+'-'+i,subject:'Notice '+(i+1)+' / '+tag,body:'Bring the reading slip '+i+'.',sentAt:new Date(s).toISOString()}));
  const start=Date.parse(q.start);
  const context=await browser.newContext({timezoneId:q.zone,serviceWorkers:'block',viewport:{width:870,height:650}});
  const requests=[];
  try{
    await context.route('**/*',async route=>{
      const req=route.request(), u=new URL(req.url());
      requests.push(u.pathname);
      if(req.method()!=='GET'||u.origin!==origin)return route.abort();
      if(u.pathname==='/posts.json')return route.fulfill({contentType:types['.json'],body:JSON.stringify(posts)});
      if(u.pathname==='/favicon.ico')return route.fulfill({status:204});
      const rel=u.pathname==='/'?'/index.html':u.pathname, p=path.resolve(candidate,'.'+rel);
      const type=types[path.extname(p)];
      if(!type||!p.startsWith(candidate+path.sep))return route.abort();
      let actual;
      try{actual=fs.realpathSync(p);}catch{return route.fulfill({status:404,body:''});}
      if(!actual.startsWith(candidate+path.sep)||!fs.statSync(actual).isFile())return route.abort();
      return route.fulfill({contentType:type,body:fs.readFileSync(actual)});
    });
    const page=await context.newPage();
    page.setDefaultTimeout(2200);
    await page.clock.install({time:new Date(start-1000)});
    await page.clock.pauseAt(new Date(start));
    if(group==='wakes')await page.addInitScript(()=>{
      let current='visible';
      Object.defineProperty(document,'visibilityState',{get:()=>current,configurable:true});
      Object.defineProperty(document,'hidden',{get:()=>current==='hidden',configurable:true});
      window.__syntheticTabVisibility=next=>{current=next;document.dispatchEvent(new Event('visibilitychange',{bubbles:true}));};
    });
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    let navigations=0;
    page.on('framenavigated',f=>{if(f===page.mainFrame())navigations++;});
    try{
      await page.goto(origin+'/index.html',{timeout:4500});
      await page.locator('article[data-post-id] time').last().waitFor({state:'visible'});
    }catch(e){
      return {group, zone:q.zone, error:e.message, errors, requests,labels:false,absolute:false,update:false,continuity:false};
    }
    const sample=async (name,at)=>{
      const rows=await page.evaluate(()=>Array.from(document.querySelectorAll('article[data-post-id]')).map(el=>{
        const t=el.querySelector('time'), summary=el.querySelector('details > summary');
        const copy=el.querySelector('details')?.cloneNode(true);
        copy?.querySelector('summary')?.remove();
        return {id:el.dataset.postId,subject:summary?.textContent,body:copy?.textContent?.trim(),
          short:t?.innerText,absolute:t?.getAttribute('title'),iso:t?.getAttribute('datetime'),
          visible:!!t?.getClientRects().length&&getComputedStyle(t).visibility==='visible'};
      }));
      const goal=expected(q.zone,at,posts);
      return {name,at:new Date(at).toISOString(), rows, goal,
        short:equal(rows.map(({id,short,visible})=>[id,short,visible]),goal.map(({id,short})=>[id,short,true])),
        absolute:equal(rows.map(({id,absolute,iso})=>[id,absolute,iso]),goal.map(({id,absolute,iso})=>[id,absolute,iso])),
        content:equal(rows.map(({id,subject,body})=>[id,subject,body]),goal.map(({id,subject,body})=>[id,subject,body]))};
    };
    const observations=[await sample('initial',start)];
    if(group==='labels')return {group,zone:q.zone,observations, errors,requests,labels:observations[0].short,absolute:observations[0].absolute};
    await page.evaluate(()=>{
      const saved=Array.from(document.querySelectorAll('article[data-post-id]')).map(row=>[row,row.querySelector('time'),row.querySelector('details'),row.querySelector('summary')]);
      const [, , details,summary]=saved[0];
      details.open=true;summary.focus();
      window.__mountedBulletinNodes=saved;
    });
    const requestStart=requests.length, navigationStart=navigations;
    if(group==='rolls'){
      let now=start;
      for(const moment of [q.midnight,q.secondMidnight].filter(Boolean)){
        const midnight=Date.parse(moment);
        await page.clock.fastForward(midnight-now-300);
        observations.push(await sample('before midnight',midnight-300));
        await page.clock.runFor(2300);
        now=midnight+2000;
        observations.push(await sample('after midnight',now));
      }
    }else{
      await page.evaluate(()=>window.__syntheticTabVisibility('hidden'));
      const wake=Date.parse(q.wake);
      // setSystemTime changes wall time but intentionally does not run delayed callbacks.
      await page.clock.setSystemTime(wake);
      await page.evaluate(()=>window.__syntheticTabVisibility('visible'));
      await page.clock.runFor(2000);
      observations.push(await sample('visible after suspension',wake+2000));
    }
    const mounted=await page.evaluate(()=>{
      const saved=window.__mountedBulletinNodes;
      const current=Array.from(document.querySelectorAll('article[data-post-id]'));
      return !!saved&&saved.length===current.length&&saved.every(([row,time,details,summary],i)=>row===current[i]&&
        row.querySelector('time')===time&&row.querySelector('details')===details&&row.querySelector('summary')===summary)&&
        saved[0][2].open&&document.activeElement===saved[0][3];
    });
    const afterRequests=requests.slice(requestStart).filter(p=>p==='/posts.json');
    return {group,zone:q.zone,observations,errors,requests,afterRequests, mounted,
      update:observations.every(x=>x.short), continuity:mounted&&navigations===navigationStart&&!afterRequests.length&&observations.every(x=>x.content&&x.absolute)};
  }catch(e){
    return {group,zone:q.zone,error:e.message,requests,labels:false,absolute:false,update:false,continuity:false};
  }finally{await context.close();}
}
try{
  const {chromium}=await import('playwright');
  browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
  report.environment.browser=browser.version();
  const privateURL=new URL('../private-scenario.json',import.meta.url);
  const input=fs.existsSync(privateURL)?JSON.parse(fs.readFileSync(privateURL,'utf8')):publicInput;
  validate(input);
  // Verify exact clock/timezone plumbing independently of candidate code.
  const check=await browser.newContext({timezoneId:'Asia/Kathmandu'});
  const probe=await check.newPage();
  const instant=Date.parse('2025-01-01T00:00:00Z');
  await probe.clock.install({time:new Date(instant-1000)});
  await probe.clock.pauseAt(new Date(instant));
  if(!await probe.evaluate(t=>Date.now()===t&&new Date().getTimezoneOffset()===-345,instant))throw Error('Chromium clock/timezone probe failed');
  await check.close();
  for(const group of ['labels','rolls','wakes'])for(const [i,q] of input[group].entries())traces.push(await scenario(q,group,i,input.tag));
  const checkGroup=(g,k)=>traces.filter(x=>x.group===g).every(s=>s[k]);
  const flags={local_labels:checkGroup('labels','labels'),absolute_times:checkGroup('labels','absolute'),
    midnight:checkGroup('rolls','update'),visibility_recovery:checkGroup('wakes','update'),
    mounted_continuity:checkGroup('rolls','continuity')&&checkGroup('wakes','continuity')};
  const evidence='clock-trace.json';
  fs.writeFileSync(path.join(output,evidence),JSON.stringify({clock:'Playwright clock; visibility event simulated',traces},null,2)+'\n');
  report.criteria=rubric.criteria.map(c=>({...c,status:flags[c.id]?'passed':'failed',score:flags[c.id]?c.max_score:0,evidence:[evidence],
    reason:flags[c.id]?'Chromium 时间标签与可见状态符合契约':'可见日期、更新时间或原有公告状态不符合要求，见证据'}));
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Chromium、候选输入或评分环境不可用：'+e.message));}
finally{
  if(browser)await browser.close();
  if(fingerprint(candidate).fingerprint!==before)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','候选源码评分期间发生变化'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
