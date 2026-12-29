import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {parseArgs} from 'node:util';
import {isDeepStrictEqual} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
import fixtures from './fixtures.mjs';
const id='81-receipt-component';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const rubric=read('../rubric.json'),task=read('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const input=fs.realpathSync(values.candidate),output=path.resolve(values.output),before=fingerprint(input).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:[],environment:{node:process.version,platform:process.platform}};
fs.mkdirSync(output);
try{
  const pre=spawnSync(process.execPath,['-e','process.stdout.write("ready")'],{encoding:'utf8',timeout:2000});
  if(pre.status!==0||pre.stdout!=='ready')throw Error('Node unavailable');
  for(const c of rubric.criteria){
    const rows=fixtures[c.id];
    const run=spawnSync(process.execPath,[path.join(input,'panel.mjs')],{encoding:'utf8',timeout:3500,maxBuffer:1024*1024,cwd:input,env:{PATH:process.env.PATH??''},input:rows.map(([cmd])=>JSON.stringify(cmd)).join('\n')+'\n'});
    if(run.error&&!['ETIMEDOUT','ENOBUFS'].includes(run.error.code))throw run.error;
    let actual=[];
    try{actual=run.stdout.trim().split('\n').map(JSON.parse);}catch{}
    const details=rows.map(([command,expected],i)=>({command,expected,actual:actual[i]??null,ok:isDeepStrictEqual(actual[i],expected)}));
    const pass=run.status===0&&actual.length===rows.length&&details.every(x=>x.ok);
    const evidence=c.id+'.json';
    fs.writeFileSync(path.join(output,evidence),JSON.stringify({exit:run.status,lines:actual.length,expectedLines:rows.length,details},null,2)+'\n');
    report.criteria.push({...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:[evidence],reason:pass?'Every observed snapshot matched':'Incorrect or missing snapshot'});
  }
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));}
finally{
  if(fingerprint(input).fingerprint!==before)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
