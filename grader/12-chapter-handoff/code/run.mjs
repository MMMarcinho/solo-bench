import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';

const id='12-chapter-handoff',json=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const task=json('../../../case/'+id+'/case.json'),rubric=json('../rubric.json'),hashes=json('../../../case/'+id+'/source.sha256.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const dir=fs.realpathSync(values.candidate),out=path.resolve(values.output),before=fingerprint(dir).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:[],diagnostics:[],environment:{node:process.version,platform:process.platform}};
const origin='http://fixture.test';
const seedFile=new URL('../private-seed.txt',import.meta.url);
function retimed(pub,seed){
  const bytes=createHash('sha256').update(seed).digest();
  let f=2+bytes[0]%11;
  return {initial:pub.initial,cuts:pub.cuts.map((cut,i)=>{
    const k=1+i*7, start=f, end=start+13+bytes[k]%9, a=end+3+bytes[k+1]%9, b=a+3+bytes[k+2]%9;
    f=b+2+bytes[k+3]%9;
    const scene={...cut.scene,boxes:[[12+bytes[k+4]%20,70+bytes[k+5]%18,149,90],[200+bytes[k+5]%26,88+bytes[k+6]%22,143,101]]};
    return {start,end,a,b,scene};
  })};
}
fs.mkdirSync(out);
let browser;
try {
  const seed=fs.existsSync(seedFile)?fs.readFileSync(seedFile,'utf8').trim():null;
  if(seed==='')throw Error('隔离种子不可为空');
  const {chromium}=await import('playwright');
  browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
  report.environment.browser=browser.version();
  const ctx=await browser.newContext({viewport:{width:640,height:480},deviceScaleFactor:1,serviceWorkers:'block'});
  let ioError;
  await ctx.route('**/*',async route=>{
    const u=new URL(route.request().url()),m={'/index.html':'text/html; charset=utf-8','/stage.js':'application/javascript','/compose.js':'application/javascript'};
    if(u.origin!==origin||route.request().method()!=='GET'||!m[u.pathname])return route.abort();
    try {
      const f=fs.realpathSync(path.join(dir,u.pathname.slice(1)));
      if(!f.startsWith(dir+path.sep))return route.abort();
      await route.fulfill({contentType:m[u.pathname],body:fs.readFileSync(f)});
    }catch(e){if(e.code!=='ENOENT')ioError=e;await route.fulfill({status:404,body:''}).catch(()=>{});}
  });
  const page=await ctx.newPage();page.setDefaultTimeout(2000);
  let evidence;
  try{
    for(const p of task.protected_fixtures)if(createHash('sha256').update(fs.readFileSync(path.join(dir,p))).digest('hex')!==hashes[p])throw Error('固定出图素材发生变化');
    await page.goto(origin+'/index.html');await page.waitForFunction(()=>typeof window.draw==='function');
    const pub=await page.evaluate(()=>window.sample),story=seed===null?pub:retimed(pub,seed);
    evidence=await page.evaluate(async story=>{
      const {paintBase}=await import('/stage.js');
      const actual=document.querySelector('#stage').getContext('2d');
      const oracle=new OffscreenCanvas(420,236).getContext('2d',{willReadFrequently:true});
      const digest=(bytes,start=0,end=bytes.length)=>{
        let a=2166136261,b=0;
        for(let i=start;i<end;i++){a=Math.imul(a^bytes[i],16777619);b=(b+bytes[i])|0;}
        return [a,b].join('/');
      };
      const frame=story.cuts.at(-1).b+8;
      const band=420*55*4;
      const line=[];
      for(let f=0;f<=frame;f++){
        const active=story.cuts.findIndex(c=>f>=c.start&&f<c.end);
        const last=story.cuts.findLast(c=>f>=c.end);
        const scene=last?.scene??story.initial;
        const stage=last?(1+Number(f>=last.a)+Number(f>=last.b)):0;
        window.draw(story,f);
        paintBase(oracle,scene,stage);
        const a=actual.getImageData(0,0,420,236).data,b=oracle.getImageData(0,0,420,236).data;
        let changed=0;
        for(let j=0;j<band;j+=4)if(Math.max(...[0,1,2].map(k=>Math.abs(a[j+k]-b[j+k])))>=20)changed++;
        const frameHash=digest(a),topHash=digest(a,0,band),topClean=topHash===digest(b,0,band);
        const panelClean=digest(a,band)===digest(b,band);
        line.push({f,active,stage,changed,frameHash,topHash,topClean,panelClean});
      }
      const order=[frame,1,...story.cuts.flatMap(c=>[c.b,c.end,c.a,c.start,c.end-1,c.end]),0,frame];
      const replay=order.map(f=>{
        window.draw(story,f);
        return {f,same:digest(actual.getImageData(0,0,420,236).data)===line[f].frameHash};
      });
      const motion=story.cuts.every((_,i)=>{
        const frames=line.filter(row=>row.active===i);
        return frames.every(r=>r.changed>=24)&&new Set(frames.map(r=>r.topHash)).size>=2;
      });
      return {story,line,replay,pass:{
        active_motion:motion,
        clean_handoff:line.filter(r=>r.active<0).every(r=>r.topClean),
        staged_reveal:line.every(r=>r.panelClean),
        seek_order:replay.every(r=>r.same)
      }};
    },story);
  }catch(e){
    if(!browser.isConnected()||e.name==='TargetClosedError')throw e;
    evidence={entryError:e.message};
  }
  if(ioError)throw ioError;
  const name='chapter-frames.json';
  fs.writeFileSync(path.join(out,name),JSON.stringify(evidence,null,2)+'\n');
  for(const c of rubric.criteria){
    const pass=evidence.pass?.[c.id]===true;
    report.criteria.push({...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:[name],reason:pass?'Chromium 实际渲染像素满足契约':'画面、时间边界或取帧一致性不满足契约'});
  }
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','评分环境或证据不可用：'+e.message));}
finally{
  if(browser)await browser.close().catch(()=>{});
  if(fingerprint(dir).fingerprint!==before)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','评分期间候选源码变化'));
  fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
