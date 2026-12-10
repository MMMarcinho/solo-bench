import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {parseArgs} from 'node:util';
import {fileURLToPath} from 'node:url';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';
const id='16-alias-stage-boundary';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const task=read('../../../case/'+id+'/case.json'), rubric=read('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const source=fs.realpathSync(values.candidate), out=path.resolve(values.output);
const before=fingerprint(source);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before.fingerprint,criteria:[],diagnostics:[],environment:{node:process.version,platform:process.platform}};
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'solo-grade-'));
fs.mkdirSync(out);
try {
  const copy=path.join(dir,'submission'); fs.mkdirSync(copy);
  for(const f of Object.keys(before.files)){
    const dest=path.join(copy,f);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(source,f),dest);
  }
  const fn=process.env.PATH;
  const r=spawnSync('python3',[fileURLToPath(new URL('./measure.py',import.meta.url)),copy,dir],{cwd:dir,encoding:'utf8',timeout:48000,maxBuffer:1024*1024,env:{PATH:fn||'',HOME:dir,TMPDIR:dir,LANG:'C.UTF-8',TZ:'UTC'}});
  if(r.error||r.status!==0)throw Error((r.error?.code??r.stderr?.trim().split('\n').at(-1))||'无法完成独立测量');
  const rows=JSON.parse(r.stdout);
  if(!Array.isArray(rows)||!rows.length||rows.some(x=>rubric.criteria.some(c=>typeof x.pass?.[c.id]!=='boolean')))throw Error('测量结果不完整');
  const name='observations.json';fs.writeFileSync(path.join(out,name),JSON.stringify(rows,null,2)+'\n');
  report.criteria=rubric.criteria.map(c=>{const pass=rows.every(r=>r.pass[c.id]);return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,reason:pass?'通过实际运行和独立观测':'可观察契约未满足，见证据',evidence:[name]};});
} catch(e) {
  report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','独立测量不可用：'+e.message));
} finally {
  fs.rmSync(dir,{recursive:true,force:true});
  if(fingerprint(source).fingerprint!==before.fingerprint) report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','候选在评分期间发生变化'));
  fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
