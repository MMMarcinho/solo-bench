import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {parseArgs,isDeepStrictEqual} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const id='66-capture-settlement',read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const rubric=read('../rubric.json'),task=read('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const input=fs.realpathSync(values.candidate),output=path.resolve(values.output),before=fingerprint(input).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:[],environment:{node:process.version,platform:process.platform}};
fs.mkdirSync(output);
const normalize=x=>Array.isArray(x)?x.map(normalize):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,normalize(x[k])])):x;
const eq=(a,b)=>isDeepStrictEqual(normalize(a),normalize(b));
let tmp;
try{
  const fixture=new URL('../private-scenario.json',import.meta.url);
  const seed=fs.existsSync(fixture)?read('../private-scenario.json').seed:1739;
  if(!Number.isSafeInteger(seed)||seed<1||seed>1000000)throw Error('Invalid evaluator seed');
  const preflight=spawnSync(process.execPath,['-e','process.stdout.write("ready")'],{encoding:'utf8',timeout:2000});
  if(preflight.status!==0||preflight.stdout!=='ready')throw Error('Node subprocess unavailable');
  tmp=fs.mkdtempSync(path.join(os.tmpdir(),'capture-check-'));
  let n=0;
  const make=(stdout,capture=true,cont=false,exitCode=0)=>{
    const token='s'+seed+'_'+ ++n;
    return {token,stdout,stderr:'notice '+token+'\n',capture: capture?'v'+(seed+n*97):undefined,cont,exitCode};
  };
  const wrap=v=>JSON.stringify(v);
  const valueCases=[false,null,0,seed*(-1),true,'样本 '+seed,[false,null,seed],{score:seed,valid:false}];
  // Rotate to make the selected values and order change without changing the contract.
  const shift=seed%valueCases.length;
  const valuesList=[...valueCases.slice(shift),...valueCases.slice(0,shift)];
  const valid=valuesList.map(v=>make(' \n'+wrap(v)+'\n'));
  const cases=[
    {group:'values',name:'typed_sequence',steps:[...valid,make('plain text '+seed,false),make('[]')]},
    {group:'hard_stop',name:'invalid_after_value',steps:[...Array.from({length:seed%3+1},(_,i)=>make(wrap(seed+i))),make('{"unfinished":'+seed),make(wrap(true)),make('plain',false)]},
    {group:'hard_stop',name:'empty_first',steps:[make(''),make(wrap(seed))]},
    {group:'soft_continue',name:'invalid_middle',steps:[...Array.from({length:seed%4+1},(_,i)=>make(wrap(i===0?false:seed+i))),make('null\nextra'+seed,true,true),make(wrap(null)),make(wrap(seed))]},
    {group:'soft_continue',name:'multiple_tolerated_then_stop',steps:[make(''),make(wrap('unused'))]},
    {group:'process_failure',name:'exit_nonzero_json',steps:[make(wrap(seed),true,false,7),make(wrap(true))]},
    {group:'process_failure',name:'exit_nonzero_continued',steps:[make(wrap(true)),make(wrap(seed),true,true,4),make('plain failure',false,true,5),make(wrap(0))]},
  ];
  // Second soft case includes two tolerated malformed captures, followed by required malformed capture.
  cases[4].steps=[make('not-json',true,true),make(wrap(0)),make('  ',true,true),make(wrap(false)),make('true trailing'),make(wrap(seed))];
  const observations=[];
  for(const test of cases){
    const cwd=path.join(tmp,test.name);fs.mkdirSync(cwd);
    fs.writeFileSync(path.join(cwd,'worker.mjs'),`import fs from 'node:fs';const a=JSON.parse(process.argv[2]);const captures=JSON.parse(process.env.WORKFLOW_CAPTURES);
fs.appendFileSync('audit.jsonl',JSON.stringify({token:a.token,captures})+'\\n');
process.stdout.write(a.stdout);process.stderr.write(a.stderr);process.exitCode=a.exitCode;`);
    const steps=test.steps.map(s=>({id:s.token,script:'worker.mjs',args:[JSON.stringify(s)],...(s.capture?{capture:s.capture}:{}),...(s.cont?{continueOnError:true}:{})}));
    fs.writeFileSync(path.join(cwd,'plan.json'),JSON.stringify({steps}));
    // Oracle driven only by generated fixtures.
    const expected={success:true,captures:{},steps:[]},audit=[];
    for(const s of test.steps){
      const row={id:s.token,status:'skipped',exitCode:null,stdout:'',stderr:'',error:null};
      if(expected.success){
        audit.push({token:s.token,captures:structuredClone(expected.captures)});
        Object.assign(row,{status:'ok',exitCode:s.exitCode,stdout:s.stdout,stderr:s.stderr});
        if(s.exitCode){row.status='process_error';row.error=true;}
        else if(s.capture){
          try{const v=JSON.parse(s.stdout);row.value=v;expected.captures[s.capture]=v;}
          catch{row.status='capture_error';row.error=true;}
        }
        if(row.status!=='ok'&&!s.cont)expected.success=false;
      }
      expected.steps.push(row);
    }
    const run=spawnSync(process.execPath,[path.join(input,'workflow.mjs'),'plan.json','receipt.json'],{cwd,encoding:'utf8',env:{PATH:process.env.PATH??''},timeout:8000,maxBuffer:524288});
    let stdout,receipt,actualAudit;
    try{stdout=JSON.parse(run.stdout);}catch{}
    try{receipt=JSON.parse(fs.readFileSync(path.join(cwd,'receipt.json'),'utf8'));}catch{}
    try{actualAudit=fs.readFileSync(path.join(cwd,'audit.jsonl'),'utf8').trim().split('\n').filter(Boolean).map(x=>JSON.parse(x));}catch{}
    const projected=stdout&&typeof stdout==='object'&&Array.isArray(stdout.steps)&&stdout.steps.every(r=>r&&typeof r==='object'&&!Array.isArray(r))?{success:stdout.success,captures:stdout.captures,steps:stdout.steps.map(r=>({id:r.id,status:r.status,exitCode:r.exitCode,stdout:r.stdout,stderr:r.stderr,error:r.error===null?null:typeof r.error==='string'&&r.error.trim().length>0,...(Object.hasOwn(r,'value')?{value:r.value}:{})}))}:null;
    const pass=eq(projected,expected)&&eq(actualAudit,audit)&&run.status===(expected.success?0:1);
    const stored=stdout!==undefined&&receipt!==null&&typeof receipt==='object'&&eq(stdout,receipt)&&typeof receipt.success==='boolean'&&Array.isArray(receipt.steps)&&run.status===(receipt.success?0:1);
    observations.push({name:test.name,group:test.group,pass,stored,actual:{status:run.status,stdout,receipt,audit:actualAudit},expected,audit,diagnostics:run.stderr?.slice(0,1000)});
  }
  fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify(observations,null,2)+'\n');
  report.criteria=rubric.criteria.map(c=>{
    const selected=c.id==='receipt'?observations:observations.filter(x=>x.group===c.id);
    const pass=selected.length>0&&selected.every(x=>c.id==='receipt'?x.stored:x.pass);
    return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:['observations.json'],reason:pass?'All matching actual runs satisfied the contract':'Mismatch in '+selected.filter(x=>!(c.id==='receipt'?x.stored:x.pass)).map(x=>x.name).join(', ')};
  });
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));}
finally{
  if(tmp)fs.rmSync(tmp,{recursive:true,force:true});
  if(fingerprint(input).fingerprint!==before)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
