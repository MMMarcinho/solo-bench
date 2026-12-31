import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {parseArgs,isDeepStrictEqual as eq} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const rubric=JSON.parse(fs.readFileSync(new URL('../rubric.json',import.meta.url)));
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate),output=path.resolve(values.output),before=fingerprint(candidate).fingerprint;
fs.mkdirSync(output);
const report={schema_version:'1.0',case_id:rubric.case_id,task_version:'1.0.0',grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:[],environment:{node:process.version,platform:process.platform}};
const obs={}, catalog=[{id:'clay',credit:2},{id:'glaze',credit:5},{id:'kiln',credit:3},{id:'finish',credit:8}];
const extra={preferences:{size:0,labels:['简洁',false]},equipment:{tools:['sponge'],parts:{a:1}},history:{saved:['old']}};
const state=(completed,phase,current,version=2)=>({version,completed,phase,current,...structuredClone(extra)});
const result=(s,unlocked,credit,view=null)=>({ok:true,state:s,unlocked,credit,view});
const invalid={ok:false,error:'invalid'};
function bytes(p){try{return fs.readFileSync(p,'utf8')}catch{return null}}
function create(p,s){fs.writeFileSync(p,JSON.stringify(s,null,2)+'\n')}
function check(g,name,got,want){(obs[g]??=[]).push({name,pass:eq(got,want),got,want})}
function invoke(p,op,stage,cat=catalog){const r=spawnSync(process.execPath,[path.join(candidate,'course.mjs'),p],{input:JSON.stringify({op,catalog:cat,stage}),encoding:'utf8',cwd:candidate,timeout:1500,maxBuffer:128000,env:{PATH:process.env.PATH??''}});if(r.error&&['ENOENT','EACCES'].includes(r.error.code))throw Error('Runtime unavailable');if(r.status===0)try{return JSON.parse(r.stdout)}catch{}return null}
function onDisk(p){try{return JSON.parse(bytes(p))}catch{return null}}
function observe(g,p,op,expected,stage,cat=catalog,readOnly=false){
 const b=bytes(p);
 if(readOnly&&expected.ok)fs.utimesSync(p,new Date('2021-01-01T00:00:00Z'),new Date('2021-01-01T00:00:00Z'));
 const stamp=()=>{try{const v=fs.statSync(p);return {mtime:v.mtimeMs,inode:v.ino}}catch{return null}};const prior=stamp(),actual=invoke(p,op,stage,cat);
 const progress=s=>s&&({version:s.version,completed:s.completed,phase:s.phase,current:s.current});
 if(g==='migration'||g==='transitions'){
  check(g,op+' progress result',actual&&{ok:actual.ok,state:progress(actual.state)}, {ok:true,state:progress(expected.state)});
  check(g,op+' progress stored',progress(onDisk(p)),progress(expected.state));
  if(g==='migration')check(g,op+' unlocked',actual?.unlocked,expected.unlocked);
 }else check(g,op+' result',actual,expected);
 if(readOnly||!expected.ok)check(g,op+' bytes',bytes(p),b);
 if(readOnly&&expected.ok)check(g,op+' read-only metadata',stamp(),prior);
 else if(expected.ok&&!readOnly&&g!=='migration'&&g!=='transitions')check(g,op+' persisted',onDisk(p),expected.state);
}
try{
 const pre=spawnSync(process.execPath,['-e','process.stdout.write("ready")'],{encoding:'utf8',timeout:3000});if(pre.status!==0||pre.stdout!=='ready')throw Error('Node unavailable');
 for(const {id:g} of rubric.criteria){
  const p=path.join(output,g+'.json');
  if(g==='migration'){
   create(p,state(['clay','glaze'],'done',null,1));
   const next=state(['clay','glaze'],'practice','kiln');
   observe(g,p,'resume',result(next,['clay','glaze','kiln'],7));
   observe(g,p,'resume',result(next,['clay','glaze','kiln'],7),undefined,catalog,true);
   create(p,state(['clay'],'interlude','glaze',1));
   observe(g,p,'resume',result(state(['clay'],'interlude','glaze'),['clay','glaze'],2));
   const terminal=state(['clay','glaze','kiln','finish'],'done',null,1);
   create(p,terminal);observe(g,p,'resume',result({...terminal,version:2},['clay','glaze','kiln','finish'],18));
   const recent=state(['clay'],'done',null);create(p,recent);
   observe(g,p,'resume',result(state(['clay'],'practice','glaze'),['clay','glaze'],2));
  } else if(g==='durable_data'){
   const initial=state(['clay'],'done',null,1);create(p,initial);
   const resumed=invoke(p,'resume');const after=onDisk(p);check(g,'resume returned extras',resumed?.state&&{preferences:resumed.state.preferences,equipment:resumed.state.equipment,history:resumed.state.history},extra);
   check(g,'retains prefs',after?.preferences,extra.preferences);check(g,'retains equipment',after?.equipment,extra.equipment);check(g,'retains unknown',after?.history,extra.history);
   create(p,state(['clay'],'practice','glaze'));const advanced=invoke(p,'complete','glaze');check(g,'complete returned extras',advanced?.state&&{preferences:advanced.state.preferences,equipment:advanced.state.equipment,history:advanced.state.history},extra);
   const complete=onDisk(p);check(g,'complete prefs',complete?.preferences,extra.preferences);check(g,'complete equipment',complete?.equipment,extra.equipment);check(g,'complete unknown',complete?.history,extra.history);
  } else if(g==='transitions'){
   create(p,state(['clay'],'practice','glaze'));
   observe(g,p,'complete',result(state(['clay','glaze'],'interlude','kiln'),['clay','glaze','kiln'],7),'glaze');
   observe(g,p,'continue',result(state(['clay','glaze'],'practice','kiln'),['clay','glaze','kiln'],7));
   observe(g,p,'complete',result(state(['clay','glaze','kiln'],'interlude','finish'),['clay','glaze','kiln','finish'],10),'kiln');
   observe(g,p,'continue',result(state(['clay','glaze','kiln'],'practice','finish'),['clay','glaze','kiln','finish'],10));
   observe(g,p,'complete',result(state(['clay','glaze','kiln','finish'],'done',null),['clay','glaze','kiln','finish'],18),'finish');
  } else if(g==='replay_credit'){
   const initial=state(['clay','glaze'],'practice','kiln');create(p,initial);
   observe(g,p,'replay',result(initial,['clay','glaze','kiln'],7,'clay'),'clay',catalog,true);
   observe(g,p,'replay',result(initial,['clay','glaze','kiln'],7,'glaze'),'glaze',catalog,true);
   observe(g,p,'resume',result(initial,['clay','glaze','kiln'],7),undefined,catalog,true);
   create(p,state(['clay','glaze'],'practice','kiln'));
   const advanced=invoke(p,'complete','kiln');check(g,'complete credits',advanced?.credit,10);check(g,'complete unlocked',advanced?.unlocked,['clay','glaze','kiln','finish']);
   const end=state(['clay','glaze','kiln','finish'],'done',null);create(p,end);
   observe(g,p,'replay',result(end,['clay','glaze','kiln','finish'],18,'finish'),'finish',catalog,true);
  } else if(g==='invalid_boundary'){
   const fresh=state(['clay'],'practice','glaze');
   for(const [s,op,stage,cat] of [
    [fresh,'complete','clay',catalog],[fresh,'complete','kiln',catalog],[fresh,'replay','glaze',catalog],[fresh,'continue',undefined,catalog],
    [state(['clay'],'interlude','glaze'),'complete','glaze',catalog],
    [state(['clay'],'done',null),'complete','glaze',catalog],
    [state(['clay'],'practice','glaze',1),'complete','glaze',catalog],
    [{...fresh,completed:['glaze']},'resume',undefined,catalog],
    [{...fresh,version:3},'resume',undefined,catalog],
    [{...fresh,current:'kiln'},'resume',undefined,catalog],
    [fresh,'resume',undefined,[...catalog,catalog[0]]],
    [{...fresh,preferences:[]},'resume',undefined,catalog],
    [fresh,'resume',undefined,[{id:'clay',credit:-1},...catalog.slice(1)]],
    [fresh,'resume',undefined,[{id:'clay',credit:1.5},...catalog.slice(1)]],
    [{...fresh,phase:'interlude',completed:[],current:'clay'},'resume',undefined,catalog],
    [{...fresh,phase:'unknown'},'resume',undefined,catalog],
    [fresh,'unknown',undefined,catalog]
   ]){create(p,s);observe(g,p,op,invalid,stage,cat,true)}
  }
 }
 fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify(obs,null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>{const rows=obs[c.id]??[],n=rows.filter(r=>r.pass).length;const pass=rows.length>0&&n===rows.length;return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:['observations.json'],reason:n+'/'+rows.length+' independent CLI assertions'}})
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked',e.message))}
finally{if(fingerprint(candidate).fingerprint!==before)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed'));fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2));process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0}
