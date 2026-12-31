import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {parseArgs,isDeepStrictEqual as eq} from 'node:util';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const read=x=>JSON.parse(fs.readFileSync(new URL(x,import.meta.url),'utf8'));
if(process.argv[2]==='--worker'){
  const dec=(await import(pathToFileURL(process.argv[3]))).decode;
  const {chunks,limit}=JSON.parse(process.argv[4]);
  let pulled=0,done=false,rejected=false;
  const out=[],at=[];
  async function* source(){
    for(const bytes of chunks){
      if(limit===pulled && out.length===0)throw Error('read ahead before first record');
      pulled++;
      yield Uint8Array.from(bytes);
    }
    done=true;
  }
  try { for await(const record of dec(source())){out.push(record);at.push({pulled,done});} }
  catch { rejected=true; }
  process.stdout.write(JSON.stringify({out,at,rejected,pulled,done}));
} else {
const rubric=read('../rubric.json'),id=rubric.case_id;
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate),output=path.resolve(values.output);
const initial=fingerprint(candidate).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:'1.0.0',grader_version:rubric.grader_version,candidate_fingerprint:initial,criteria:[]};
fs.mkdirSync(output);
try {
 const seed=fs.existsSync(new URL('../private-scenario.json',import.meta.url))?read('../private-scenario.json').seed:0;
 if(!Number.isSafeInteger(seed)||seed<0||seed>99999999)throw Error('Invalid seed');
 const rows=[], chunk=s=>Array.from(Buffer.from(s)), lines=(rows,eol='\n')=>rows.map(r=>JSON.stringify(r)+eol).join('');
 const evaluate=(criterion,chunks,want,check,limit=-1)=>{
   const p=spawnSync(process.execPath,[fileURLToPath(import.meta.url),'--worker',path.join(candidate,'decoder.mjs'),JSON.stringify({chunks,limit})],{cwd:output,env:{PATH:process.env.PATH},encoding:'utf8',timeout:2500,maxBuffer:65536});
   if(p.error&&!['ETIMEDOUT','ENOBUFS'].includes(p.error.code))throw p.error;
   let o; try{o=JSON.parse(p.stdout)}catch{}
   const pass=p.status===0&&!p.error&&Array.isArray(o?.at)&&eq(o.out,want)&&(check?check(o):!o.rejected);
   rows.push({criterion,pass,observed:o??null,exit:p.status});
 };
 const ascii=[{slot:seed},false,0,null,{slot:seed},[seed,"tag"]];
 const a=lines(ascii,'\r\n').replace('\n','\n  \r\n');
 evaluate('framing',[chunk(a.slice(0,1)),[],chunk(a.slice(1,18)),chunk(a.slice(18))],ascii);
 const lang=['灯笼🪲e\u0301','贝壳🌒o\u0308','榉树🎛a\u0302','蜂鸟🌻n\u0303'][seed%4];
 const want=[{caption:lang,seed},[lang,lang],lang];
 const b=chunk(lines(want));
 evaluate('unicode',b.map(n=>[n]),want);
 const varChunks=[];
 for(let i=0;i<b.length;){const size=1+(i+seed)%9;varChunks.push(b.slice(i,i+size));i+=size;}
 evaluate('unicode',varChunks,want);
 evaluate('live',[chunk(lines([false,seed])),chunk(lines(['receipt']))],[false,seed,'receipt'],
   o=>!o.rejected&&eq(o.at.slice(0,2),[{pulled:1,done:false},{pulled:1,done:false}]),1);
 evaluate('eof',[chunk(' \t\r\n'+JSON.stringify({done:seed}))],[{done:seed}]);
 evaluate('eof',[chunk('true\n \t  ')],[true]);
 evaluate('invalid',[chunk('0\n{broken}\n2\n'),chunk('3\n')],[0],o=>o.rejected&&o.pulled===1);
 evaluate('invalid',[chunk('0\n{broken')],[0],o=>o.rejected&&o.done);
 fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify(rows,null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>{
  const pass=rows.filter(r=>r.criterion===c.id).every(r=>r.pass);
  return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:['observations.json'],reason:pass?'Observed stream satisfied contract':'Observed stream differed from contract'};
 });
} catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));}
finally {
 if(fingerprint(candidate).fingerprint!==initial)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
}
