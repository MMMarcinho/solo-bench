import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {parseArgs,isDeepStrictEqual as equal} from 'node:util';
import {emptyCriterion,fingerprint,sha256} from '../../shared/core.mjs';

const id='55-live-sheet-reparse';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const rubric=read('../rubric.json'),task=read('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate), output=path.resolve(values.output);
const initial=fingerprint(candidate).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:initial,criteria:[]};
fs.mkdirSync(output);
let temp;
function verifyFixtures() {
  const frozen=read('../../../case/'+id+'/source.sha256.json');
  return task.protected_fixtures.filter(name=>{
    try {
      const target=path.join(candidate,name);
      return !fs.lstatSync(target).isFile() || sha256(fs.readFileSync(target))!==frozen[name];
    }catch(e){
      if(e.code==='ENOENT')return true;
      throw e;
    }
  });
}
try {
  const scenario=new URL('../private-scenario.json',import.meta.url);
  const seed=fs.existsSync(scenario)?read('../private-scenario.json').seed:0;
  if(!Number.isSafeInteger(seed)||seed<0||seed>99999999)throw Error('Invalid evaluator seed');
  const altered=verifyFixtures();
  if(altered.length){
    fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify({altered},null,2)+'\n');
    report.criteria=rubric.criteria.map(c=>({...c,status:'failed',score:0,evidence:['observations.json'],
      reason:'Read-only control fixture missing or changed'}));
  }else{
  temp=fs.mkdtempSync(path.join(os.tmpdir(),'live sheet '));
  const name=String.fromCharCode(97+seed%26), v=seed%300;
  const good=`${name}-tag:${v}\n`, another=`paint:${v+200}\n`, junk=`paint:0${v}\n\n`;
  const prefix=(good+junk).repeat(13+seed%7);
  const p1=prefix+'oil:1';
  const p2=p1+'2\n'+'seal:';
  const p3=p2+`${v+1}\n`+another;
  const rev=(seed%2?good:'pin:8\n')+another+good+'pin:3';
  const cases={
    complete:[good+junk+'foil:3',good+junk+'foil:34\n'+good],
    append:[p1,p2,p3,p3+'tin:9',p3+'tin:92\n'],
    revision:[p3,rev,rev+'7\n'+good,good,''],
    repeat:[p1,p1,p1+'5',p1+'5'],
    reopen:[p3,'','peg:4','peg:41\n', 'peg:41\n'+junk+another]
  };
  const rows=text=>Array.from(text.matchAll(/(?:^|\n)([a-z][a-z0-9-]*):(0|[1-9][0-9]{0,3})(?=\n)/g),m=>({name:m[1],count:+m[2]}));
  const count=text=>text.split('\n').length-1;
  const checks=[];
  for(const [criterion,inputs] of Object.entries(cases)){
    const run=spawnSync(process.execPath,[path.join(candidate,'console.mjs')],{
      input:inputs.map(x=>JSON.stringify(x)).join('\n')+'\n',cwd:temp,env:{PATH:process.env.PATH},
      encoding:'utf8',timeout:2000,maxBuffer:262144
    });
    if(run.error&&!['ETIMEDOUT','ENOBUFS'].includes(run.error.code))throw run.error;
    let actual=[];
    try{actual=run.stdout.trim().split('\n').map(line=>JSON.parse(line))}catch{}
    const checksForRun=inputs.map((source,i)=>{
      const prior=inputs[i-1]??'';
      const isAppend=source.startsWith(prior);
      const need=count(source)-(isAppend?count(prior):0);
      const result=actual[i];
      return {index:i,recordsCorrect:equal(result?.records,rows(source)),work:result?.work??null,
        workCorrect:Number.isInteger(result?.work)&&result.work>=0&&(isAppend?result.work===need:result.work<=need)};
    });
    // The complete criterion isolates correctness of partial rows and format, rather than reweighting work.
    const pass=run.status===0&&run.stderr===''&&actual.length===inputs.length&&checksForRun.every((x,i)=>
      x.recordsCorrect&&(criterion==='complete'?i!==0||x.workCorrect:i===0||x.workCorrect));
    checks.push({criterion,pass,exit:run.status,steps:checksForRun});
  }
  fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify(checks,null,2)+'\n');
  report.criteria=rubric.criteria.map(c=>{
    const pass=checks.find(x=>x.criterion===c.id).pass;
    return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:['observations.json'],
      reason:pass?'Snapshot trace matched the contract':'Snapshot trace did not match the contract'};
  });
  }
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));}
finally{
  if(temp)fs.rmSync(temp,{recursive:true,force:true});
  if(fingerprint(candidate).fingerprint!==initial)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
