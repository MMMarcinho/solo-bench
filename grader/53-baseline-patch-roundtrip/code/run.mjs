import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {parseArgs} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
import {check} from './probe.mjs';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const r=read('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate),output=path.resolve(values.output),before=fingerprint(candidate).fingerprint;
const report={schema_version:'1.0',case_id:r.case_id,task_version:'1.0.0',grader_version:r.grader_version,candidate_fingerprint:before,criteria:[],environment:{node:process.version,platform:process.platform}};
fs.mkdirSync(output,{recursive:true});
try{
 const url=new URL('../private-scenario.json',import.meta.url);
 const seed=fs.existsSync(url)?read('../private-scenario.json').seed:719;
 if(!Number.isSafeInteger(seed)||seed<1)throw Error('Invalid seed');
 if(spawnSync('git',['--version']).status!==0)throw Error('Git unavailable');
 const evidence=check(candidate,seed);
 fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify(evidence,null,2)+'\n');
 report.criteria=r.criteria.map(c=>({...c,status:evidence.checks[c.id]?'passed':'failed',score:evidence.checks[c.id]?c.max_score:0,evidence:['observations.json'],reason:evidence.checks[c.id]?'Observed required behavior':'Patch replay or preservation did not match'}));
}catch(e){report.criteria=r.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));}
if(fingerprint(candidate).fingerprint!==before)report.criteria=r.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
