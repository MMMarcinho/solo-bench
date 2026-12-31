import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {parseArgs,isDeepStrictEqual as equal} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate), out=path.resolve(values.output), before=fingerprint(candidate);
const rubric=JSON.parse(fs.readFileSync(new URL('../rubric.json',import.meta.url)));
const suites=JSON.parse(fs.readFileSync(new URL('./examples.json',import.meta.url)));
fs.mkdirSync(out);
const report={schema_version:'1.0',case_id:rubric.case_id,task_version:'1.0.0',grader_version:rubric.grader_version,candidate_fingerprint:before.fingerprint,criteria:[],environment:{node:process.version}};
let work;
try{
 work=fs.mkdtempSync(path.join(os.tmpdir(),'inspection-'));
 const app=path.join(work,'app');fs.mkdirSync(app);
 for(const n of Object.keys(before.files)){const dst=path.join(app,n);fs.mkdirSync(path.dirname(dst),{recursive:true});fs.copyFileSync(path.join(candidate,n),dst)}
 const evidence={};
 for(const c of rubric.criteria){
  evidence[c.id]=suites[c.id].map(({input,expected},index)=>{
   const file=path.join(work,c.id+index+'.json'), bytes=JSON.stringify(input);fs.writeFileSync(file,bytes);
   const run=spawnSync(process.execPath,[path.join(app,'inspect.mjs'),file],{cwd:app,encoding:'utf8',timeout:1500,maxBuffer:524288,env:{PATH:process.env.PATH??'',HOME:work,TMPDIR:work,LANG:'C.UTF-8'}});
   if(run.error&&['ENOENT','EACCES'].includes(run.error.code))throw Error('Runtime unavailable: '+run.error.code);
   let actual=null;
   try{actual=JSON.parse(run.stdout)}catch{}
   const unchanged=fs.existsSync(file)&&fs.readFileSync(file,'utf8')===bytes;
   return {input,expected,actual,unchanged,exit:run.status,ok:run.status===0&&unchanged&&equal(actual,expected)};
  });
 }
 fs.writeFileSync(path.join(out,'observations.json'),JSON.stringify(evidence,null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>{const passed=evidence[c.id].filter(x=>x.ok).length,total=evidence[c.id].length,score=c.max_score*passed/total;return {...c,status:passed===total?'passed':passed?'partial':'failed',score,evidence:['observations.json'],reason:passed+'/'+total+' actual CLI scenarios matched'}});
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked',e.message))}
finally{
 if(work)fs.rmSync(work,{recursive:true,force:true});
 if(fingerprint(candidate).fingerprint!==before.fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during grading'));
 fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
