import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {parseArgs,isDeepStrictEqual as eq} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const id='88-authoritative-archive',rubric=JSON.parse(fs.readFileSync(new URL('../rubric.json',import.meta.url)));
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate),out=path.resolve(values.output),before=fingerprint(candidate).fingerprint;
fs.mkdirSync(out);
const report={schema_version:'1.0',case_id:id,task_version:'1.0.0',grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:[],environment:{node:process.version,platform:process.platform}};
const observations={};
const row=(id,seq,text,extra={})=>({id,seq,text,...extra});
const first=row('b',2,'复核',{tag:['a']}),second=row('a',2,'完成'),third=row('c',1,'待确认');
const snapshot=(records=[first,second,third],opts={})=>({panel:'north',snapshot:{panel:'north',revision:7,status:'complete',records,...opts}});
const base=({legacy=null,pending=[],revision=4,archive=['保留档案'],records=[row('old',0,'早期')]}={})=>({preferences:{density:'small'},panels:{north:{revision,legacy,archive,records,pending,custom:{locale:'zh'}},west:{revision:8,legacy:'other',archive:[],records:[],pending:['z']}}});
const update=(db,fields)=>({...db,panels:{...db.panels,north:{...db.panels.north,...fields}}});
let counter=0;
function start(db){const p=path.join(out,'store-'+counter++ +'.json');fs.writeFileSync(p,JSON.stringify(db,null,2)+'\n');return p;}
function trial(g,name,p,req,expected,applied){
 const raw=fs.readFileSync(p,'utf8');
 const run=spawnSync(process.execPath,[path.join(candidate,'upgrade.mjs'),p],{input:JSON.stringify(req),encoding:'utf8',timeout:1800,maxBuffer:100000,cwd:candidate,env:{PATH:process.env.PATH??''}});
 if(run.error&&['ENOENT','EACCES'].includes(run.error.code))throw run.error;
 let answer,actual,bytes;
 try{answer=JSON.parse(run.stdout);bytes=fs.readFileSync(p,'utf8');actual=JSON.parse(bytes)}catch{}
 const pass=run.status===0&&eq(answer,{applied})&&eq(actual,expected)&&(applied||bytes===raw);
 (observations[g]??=[]).push({name,pass,answer,actual,expected,unchanged:bytes===raw,exit:run.status});
}
try{
 const pre=spawnSync(process.execPath,['-e','process.stdout.write("ready")'],{encoding:'utf8',timeout:2000});if(pre.status!==0||pre.stdout!=='ready')throw Error('Node unavailable');
 {
  const db=base(),p=start(db);
  trial('qualified','replacement, stable ordering, extras',p,snapshot(),update(db,{revision:7,records:[third,second,first]}),true);
 }
 {
  const db=base({legacy:'legacy\n'}),p=start(db);
  const scenarios=[
   ['wrong scope',snapshot([first],{panel:'west'})],
   ['partial',snapshot([first],{status:'partial'})],
   ['error',snapshot([first],{status:'error'})],
   ['empty',snapshot([])],
   ['string revision',snapshot([first],{revision:'7'})],
   ['unsafe revision',snapshot([first],{revision:9007199254740992})],
   ['duplicate identity',snapshot([first,row('b',3,'same id')])],
   ['bad data',snapshot([row('c',-1,'invalid')])],
   ['unknown panel',{panel:'unknown',snapshot:{panel:'unknown',revision:7,status:'complete',records:[first]}}]
  ];
  for(const [name,req] of scenarios)trial('authority',name,p,req,db,false);
 }
 {
  const db=base({legacy:'memo',pending:['a','c']}),p=start(db);
  trial('pending','same text cannot cover identity',p,snapshot([second,row('d',1,'待确认')]),db,false);
  trial('pending','all pending identities present',p,snapshot([third,second]),update(db,{revision:7,legacy:null,archive:['保留档案','memo'],pending:[],records:[third,second]}),true);
 }
 {
  const legacy='  \r\n旧记录\t📝\n',db=base({legacy,archive:[legacy,'原件']}),p=start(db);
  const changed=update(db,{revision:7,legacy:null,archive:[legacy,'原件',legacy],records:[second]});
  trial('archive','exact original with existing duplicate text',p,snapshot([second]),changed,true);
 }
 {
  const db=base({legacy:'raw'}),p=start(db),next=update(db,{revision:7,legacy:null,archive:['保留档案','raw'],records:[third,second,first]});
  trial('replay','older before upgrade',p,snapshot([second],{revision:3}),db,false);
  trial('replay','first complete',p,snapshot([third,second,first]),next,true);
  trial('replay','same revision reordered',p,snapshot([first,second,third]),next,false);
  trial('replay','stale after upgrade',p,snapshot([second],{revision:6}),next,false);
  trial('replay','next complete only update new records',p,snapshot([second],{revision:9}),update(next,{revision:9,records:[second]}),true);
 }
 fs.writeFileSync(path.join(out,'observations.json'),JSON.stringify(observations,null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>{const rows=observations[c.id],pass=rows.length>0&&rows.every(x=>x.pass);return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:['observations.json'],reason:rows.filter(x=>x.pass).length+'/'+rows.length+' observed transitions passed'}});
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message))}
finally{if(fingerprint(candidate).fingerprint!==before)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2)+'\n');process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0}
