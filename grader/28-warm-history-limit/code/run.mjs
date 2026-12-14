import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { parseArgs,isDeepStrictEqual as equal } from 'node:util';
import { fingerprint,emptyCriterion } from '../../shared/core.mjs';

const id='28-warm-history-limit';
const read=url=>JSON.parse(fs.readFileSync(new URL(url,import.meta.url)));
const rubric=read('../rubric.json'), task=read('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const input=fs.realpathSync(values.candidate), output=path.resolve(values.output);
const before=fingerprint(input);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before.fingerprint,criteria:[],environment:{node:process.version,platform:process.platform}};
fs.mkdirSync(output);
const evidence='requests.json', trials=[];
let work,server;
const requests=[];
let status=200;
const response='receipt: local only';
function exec(args,cwd){
  return new Promise((resolve,reject)=>{
    const p=spawn(process.execPath,args,{cwd,env:{PATH:process.env.PATH??'',HOME:work,TMPDIR:work},stdio:['ignore','pipe','ignore']});
    let stdout='',timedOut=false;
    p.stdout.setEncoding('utf8').on('data',x=>{stdout=(stdout+x).slice(0,8192);});
    const timer=setTimeout(()=>{timedOut=true;p.kill('SIGKILL');},2200);
    p.once('error',e=>{clearTimeout(timer);reject(e);});
    p.once('close',(code,signal)=>{clearTimeout(timer);resolve({code,signal,timedOut,stdout});});
  });
}
try{
  if(Number(process.versions.node.split('.')[0])<20) throw Error('Node 20+ required');
  const p=new URL('../private-seed.txt',import.meta.url);
  const seed=fs.existsSync(p)?fs.readFileSync(p,'utf8').trim():null;
  if(seed!==null&&(!seed||seed.length>256))throw Error('invalid evaluator seed');
  const value=(v)=>seed===null?v:v.split('').reverse().join('')+'-'+createHash('sha256').update(seed+'\0'+v).digest('hex').slice(0,10);
  work=fs.mkdtempSync(path.join(os.tmpdir(),'solo-notes-'));
  const copy=path.join(work,'app'), data=path.join(work,'fixture');
  fs.mkdirSync(copy); fs.mkdirSync(data);
  for(const name of Object.keys(before.files)){
    const dest=path.join(copy,name);
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.copyFileSync(path.join(input,name),dest);
  }
  server=createServer((req,res)=>{
    let s='',tooBig=false;
    req.setEncoding('utf8').on('data',x=>{if(s.length+x.length<32768)s+=x;else tooBig=true;});
    req.on('end',()=>{
      let body=null;
      if(!tooBig)try{body=JSON.parse(s);}catch{}
      requests.push({method:req.method,url:req.url,body});
      res.writeHead(tooBig?413:status,{'connection':'close'});
      res.end(response);
    });
  });
  await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok);});
  const endpoint='http://127.0.0.1:'+server.address().port+'/notes';
  const probe=await exec(['-e','fetch(process.argv[1],{method:"POST",body:"{}"}).then(r=>r.text()).then(console.log)',endpoint],copy);
  if(probe.code!==0||probe.stdout.trim()!==response||requests.length!==1)throw Error('loopback probe failed');
  const items=['Ash 北','Slate','Ash 北','Glass',...(seed===null?[]:['Iris','Jet'])].map(value);
  const pref=value('Use metric units 测试'), fixture=n=>path.join(data,n+'.json');
  const names=['archive','warm','settings'], save=(n,x)=>fs.writeFileSync(fixture(n),JSON.stringify(x,null,2)+'\n');
  save('archive',items);save('warm',items);
  function snap(){
    return names.map(n=>{
      try{const st=fs.statSync(fixture(n),{bigint:true});return [String(st.mtimeNs),fs.readFileSync(fixture(n),'utf8')];}
      catch(e){return [e.code];}
    });
  }
  async function trial(group,limit,preference=pref,want=200){
    save('settings',{limit,preference});
    const init=snap(), offset=requests.length;
    status=want;
    const prompt=value('next note '+trials.length);
    const expected={prompt,preference,history:items.slice(0,limit)};
    const result=await exec([path.join(copy,'send.mjs'),data,endpoint,prompt],copy);
    const got=requests.slice(offset);
    const req=got.length===1&&got[0].method==='POST'&&got[0].url==='/notes'&&equal(got[0].body,expected);
    const stderrCode=want===200 ? result.code===0&&result.stdout===response : result.code>0;
    const live=got.length===1&&got[0].method==='POST'&&got[0].url==='/notes';
    trials.push({group,limit,want,expected,got,result,req,readonly:live&&equal(init,snap()),transport:live&&stderrCode&&!result.timedOut&&!result.signal});
  }
  await trial('prefix',4); await trial('prefix',seed===null?1:2);
  await trial('zero',0);
  save('warm',[]);
  await trial('restore',seed===null?2:3);
  await trial('restore',items.length+3,'');
  await trial('transport',0,pref,503);
  fs.writeFileSync(path.join(output,evidence),JSON.stringify(trials,null,2)+'\n');
  report.criteria=rubric.criteria.map(c=>{
    let pass=c.id==='readonly'?trials.every(t=>t.readonly):c.id==='transport'?trials.every(t=>t.transport):trials.filter(t=>t.group===c.id).every(t=>t.req);
    return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:[evidence],reason:pass?'实际请求与状态满足契约':'实际请求、退出或文件状态不符，见逐次记录'};
  });
}catch(e){
  report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','运行环境或证据不可用：'+e.message));
}finally{
  server?.closeAllConnections(); server?.close();
  if(work)fs.rmSync(work,{recursive:true,force:true});
  if(fingerprint(input).fingerprint!==before.fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','候选源码在评分过程中发生变化'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
