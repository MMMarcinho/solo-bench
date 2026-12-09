import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';

const id='11-single-push',json=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const task=json('../../../case/'+id+'/case.json'),rubric=json('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const dir=fs.realpathSync(values.candidate),out=path.resolve(values.output),before=fingerprint(dir).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:[],diagnostics:[],environment:{node:process.version,platform:process.platform}};
const origin='http://fixture.test';
const hiddenSeedFile=new URL('../private-seed.txt',import.meta.url);
const seed=fs.existsSync(hiddenSeedFile)?fs.readFileSync(hiddenSeedFile,'utf8').trim():'11';
if(!seed)throw Error('Seed file is empty');
let state=createHash('sha256').update(seed).digest().readUInt32LE();
const pick=(a,b)=>(state=(Math.imul(state,1664525)+1013904223)>>>0,a+state%(b-a+1));
const fixtures=Array.from({length:4},(_,i)=>{
  const start=pick(4,16),a={x:pick(115,245),y:pick(60,138)},b={x:pick(386,525),y:pick(209,300)};
  if(i>=2)[a.y,b.y]=[b.y,a.y];
  return {a,b,target:i%2?'b':'a',zoom:pick(157,213)/100,start,end:start+pick(24,52)};
});
const near=(a,b,eps=.012)=>Math.abs(a-b)<=eps;
const same=(a,b)=>a.every((n,i)=>near(n,b[i]));
const evidence='camera-trace.json';
fs.mkdirSync(out);
let browser;
try {
  const {chromium}=await import('playwright');
  browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
  report.environment.browser=browser.version();
  const ctx=await browser.newContext({viewport:{width:750,height:520},deviceScaleFactor:1,serviceWorkers:'block'});
  let hostError;
  await ctx.route('**/*',async route=>{
    const u=new URL(route.request().url()),m={'/index.html':'text/html; charset=utf-8','/camera.js':'application/javascript'};
    if(u.origin!==origin||route.request().method()!=='GET'||!m[u.pathname])return route.abort();
    const f=path.join(dir,u.pathname.slice(1));
    try {
      const resolved=fs.realpathSync(f);
      if(!resolved.startsWith(dir+path.sep))return route.abort();
      await route.fulfill({contentType:m[u.pathname],body:fs.readFileSync(resolved)});
    } catch(e){if(e.code!=='ENOENT')hostError=e;await route.fulfill({status:404,body:''}).catch(()=>{});}
  });
  const page=await ctx.newPage();page.setDefaultTimeout(2000);
  const reader=await browser.newPage();
  const still=await ctx.newPage();still.setDefaultTimeout(2000);
  const trials=[];
  try {
    const expectedHash=json('../../../case/'+id+'/source.sha256.json')['index.html'];
    if(createHash('sha256').update(fs.readFileSync(path.join(dir,'index.html'))).digest('hex')!==expectedHash)throw Error('固定出图入口已更改');
    await page.goto(origin+'/index.html');await page.waitForFunction(()=>typeof window.draw==='function');
    for(let i=0;i<fixtures.length;i++){
      const shot=fixtures[i],count=shot.end-shot.start,mid=shot.start+Math.floor(count/2),replay=[shot.end,mid,0,shot.start+4,shot.end+7,shot.start,mid];
      const samples=await page.evaluate(({shot,replay})=>{
        const stage=document.querySelector('#stage'),r=stage.getBoundingClientRect();
        const measure=(frame)=>{
          window.draw(shot,frame);
          const a=document.querySelector('#mark-'+shot.target).getBoundingClientRect(),zoom=a.width/24;
          const xy=shot[shot.target],x=a.left-r.left+a.width/2,y=a.top-r.top+a.height/2;
          const pose=[xy.x+(320-x)/zoom,xy.y+(180-y)/zoom,zoom];
          if(!pose.every(Number.isFinite)||zoom<=0||r.width!==640||r.height!==360)throw Error('画面无法测量');
          return pose;
        };
        return {line:Array.from({length:shot.end+8},(_,i)=>measure(i)),replay:replay.map(measure)};
      },{shot,replay});
      const [endX,endY,endZoom]=[shot[shot.target].x,shot[shot.target].y,shot.zoom];
      const ends=[endX,endY,endZoom],starts=[320,180,1],line=samples.line;
      const endCorrect=same(line[shot.end],ends);
      const expectedColor=shot.target==='a'?[82,245,144]:[248,135,73];
      await still.goto(origin+'/index.html');await still.waitForFunction(()=>typeof window.draw==='function');
      await still.evaluate(({shot})=>window.draw(shot,shot.end),{shot});
      const png=await still.locator('#stage').screenshot({timeout:1800});
      const base64=png.toString('base64');
      const color=await reader.evaluate(async data=>{
        const image=new Image();image.src='data:image/png;base64,'+data;await image.decode();
        const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
        const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);return [...ctx.getImageData(320,180,1,1).data.slice(0,3)];
      },base64);
      const pixel=color.every((n,j)=>near(n,expectedColor[j],2));
      try {fs.writeFileSync(path.join(out,'landing-'+i+'.png'),png);}catch(e){e.infrastructure=true;throw e;}
      const pathFrames=line.slice(shot.start,shot.end+1);
      const smooth=pathFrames.at(-1)[2]-pathFrames[0][2]>.1&&pathFrames[0].every((n,axis)=>{
        const delta=pathFrames.at(-1)[axis]-n;
        const expectSign=Math.sign(delta);
        return pathFrames.every((p,k)=>{
          const move=k?(p[axis]-pathFrames[k-1][axis])*expectSign:0;
          const traveled=(p[axis]-n)*expectSign;
          return move>=-.0002&&move<=.12*Math.abs(delta)+.0002&&
            (k/count<.25||k/count>.75||(traveled>=.05*Math.abs(delta)-.0002&&traveled<=.95*Math.abs(delta)+.0002));
        });
      });
      trials.push({shot,line,replay,scrub:samples.replay,color,pass:{
        landing:endCorrect&&pixel,
        trajectory:smooth,
        holds:line.slice(0,shot.start+1).every(p=>same(p,starts))&&line.slice(shot.end).every(p=>same(p,line[shot.end])),
        random_access:replay.every((frame,j)=>same(line[frame],samples.replay[j]))
      }});
    }
  }catch(e){if(e.infrastructure||!browser.isConnected()||e.name==='TargetClosedError')throw e;trials.push({entryError:e.message});}
  if(hostError)throw hostError;
  fs.writeFileSync(path.join(out,evidence),JSON.stringify(trials,null,2)+'\n');
  for(const c of rubric.criteria){
    const pass=trials.length===fixtures.length&&trials.every(t=>t.pass?.[c.id]);
    report.criteria.push({...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:[evidence],reason:pass?'渲染几何和指定画面要求一致':'逐帧轨迹或构图不满足验收，见证据'});
  }
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','评分环境或证据不可用：'+e.message));}
finally{
  if(browser)await browser.close().catch(()=>{});
  if(fingerprint(dir).fingerprint!==before)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','候选源码在评分期间变化'));
  fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
