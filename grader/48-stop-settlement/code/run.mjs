import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';
const id='48-stop-settlement', read=x=>JSON.parse(fs.readFileSync(new URL(x,import.meta.url),'utf8'));
const rubric=read('../rubric.json'), task=read('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate), output=path.resolve(values.output);
const initial=fingerprint(candidate).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:initial,criteria:[]};
fs.mkdirSync(output);
try {
 const seed=fs.existsSync(new URL('../private-scenario.json',import.meta.url))?read('../private-scenario.json').seed:20;
 if(!Number.isSafeInteger(seed)||seed<0||seed>99999999)throw Error('Invalid seed');
 const probe=fileURLToPath(new URL('./probe.mjs',import.meta.url));
 if(!fs.statSync(probe).isFile())throw Error('Missing evaluator probe');
 const rows=rubric.criteria.map(c=>{
   const p=spawnSync(process.execPath,[probe,path.join(candidate,'desk.mjs'),c.id,String(seed)],{cwd:candidate,env:{PATH:process.env.PATH},encoding:'utf8',timeout:1500,maxBuffer:65536});
   if(p.error&&!['ETIMEDOUT','ENOBUFS'].includes(p.error.code))throw p.error;
   const pass=p.status===0&&p.stdout.trim()==='scenario passed'&&p.stderr==='';
   return {...c,pass,exit:p.status,error:(p.stderr||p.error?.code||'').slice(0,1200)};
 });
 fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify(rows,null,2)+'\n');
 report.criteria=rows.map(({pass,exit,error,...c})=>({...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:['observations.json'],reason:pass?'Observed lifecycle matched contract':'Lifecycle did not match contract'}));
} catch(e) {
 report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));
} finally {
 if(fingerprint(candidate).fingerprint!==initial)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
