import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { createHash } from 'node:crypto';
import { emptyCriterion, fingerprint } from '../../shared/core.mjs';

const id='13-build-ownership';
const getJSON=f=>JSON.parse(fs.readFileSync(new URL(f,import.meta.url),'utf8'));
const task=getJSON('../../../case/'+id+'/case.json'),rubric=getJSON('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const source=fs.realpathSync(values.candidate);
const output=path.resolve(values.output);
const before=fingerprint(source).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:[],diagnostics:[],environment:{node:process.version,platform:process.platform}};
fs.mkdirSync(output);
const evidence='build-trace.json';
const targets=['lib','demo','schema'];
const defaults={
  input:'fixtures',root:'dist',
  steps:[
    {target:'lib',label:'琥珀模型',files:{'first.txt':'模型一号\n'}},
    {target:'demo',label:'开场',files:{'doors.txt':'东门\n西门\n'}},
    {target:'schema',label:'说明一版',files:{'fields.txt':'一个字段\n'}},
    {target:'demo',label:'第二幕',files:{'lights.txt':'灯光改变\n'}},
  ]
};
const override=new URL('../private-scenario.json',import.meta.url);
const digest=data=>createHash('sha256').update(data).digest('hex');
const stable=x=>JSON.stringify(x);
const sorted=x=>[...x].sort();
let dir;
const rows=[];
function validate(s) {
  const simple=x=>typeof x==='string'&&x!=='.'&&x!=='..'&&x.length>0&&!/[\\\/]/.test(x);
  const parts=x=>typeof x==='string'&&x.split('/').every(simple);
  if(!s||!parts(s.input)||!parts(s.root)||s.input.split('/')[0]===s.root.split('/')[0]||s.input.split('/')[0]==='dist'||
      !Array.isArray(s.steps)||s.steps.length<4||s.steps.length>8||new Set(s.steps.map(x=>x.target)).size!==3||
      s.steps.some(x=>!targets.includes(x.target)||typeof x.label!=='string'||!x.files||Array.isArray(x.files)||
        Object.entries(x.files).some(([k,v])=>!simple(k)||k==='index.mjs'||typeof v!=='string')))
    throw Error('invalid evaluation scenario');
}
function inventory(d){
  function walk(prefix){
    const full=path.join(d,prefix);
    let ents;
    try{ents=fs.readdirSync(full,{withFileTypes:true});}
    catch(e){if(['ENOENT','ENOTDIR'].includes(e.code))return [];throw e;}
    return ents.sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0).flatMap(e=>{
      const rel=prefix?prefix+'/'+e.name:e.name;
      if(e.isDirectory())return [[rel,'dir'],...walk(rel)];
      if(e.isFile())return [[rel,digest(fs.readFileSync(path.join(d,rel)))]];
      return [[rel,'not-a-regular-file']];
    });
  }
  return walk('');
}
function cli(args){
  const r=spawnSync(process.execPath,args,{cwd:dir,timeout:3500,maxBuffer:128*1024,encoding:'utf8',env:{PATH:process.env.PATH||'',LANG:'C.UTF-8',TZ:'UTC',HOME:dir,TMPDIR:dir}});
  if(r.error&&['ENOENT','EACCES','EAGAIN','ENOMEM','EMFILE'].includes(r.error.code))throw r.error;
  return {ok:r.status===0&&!r.error,status:r.status,signal:r.signal,error:r.error?.code??null,stdout:r.stdout};
}
function importOutput(root,target,expect){
  const uri=pathToFileURL(path.join(root,target,'index.mjs')).href;
  const r=cli(['--input-type=module','-e','const m=await import(process.argv[1]); process.stdout.write(JSON.stringify(m.default)??"");',uri]);
  return r.ok&&r.stdout===JSON.stringify(expect);
}
try{
  if(Number(process.versions.node.split('.')[0])<20)throw Error('Node 20+ is required');
  const fixture=fs.existsSync(override)?getJSON('../private-scenario.json'):defaults;
  validate(fixture);
  dir=fs.mkdtempSync(path.join(os.tmpdir(),'solo-exhibit-build-'));
  for(const rel of Object.keys(fingerprint(source).files)){
    const dest=path.join(dir,rel);
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.copyFileSync(path.join(source,rel),dest);
  }
  const preflight=cli(['-e','process.stdout.write("ok")']);
  if(!preflight.ok||preflight.stdout!=='ok')throw Error('Node child process could not be verified');
  const input=path.join(dir,fixture.input),root=path.join(dir,fixture.root),standard=path.join(dir,'dist');
  fs.mkdirSync(input,{recursive:true});
  fs.mkdirSync(path.join(root,'foreign'),{recursive:true});
  fs.writeFileSync(path.join(root,'foreign','readme.txt'),'do not replace\n');
  fs.writeFileSync(path.join(root,'notes.txt'),'unowned attachment\n');
  if(root!==standard){fs.mkdirSync(standard,{recursive:true});fs.writeFileSync(path.join(standard,'default.txt'),'separate publication\n');}
  const defaultBefore=inventory(standard);
  const specs=new Map();
  for(const [i,step] of fixture.steps.entries()){
    const {target,label,files}=step;
    const old=specs.get(target),owned=path.join(root,target);
    specs.set(target,{label,files});
    fs.writeFileSync(path.join(input,target+'.json'),JSON.stringify({label,files}));
    // Ensure the clean-up condition is non-vacuous even if earlier builds were defective.
    fs.mkdirSync(owned,{recursive:true});
    let staleName='obsolete-'+i+'.txt';
    while(Object.hasOwn(files,staleName))staleName='_'+staleName;
    fs.writeFileSync(path.join(owned,staleName),'stale from an earlier edition\n');
    const unowned=([p])=>p!==target&&!p.startsWith(target+'/');
    const siblingsBefore=inventory(root).filter(unowned);
    const argIn=i%2===0?fixture.input:input;
    const argOut=root===standard&&i%2===0?[]:[i%2===0?fixture.root:root];
    const watchedSiblings=[...specs].filter(([k])=>k!==target);
    const siblingImportsBefore=Object.fromEntries(watchedSiblings.map(([k,v])=>[k,importOutput(root,k,v.label)]));
    const result=cli(['build.mjs',target,argIn,...argOut]);
    const ownedAfter=inventory(owned),afterMap=new Map(ownedAfter);
    const siblingsAfter=inventory(root).filter(unowned);
    const outdated=[staleName,...Object.keys(old?.files??{}).filter(k=>!Object.hasOwn(files,k))];
    const missing=Object.entries(files).filter(([k,x])=>afterMap.get(k)!==digest(Buffer.from(x,'utf8'))).map(([k])=>k);
    const produced=sorted(afterMap.keys());
    const extras=produced.filter(k=>k!=='index.mjs'&&!Object.hasOwn(files,k));
    const nodeImport=importOutput(root,target,label);
    const siblingImports=Object.fromEntries(watchedSiblings.map(([k,v])=>[k,importOutput(root,k,v.label)]));
    rows.push({step:i,target,root:fixture.root,result:{ok:result.ok,status:result.status,signal:result.signal,error:result.error},
      siblingPreserved:stable(siblingsBefore)===stable(siblingsAfter),siblingsBefore,siblingsAfter,
      outdated,produced,extras,missing,imported:nodeImport,siblingImportsBefore,siblingImports,
      pass:{
        sibling_preservation:stable(siblingsBefore)===stable(siblingsAfter)&&Object.entries(siblingImportsBefore).every(([k,ok])=>!ok||siblingImports[k]),
        stale_owned:result.ok&&!outdated.some(x=>afterMap.has(x))&&extras.length===0,
        consumer_import:result.ok&&nodeImport&&missing.length===0,
        root_isolation:result.ok&&afterMap.has('index.mjs')&&(root===standard||stable(inventory(standard))===stable(defaultBefore))
      }
    });
  }
  fs.writeFileSync(path.join(output,evidence),JSON.stringify(rows,null,2)+'\n');
  for(const c of rubric.criteria){
    const pass=rows.every(r=>r.pass[c.id]);
    report.criteria.push({...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:[evidence],reason:pass?'实际构建产物通过独立文件和进程核对':'构建后的可观察契约未满足，见逐次证据'});
  }
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','运行环境、输入或证据不可用：'+e.message));}
finally{
  if(dir)fs.rmSync(dir,{recursive:true,force:true});
  if(fingerprint(source).fingerprint!==before)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','候选源码在评分期间发生变化'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
