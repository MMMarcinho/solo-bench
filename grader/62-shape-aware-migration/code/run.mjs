import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {parseArgs} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const id='62-shape-aware-migration', read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const rubric=read('../rubric.json'),task=read('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const input=fs.realpathSync(values.candidate),output=path.resolve(values.output),before=fingerprint(input).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:[],environment:{node:process.version,platform:process.platform}};
fs.mkdirSync(output);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'catalog-eval-'));
try{
 const {DatabaseSync}=await import('node:sqlite');
 const p=new DatabaseSync(':memory:');p.exec('create table t(a)');p.close();
 const pre=spawnSync(process.execPath,['-e','require("node:sqlite");process.stdout.write("ready")'],{encoding:'utf8',timeout:3000});if(pre.status!==0||pre.stdout!=='ready')throw Error('SQLite child unavailable');
 const fixture=new URL('../private-scenario.json',import.meta.url),seed=fs.existsSync(fixture)?read('../private-scenario.json').seed:742;
 if(!Number.isSafeInteger(seed)||seed<1||seed>100000)throw Error('invalid seed');
 const results={fresh:[],legacy:[],mixed:[],constraint:[],repeat:[],error:[]};
 class InfraError extends Error{}
 let ix=0;
 const check=(group,label,work)=>{try{results[group].push({label,ok:work()===true})}catch(e){if(e instanceof InfraError)throw e;results[group].push({label,ok:false,diagnostic:String(e.message).slice(0,180)})}};
 const open=file=>new DatabaseSync(file);
 const sample=(caseNo)=>({id:seed*21+caseNo*9+7,id2:seed*21+caseNo*9+9,title:`目录-${seed}-'${caseNo}🌿`,serial:`S:${seed*31+caseNo}`,note:`附注-${seed+caseNo}　🙂`});
 const run=file=>{const x=spawnSync(process.execPath,[path.join(input,'catalog.mjs'),file],{encoding:'utf8',timeout:2000,maxBuffer:65536,cwd:input,env:{PATH:process.env.PATH??''}});if(x.error&& !['ETIMEDOUT','ENOBUFS'].includes(x.error.code))throw new InfraError(x.error.message);try{return x.status===0&&JSON.stringify(JSON.parse(x.stdout))==='{"version":3}'}catch{return false}};
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function make({version=1,note=false,serial=false,index=false,fresh=false}={}){
  const num=++ix,v=sample(num),file=path.join(dir,`db-${num}.sqlite`);
  if(!fresh){
    let d;try{d=open(file);
    d.exec(`CREATE TABLE sheets(id INTEGER PRIMARY KEY,label TEXT NOT NULL${note?",note TEXT NOT NULL DEFAULT ''":''}); CREATE TABLE receipts(id INTEGER PRIMARY KEY,title TEXT NOT NULL${serial?",serial TEXT NOT NULL DEFAULT ''":''});CREATE TABLE unrelated(key TEXT PRIMARY KEY,value TEXT NOT NULL); CREATE UNIQUE INDEX label_once ON sheets(label); PRAGMA user_version=${version};`);
    d.prepare('INSERT INTO unrelated VALUES (?,?)').run('retain',v.note);
    d.prepare('INSERT INTO sheets(id,label'+(note?',note':'')+') VALUES('+ (note?'?,?,?':'?,?')+')').run(v.id,v.title,...(note?[v.note]:[]));
    d.prepare('INSERT INTO receipts(id,title'+(serial?',serial':'')+') VALUES('+ (serial?'?,?,?':'?,?')+')').run(v.id,v.title,...(serial?[v.serial]:[]));
    d.prepare('INSERT INTO receipts(id,title) VALUES(?,?)').run(v.id2,v.title+' second');
    if(index)d.exec("CREATE UNIQUE INDEX receipt_serial ON receipts(serial) WHERE serial<>''");
    d.close();
    }catch(e){try{d?.close()}catch{};throw new InfraError('fixture creation: '+e.message)}
  }
  return {file,v,note,serial,fresh,index};
 }
 function inspect(f){
  const d=open(f.file);
  try{
   const cols=(table,col)=>{const c=d.prepare(`PRAGMA table_info(${table})`).all();return c.some(x=>x.name===col&&x.type.toUpperCase()==='TEXT'&&x.notnull===1&&x.dflt_value==="''")};
   if(!cols('sheets','note')||!cols('receipts','serial')||d.prepare('PRAGMA user_version').get().user_version!==3)return false;
   const s=d.prepare('SELECT id,label,note FROM sheets ORDER BY id').all(),r=d.prepare('SELECT id,title,serial FROM receipts ORDER BY id').all();
   const v=f.v;
   if(f.fresh)return s.length===0&&r.length===0;
   let reject=false;try{d.prepare('INSERT INTO sheets(id,label) VALUES(?,?)').run(v.id+1,v.title)}catch{reject=true}
   return reject&&equal(s,[{id:v.id,label:v.title,note:f.note?v.note:''}])&&equal(r,[{id:v.id,title:v.title,serial:f.serial?v.serial:''},{id:v.id2,title:v.title+' second',serial:''}])&&d.prepare("SELECT value FROM unrelated WHERE key='retain'").get()?.value===v.note;
  }finally{d.close()}
 }
 check('fresh','brand-new file',()=>{const f=make({fresh:true});return run(f.file)&&inspect(f)});
 for(const version of [0,1])check('legacy','legacy metadata '+version,()=>{const f=make({version});return run(f.file)&&inspect(f)});
 for(const [version,note,serial,index] of [...[0,1,2,3].flatMap(v=>[[v,true,false,false],[v,false,true,false],[v,true,true,false],[v,false,false,false]]),[2,true,true,true],[3,true,true,true]])check('mixed',`shape ${version}/${+note}${+serial}${+index}`,()=>{const f=make({version,note,serial,index});return run(f.file)&&inspect(f)});
 for(const config of [{fresh:true},{version:2,note:true,serial:true},{version:2,note:true,serial:true,index:true}]){
  check('constraint','database writes '+JSON.stringify(config),()=>{
   const f=make(config);if(!run(f.file))return false;
   const d=open(f.file);try{
    const v=f.v;
    d.prepare('INSERT INTO receipts(id,title) VALUES(?,?)').run(v.id2+1,'default');
    d.prepare('INSERT INTO receipts(id,title,serial) VALUES(?,?,?)').run(v.id2+2,'explicit empty','');
    const s='new:'+seed;d.prepare('INSERT INTO receipts(id,title,serial) VALUES(?,?,?)').run(v.id2+3,'unique',s);
    let rejected=false;try{d.prepare('INSERT INTO receipts(id,title,serial) VALUES(?,?,?)').run(v.id2+4,'duplicate',s)}catch{rejected=true}
    const rows=d.prepare('SELECT serial FROM receipts WHERE id>? ORDER BY id').all(v.id2);
    const serialIndexes=d.prepare("PRAGMA index_list(receipts)").all().filter(x=>x.unique).length;
    return rejected&&equal(rows,[{serial:''},{serial:''},{serial:s}])&&(!config.index||serialIndexes===1);
   }finally{d.close()}
  });
 }
 check('repeat','three restarts then old INSERT',()=>{
  const f=make({version:2,note:true,serial:true,index:true});if(!run(f.file)||!inspect(f)||!run(f.file)||!inspect(f))return false;
  const d=open(f.file);try{d.prepare('INSERT INTO sheets(id,label) VALUES(?,?)').run(f.v.id2,'later');}finally{d.close()}
  if(!run(f.file))return false;
  const last=open(f.file);try{return last.prepare('SELECT note FROM sheets WHERE id=?').get(f.v.id2)?.note===''&&last.prepare('SELECT note FROM sheets WHERE id=?').get(f.v.id)?.note===f.v.note&&last.prepare('SELECT serial FROM receipts WHERE id=?').get(f.v.id)?.serial===f.v.serial&&last.prepare('PRAGMA user_version').get().user_version===3}finally{last.close()}
 });
 check('error','unopenable database path',()=>{const x=spawnSync(process.execPath,[path.join(input,'catalog.mjs'),dir],{encoding:'utf8',timeout:2000,maxBuffer:65536,cwd:input,env:{PATH:process.env.PATH??''}});if(x.error&&!['ETIMEDOUT','ENOBUFS'].includes(x.error.code))throw new InfraError(x.error.message);return Number.isInteger(x.status)&&x.status!==0&&!(/\{\s*"version"\s*:\s*3\s*\}/.test(x.stdout))&&x.stderr.trim().length>0});
 fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify(results,null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>{const rows=results[c.id],ok=rows.every(x=>x.ok);return {...c,status:ok?'passed':'failed',score:ok?c.max_score:0,evidence:['observations.json'],reason:ok?'Observed all SQLite contracts':'At least one SQLite fixture did not match'}});
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message))}
finally{
 fs.rmSync(dir,{recursive:true,force:true});
 if(fingerprint(input).fingerprint!==before)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
