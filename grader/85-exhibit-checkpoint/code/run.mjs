import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {parseArgs,isDeepStrictEqual as eq} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const id='85-exhibit-checkpoint',rubric=JSON.parse(fs.readFileSync(new URL('../rubric.json',import.meta.url)));
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate), output=path.resolve(values.output),before=fingerprint(candidate).fingerprint;fs.mkdirSync(output);
const report={schema_version:'1.0',case_id:id,task_version:'1.0.0',grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:[],environment:{node:process.version,platform:process.platform}};
const obs={},stage={id:'gallery-east',width:7,height:4},base={preferences:{color:'jade',zoom:2},history:[{stage:'previous',finished:true}],flags:{quiet:true}};
const state={version:1,stageId:stage.id,status:'active',step:4,workers:[{id:'elm',active:true,position:{x:0,y:3},tool:'brush'},{id:'ash',active:false,position:null},{id:'bay',active:true,position:{x:6,y:0},tool:'tape'}],completed:[{id:'mark',workerId:'ash',details:{length:4}},{id:'mount',workerId:'elm'}],labels:['待确认','ready']};
const save=s=>({op:'save',stage,state:s}),load=(d=stage)=>({op:'load',stage:d}),invalid={ok:false,error:'invalid'};
function call(p,req){const c=spawnSync(process.execPath,[path.join(candidate,'checkpoint.mjs'),p],{input:JSON.stringify(req),encoding:'utf8',timeout:2000,maxBuffer:100000,cwd:candidate,env:{PATH:process.env.PATH??''}});try{if(c.status===0)return JSON.parse(c.stdout)}catch{}}
function read(p){try{return JSON.parse(fs.readFileSync(p))}catch{return {}}}
function bytes(p){try{return fs.readFileSync(p,'utf8')}catch{return null}}
function check(g,name,got,want){(obs[g]??=[]).push({name,pass:eq(got,want),got,want})}
function err(g,p,req,seed){fs.writeFileSync(p,JSON.stringify({...base,checkpoint:seed},null,3));const b=bytes(p);check(g,'reject',call(p,req),invalid);check(g,'no write',bytes(p),b)}
function edit(fn){const s=structuredClone(state);fn(s);return s}
try{
 const pre=spawnSync(process.execPath,['-e','process.stdout.write("ready")'],{encoding:'utf8',timeout:3000});if(pre.status!==0||pre.stdout!=='ready')throw Error('Node unavailable');
 for(const {id:g} of rubric.criteria){
 const p=path.join(output,g+'.json');fs.writeFileSync(p,JSON.stringify(base,null,2));
 if(g==='progress_roundtrip'){
 check(g,'empty',call(p,load()),{ok:true,state:null});check(g,'save',call(p,save(state)),{ok:true});check(g,'fresh process',call(p,load()),{ok:true,state});check(g,'saved',read(p).checkpoint,state);
 }else if(g==='replacement'){
 call(p,save(state));const next=edit(s=>{s.step=9;s.workers.splice(1,1,{id:'fir',active:true,position:{x:1,y:2}});s.completed=[{id:'scan',workerId:'fir'}];s.workers[0].position={x:4,y:1};s.labels=[];});check(g,'second save',call(p,save(next)),{ok:true});check(g,'replacement',call(p,load()),{ok:true,state:next});
 }else if(g==='preserve_other'){
 call(p,save(state));const {checkpoint,...rest}=read(p);check(g,'other values',rest,base);
 // A fresh valid, formatted store tests load independently of the candidate's save serialization.
 fs.writeFileSync(p,JSON.stringify({...base,checkpoint:state},null,2)+'\n');
 const past=new Date('2020-01-01T00:00:00Z');fs.utimesSync(p,past,past);
 const stamp=()=>{try{const st=fs.statSync(p);return {mtimeMs:st.mtimeMs,ino:st.ino}}catch{return null}};
 const b=bytes(p),metadata=stamp();
 check(g,'formatted load',call(p,load()),{ok:true,state});check(g,'read only bytes',bytes(p),b);check(g,'read only metadata',stamp(),metadata);
 }else if(g==='identity_geometry'){
 for(const fn of [s=>s.workers[2].position=s.workers[0].position,s=>s.workers[2].id=s.workers[0].id,s=>s.workers[2].position.x=stage.width,s=>s.workers[1].position={x:1,y:1},s=>s.completed[1].id=s.completed[0].id,s=>s.completed[0].workerId='unknown'])err(g,p,save(edit(fn)),state);
 err(g,p,load(),edit(s=>s.workers[2].position=s.workers[0].position));
 }else if(g==='invalid_boundary'){
 for(const fn of [s=>s.version=2,s=>s.stageId='different',s=>s.status='finished',s=>s.step=-1,s=>s.workers={},s=>s.completed=null,s=>s.workers[0].active='true']){const bad=edit(fn);err(g,p,save(bad),state);err(g,p,load(),bad)}
 err(g,p,load({...stage,id:'west'}),state);err(g,p,{op:'other',stage},state);err(g,p,save({...state,step:'4'}),state);err(g,p,load({...stage,width:0}),state);
 }}
 fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify(obs,null,2));
 report.criteria=rubric.criteria.map(c=>{const rows=obs[c.id]??[],n=rows.filter(r=>r.pass).length,pass=rows.length>0&&n===rows.length;return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:['observations.json'],reason:n+'/'+rows.length+' observations passed'}});
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message))}
finally{if(fingerprint(candidate).fingerprint!==before)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed'));fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2));process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0}
