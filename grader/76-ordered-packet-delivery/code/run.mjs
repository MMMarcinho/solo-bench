import fs from 'node:fs';
import path from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {createServer} from 'node:http';
import {parseArgs} from 'node:util';
import {isDeepStrictEqual} from 'node:util';
import {fingerprint,emptyCriterion} from '../../shared/core.mjs';
const id='76-ordered-packet-delivery';
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const rubric=read('../rubric.json'),task=read('../../../case/'+id+'/case.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'}}});
const candidate=fs.realpathSync(values.candidate),output=path.resolve(values.output),before=fingerprint(candidate).fingerprint;
fs.mkdirSync(output,{recursive:true});
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:before,criteria:[],environment:{node:process.version,platform:process.platform}};
const evidence={};
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function fixtures(seed){
 let s=seed;const rnd=()=>{s=(s*48271)%2147483647;return s;};
 const name=()=> 'r-'+rnd().toString(36);
 const asset={};
 function add(mime,ms=0,status=200,broken=false){
   const key=name(),bytes=Buffer.from(Array.from({length:5+rnd()%21},()=>rnd()%256));
   asset[key]={mime,ms,status,broken,bytes};return key;
 }
 const png=add(' Image/PNG ; charset=binary',55),jpeg=add('image/jpeg',0),gif=add('image/gif',12),webp=add('IMAGE/WEBP',1),bad=add('text/plain'),fail=add('image/png',0,503),broken=add('image/png',2,200,true),missing=name();
 const sample='  观测-'+name()+'\n  ';
 const t=text=>({type:'text',text}), img=asset=>({type:'image',asset});
 const im=(key,mime)=>({type:'image',mime,base64:asset[key].bytes.toString('base64')});
 const pack=(blocks,expected,reason=null,reject=false)=>({id:name(),blocks,expected,reason,reject});
 const next='继续 '+name(), plain='记录 '+name();
 const pairs=[[img(png),im(png,'image/png')],[t(plain),t(plain)],[img(jpeg),im(jpeg,'image/jpeg')],[img(png),im(png,'image/png')],[t(' '),null],[img(gif),im(gif,'image/gif')],[img(webp),im(webp,'image/webp')]];
 if(seed%2===0)pairs.reverse();
 const offset=rnd()%pairs.length;const ordered=pairs.slice(offset).concat(pairs.slice(0,offset));
 const cases={
  text_exact:[pack([t(sample),t(' '),t('\t\n'),t(next),t(sample)],[t(sample),t(next),t(sample)])],
  mixed_order:[pack(ordered.map(pair=>pair[0]),ordered.flatMap(pair=>pair[1]?[pair[1]]:[]))],
  unsupported:[pack([t(sample),img(jpeg),{type:'audio',asset:png}],null,'unsupported'),pack([img(png),t(sample),img(bad)],null,'unsupported'),pack([img(gif)],[im(gif,'image/gif')])],
  read_failure:[pack([img(webp),t(sample),img(missing)],null,'missing'),pack([t(sample),img(png),img(fail)],null,'read-error'),pack([img(jpeg),img(broken)],null,'read-error'),pack([img(png)],[im(png,'image/png')])],
  settle:[pack([t(' '),t('\n\t')],null,'empty'),pack([],null,'empty'),pack([img(webp)],[im(webp,'image/webp')],'delivery-error',true),pack([t(plain)],[t(plain)])]
 };
 return {asset,cases};
}
async function scenario(asset,rows){
 const posts=[],requests=[],unexpected=[],settled=new Set(),early=[];
 const server=createServer(async(req,res)=>{
   try{
    if(req.method==='GET'&&req.url.startsWith('/assets/')){
      const key=req.url.slice(8),a=asset[key];requests.push(key);
      if(!a){res.writeHead(404).end();return;}
      await delay(a.ms);
      if(a.broken){res.writeHead(200,{'Content-Type':a.mime,'Content-Length':a.bytes.length+50});res.write(a.bytes);await delay(5);res.destroy();return;}
      res.writeHead(a.status,{'Content-Type':a.mime}).end(a.bytes);return;
    }
    if(req.method==='POST'&&req.url==='/receive'){
      const chunks=[];for await(const chunk of req)chunks.push(chunk);
      let body=null;try{body=JSON.parse(Buffer.concat(chunks).toString());}catch{}
      posts.push({body,mime:req.headers['content-type']??''});
      let row=rows.find(r=>r.id===body?.id);await delay(24);
      if(row)settled.add(row.id);
      res.writeHead(row?.reject?503:201).end('received');return;
    }
    unexpected.push({method:req.method,url:req.url});res.writeHead(404).end();
   }catch{res.destroy();}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 let child,run;
 try{
   run=await new Promise(resolve=>{
    const {port}=server.address();
    child=spawn(process.execPath,[path.join(candidate,'forward.mjs'),'http://127.0.0.1:'+port],{cwd:candidate,stdio:['pipe','pipe','pipe'],env:{PATH:process.env.PATH??''}});
    let stdout='',stderr='',tail='',done=false;
    const finish=result=>{if(done)return;done=true;clearTimeout(timer);resolve({...result,stdout,stderr});};
    const timer=setTimeout(()=>{child.kill('SIGKILL');finish({timeout:true});},8000);
    child.on('error',e=>finish({spawnError:e.message}));
    child.stdout.setEncoding('utf8');child.stdout.on('data',buf=>{
      stdout+=buf.toString();tail+=buf.toString();
      for(let i=tail.indexOf('\n');i>=0;i=tail.indexOf('\n')){
       let line=tail.slice(0,i);tail=tail.slice(i+1);
       try{let obj=JSON.parse(line),row=rows.find(r=>r.id===obj.id);if(row?.expected&&!settled.has(obj.id))early.push(obj.id);}catch{}
      }
      if(stdout.length>100000)child.kill('SIGKILL');
    });
    child.stderr.on('data',buf=>{if(stderr.length<2000)stderr+=buf.toString();});
    child.on('close',(code,signal)=>finish({code,signal}));
    child.stdin.on('error',()=>{});
    child.stdin.end(rows.map(({id,blocks})=>JSON.stringify({id,blocks})).join('\n')+'\n');
   });
 }finally{
   server.closeAllConnections();await new Promise(resolve=>server.close(resolve));
 }
 if(run.spawnError)throw Error(run.spawnError);
 let receipts;try{receipts=run.stdout.trim().split('\n').map(x=>JSON.parse(x));}catch{receipts=null;}
 const expectedReceipts=rows.map(({id,reason})=>reason?{id,ok:false,reason}:{id,ok:true});
 const expectedPosts=rows.filter(x=>x.expected).map(({id,expected})=>({id,blocks:expected}));
 const ok=run.code===0&&isDeepStrictEqual(receipts,expectedReceipts)&&isDeepStrictEqual(posts.map(x=>x.body),expectedPosts)&&posts.every(x=>x.mime.split(';')[0].trim().toLowerCase()==='application/json')&&unexpected.length===0&&early.length===0;
 return {ok,expectedReceipts,receipts,expectedPosts,posts,requests,unexpected,early,exitCode:run.code,timeout:run.timeout??false,stderr:run.stderr.slice(0,1000)};
}
try{
 const seed=17421; // 固定的公开校准样本
 const chk=spawnSync(process.execPath,['-e','process.stdout.write("ready")'],{encoding:'utf8',timeout:2000});
 if(chk.status!==0||chk.stdout!=='ready')throw Error('Node process unavailable');
 const {asset,cases}=fixtures(seed);
 for(const c of rubric.criteria){
   const row=await scenario(asset,cases[c.id]);evidence[c.id]=row;
   report.criteria.push({...c,status:row.ok?'passed':'failed',score:row.ok?c.max_score:0,reason:row.ok?'Observed request body and receipt matched':'Actual loopback delivery or receipt differs',evidence:['observations.json']});
 }
 fs.writeFileSync(path.join(output,'observations.json'),JSON.stringify(evidence,null,2)+'\n');
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator unavailable: '+e.message));}
finally{
 if(fingerprint(candidate).fingerprint!==before)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate changed during evaluation'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
 process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
