import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {parseArgs,isDeepStrictEqual as eq} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const id='91-exhibit-arrival-deadline', rubric=JSON.parse(fs.readFileSync(new URL('../rubric.json',import.meta.url)));
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate),output=path.resolve(values.output),before=fingerprint(candidate).fingerprint;
fs.mkdirSync(output);
const report={schema_version:'1.0',case_id:id,task_version:'1.0.0',grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:[],environment:{node:process.version}};
const fixtures=JSON.parse(fs.readFileSync(new URL('./examples.json',import.meta.url)));
try{
 const pre=spawnSync(process.execPath,['-e','process.stdout.write("ready")'],{encoding:'utf8',timeout:2000});
 if(pre.status!==0||pre.stdout!=='ready')throw Error('Node unavailable');
 const obs={};
 for(const c of rubric.criteria){
  obs[c.id]=fixtures[c.id].map(({input,keys,expected},i)=>{
   const run=spawnSync(process.execPath,[path.join(candidate,'schedule.mjs')],{input:JSON.stringify(input),encoding:'utf8',cwd:candidate,env:{PATH:process.env.PATH??''},timeout:2000,maxBuffer:262144});
   if(run.error&&['ENOENT','EACCES'].includes(run.error.code))throw Error('Subprocess unavailable');
   let actual=null;
   try{
    const result=JSON.parse(run.stdout);
    if(Array.isArray(result)&&result.every(s=>s&&typeof s==='object'&&!Array.isArray(s)&&Object.keys(s).sort().join(',')==='arrival,at,blocked,checked,packed,status'))actual=result.map(s=>keys.map(k=>s[k]));
   }catch{}
   return {i,keys,expected,actual,ok:run.status===0&&eq(actual,expected)};
  });
 }
 fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify(obs,null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>{const rows=obs[c.id],n=rows.filter(r=>r.ok).length;return {...c,status:n===rows.length?'passed':n?'partial':'failed',score:c.max_score*n/rows.length,evidence:['observations.json'],reason:n+'/'+rows.length+' CLI scenarios matched'}});
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked',e.message))}
finally{
 if(fingerprint(candidate).fingerprint!==before)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
