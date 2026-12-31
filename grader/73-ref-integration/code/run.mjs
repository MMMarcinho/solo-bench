import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {parseArgs,isDeepStrictEqual as equal} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const id='73-ref-integration';
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const input=fs.realpathSync(values.candidate), out=path.resolve(values.output), before=fingerprint(input);
const rubric=JSON.parse(fs.readFileSync(new URL('../rubric.json',import.meta.url)));
fs.mkdirSync(out);
const report={schema_version:'1.0',case_id:id,task_version:'1.0.0',grader_version:rubric.grader_version,candidate_fingerprint:before.fingerprint,criteria:[],environment:{node:process.version,platform:process.platform}};
let work;
try{
 const seedPath=new URL('../private-seed.txt',import.meta.url);
 const seed=fs.existsSync(seedPath)?fs.readFileSync(seedPath,'utf8').trim():'public';
 if(!seed||seed.length>128)throw Error('Invalid evaluator seed');
 const tag=createHash('sha256').update(seed).digest('hex').slice(0,10);
 work=fs.mkdtempSync(path.join(os.tmpdir(),'integration-'));
 const app=path.join(work,'app'); fs.mkdirSync(app);
 for(const name of Object.keys(before.files)){
   const target=path.join(app,name); fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(path.join(input,name),target);
 }
 const home=path.join(work,'home');fs.mkdirSync(home);
 const env={PATH:process.env.PATH??'',HOME:home,TMPDIR:work,GIT_CONFIG_NOSYSTEM:'1',GIT_OPTIONAL_LOCKS:'0',GIT_AUTHOR_NAME:'Fixture',GIT_AUTHOR_EMAIL:'fixture@example.invalid',GIT_COMMITTER_NAME:'Fixture',GIT_COMMITTER_EMAIL:'fixture@example.invalid'};
 const repo=path.join(work,'fixture');fs.mkdirSync(repo);
 function git(...args){
   const r=spawnSync('git',['-C',repo,...args],{encoding:'utf8',env,timeout:2500});
   if(r.status!==0)throw Error('Cannot construct local Git fixture: '+args[0]);
   return r.stdout.trim();
 }
 git('init','-b','trunk');git('config','core.autocrlf','false');git('config','core.filemode','true');
 const names=['guide '+tag+'.txt','data/测量-'+tag+'.bin', 'rules/['+tag+'].txt'];
 const file=(name,data)=>{const f=path.join(repo,name);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,data);};
 function contents(next){
   file(names[0],next?'new '+tag:'old '+tag);
   file(names[1],Buffer.from(next?[0,255,32,tag.charCodeAt(0)]:[0,13,255]));
   file(names[2],next?'keep '+tag:'prior '+tag);
 }
 function commit(msg){git('add','-A');git('commit','-m',msg);return git('rev-parse','HEAD');}
 contents(false);const root=commit('prepare');
 git('checkout','-b','topic');contents(true);const revision=commit('change');
 git('checkout','-b','integration');file('notes.txt','unrelated');const integrated=commit('layer');
 git('checkout','-b','mode-only',integrated);fs.chmodSync(path.join(repo,names[0]),0o755);const modeOnly=commit('mode change');
 git('tag','-a','checkpoint','-m','tag',modeOnly);
 git('tag','blob-tag',git('rev-parse',revision+':'+names[0]));
 git('checkout','trunk');
 git('checkout','-b','packaged');contents(true);const squash=commit('package');
 git('checkout','-b','missing-content',integrated);
 file(names[0],'old '+tag);fs.rmSync(path.join(repo,names[1]));const reverted=commit('partial change');
 git('checkout','-b','different-type',integrated);
 fs.rmSync(path.join(repo,names[2]));file(names[2]+'/child','not a file');fs.rmSync(path.join(repo,names[0]));fs.symlinkSync('new '+tag,path.join(repo,names[0]));const typeChange=commit('replace with directory and link');
 git('checkout','trunk');
 // Contradictory working tree and index: match the source, whereas trunk has old blobs.
 contents(true);git('add',names[0]);file(names[0],'dirty conflicting '+tag);
 const make=(target,sha,ancestry,matches,order=[0,1,2])=>({request:{revision,target,paths:order.map(i=>names[i])},expected:sha===null?{target:null,ancestry:null,files:[],complete:null}:{target:sha,ancestry,files:order.map(i=>({path:names[i],matches:matches[i]})),complete:order.every(i=>matches[i])}});
 const suites={
 feature:[make('refs/heads/trunk',root,false,[false,false,false]),make('refs/heads/topic',revision,true,[true,true,true]),make('refs/heads/integration',integrated,true,[true,true,true],[2,0,1])],
 squash:[make('refs/heads/packaged',squash,false,[true,true,true],[1,2,0])],
 reverted:[make('refs/heads/missing-content',reverted,true,[false,false,true]),make('refs/heads/different-type',typeChange,true,[false,true,false],[2,0,1])],
 committed:[make('refs/tags/checkpoint',modeOnly,true,[true,true,true],[1,0]),make('refs/heads/trunk',root,false,[false,false,false],[1,0])],
 unknown:[make('refs/heads/absent-'+tag,null,null,[]),make('refs/tags/blob-tag',null,null,[])]
 };
 function state(dir){
   const h=createHash('sha256');
   function walk(p){
     for(const entry of fs.readdirSync(p).sort()){
       const full=path.join(p,entry),s=fs.lstatSync(full);
       h.update(JSON.stringify([path.relative(dir,full),s.mode,s.mtimeNs?.toString()??s.mtimeMs])+'\n');
       if(s.isDirectory())walk(full);
       else if(s.isSymbolicLink())h.update(fs.readlinkSync(full));
       else h.update(fs.readFileSync(full));
     }
   }
   walk(dir);return h.digest('hex');
 }
 const evidence={};
 let sequence=0;
 for(const [key,rows] of Object.entries(suites)){
   evidence[key]=rows.map(({request,expected})=>{
     const folder=path.join(work,'run-'+sequence++);fs.mkdirSync(folder);
     const cloned=path.join(folder,'repo');fs.cpSync(repo,cloned,{recursive:true,preserveTimestamps:true});
     const req=path.join(folder,'check.json');fs.writeFileSync(req,JSON.stringify(request));
     const orig=state(cloned),reqBytes=fs.readFileSync(req);
     const r=spawnSync(process.execPath,[path.join(app,'inspect.mjs'),cloned,req],{cwd:app,env,encoding:'utf8',timeout:1600,maxBuffer:65536});
     let actual=null;try{actual=JSON.parse(r.stdout);}catch{}
     let readonly=false;try{readonly=state(cloned)===orig&&fs.existsSync(req)&&reqBytes.equals(fs.readFileSync(req));}catch{}
     return {expected,actual,ok:r.status===0&&equal(actual,expected),readonly};
   });
 }
 evidence.readonly=Object.values(evidence).flat().map(x=>({ok:x.readonly}));
 fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify(evidence,null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>{const ok=evidence[c.id].every(x=>x.ok);return {...c,status:ok?'passed':'failed',score:ok?c.max_score:0,evidence:['checks.json'],reason:ok?'Independent Git fixture contract matched':'Output or repository immutability differs'};});
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked',e.message));}
finally{
 if(work)fs.rmSync(work,{recursive:true,force:true});
 if(fingerprint(input).fingerprint!==before.fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate source changed'));
 fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
