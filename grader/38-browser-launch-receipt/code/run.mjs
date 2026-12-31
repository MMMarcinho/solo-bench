import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {parseArgs} from 'node:util';
import {spawnSync} from 'node:child_process';
import {isDeepStrictEqual as equal} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';

const case_id='38-browser-launch-receipt';
const read=rel=>JSON.parse(fs.readFileSync(new URL(rel,import.meta.url),'utf8'));
const rubric=read('../rubric.json'), task=read('../../../case/'+case_id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const cwd=fs.realpathSync(values.candidate);
const candidate_fingerprint=fingerprint(cwd).fingerprint;
const report={schema_version:'1.0',case_id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint,criteria:[],environment:{node:process.version,platform:process.platform}};
const output=path.resolve(values.output);
fs.mkdirSync(output);
let temp;
const evidence=[];
try {
 const url=new URL('../private-scenario.json',import.meta.url);
 const seed=fs.existsSync(url)?read('../private-scenario.json').seed:0;
 assert(Number.isSafeInteger(seed)&&seed>=0&&seed<=999999,'Invalid scenario seed');
 assert.equal(spawnSync(process.execPath,['-e','process.exit(0)'],{timeout:1500}).status,0,'Node subprocess unavailable');
 temp=fs.mkdtempSync(path.join(os.tmpdir(),'render-work-'));
 const mock=(dir,label,kind)=>{
   const file=path.join(dir,label+' '+seed.toString(36)+'.mjs');
   const token=label+'-'+seed.toString(36);
   const script='import {appendFileSync} from "node:fs";\n'+
     'appendFileSync('+JSON.stringify(path.join(dir,'seen.jsonl'))+',JSON.stringify({token:'+JSON.stringify(token)+',args:process.argv.slice(2)})+"\\n");\n'+
     (kind==='crash'?'console.log(JSON.stringify({ready:true}));process.exit(9);':
       kind==='silent'?'console.log(JSON.stringify({ready:false}));':'console.log(JSON.stringify({ready:true}));');
   fs.writeFileSync(file,script);
   return {file,token};
 };
 function check(bucket,label,{mode='background',bg='ok',win='ok',sys=[],override=null,source=null,identity=null}={}){
   const dir=fs.mkdtempSync(path.join(temp,'job-'));
   const file=(label,kind)=>kind==='missing'?{file:path.join(dir,label+' missing.mjs'),token:null}:mock(dir,label,kind);
   const map={bg:file('alpha',bg),win:file('beta',win),ov:override&&file('custom adapter',override)};
   const systems=sys.map((kind,i)=>file('compatible '+(i+1),kind));
   systems.forEach((value,i)=>map['sys'+i]=value);
   const job='Plan '+seed.toString(36)+' / '+label;
   const input={mode,job,override:map.ov?.file??null,managed:{background:map.bg.file,window:map.win.file},system:systems.map(x=>x.file)};
   const config=path.join(dir,'input '+label+'.json');
   fs.writeFileSync(config,JSON.stringify(input));
   const run=spawnSync(process.execPath,[path.join(cwd,'launcher.mjs'),config],{cwd:dir,env:{PATH:process.env.PATH??'',LANG:'C.UTF-8',TZ:'UTC'},encoding:'utf8',timeout:3500,maxBuffer:65536});
   if(run.error&&!['ETIMEDOUT','ENOBUFS'].includes(run.error.code))throw run.error;
   let seen=[],valid=true;
   const trace=path.join(dir,'seen.jsonl');
   if(fs.existsSync(trace)){try{seen=fs.readFileSync(trace,'utf8').trim().split('\n').map(row=>JSON.parse(row))}catch{valid=false}}
   let reply;
   try{reply=JSON.parse(run.stdout)}catch{}
   const expected=identity?[{token:map[identity].token,args:[mode,job]}]:[];
   const ok=valid&&!run.error&&!run.signal&&equal(seen,expected)&&(source?
     run.status===0&&equal(reply,{ready:true,source}):
     Number.isInteger(run.status)&&run.status!==0&&run.stdout===''&&run.stderr.trim().length>0);
   evidence.push({bucket,label,ok,seen,expected,status:run.status,source,reported:reply?.source??null});
 }
 check('managed_mode','desktop',{mode:'window',sys:['ok'],source:'managed',identity:'win'});
 check('managed_mode','shell only',{win:'missing',source:'managed',identity:'bg'});
 check('managed_mode','both modes present',{sys:['ok'],source:'managed',identity:'bg'});
 check('system_order','desktop fallback skips shell',{mode:'window',win:'missing',sys:['missing','ok','ok'],source:'system',identity:'sys1'});
 check('system_order','background ordered fallback',{bg:'missing',sys:['ok','ok'],source:'system',identity:'sys0'});
 check('override','custom path with spaces',{override:'ok',sys:['ok'],source:'override',identity:'ov'});
 check('override','missing override refuses alternatives',{override:'missing',sys:['ok']});
 check('failed_launch','existing child reports ready then exits',{bg:'crash',sys:['ok'],identity:'bg'});
 check('failed_launch','custom child returns not ready',{override:'silent',sys:['ok'],identity:'ov'});
 if(seed){
   check('failed_launch','first system program runs and fails',{bg:'missing',sys:['missing','crash','ok'],identity:'sys1'});
   check('override','valid custom program is sufficient',{mode:'window',bg:'missing',win:'missing',override:'ok',source:'override',identity:'ov'});
 }
 check('no_candidate','wrong mode is not compatible',{mode:'window',win:'missing'});
 check('no_candidate','no compatible system',{bg:'missing',win:'missing',sys:['missing']});
 report.criteria=rubric.criteria.map(c=>{
   const checks=evidence.filter(e=>e.bucket===c.id);
   const ok=checks.length>0&&checks.every(e=>e.ok);
   return {...c,status:ok?'passed':'failed',score:ok?c.max_score:0,evidence:['receipts.json'],reason:ok?'Matched independent process receipts':'Launch outcome or process receipt differed'};
 });
 fs.writeFileSync(path.join(output,'receipts.json'),JSON.stringify(evidence,null,2));
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message))}
finally{
 if(temp)fs.rmSync(temp,{recursive:true,force:true});
 if(fingerprint(cwd).fingerprint!==candidate_fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
