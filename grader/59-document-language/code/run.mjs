import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {parseArgs} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const id='59-document-language';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url)));
const task=read('../../../case/'+id+'/case.json'),rubric=read('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const src=fs.realpathSync(values.candidate),output=path.resolve(values.output),before=fingerprint(src);
fs.mkdirSync(output);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before.fingerprint,criteria:[],environment:{node:process.version,platform:process.platform}};
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'practice-sheet-'));
const evidence='observations.json',results={};
let browser;
const labels={en:{ready:'Ready',empty:'Enter an answer.',done:'Answer recorded.',send:'Submit',reset:'Reset'},fr:{ready:'Prêt',empty:'Saisissez une réponse.',done:'Réponse enregistrée.',send:'Envoyer',reset:'Réinitialiser'}};
try{
 const privatePath=new URL('../private-scenario.json',import.meta.url);
 const seed=fs.existsSync(privatePath)?read('../private-scenario.json').seed:0;
 if(!Number.isInteger(seed)||seed<0||seed>1e6||(fs.existsSync(privatePath)&&seed===0))throw Error('Invalid evaluator seed');
 const {chromium}=await import('playwright');
 browser=await chromium.launch(values.chromium?{executablePath:values.chromium,args:['--no-sandbox','--disable-dev-shm-usage']}:{});
 const smokeFile=path.join(tmp,'smoke.html');fs.writeFileSync(smokeFile,'<!doctype html><p>ready</p>');const smokeContext=await browser.newContext({offline:true,locale:'en-US'});try{const smoke=await smokeContext.newPage();await smoke.goto(pathToFileURL(smokeFile).href);assert.equal(await smoke.locator('p').textContent(),'ready')}finally{await smokeContext.close();fs.rmSync(smokeFile,{force:true})}
 report.environment.chromium=browser.version();
 const mk=(n,locale)=>({...locale===undefined?{}:{locale},title:'Probe '+seed+'/'+n+' <été> 「甲」',body:'Text & notes '+(seed*13+n)+' · <sample> "quoted" '+(n%2?'夜':'日'),fieldLabel:'Label '+n+' & '+seed});
 // Two ordered bundles vary the polarity of working/archived language, and the legacy document remains independent.
 const cases=[{working:mk(1,seed%2?'en':'fr'),snapshots:[{id:'prev-'+seed,document:mk(2)},{id:'alpha-'+seed,document:mk(3,seed%2?'fr':'en')}]},{working:mk(4),snapshots:[{id:'fr-'+seed,document:mk(5,'fr')},{id:'en-'+seed,document:mk(6,'en')}]}];
 if(seed%2)for(const b of cases)b.snapshots.reverse();
 const snapshots=[];
 for(const [i,b] of cases.entries()){
  snapshots.push({b,i,doc:b.working});
  for(const s of b.snapshots)snapshots.push({b,i,doc:s.document,id:s.id});
 }
 function execute(s,seq,expect=true){
  const inp=path.join(tmp,'in-'+seq+'.json'),out=path.join(tmp,'out-'+seq+'.html'),raw=JSON.stringify(s.b);
  fs.writeFileSync(inp,raw);const args=[path.join(src,'publish.mjs'),inp,out];if(s.id!==undefined)args.push(s.id);
  const r=spawnSync(process.execPath,args,{cwd:src,env:{PATH:process.env.PATH??'',HOME:tmp,TMPDIR:tmp,LANG:'C.UTF-8'},timeout:7000,encoding:'utf8',maxBuffer:100000});
  assert.equal(fs.readFileSync(inp,'utf8'),raw,'Input changed');
  assert.ifError(r.error);
  if(expect){assert.equal(r.status,0,'Export failed: '+r.stderr?.slice(0,250));assert.ok(fs.existsSync(out)&&fs.statSync(out).size>0,'No output');return out}
  assert.notEqual(r.status,0,'Invalid input accepted');assert.ok(!fs.existsSync(out),'Invalid input produced a file');
 }
 async function pageFor(out,locale,fn){
  const context=await browser.newContext({locale,offline:true});
  try{
    let attempted=[];await context.route('**/*',route=>{if(route.request().url().startsWith('file:')||route.request().url().startsWith('data:'))return route.continue();attempted.push(route.request().url().split(':')[0]);return route.abort()});
    const page=await context.newPage();page.setDefaultTimeout(1400);await page.goto(pathToFileURL(out).href,{waitUntil:'load'});
    await fn(page);assert.deepEqual(attempted,[],'Output depends on external resource');
  }finally{await context.close()}
 }
 let seq=0;
 for(const rule of rubric.criteria){
  const trace=[], frozen=[];
  try{
   if(rule.id==='invalid'){
     // Invalid selected locale is not inferred from a valid working locale, nor accepted as a default.
     for(const [j,locale] of ['de',null,''].entries()){execute({b:{working:mk(0,'en'),snapshots:[{id:'bad',document:mk(j+20,locale)}]},id:'bad'},seq++,false);trace.push('reject-snapshot-'+j)}
     execute({b:{working:mk(0,'xx'),snapshots:[]}},seq++,false);trace.push('reject-working');
     execute({b:cases[0],id:'missing'},seq++,false);trace.push('reject-unknown-id');
   }else for(const s of snapshots){
    const number=seq++,out=execute(s,number),lang=s.doc.locale??'en',dict=labels[lang];
    if(rule.id==='language'){for(const item of frozen)assert.deepEqual(fs.readFileSync(item.file),item.bytes,'Prior exported artifact or source changed');
     for(const file of [out,path.join(tmp,'in-'+number+'.json')])frozen.push({file,bytes:fs.readFileSync(file)});}
    const locales=rule.id==='interaction'?['en-US','fr-FR']: [lang==='en'?'fr-FR':'en-US'];
    for(const locale of locales)await pageFor(out,locale,async p=>{
      if(rule.id==='language'){
       assert.equal(await p.locator('html').getAttribute('lang'),lang);assert.equal(await p.locator('#exercise').getAttribute('lang'),lang);
       assert.equal(await p.locator('#send').textContent(),dict.send);assert.equal(await p.locator('#reset').textContent(),dict.reset);assert.equal(await p.locator('#status').textContent(),dict.ready);
      }else if(rule.id==='authored'){
       for(const [selector,key] of [['#title','title'],['#body','body'],['#answer-label','fieldLabel']]){const loc=p.locator(selector);assert.ok(await loc.isVisible());assert.equal(await loc.textContent(),s.doc[key]);assert.equal(await loc.locator('sample,été').count(),0)}
       assert.ok(await p.getByLabel(s.doc.fieldLabel,{exact:true}).isVisible());
      }else{
       const field=p.locator('#answer'),status=p.locator('#status');
       assert.ok(await p.getByRole('status').isVisible());await p.locator('#send').click();assert.equal(await status.textContent(),dict.empty);
       await field.fill('   ');await p.locator('#send').click();assert.equal(await status.textContent(),dict.empty);
       const input='Response '+seed+' / '+s.doc.title;await field.fill(input);await p.locator('#send').click();assert.equal(await status.textContent(),dict.done);assert.equal(await field.inputValue(),input);
       await p.locator('#reset').click();assert.equal(await field.inputValue(),'');assert.equal(await status.textContent(),dict.ready);
      }
      trace.push({selected:s.id??'working',lang,browser:locale});
    })
   }
   results[rule.id]={ok:true,trace};
  }catch(e){if(!browser.isConnected())throw Error('Browser disconnected');results[rule.id]={ok:false,trace,error:e.message.slice(0,500)}}
 }
 fs.writeFileSync(path.join(output,evidence),JSON.stringify(results,null,2)+'\n');
 report.criteria=rubric.criteria.map(r=>({...r,status:results[r.id].ok?'passed':'failed',score:results[r.id].ok?r.max_score:0,evidence:[evidence],reason:results[r.id].error??'Observed contract met'}));
}catch(e){report.criteria=rubric.criteria.map(r=>emptyCriterion(r,'blocked','Evaluator unavailable: '+e.message))}
finally{
 await browser?.close().catch(()=>{});fs.rmSync(tmp,{recursive:true,force:true});
 if(fingerprint(src).fingerprint!==before.fingerprint)report.criteria=rubric.criteria.map(r=>emptyCriterion(r,'blocked','Candidate changed'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');process.exitCode=report.criteria.some(r=>r.status==='blocked')?2:report.criteria.some(r=>r.status==='failed')?1:0;
}
