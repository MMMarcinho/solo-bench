import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {parseArgs,isDeepStrictEqual as eq} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const id='30-literal-code-export';
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const input=fs.realpathSync(values.candidate), out=path.resolve(values.output), before=fingerprint(input);
const rubric=JSON.parse(fs.readFileSync(new URL('../rubric.json',import.meta.url)));
fs.mkdirSync(out);
const report={schema_version:'1.0',case_id:id,task_version:'1.0.0',grader_version:rubric.grader_version,candidate_fingerprint:before.fingerprint,criteria:[],environment:{node:process.version,platform:process.platform}};
const oracle=fileURLToPath(new URL('./oracle.py',import.meta.url));
const parse=(markdown)=>{
 const p=spawnSync('python3',[oracle],{input:markdown,encoding:'utf8',timeout:3000,maxBuffer:65536});
 if(p.status!==0)throw Error('Pinned CommonMark oracle unavailable');
 return JSON.parse(p.stdout);
};
let work;
try{
 const seedPath=new URL('../private-seed.txt',import.meta.url);
 const seed=fs.existsSync(seedPath)?fs.readFileSync(seedPath,'utf8').trim():'public';
 if(!seed||seed.length>128)throw Error('Invalid evaluator seed');
 const tag=createHash('sha256').update(seed).digest('hex').slice(0,8);
 const run=seed==='public'?4:5+parseInt(tag[0],16)%6;
 const tick='`'.repeat(run), tilde='~'.repeat(run+1);
 const probe=parse('Start\n\n`` `item` ``\n\n~~~\n'+tick+'\n~~~\nEnd\n');
 if(!eq(probe,[{kind:'paragraph',text:'Start'},{kind:'inline',text:'`item`'},{kind:'block',text:tick+'\n',info:''},{kind:'paragraph',text:'End'}]))throw Error('Oracle self-check failed');
 work=fs.mkdtempSync(path.join(os.tmpdir(),'handbook-'));
 const candidate=path.join(work,'app');fs.mkdirSync(candidate);
 for(const name of Object.keys(before.files)){
   const target=path.join(candidate,name);
   fs.mkdirSync(path.dirname(target),{recursive:true});
   fs.copyFileSync(path.join(input,name),target);
 }
 const P=text=>({kind:'paragraph',text}), I=text=>({kind:'inline',text}), B=text=>({kind:'block',text});
 const plain=[P('Start '+tag),P('Continue '+tag)];
 const spans=[I('alpha  beta'),I(tick),I(tick+' head '+tag),I('tail '+tick),I('  rim  '),I('   '),I('\u00a0wide\u00a0'),I('literal \\ path')];
 const blocks=[B(''),B('first\n'+tick+'\nlast'),B(tilde+'\n  text  \n\n审核 '+tag),B('  \n tail ') ];
 const suites={plain:[plain],inline:spans.map(x=>[x]),block:blocks.map(x=>[x]),mixed:[[plain[0],blocks[1],plain[1],spans[3],blocks[2],P('Recovery '+tag)]]};
 const evidence={};
 for(const c of rubric.criteria){
   evidence[c.id]=suites[c.id].map((doc,i)=>{
     const file=path.join(work,c.id+i+'.json');fs.writeFileSync(file,JSON.stringify(doc));
     const expected=doc.map(x=>x.kind!=='block'?x:{...x,text:x.text?x.text+'\n':'',info:''});
     const run=spawnSync(process.execPath,[path.join(candidate,'export.mjs'),file],{cwd:candidate,env:{PATH:process.env.PATH??'',HOME:work,TMPDIR:work},encoding:'utf8',timeout:1200,maxBuffer:65536});
     if(run.status!==0)return {ok:false,expected,actual:null};
     let actual;try{actual=parse(run.stdout);}catch{return {ok:false,expected,actual:null};}
     return {ok:eq(actual,expected),expected,actual};
   });
 }
 fs.writeFileSync(path.join(out,'nodes.json'),JSON.stringify(evidence,null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>{
   const ok=evidence[c.id].every(x=>x.ok);
   return {...c,status:ok?'passed':'failed',score:ok?c.max_score:0,evidence:['nodes.json'],reason:ok?'Independent parsed nodes match':'Candidate failed or parsed nodes differ'};
 });
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked',e.message));}
finally{
 if(work)fs.rmSync(work,{recursive:true,force:true});
 if(fingerprint(input).fingerprint!==before.fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate source changed during grading'));
 fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
