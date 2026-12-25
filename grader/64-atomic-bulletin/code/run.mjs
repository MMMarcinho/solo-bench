import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {parseArgs} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
import {DatabaseSync} from 'node:sqlite';
const id='64-atomic-bulletin';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const rubric=read('../rubric.json'),task=read('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate), output=path.resolve(values.output), before=fingerprint(candidate).fingerprint;
fs.mkdirSync(output);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:[],environment:{node:process.version,platform:process.platform}};
const observations=[];
const canonical=o=>Array.isArray(o)?o.map(canonical):o&&typeof o==='object'?Object.fromEntries(Object.keys(o).sort().map(k=>[k,canonical(o[k])])):o;
const eq=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const normalize=o=>o&&typeof o==='object'&&Array.isArray(o.zones)?{key:o.key,message:o.message,revision:o.revision,zones:[...o.zones].sort()}:o;
const schema=fs.readFileSync(new URL('../../../case/'+id+'/starter/schema.sql',import.meta.url),'utf8');
function invoke(db,op,arg){
 const r=spawnSync(process.execPath,[path.join(candidate,'bulletin.mjs'),op,db,typeof arg==='string'?arg:JSON.stringify(arg)],{cwd:candidate,encoding:'utf8',timeout:2500,maxBuffer:65536});
 if(r.error&&!['ETIMEDOUT','ENOBUFS'].includes(r.error.code))throw r.error;
 let parsed;try{parsed=JSON.parse(r.stdout)}catch{}
 return {status:r.status,parsed:normalize(parsed),stdout:r.stdout?.slice(0,500),stderr:r.stderr?.slice(0,500)};
}
function dbRead(file){
 const db=new DatabaseSync(file,{readOnly:true});
 try{return {rows:db.prepare('SELECT * FROM bulletins ORDER BY id').all(),links:db.prepare('SELECT * FROM bulletin_zones ORDER BY bulletin_id,zone').all(),triggers:db.prepare("SELECT name,sql FROM sqlite_master WHERE type='trigger' ORDER BY name").all()};}
 finally{db.close()}
}
function pick(s,key){const row=s.rows.find(r=>r.key===key);return row?{id:row.id,key,message:row.message,revision:row.revision,zones:s.links.filter(x=>x.bulletin_id===row.id).map(x=>x.zone)}:null}
const good=(r,expected)=>r.status===0&&eq(r.parsed,normalize(expected));
const fail=r=>Number.isInteger(r.status)&&r.status!==0&&!r.stdout.trim()&&!!r.stderr.trim();
function visible(x){if(!x)return x;const {id,...v}=x;return v}
try{
 const fixture=new URL('../private-scenario.json',import.meta.url), seed=fs.existsSync(fixture)?read('../private-scenario.json').seed:3721;
 if(!Number.isSafeInteger(seed)||seed<1||seed>100000)throw Error('invalid fixture seed');
 const probe=spawnSync(process.execPath,['-e','new (require("node:sqlite").DatabaseSync)(":memory:")'],{encoding:'utf8'});
 if(probe.status!==0)throw Error('SQLite subprocess unavailable');
 const key='card-'+seed, other='other-'+seed, fresh='fresh-'+seed, oldZones=['archive-'+seed,'entry-'+seed,...(seed%2===0?['庭院-'+seed]:[])], newZones=['hall-'+seed,'yard-'+seed,...(seed%3===0?['南门-'+seed]:[])], bad='reserved-'+seed;
 const old={key,message:'Previous '+seed,revision:3+seed%7,zones:[...oldZones].sort()};
 const otherExpected={key:other,message:'Untouched '+seed,revision:8,zones:['quiet-'+seed]};
 const safeInput={key,message:'Updated '+seed,zones:[...newZones,newZones[0]]};
 const failedInput={key,message:'Rejected '+seed,zones:[...newZones.slice(0,seed%2===0?2:1),bad,...newZones.slice(seed%2===0?2:1),newZones[0]]};
 const cases={};
 function fixtureDb(name, fault){
  const file=path.join(output,name+'.sqlite'), db=new DatabaseSync(file);
  db.exec(schema);
  db.prepare('INSERT INTO bulletins(id,key,message,revision) VALUES(?,?,?,?)').run(7,key,old.message,old.revision);
  db.prepare('INSERT INTO bulletins(id,key,message,revision) VALUES(?,?,?,?)').run(11,other,otherExpected.message,otherExpected.revision);
  for(const z of oldZones)db.prepare('INSERT INTO bulletin_zones VALUES(?,?)').run(7,z);
  db.prepare('INSERT INTO bulletin_zones VALUES(?,?)').run(11,otherExpected.zones[0]);
  if(fault){
   db.exec("CREATE TRIGGER reject_zone BEFORE INSERT ON bulletin_zones WHEN NEW.zone='"+bad+"' BEGIN SELECT RAISE(ABORT, 'zone unavailable'); END");
   db.exec('SAVEPOINT fixture_check');
   let triggered=false;try{db.prepare('INSERT INTO bulletin_zones VALUES(?,?)').run(7,bad);}catch(e){triggered=e.message.includes('zone unavailable')}
   db.exec('ROLLBACK TO fixture_check; RELEASE fixture_check');
   if(!triggered)throw Error('fixture fault not armed');
  }
  db.close();return file;
 }
 const unrelatedChecks=[],readOnlyChecks=[];
 function snap(file,label){
  let state;try{state=dbRead(file)}catch(e){state={rows:[],links:[],triggers:[],readError:e.message}}
  unrelatedChecks.push(!state.readError&&eq(pick(state,other),{id:11,...otherExpected})&&state.links.every(l=>state.rows.some(r=>r.id===l.bulletin_id)));
  observations.push({label,state});return state;
 }
 function run(file,op,arg,label){
  const readBefore=op==='get'?snap(file,label+'-before'):null;
  const result=invoke(file,op,arg);observations.push({label,result});
  if(readBefore){const readAfter=snap(file,label+'-after');readOnlyChecks.push(!readBefore.readError&&!readAfter.readError&&eq(readBefore,readAfter));}
  return result;
 }
 const success=fixtureDb('success',false);
 const successExpected={key,message:safeInput.message,revision:old.revision+1,zones:[...newZones].sort()};
 const sr=run(success,'put',safeInput,'success-put'),ss=snap(success,'success-state');
 const sg=run(success,'get',key,'success-get');
 const clear={key,message:'Clear '+seed,zones:[]},clearExpected={...clear,revision:old.revision+2};
 const cr=run(success,'put',clear,'clear-put'),cs=snap(success,'clear-state');
 const created={key:fresh,message:'Fresh '+seed,zones:[newZones[1]]},createdExpected={...created,revision:1};
 const nr=run(success,'put',created,'new-put'),ns=snap(success,'new-state');
 cases.success=good(sr,successExpected)&&good(sg,successExpected)&&eq(pick(ss,key),{id:7,...successExpected})&&good(cr,clearExpected)&&eq(pick(cs,key),{id:7,...clearExpected})&&good(nr,createdExpected)&&eq(visible(pick(ns,fresh)),createdExpected);
 const update=fixtureDb('update',true), initial=snap(update,'update-before');
 const ur=run(update,'put',failedInput,'update-fault'),us=snap(update,'update-after');
 const ug=run(update,'get',key,'update-get');
 cases.update_failure=fail(ur)&&eq(us,initial)&&good(ug,old);
 const create=fixtureDb('create',true),ci=snap(create,'create-before');
 const failCreate={...failedInput,key:fresh};
 const fr=run(create,'put',failCreate,'create-fault'),fa=snap(create,'create-after'),fg=run(create,'get',fresh,'create-get');
 cases.create_failure=fail(fr)&&eq(ci,fa)&&good(fg,null);
 const control=new DatabaseSync(update);control.exec('DROP TRIGGER IF EXISTS reject_zone');control.close();
 const retryExpected={key,message:failedInput.message,revision:old.revision+1,zones:[bad,...newZones].sort()};
 const rr=run(update,'put',failedInput,'retry'),rs=snap(update,'retry-state'),rg=run(update,'get',key,'retry-get');
 cases.retry=good(rr,retryExpected)&&eq(pick(rs,key),{id:7,...retryExpected})&&good(rg,retryExpected);
 cases.unrelated=unrelatedChecks.every(Boolean);
 cases.read_only=readOnlyChecks.length>=4&&readOnlyChecks.every(Boolean);
 fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify({cases,observations},null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>({...c,status:cases[c.id]?'passed':'failed',score:cases[c.id]?c.max_score:0,evidence:['observations.json'],reason:cases[c.id]?'CLI and independent durable state agree':'Observed CLI receipt or durable state violates contract'}));
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));}
finally{
 if(before!==fingerprint(candidate).fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during grading'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
