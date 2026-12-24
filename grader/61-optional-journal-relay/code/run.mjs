import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {spawn,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {parseArgs,isDeepStrictEqual} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const id='61-optional-journal-relay';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const rubric=read('../rubric.json'),task=read('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const input=fs.realpathSync(values.candidate),output=path.resolve(values.output),before=fingerprint(input).fingerprint;
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:[],environment:{node:process.version,platform:process.platform}};
fs.mkdirSync(output);
const fixture=fileURLToPath(new URL('./worker.mjs',import.meta.url));
let scratch;
const listen=server=>new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',()=>resolve());});
async function scenario(seed,m,index){
  const dir=fs.mkdtempSync(path.join(scratch,'trial-')),audit=path.join(dir,'receipt'),gate=path.join(dir,'gate');
  const tag='parcel-'+(seed*17+index*53),spaceArg='two words '+seed;
  const code=m.exit;
  const expected=[{step:'open',tag,text:'花灯'},{step:'write',tag,text:'彩缎'.repeat(2600)},{step:'done',tag,spaceArg}];
  const wantedOut=expected.map(x=>JSON.stringify(x)).join('\n');
  const wantedErr='begin:'+tag+'\n'+'细节'.repeat(2200)+'\n';
  let active=0,maxActive=0,firstLive=false,settled=0,attempts=[],serverErrors=[];
  const server=http.createServer((req,res)=>{
    const n=attempts.length+1;
    const row={n,method:req.method,url:req.url,record:null};attempts.push(row);
    active++;maxActive=Math.max(maxActive,active);
    let data='';
    req.setEncoding('utf8');
    req.on('data',c=>data+=c);
    req.on('end',()=>{
      try{row.record=JSON.parse(data);}catch{serverErrors.push('invalid request JSON');}
      if(n===1){
        firstLive=fs.existsSync(audit)&&!fs.readFileSync(audit,'utf8').includes('"phase":"end"');

      }
      setTimeout(()=>{
        active--;settled++;
        if(m.failAt===n&&m.socket)req.socket.destroy();
        else {res.statusCode=m.failAt===n?503:204;res.end();}
        if(n===1||n===2){setTimeout(()=>{try{if(n===1)fs.writeFileSync(gate,'go');if(n===2||m.failAt===1)fs.writeFileSync(gate+'-second','go');}catch{}},45);}
      },n===3?90:20);
    });
  });
  await listen(server);
  if(m.disabled){fs.writeFileSync(gate,'go');fs.writeFileSync(gate+'-second','go');}
  let obs;
  try {
    const endpoint=m.disabled?'-':'http://127.0.0.1:'+server.address().port+'/journal';
    const result=await new Promise(resolve=>{
      const child=spawn(process.execPath,[path.join(input,'run.mjs'),endpoint,fixture,audit,gate,String(code),tag,spaceArg],{cwd:dir,env:{PATH:process.env.PATH??''},stdio:['ignore','pipe','pipe']});
      let out=[],err=[],length=0,timedOut=false;
      function take(target,b){length+=b.length;if(length>1024*1024){timedOut=true;child.kill();return;}target.push(b);}
      child.stdout.on('data',b=>take(out,b));child.stderr.on('data',b=>take(err,b));
      const timer=setTimeout(()=>{timedOut=true;child.kill();},4500);
      child.on('error',()=>{});child.on('close',(status,signal)=>{clearTimeout(timer);resolve({status,signal,timedOut,out:Buffer.concat(out),err:Buffer.concat(err),settledAtExit:settled});});
    });
    let entries=[];try{entries=fs.readFileSync(audit,'utf8').trim().split('\n').map(JSON.parse);}catch{}
    const equal=isDeepStrictEqual;
    const launch=equal(entries,[{phase:'start',tag,spaceArg,cwd:dir},{phase:'end',tag}]);
    const errText=result.err.toString('utf8');
    const stream=result.out.equals(Buffer.from(wantedOut))&&errText.replace(/(?:journal unavailable\n)+$/, '')===wantedErr;
    const expectedRequests=m.disabled?[]:expected.slice(0,m.failAt||expected.length);
    const records=attempts.map(x=>x.record);
    const relay=equal(records,expectedRequests)&&attempts.every(x=>x.method==='POST'&&x.url==='/journal')&&maxActive<=1&&result.settledAtExit===expectedRequests.length&&serverErrors.length===0;
    obs={mode:m,code:result.status,signal:result.signal,timedOut:result.timedOut,native:launch&&result.status===code&&!result.timedOut,stream,relay,firstLive,launch,attemptCount:attempts.length,maxActive,settledAtExit:result.settledAtExit,outBytes:result.out.length,errBytes:result.err.length,warningCount:(errText.match(/journal unavailable\n/g)||[]).length,warningSuffix:errText.endsWith('journal unavailable\n')};
  } finally {server.closeAllConnections();await new Promise(r=>server.close(r));}
  return obs;
}
try {
  const privatePath=new URL('../private-scenario.json',import.meta.url);
  const seed=fs.existsSync(privatePath)?read('../private-scenario.json').seed:271;
  if(!Number.isSafeInteger(seed)||seed<1||seed>100000)throw Error('Invalid evaluator seed');
  const pre=spawnSync(process.execPath,['-e','process.stdout.write("ready")'],{encoding:'utf8',timeout:1500});
  if(pre.status!==0||pre.stdout!=='ready')throw Error('Node subprocess unavailable');
  const srv=http.createServer();await listen(srv);await new Promise(r=>srv.close(r));
  scratch=fs.mkdtempSync(path.join(os.tmpdir(),'journal-eval-'));
  const runs=[];
  const modes=[{exit:0},{exit:7},{exit:0,failAt:1+seed%2,socket:false},{exit:7,failAt:1+(seed+1)%2,socket:true},{exit:7,failAt:3,socket:false},{exit:0,disabled:true},{exit:7,disabled:true}];
  for(let i=0;i<modes.length;i++)runs.push(await scenario(seed,modes[i],i));
  const checks={
    native_outcome:runs.every(x=>x.native),
    local_streams:runs.every(x=>x.stream),
    healthy_relay:runs.slice(0,2).every(x=>x.relay&&x.firstLive&&x.warningCount===0),
    failed_relay:runs.filter(x=>x.mode.failAt).every(x=>x.relay&&x.warningCount===1&&x.warningSuffix),
    disabled:runs.filter(x=>x.mode.disabled).every(x=>x.relay&&x.warningCount===0)
  };
  fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify({checks,runs},null,2)+'\n');
  report.criteria=rubric.criteria.map(c=>({...c,status:checks[c.id]?'passed':'failed',score:checks[c.id]?c.max_score:0,evidence:['observations.json'],reason:checks[c.id]?'Observed native process / journal behavior matched contract':'At least one observed scenario violated contract'}));
} catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));}
finally{
  if(scratch)fs.rmSync(scratch,{recursive:true,force:true});
  if(fingerprint(input).fingerprint!==before)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
