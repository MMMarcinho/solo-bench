import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual as same } from 'node:util';
import { emptyCriterion, fingerprint } from '../../shared/core.mjs';
const id='41-offline-review-set';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const task=read('../../../case/'+id+'/case.json'),rubric=read('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate), output=path.resolve(values.output);
const original=fingerprint(candidate).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:original,criteria:[],environment:{node:process.version,platform:process.platform}};
fs.mkdirSync(output);
let browser;
try {
 const config=new URL('../private-scenario.json',import.meta.url);
 const hasSeed=fs.existsSync(config);
 const seed=hasSeed?read('../private-scenario.json')?.seed:0;
 if(!Number.isSafeInteger(seed)||seed<0||seed>1e9||(hasSeed&&seed===0)) throw Error('Evaluator seed invalid');
 const {chromium}=await import('playwright');
 browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
 report.environment.browser=browser.version();
 const editor=await browser.newContext({acceptDownloads:true,serviceWorkers:'block'});
 const page=await editor.newPage();
 page.setDefaultTimeout(1300);
 await page.goto('data:text/html,<p>ready</p>');
 if(await page.locator('p').textContent()!=='ready')throw Error('Browser probe failed');
 const prefix=seed.toString(36),rev1='r-'+prefix,rev2=rev1+'-b';
 const ids=['start','mid','end','spare'].map(x=>seed?x+'-'+prefix:x);
 const order=seed%2?[2,0,3,1]:[1,3,0,2];
 const project={title:'馆内评审 '+prefix,metadata:{labels:['季节','灯光'],stable:seed},revisions:[rev1,rev2].map((id,i)=>({id,remark:'备注'+i,stops:order.map(j=>({id:ids[j],title:'景别 '+j+' < 云 & 湖 '+prefix,cue:'画面 '+i+'/'+j+' &「切换」 '+prefix,position:j}))}))};
 const known={'/':'index.html','/index.html':'index.html','/export.js':'export.js'};
 await editor.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(u.hostname!=='review.test')return route.abort();
  if(u.pathname==='/fixture.json')return route.fulfill({json:project});
  const rel=u.pathname.slice(1);
  if(!known[u.pathname]&&!/^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(?:js|mjs|css|html)$/.test(rel))return route.fulfill({status:404,body:'missing'});
  const file=path.resolve(candidate,known[u.pathname]||rel);
  if(!fs.existsSync(file)||!fs.realpathSync(file).startsWith(candidate+path.sep)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:'missing'});
  return route.fulfill({path:file,contentType:({'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html'})[path.extname(file)]});
 });
 await page.goto('http://review.test/index.html?project=/fixture.json');
 const offline=await browser.newContext({offline:true,serviceWorkers:'block'});
 await offline.route(/^https?:/,r=>r.abort());
 const runs=[];
 for(const [rev,choose] of [[rev1,[ids[2],ids[0]]],[rev1,[ids[0],ids[2]]],[rev2,[ids[2],ids[0]]],[rev1,[ids[0],ids[3]]],[rev1,[ids[1]]],[rev1,[]]]){
  const selected=project.revisions.find(r=>r.id===rev).stops.filter(s=>choose.includes(s.id));
  const downloaded=[], files={}, names={};
  const listener=d=>downloaded.push(d);
  page.on('download',listener);
  const row={rev,selected:selected.map(s=>s.id),names,naming:false,snapshot:false,index:false,offline:false};
  try {
   const picker=page.locator('#revision');
   await picker.selectOption(rev);
   for(const box of await page.locator('#options input[type=checkbox]').all()) await box.uncheck();
   for(const key of choose) await page.locator('#options input[value="'+key+'"]').check();
   await page.locator('#export').click();
   for(let i=0;i<35&&downloaded.length<3;i++)await new Promise(r=>setTimeout(r,25));
   await new Promise(r=>setTimeout(r,80));
   row.count=downloaded.length;
   const dest=fs.mkdtempSync(path.join(output,'offline-'));
   for(const d of downloaded.slice(0,6)){
    const name=d.suggestedFilename(), extension=path.extname(name).slice(1);
    if(!['json','txt','html'].includes(extension)||Object.hasOwn(names,extension))continue;
    names[extension]=name;
    const f=path.join(dest,extension==='html'?'isolated.html':extension+'.payload');
    await d.saveAs(f); if(fs.statSync(f).size<=128000)files[extension]=f;
   }
   const m=/^([A-Za-z0-9_-]{1,235})\.html$/.exec(names.html??'');
   row.naming=downloaded.length===3&&!!m&&names.json===m[1]+'.json'&&names.txt===m[1]+'.txt';
   try{
    const got=JSON.parse(fs.readFileSync(files.json,'utf8'));
    row.snapshot=same(got.project,project)&&got.revisionId===rev&&same(got.selected,row.selected);
   }catch{}
   if(files.txt&&names.html&&names.json){
    const lines=fs.readFileSync(files.txt,'utf8').replace(/\r\n/g,'\n').replace(/\n$/,'').split('\n');
    row.index=same(lines,[rev,names.html,names.json,...row.selected]);
   }
   if(files.html){
    // Put only the HTML in its playback directory, apart from the other two artifacts.
    const alone=fs.mkdtempSync(path.join(output,'only-html-'));
    const movie=path.join(alone,'download.html');fs.copyFileSync(files.html,movie);
    const review=await offline.newPage();review.setDefaultTimeout(1200);
    try{
     await review.goto(pathToFileURL(movie).href);
     const orderGot=await review.locator('#replay button').evaluateAll(bs=>bs.map(b=>[b.dataset.stop,b.textContent]));
     row.offline=same(orderGot,selected.map(s=>[s.id,s.title]))&&await review.locator('#revision').textContent()===rev;
     if(row.offline)for(const s of selected){
      await review.locator('#replay button[data-stop="'+s.id+'"]').click();
      if(await review.locator('#cue').textContent()!==s.cue)row.offline=false;
     }
    }finally{await review.close();}
   }
  }catch(e){if(!browser.isConnected()||page.isClosed())throw e;row.error=e.message.slice(0,180);}
  finally{page.off('download',listener);}
  runs.push(row);
 }
 const stems=runs.map(r=>r.names.html);
 const score={
  pair_names:runs.every(r=>r.naming)&&stems[0]===stems[1]&&new Set([stems[0],...stems.slice(2)]).size===5,
  editable_snapshot:runs.every(r=>r.snapshot),
  text_index:runs.every(r=>r.index),
  offline_replay:runs.slice(0,-1).every(r=>r.offline),
  overview:runs.at(-1).offline
 };
 fs.writeFileSync(path.join(output,'trace.json'),JSON.stringify({runs,score},null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>({...c,status:score[c.id]?'passed':'failed',score:score[c.id]?c.max_score:0,evidence:['trace.json'],reason:score[c.id]?'Observable contract satisfied':'Trace differed from stated contract'}));
} catch(e){
 report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));
} finally {
 await browser?.close().catch(()=>{});
 if(fingerprint(candidate).fingerprint!==original)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
