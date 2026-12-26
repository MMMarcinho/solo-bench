import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {parseArgs,isDeepStrictEqual} from 'node:util';
import {DatabaseSync} from 'node:sqlite';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const id='68-final-selection-exposure',read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const task=read('../../../case/'+id+'/case.json'),rubric=read('../rubric.json'),{values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const dir=fs.realpathSync(values.candidate),out=path.resolve(values.output),before=fingerprint(dir).fingerprint;fs.mkdirSync(out);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:[],environment:{node:process.version,platform:process.platform}};
const norm=v=>Array.isArray(v)?v.map(norm):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,norm(v[k])])):v,eq=(a,b)=>isDeepStrictEqual(norm(a),norm(b));
let db, candidateRan=false;
try{
 const fixture=new URL('../private-scenario.json',import.meta.url),seed=fs.existsSync(fixture)?read('../private-scenario.json').seed:8231;
 if(!Number.isSafeInteger(seed)||seed<1||seed>100000)throw Error('Invalid evaluator seed');
 const probe=spawnSync(process.execPath,['-e',"new (require('node:sqlite').DatabaseSync)(':memory:').close()"],{encoding:'utf8',timeout:2000});
 if(probe.status!==0)throw Error('SQLite child process unavailable');
 const file=path.join(out,'fixture.sqlite'),schema=fs.readFileSync(new URL('../../../case/'+id+'/starter/schema.sql',import.meta.url),'utf8');db=new DatabaseSync(file);db.exec(schema);
 const room='north-'+seed,other='south-'+seed,tag='ink-'+seed,extra='paper-'+seed,absent='missing-'+seed;
 const offset=seed*20,ids=[1,2,3,4,5,6,7,8].map(i=>offset+((i*(seed%2?2:5))%9)+1);
 // distinct ranking: direct+tag overlap, both sources, ties, low-ranked direct, unrelated high.
 const data=[
 [ids[0],room,'a-'+seed,11,1,'old-a'],[ids[1],room,'b-'+seed,11,1,'old-b'],
 [ids[2],other,'c-'+seed,13,2,null],[ids[3],other,'d-'+seed,12,2,'old-d'],
 [ids[4],room,'e-'+seed,3,1,null],[ids[5],other,'f-'+seed,100,2,'old-f'],
 [ids[6],room,'g-'+seed,16,1,'old-g'],[ids[7],other,'h-'+seed,16,1,null]];
 if(seed%2===0){data[0][3]+=1;data[3][3]+=3;data[4][4]=2}
 const links=[[ids[0],tag],[ids[0],extra],[ids[2],tag],[ids[3],extra],[ids[4],tag],[ids[7],extra]];
 const insert=db.prepare('INSERT INTO albums VALUES(?,?,?,?,?,?)'),link=db.prepare('INSERT INTO album_tags VALUES(?,?)');
 for(const row of seed%2?data:[...data].reverse())insert.run(...row);
 for(const row of seed%2?links:[...links].reverse())link.run(...row);db.close();db=null;
 const snapshot=()=>{const c=new DatabaseSync(file,{readOnly:true});try{return {rows:c.prepare('SELECT * FROM albums ORDER BY id').all(),links:c.prepare('SELECT * FROM album_tags ORDER BY album_id,tag').all(),schema:c.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master ORDER BY type,name").all()}}finally{c.close()}};
 let expected=snapshot();const pristine=structuredClone(expected),checks={},observations=[];
 const invoke=(op,q)=>{const r=spawnSync(process.execPath,[path.join(dir,'catalog.mjs'),op,file,...(q?[JSON.stringify(q)]:[])],{cwd:dir,encoding:'utf8',timeout:3500,maxBuffer:131072});if(r.error&&!['ETIMEDOUT','ENOBUFS'].includes(r.error.code))throw r.error;let value;try{value=JSON.parse(r.stdout)}catch{}return {status:r.status,value,stdout:r.stdout?.slice(0,2000),stderr:r.stderr?.slice(0,500)}};
 const add=(k,ok)=>{(checks[k]??=[]).push(Boolean(ok))};
 const choose=(q)=>{
    const stateBefore=snapshot();const list=stateBefore.rows.filter(r=>r.room===q.room||stateBefore.links.some(t=>t.album_id===r.id&&q.tags.includes(t.tag))).map(r=>({id:r.id,score:r.priority-2*r.shown})).sort((a,b)=>b.score-a.score||a.id-b.id).slice(0,q.limit);
    const selection=new Set(list.map(r=>r.id));
    const r=invoke('select',q); candidateRan=true; expected=structuredClone(stateBefore);
    if(q.record)for(const row of expected.rows)if(selection.has(row.id)){row.shown++;row.last_shown=q.receipt}
    const stateAfter=snapshot(),observed=stateAfter.rows;
    add('rank',r.status===0&&eq(r.value,list));
    if(q.record&&selection.size){
       add('selected',expected.rows.filter(x=>selection.has(x.id)).every(x=>eq(observed.find(y=>y.id===x.id),x)));
       add('excluded',stateBefore.rows.filter(x=>!selection.has(x.id)).every(x=>eq(observed.find(y=>y.id===x.id),x))&&observed.length===stateBefore.rows.length&&eq(stateAfter.links,stateBefore.links)&&eq(stateAfter.schema,stateBefore.schema));
    }else add('readonly',eq(stateAfter,stateBefore));
    const restartBefore=snapshot(),restart=invoke('state'),restartAfter=snapshot();
    add('durable',restart.status===0&&eq(restart.value,stateAfter.rows));
    add('readonly',eq(restartBefore,restartAfter));
    observations.push({query:q,expectedList:list,actual:r,expectedState:structuredClone(expected),actualState:stateAfter,restarted:restart,restartAfter});
 };
 const q=(room,tags,limit,record,n)=>({room,tags,limit,record,receipt:'receipt-'+seed+'-'+n});
 // Two read-only and later write queries over the same persisted records test ranking changes between calls.
 choose(q(room,[tag,extra,tag],4,false,1));
 choose(q(room,[tag,extra,tag],4,true,2));
 choose(q(room,seed%2?[extra,tag]:[tag,extra,extra],seed%2?4:3,true,3));
 choose(q(room,[tag],99,true,4));
 choose(q(room,[tag],0,true,5));
 choose(q(absent,[absent],4,true,6));
 choose(q(other,[],2,false,7));
 choose(q(absent,seed%2?[extra,extra]:[tag,extra],seed%3===0?2:3,true,8));

 fs.writeFileSync(path.join(out,'observations.json'),JSON.stringify({checks,observations,pristine},null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>{const ok=(checks[c.id]?.length>0)&&checks[c.id].every(Boolean);return {...c,status:ok?'passed':'failed',score:ok?c.max_score:0,evidence:['observations.json'],reason:ok?'Observed process and SQLite state match':'Observed contract violation'}});
}catch(e){if(candidateRan&&(e.code==='ERR_SQLITE_ERROR'||e.code==='ERR_SQLITE_CANTOPEN')){fs.writeFileSync(path.join(out,'observations.json'),JSON.stringify({error:'Database state inaccessible after candidate invocation',detail:e.message}));report.criteria=rubric.criteria.map(c=>({...c,status:'failed',score:0,evidence:['observations.json'],reason:'Candidate database no longer readable'}))}else report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message))}
finally{if(db)db.close();if(fingerprint(dir).fingerprint!==before)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2)+'\n');process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0}
