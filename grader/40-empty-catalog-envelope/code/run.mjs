import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {parseArgs,isDeepStrictEqual as equal} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';
const id='40-empty-catalog-envelope', read=x=>JSON.parse(fs.readFileSync(new URL(x,import.meta.url),'utf8'));
const rubric=read('../rubric.json'), task=read('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate), output=path.resolve(values.output);
const initial=fingerprint(candidate).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:initial,criteria:[]};
fs.mkdirSync(output);
let tmp;
try{
 const seed=fs.existsSync(new URL('../private-scenario.json',import.meta.url))?read('../private-scenario.json').seed:0;
 if(!Number.isSafeInteger(seed)||seed<0||seed>99999999)throw Error('Invalid seed');
 tmp=fs.mkdtempSync(path.join(os.tmpdir(),'equipment catalogue '));
 const prefix=['Mallet','Plane','Clamp','Saw'][seed%4], unmatched=['Socket','Marking gauge','Drill bit','Bench dog','Awl','Rasp','Chisel'][seed%7];
 const populated=[
   {code:'z'+seed,label:prefix+' brass',capacity:seed},
   {code:'a'+seed,label:'Copper mallet & '+prefix.toUpperCase(),notes:['clean',unmatched]},
   {code:unmatched+'-'+seed,label:'Bench brush'}
 ];
 if(seed%2)populated.reverse();
 const paths={full:path.join(tmp,'full.json'),empty:path.join(tmp,'empty.json'),broken:path.join(tmp,'broken.json'),shape:path.join(tmp,'shape.json'),missing:path.join(tmp,'missing.json')};
 const originals={full:JSON.stringify(populated),empty:'[]',broken:'[',shape:JSON.stringify([populated[0],{code:'missing-label'}])};
 for(const [key,value] of Object.entries(originals))fs.writeFileSync(paths[key],value);
 const checks=[];
 const inspect=(criterion,file,args,want,mode='json')=>{
   const p=spawnSync(process.execPath,[path.join(candidate,'catalog.mjs'),...args],{cwd:tmp,env:{PATH:process.env.PATH,CATALOG_FILE:paths[file]},encoding:'utf8',timeout:1500,maxBuffer:65536});
   if(p.error&&!['ETIMEDOUT','ENOBUFS'].includes(p.error.code))throw p.error;
   let observed=p.stdout;
   if(mode==='json')try{observed=JSON.parse(observed)}catch{observed=null}
   const stable=Object.keys(paths).every(k=>k==='missing'?!fs.existsSync(paths[k]):fs.existsSync(paths[k])&&fs.readFileSync(paths[k],'utf8')===originals[k]);
   const pass=!p.error&&!p.signal&&stable&&(mode==='error'?p.status>0&&p.stdout===''&&Boolean(p.stderr?.trim()):p.status===0&&p.stderr===''&&(mode==='human'?p.stdout?.replace(/\r?\n$/,'')===want:equal(observed,want)));
   checks.push({criterion,file,args,pass,observed,exit:p.status,stable});
 };
 inspect('empty_store','empty',['all','--json'],[]);
 inspect('empty_store','empty',['find',prefix,'--json'],[]);
 const hit=populated.filter(row=>row.label.toLowerCase().includes(prefix.toLowerCase()));
 if(seed)inspect('filtered_empty','full',['find',unmatched.toUpperCase(),'--json'],[]);
 inspect('nonempty','full',['find',' '+prefix.toUpperCase()+' ','--json'],hit);
 inspect('filtered_empty','full',['find',unmatched,'--json'],[]);
 inspect('nonempty','full',['all','--json'],populated);
 for(const flags of [[],['--json']]){
   for(const [file,args] of [['missing',['all']],['broken',['all']],['shape',['find','brush']],['full',['find',' ']],['full',['unknown']]])
     inspect('failure',file,[...args,...flags],null,'error');
 }
 inspect('human','empty',['all'],'No matching equipment.','human');
 inspect('human','full',['find',unmatched],'No matching equipment.','human');
 inspect('human','full',['all'],populated.map(r=>r.code+'\t'+r.label).join('\n'),'human');
 fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify(checks,null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>{
   const tests=checks.filter(r=>r.criterion===c.id);
   const pass=tests.length>0&&tests.every(r=>r.pass);
   return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:['observations.json'],reason:pass?'Process and catalogue matched contract':'Observed outcome did not match contract'};
 });
} catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));}
finally{
 if(tmp)fs.rmSync(tmp,{recursive:true,force:true});
 if(fingerprint(candidate).fingerprint!==initial)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
