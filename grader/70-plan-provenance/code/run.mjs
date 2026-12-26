import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {parseArgs,isDeepStrictEqual as eq} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const id='70-plan-provenance', read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const rubric=read('../rubric.json'),task=read('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}}),input=fs.realpathSync(values.candidate),output=path.resolve(values.output),before=fingerprint(input).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:[],environment:{node:process.version,platform:process.platform}};
fs.mkdirSync(output);let tmp;
try{
  const seed=fs.existsSync(new URL('../private-scenario.json',import.meta.url))?read('../private-scenario.json').seed:1019;
  if(!Number.isSafeInteger(seed)||seed<1||seed>100000)throw Error('Invalid evaluator seed');
  const pre=spawnSync(process.execPath,['-e','process.stdout.write("ready")'],{encoding:'utf8',timeout:2000});if(pre.status!==0||pre.stdout!=='ready')throw Error('Node child unavailable');
  tmp=fs.mkdtempSync(path.join(os.tmpdir(),'plan-check-'));
  const i=n=>'phase-'+seed+'-'+n,k=n=>'mark-'+((seed*37)%101)+'-'+n;
  const rr=(kind,name)=>({kind,name}), s=(n,reads=[],sample=[],setting=[])=>({id:i(n),reads,sample,setting}), row=(n,group,readOwners)=>({id:i(n),group:group===null?null:i(group),sources:readOwners.map(([r,o])=>({...r,owner:o===null?null:i(o)})),dependencies:[...new Set(readOwners.map(([,o])=>o===null?null:i(o)).filter(x=>x!==null))]});
  const sample=n=>rr('sample',k(n)),setting=n=>rr('setting',k(n)),step=n=>rr('step',i(n));
  const cases=[];
  cases.push(['sequential',[s(1,[],[k(1)]),s(2,[sample(1)],[k(1)]),s(3,[sample(1)]),s(4,[],[k(1)]),s(5,[sample(1)])],[row(1,null,[]),row(2,null,[[sample(1),1]]),row(3,null,[[sample(1),2]]),row(4,null,[]),row(5,null,[[sample(1),4]])]]);
  cases.push(['namespaces',[s(1,[],[k(1)]),s(2,[],[],[k(1)]),s(3,[setting(1),sample(1),setting(1)]),s(4,[setting(1)],[],[k(1)]),s(5,[sample(1),setting(1)])],[row(1,null,[]),row(2,null,[]),row(3,null,[[setting(1),2],[sample(1),1],[setting(1),2]]),row(4,null,[[setting(1),2]]),row(5,null,[[sample(1),1],[setting(1),4]])]]);
  for(const rev of [false,true]){
    const children=[s(2,[setting(2),sample(1),step(3)],[k(2)],[k(1)]),s(3,[sample(2),setting(1),sample(1)], [k(1)],[k(2)])];
    const rows=[row(2,8,[[setting(2),null],[sample(1),1],[step(3),null]]),row(3,8,[[sample(2),null],[setting(1),1],[sample(1),1]])];
    if(rev){children.reverse();rows.reverse()}
    cases.push(['group',[s(1,[],[k(1)],[k(1)]),{id:i(8),members:children},s(4,[sample(1),sample(2),setting(1),setting(2),step(2),step(3)])],[row(1,null,[]),...rows,row(4,null,[[sample(1),3],[sample(2),2],[setting(1),2],[setting(2),3],[step(2),2],[step(3),3]])]]);
  }
  cases.push(['references',[s(1,[step(1),step(3),sample(1)],[k(1)]),s(2,[sample(2),step(1),sample(1),step(1)]),s(3,[],[k(2)]),{id:i(9),members:[s(4)]},s(5,[step(9),step(4),sample(2),sample(3)])],[row(1,null,[[step(1),null],[step(3),null],[sample(1),null]]),row(2,null,[[sample(2),null],[step(1),1],[sample(1),1],[step(1),1]]),row(3,null,[]),row(4,9,[]),row(5,null,[[step(9),null],[step(4),4],[sample(2),3],[sample(3),null]])]]);
  // Another independently calculated timeline with a changing series of writers.
  const chain=[],expected=[];let owner=null;
  for(let n=10;n<10+seed%6+5;n++){
    const request=seed%2?[sample(3),step(n-1)]:[step(n-1),sample(3)];
    const reads=request.map(r=>[r,r.kind==='sample'?owner:n===10?null:n-1]);
    const writes=(n+seed)%3===0;
    chain.push(s(n,request,writes?[k(3)]:[]));expected.push(row(n,null,reads));if(writes)owner=n;
  }
  cases.push(['sequential',chain,expected]);
  const obs=[];
  for(const [index,[group,plan,expected]] of cases.entries()){
    const cwd=path.join(tmp,String(index));fs.mkdirSync(cwd);const source=JSON.stringify(plan,null,2)+'\n';fs.writeFileSync(path.join(cwd,'plan.json'),source);
    const run=spawnSync(process.execPath,[path.join(input,'preview.mjs'),'plan.json'],{cwd,encoding:'utf8',timeout:3500,maxBuffer:524288,env:{PATH:process.env.PATH??''}});
    let actual;try{actual=JSON.parse(run.stdout)}catch{}
    let clean=false;try{clean=eq(fs.readdirSync(cwd),['plan.json'])&&fs.readFileSync(path.join(cwd,'plan.json'),'utf8')===source}catch{}
    obs.push({group,expected,actual,clean,exit:run.status,pass:run.status===0&&eq(actual,expected),stderr:run.stderr?.slice(0,400)});
  }
  fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify(obs,null,2)+'\n');
  report.criteria=rubric.criteria.map(c=>{const rows=c.id==='read_only'?obs:obs.filter(x=>x.group===c.id);const ok=rows.length&&rows.every(x=>c.id==='read_only'?x.clean&&x.exit===0:x.pass);return {...c,status:ok?'passed':'failed',score:ok?c.max_score:0,evidence:['observations.json'],reason:ok?'Observed result met contract':'Observed plan or read-only effect differed'}});
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));}
finally{if(tmp)fs.rmSync(tmp,{recursive:true,force:true});if(before!==fingerprint(input).fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during grading'));fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;}
