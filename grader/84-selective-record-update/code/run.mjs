import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const src=fs.realpathSync(values.candidate),out=path.resolve(values.output),before=fingerprint(src);
const rubric=JSON.parse(fs.readFileSync(new URL('../rubric.json',import.meta.url)));
fs.mkdirSync(out);
const report={schema_version:'1.0',case_id:rubric.case_id,task_version:'1.0.0',grader_version:rubric.grader_version,candidate_fingerprint:before.fingerprint,criteria:[],environment:{node:process.version,platform:process.platform}};
let work;
try{
 const py=spawnSync('python3',['-c','import sqlite3; print(sqlite3.sqlite_version)'],{encoding:'utf8',timeout:2500});
 if(py.status!==0)throw Error('Python/SQLite unavailable');
 report.environment.sqlite=py.stdout.trim();
 work=fs.mkdtempSync(path.join(os.tmpdir(),'exhibit-check-'));
 const app=path.join(work,'app');fs.mkdirSync(app);
 for(const file of Object.keys(before.files)){const dest=path.join(app,file);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(src,file),dest);}
 const p=spawnSync('python3',[fileURLToPath(new URL('./check.py',import.meta.url)),app],{encoding:'utf8',timeout:36000,maxBuffer:1024*1024});
 if(p.status!==0)throw Error('Evaluator failed: '+(p.error?.message??p.stderr.slice(0,200)));
 const suites=JSON.parse(p.stdout);
 fs.writeFileSync(path.join(out,'observations.json'),JSON.stringify(suites,null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>{
  const rows=suites[c.id];if(!Array.isArray(rows)||!rows.length)return emptyCriterion(c,'blocked','No independent observations');
  const passed=rows.every(x=>x.ok);
  return {...c,status:passed?'passed':'failed',score:passed?c.max_score:0,evidence:['observations.json'],reason:passed?'Receipts and persisted rows match every scenario':'Candidate response or stored rows differ'};
 });
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked',e.message));}
finally{
 if(work)fs.rmSync(work,{recursive:true,force:true});
 if(fingerprint(src).fingerprint!==before.fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed'));
 fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
