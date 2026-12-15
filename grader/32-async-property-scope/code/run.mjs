import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const id='32-async-property-scope';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const rubric=read('../rubric.json'),task=read('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const input=fs.realpathSync(values.candidate),output=path.resolve(values.output),before=fingerprint(input).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:[],environment:{node:process.version,platform:process.platform}};
fs.mkdirSync(output);
try {
  const fixture=new URL('../private-scenario.json',import.meta.url);
  const seed=fs.existsSync(fixture)?read('../private-scenario.json').seed:194;
  if(!Number.isSafeInteger(seed)||seed<1||seed>100000)throw Error('Invalid evaluator seed');
  const probe=fileURLToPath(new URL('./probe.mjs',import.meta.url));
  const preflight=spawnSync(process.execPath,['-e','process.stdout.write("ready")'],{encoding:'utf8',timeout:2000});
  if(preflight.status!==0||preflight.stdout!=='ready')throw Error('Node subprocess unavailable');
  const run=spawnSync(process.execPath,[probe,path.join(input,'scope.mjs'),String(seed)],{encoding:'utf8',timeout:6000,maxBuffer:262144,cwd:input,env:{PATH:process.env.PATH??''}});
  let checks={};
  if(run.status===0)try{checks=JSON.parse(run.stdout);}catch{}
  if(run.error&&run.error.code!=='ETIMEDOUT'&&run.error.code!=='ENOBUFS')throw run.error;
  fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify({checks,exitCode:run.status,signal:run.signal,diagnostic:run.stderr?.slice(0,1200)},null,2)+'\n');
  report.criteria=rubric.criteria.map(c=>{
    const row=checks?.[c.id],pass=row?.ok===true;
    return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:['observations.json'],reason:pass?'Observed descriptor and callback behavior matched':row?.reason??'Candidate did not finish the probe protocol'};
  });
} catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));}
finally{
  if(fingerprint(input).fingerprint!==before)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
