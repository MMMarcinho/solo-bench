import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {parseArgs,isDeepStrictEqual as eq} from 'node:util';
import {DatabaseSync} from 'node:sqlite';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const id='80-calibration-cooldown';
const rubric=JSON.parse(fs.readFileSync(new URL('../rubric.json',import.meta.url),'utf8'));
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const root=fs.realpathSync(values.candidate),output=path.resolve(values.output),initial=fingerprint(root);
fs.mkdirSync(output,{recursive:true});
const result={schema_version:'1.0',case_id:id,task_version:'1.0.0',grader_version:rubric.grader_version,candidate_fingerprint:initial.fingerprint,criteria:[],diagnostics:[],environment:{node:process.version,platform:process.platform}};
let dir;
const evidence={};
try {
  dir=fs.mkdtempSync(path.join(os.tmpdir(),'calibration-'));
  const pilot=spawnSync(process.execPath,['-e','require("node:sqlite").DatabaseSync'],{timeout:2000});
  if(pilot.status!==0)throw Error('Node SQLite unavailable');
  const T=88000, names=['tile-7','tile-2','tile-18','tile-4','tile-9','absent','007'];
  const [fresh,older,edge,recent,future,missing,untouched]=names;
  const base=[
    [fresh,'north',0,null],[older,'west',12,T-21601],[edge,'east',4,T-21600],
    [recent,'south',17,T-21599],[future,'upper',2,T+90],[untouched,missing,5,T-23000]
  ];
  const settings=[['timezone','stored-not-clock'],['window','manual']];
  function fixture(name){
    const dbfile=path.join(dir,name+'.sqlite');
    const db=new DatabaseSync(dbfile);
    db.exec('CREATE TABLE devices(id TEXT PRIMARY KEY,label TEXT NOT NULL,runs INTEGER NOT NULL,last_at INTEGER);CREATE TABLE settings(key TEXT PRIMARY KEY,value TEXT NOT NULL)');
    const insert=db.prepare('INSERT INTO devices VALUES (?,?,?,?)');
    for(const r of base) insert.run(...r);
    for(const r of settings) db.prepare('INSERT INTO settings VALUES (?,?)').run(...r);
    db.close();return dbfile;
  }
  function readState(file){
    const db=new DatabaseSync(file,{readOnly:true});
    try{return {devices:db.prepare('SELECT id,label,runs,last_at FROM devices ORDER BY id COLLATE BINARY').all().map(x=>Object.values(x)),settings:db.prepare('SELECT key,value FROM settings ORDER BY key').all().map(x=>Object.values(x)),schema:db.prepare("SELECT name,sql FROM sqlite_schema WHERE type='table' ORDER BY name").all().map(x=>Object.values(x))};}finally{db.close();}
  }
  function inspect(file){try{return readState(file)}catch{return null}}
  function call(file,now,inputs,tz='UTC'){
    const r=spawnSync(process.execPath,[path.join(root,'calibrate.mjs'),file,String(now),...inputs],{cwd:dir,encoding:'utf8',timeout:3000,maxBuffer:1<<20,env:{...process.env,TZ:tz}});
    let obj;try{if(r.stdout.trim().split('\n').length===1)obj=JSON.parse(r.stdout.trim())}catch{}
    return {ok:r.status===0&&!r.error,obj,err:r.stderr??'',out:r.stdout??'',status:r.status};
  }
  const row=(id,status,runs,last_at)=>({id,status,runs,last_at});
  const same=(r,expected)=>r.ok&&eq(r.obj,expected);
  let file=fixture('unique'), initialState=readState(file);
  let r=call(file,T,[missing,fresh,older,fresh,missing,older]);
  const unique_receipts=same(r,[row(missing,'missing',null,null),row(fresh,'applied',1,T),row(older,'applied',13,T)]);
  evidence.unique_receipts={pass:unique_receipts,actual:r.obj};
  file=fixture('boundary');r=call(file,T,[recent,edge,future,older],'America/Los_Angeles');
  const boundaryOut=[row(recent,'cooldown',17,T-21599),row(edge,'applied',5,T),row(future,'cooldown',2,T+90),row(older,'applied',13,T)];
  const actual=inspect(file);
  const fields=(s,k)=>s?.devices.find(v=>v[0]===k)?.slice(2);
  const time_boundary=same(r,boundaryOut)&&eq(fields(actual,recent),[17,T-21599])&&eq(fields(actual,future),[2,T+90])&&eq(fields(actual,edge),[5,T])&&eq(fields(actual,older),[13,T]);
  evidence.time_boundary={pass:time_boundary,actual:r.obj,rows:actual.devices};
  file=fixture('replay');
  const calls=[call(file,T,[fresh]),call(file,T+21599,[fresh]),call(file,T+21601,[fresh],'Asia/Tokyo'),call(file,T+43202,[fresh])];
  const expected=[[row(fresh,'applied',1,T)],[row(fresh,'cooldown',1,T)],[row(fresh,'applied',2,T+21601)],[row(fresh,'applied',3,T+43202)]];
  const persisted=inspect(file);
  const persistent_replay=calls.every((v,i)=>same(v,expected[i]))&&eq(fields(persisted,fresh),[3,T+43202]);
  evidence.persistent_replay={pass:persistent_replay,actual:calls.map(x=>x.obj),row:fields(persisted,fresh)};
  file=fixture('preserve');r=call(file,T,[fresh,missing]);const preserved=inspect(file);
  const expectedStates=structuredClone(initialState);const found=expectedStates.devices.find(v=>v[0]===fresh);found[2]=1;found[3]=T;
  const unrelated_preserved=eq(preserved,expectedStates);
  evidence.unrelated_preserved={pass:unrelated_preserved,actual:preserved};
  file=fixture('invalid');
  const checks=[['-1',[fresh]],['1.5',[fresh]],['4102444801',[fresh]],['Infinity',[fresh]], [String(T),[fresh,'bad name']], [String(T),[]]];
  const errors=checks.map(([t,ids])=>{const before=inspect(file),v=call(file,t,ids);return v.status===2&&!v.out.trim()&&!!v.err.trim()&&eq(inspect(file),before)});
  const absent=path.join(dir,'nonexistent.sqlite'),no=call(absent,T,[fresh]);
  const invalid_no_write=errors.every(Boolean)&&no.status===2&&!no.out.trim()&&!!no.err.trim()&&!fs.existsSync(absent);
  evidence.invalid_no_write={pass:invalid_no_write,errors,missing:no.status};
  const conditions={unique_receipts,time_boundary,persistent_replay,unrelated_preserved,invalid_no_write};
  fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify(evidence,null,2));
  result.criteria=rubric.criteria.map(c=>({...c,status:conditions[c.id]?'passed':'failed',score:conditions[c.id]?c.max_score:0,evidence:['observations.json'],reason:conditions[c.id]?'独立进程及数据库状态通过':'回执、时间或独立数据库状态不符合契约'}));
} catch(error){result.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+error.message));}
finally{
  if(dir)fs.rmSync(dir,{recursive:true,force:true});
  if(fingerprint(root).fingerprint!==initial.fingerprint)result.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate modified'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(result,null,2));
  process.exitCode=result.criteria.some(c=>c.status==='blocked')?2:result.criteria.some(c=>c.status==='failed')?1:0;
}
