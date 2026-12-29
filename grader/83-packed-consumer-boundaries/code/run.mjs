import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawnSync} from 'node:child_process';import {parseArgs} from 'node:util';import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const id='83-packed-consumer-boundaries',read=url=>JSON.parse(fs.readFileSync(new URL(url,import.meta.url),'utf8'));
const rubric=read('../rubric.json'),task=read('../../../case/'+id+'/case.json'),{values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const input=fs.realpathSync(values.candidate),output=path.resolve(values.output),before=fingerprint(input).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:[],environment:{node:process.version,platform:process.platform}};
fs.mkdirSync(output);let temp;const checks={},packs={};const names=['core','view','legacy'],prefix='@paperdesk/format-';
const env={PATH:process.env.PATH??'',HOME:os.tmpdir(),NODE_PATH:'',npm_config_offline:'true',npm_config_ignore_scripts:'true',npm_config_audit:'false',npm_config_fund:'false'};
const run=(bin,args,cwd,extra={})=>spawnSync(bin,args,{cwd,env:{...env,...extra},encoding:'utf8',timeout:10000,maxBuffer:1024*1024});
function ok(r){if(r.error||r.status!==0)throw Error((r.error?.message||r.stderr||'process exited '+r.status).slice(0,800));return r.stdout;}
const assert=(v,m)=>{if(!v)throw Error(m)};
const check=(key,fn)=>{try{fn();checks[key]={ok:true}}catch(e){checks[key]={ok:false,reason:e.message}}};
const fixtureInputs=['  spacer\tboard  ','\n多行   文本\r\n',42,false,null,'   '];
const expected=['spacer board','多行 文本','42','false','null',''];
function consumer(label,selected,peer){
 const dir=fs.mkdtempSync(path.join(temp,label+'-'));
 for(const n of selected){
   assert(packs[n],'Missing packed '+n);
   const target=path.join(dir,'node_modules',prefix+n);fs.mkdirSync(target,{recursive:true});
   ok(run('tar',['-xzf',packs[n].archive,'--strip-components=1','-C',target],dir));
 }
 if(peer){
   const p=path.join(dir,'node_modules/@paperdesk/host-ui');fs.mkdirSync(p,{recursive:true});
   fs.writeFileSync(path.join(p,'package.json'),JSON.stringify({name:'@paperdesk/host-ui',version:peer.version,type:'module',exports:'./index.mjs'}));
   fs.writeFileSync(path.join(p,'index.mjs'),`export const calls=[];export const brand=Symbol();export function label(text){const result={brand,text,flavor:${JSON.stringify(peer.flavor)}};calls.push(result);return result;}`);
 }
 return dir;
}
function probe(dir,source,options=[]){return ok(run(process.execPath,[...options,'--input-type=module','-e',source],dir));}
const common=`import assert from 'node:assert/strict';const inputs=${JSON.stringify(fixtureInputs)},expected=${JSON.stringify(expected)};`;
const coreSource=common+`import {format,protocol} from '@paperdesk/format-core';assert.deepEqual(inputs.map(format),expected);assert.deepEqual(protocol,{version:1});assert.ok(Object.isFrozen(protocol));`;
const peerSource=common+`import {render} from '@paperdesk/format-view';import {calls,brand} from '@paperdesk/host-ui';assert.equal(calls.length,0);let r=inputs.map(render);assert.equal(calls.length,inputs.length);for(let i=0;i<r.length;i++){assert.equal(r[i],calls[i]);assert.equal(r[i].text,expected[i]);assert.equal(r[i].brand,brand)}`;
try{
 for(const bin of ['npm','tar']){const r=run(bin,['--version'],os.tmpdir());if(r.status!==0)throw Error(bin+' unavailable');}
 temp=fs.mkdtempSync(path.join(os.tmpdir(),'sdk-consumers-'));env.npm_config_cache=path.join(temp,'npm-cache');
 const work=path.join(temp,'workspace'),stage=path.join(temp,'dist-output'),archives=path.join(temp,'archives');fs.cpSync(input,work,{recursive:true});fs.mkdirSync(archives);
 const workBefore=fingerprint(work).fingerprint;try{ok(run(process.execPath,[path.join(work,'build.mjs'),stage],temp));}catch(e){checks.build={ok:false,reason:e.message};}
 for(const n of names){try{
 const result=JSON.parse(ok(run('npm',['pack','--json','--ignore-scripts','--offline','--pack-destination',archives],path.join(stage,n))))[0];
 assert(result.name===prefix+n&&result.version==='1.0.0','Wrong package identity');
 const archive=path.join(archives,path.basename(result.filename));const listing=ok(run('tar',['-tzf',archive],temp)).split('\n').filter(Boolean);
 assert(listing.every(f=>f.startsWith('package/')&&!f.split('/').includes('..')),'Unsafe archive path');
 const meta=JSON.parse(ok(run('tar',['-xOzf',archive,'package/package.json'],temp)));
 packs[n]={archive,meta,files:result.files.map(x=>x.path),listing};
 }catch(e){checks['pack_'+n]={ok:false,reason:e.message};}}
 check('core_isolation',()=>{
   const dir=consumer('core',['core']);const meta=packs.core.meta;
   assert(!Object.keys(meta.dependencies||{}).length&&!Object.keys(meta.peerDependencies||{}).length&&!Object.keys(meta.optionalDependencies||{}).length,'Core has runtime/peer dependencies');
   probe(dir,coreSource+`assert.throws(()=>import.meta.resolve('@paperdesk/host-ui'),{code:'ERR_MODULE_NOT_FOUND'});assert.throws(()=>import.meta.resolve('@paperdesk/format-view'),{code:'ERR_MODULE_NOT_FOUND'});`);
 });
 check('host_peer',()=>{
   const m=packs.view?.meta;assert(m?.dependencies?.[prefix+'core']&&m.peerDependencies?.['@paperdesk/host-ui']&&!m.dependencies['@paperdesk/host-ui']&&!m.optionalDependencies?.['@paperdesk/host-ui'],'Dependency declarations mismatch');
   const none=consumer('nohost',['core','view']);probe(none,coreSource+`assert.throws(()=>import.meta.resolve('@paperdesk/host-ui'),{code:'ERR_MODULE_NOT_FOUND'});`);
   for(const peer of [{version:'1.0.0',flavor:'slate'},{version:'1.8.0',flavor:'copper'}]){const dir=consumer('host',['core','view'],peer);fs.writeFileSync(path.join(dir,'package.json'),JSON.stringify({name:'consumer',version:'1.0.0',dependencies:{'@paperdesk/format-core':'1.0.0','@paperdesk/format-view':'1.0.0','@paperdesk/host-ui':peer.version}}));ok(run('npm',['ls','--all','--offline','--json'],dir));probe(dir,peerSource+`assert.ok(r.every(x=>x.flavor===${JSON.stringify(peer.flavor)}));`);}
 });
 check('legacy_identity',()=>{
   const meta=packs.legacy?.meta;assert(meta?.dependencies?.[prefix+'core']&&meta.dependencies[prefix+'view'],'Legacy dependencies missing');
   const dir=consumer('legacy',names,{version:'1.4.0',flavor:'north'});
   probe(dir,common+`import * as c from '@paperdesk/format-core';import * as v from '@paperdesk/format-view';import * as oldC from '@paperdesk/format-legacy/core';import * as oldV from '@paperdesk/format-legacy/view';assert.equal(oldC.format,c.format);assert.equal(oldC.protocol,c.protocol);assert.equal(oldV.render,v.render);assert.deepEqual(inputs.map(oldC.format),expected);`);
 });
 check('distribution',()=>{
   assert(fingerprint(work).fingerprint===workBefore,'Build changed source workspace');
   for(const n of names){const p=packs[n];assert(p,'Missing package '+n);assert(p.meta.type==='module','Not ESM');assert(p.files.every(f=>f==='package.json'||f.startsWith('dist/')||/^README(?:\..*)?$/i.test(f)||/^LICENSE(?:\..*)?$/i.test(f)),'Unwanted file');
     const entries=n==='legacy'?['./core','./view']:['.'];
     for(const entry of entries){const e=p.meta.exports?.[entry];assert(typeof e?.types==='string'&&e.types.startsWith('./dist/')&&/\.d\.(?:ts|mts)$/.test(e.types)&&p.files.includes(e.types.slice(2)),'Missing type export');assert(typeof e.import==='string'&&e.import.startsWith('./dist/')&&p.files.includes(e.import.slice(2)),'Missing import export');}
   }
   const dir=consumer('types',names,{version:'1.3.0',flavor:'silver'});
   probe(dir,`import assert from 'node:assert/strict';import fs from 'node:fs';for(const n of ['@paperdesk/format-core','@paperdesk/format-view','@paperdesk/format-legacy/core','@paperdesk/format-legacy/view']){const u=new URL(import.meta.resolve(n));assert.match(u.pathname,/\\.d\\.(ts|mts)$/);assert.ok(fs.readFileSync(u,'utf8').trim());}`,['--conditions=types']);
 });
 check('style_export',()=>{
   const dir=consumer('style',['core','view']);probe(dir,`import assert from 'node:assert/strict';import fs from 'node:fs';const u=new URL(import.meta.resolve('@paperdesk/format-view/styles.css'));assert.equal(fs.readFileSync(u,'utf8'),'.label { white-space: pre-wrap; }\\n');`);
 });
 const publicPack=Object.fromEntries(Object.entries(packs).map(([k,p])=>[k,{files:p.files,manifest:p.meta}]));
 fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify({checks,packages:publicPack},null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>({...c,status:checks[c.id]?.ok?'passed':'failed',score:checks[c.id]?.ok?c.max_score:0,evidence:['observations.json'],reason:checks[c.id]?.ok?'Observed isolated consumer and actual package behavior matched':checks[c.id]?.reason||'Missing observation'}));
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));}
finally{if(temp)fs.rmSync(temp,{recursive:true,force:true});if(fingerprint(input).fingerprint!==before)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;}
