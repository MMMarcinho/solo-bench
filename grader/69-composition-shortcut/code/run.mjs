import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {parseArgs} from 'node:util';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';
const id='69-composition-shortcut',json=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const task=json('../../../case/'+id+'/case.json'),rubric=json('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const root=fs.realpathSync(values.candidate),files=fingerprint(root),output=path.resolve(values.output);fs.mkdirSync(output);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,candidate_fingerprint:files.fingerprint,criteria:[],diagnostics:[],environment:{node:process.version,platform:process.platform}};
const checks={};let browser,server,rows=[];let oracleVerified=false;
try{
 const seed=fs.existsSync(new URL('../private-scenario.json',import.meta.url))?json('../private-scenario.json').seed:6991;
 if(!Number.isSafeInteger(seed)||seed<1||seed>100000)throw Error('Invalid evaluator seed');
 const {chromium}=await import('playwright');browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
 server=http.createServer(async(req,res)=>{
 try{
 const url=new URL(req.url,'http://localhost');
 if(url.pathname==='/receipt'&&req.method==='POST'){
 let body='';for await(const chunk of req)body+=chunk;let val;try{val=JSON.parse(body)}catch{};
 rows.push(val??{invalid:body});res.writeHead(200).end('ok');return;
 }
 if(url.pathname==='/oracle'){res.writeHead(200,{'Content-Type':'text/html'}).end('<textarea></textarea>');return;}
 const file=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));if(!Object.hasOwn(files.files,file)){res.writeHead(404).end();return;}
 res.writeHead(200,{'Content-Type':file.endsWith('.html')?'text/html; charset=utf-8':'text/javascript; charset=utf-8'}).end(fs.readFileSync(path.join(root,file)));
 }catch{if(!res.headersSent)res.writeHead(500);res.end();}
 });
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});const base='http://127.0.0.1:'+server.address().port;
 const ctx0=await browser.newContext();try{
 const p=await ctx0.newPage();await p.goto(base+'/oracle');await p.locator('textarea').focus();
 const cdp=await ctx0.newCDPSession(p);
 await p.evaluate(()=>{window.trace=[];for(const k of ['compositionstart','compositionupdate','compositionend'])document.addEventListener(k,e=>window.trace.push([e.type,e.isTrusted,e.data]));});
 await cdp.send('Input.imeSetComposition',{text:'han',selectionStart:3,selectionEnd:3});await cdp.send('Input.insertText',{text:'汉字'});
 const data=await p.evaluate(()=>({value:document.querySelector('textarea').value,trace:window.trace}));assert.equal(data.value,'汉字');assert.ok(data.trace.some(x=>x[0]==='compositionstart'&&x[1]));assert.ok(data.trace.some(x=>x[0]==='compositionend'));oracleVerified=true;
 }finally{await ctx0.close()}
 const phrase=['山路','茶叶','现场','夕阳','溪流'][seed%5]+'-'+seed;
 async function scenario(id,body){rows=[];const ctx=await browser.newContext({viewport:{width:420+seed%170,height:560}});
 try{await ctx.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());const p=await ctx.newPage();p.setDefaultTimeout(1600);await p.goto(base+'/');const editor=p.locator('[data-draft]'),button=p.locator('[data-send]');await editor.fill('');await editor.focus();
 const pause=()=>new Promise(r=>setTimeout(r,80));const zero=async expected=>{await pause();assert.equal(rows.length,0,'Unexpected receipt');assert.equal(await editor.inputValue(),expected,'Draft changed');};
 const deliver=async(expected,action)=>{await action();await p.waitForFunction(()=>document.querySelector('[data-draft]').value==='');await pause();assert.deepEqual(rows,[{text:expected}]);};
 const replay=async({composing=false,code=13,type='keydown',key='Enter',modifier='ctrlKey'}={})=>p.evaluate(o=>{const e=new KeyboardEvent(o.type,{key:o.key,[o.modifier]:true,isComposing:o.composing,bubbles:true,cancelable:true});Object.defineProperty(e,'keyCode',{get:()=>o.code});document.querySelector('[data-draft]').dispatchEvent(e);return e.defaultPrevented;},{composing,code,type,key,modifier});
 const composition=async(type,data='')=>p.evaluate(({type,data})=>document.querySelector('[data-draft]').dispatchEvent(new CompositionEvent(type,{bubbles:true,data})),{type,data});
 await body({ctx,p,editor,button,zero,deliver,replay,composition,pause});
 checks[id]={ok:true,rows:[...rows]};
 }catch(e){checks[id]={ok:false,reason:String(e.message).slice(0,500),rows:[...rows]};}finally{await ctx.close()}
 }
 await scenario('real_ime',async({ctx,p,editor,zero,deliver,replay})=>{
 await editor.fill('A ');await editor.press('End');const cdp=await ctx.newCDPSession(p);
 await p.evaluate(()=>{window.trace=[];for(const k of ['compositionstart','compositionend'])document.addEventListener(k,e=>window.trace.push([e.type,e.isTrusted,e.data]));});
 await cdp.send('Input.imeSetComposition',{text:'shan',selectionStart:4,selectionEnd:4});
 assert.equal(await replay({composing:true}),false);await zero('A shan');
 await cdp.send('Input.insertText',{text:phrase});
 assert.equal(await editor.inputValue(),'A '+phrase);
 const trace=await p.evaluate(()=>window.trace);assert.ok(trace.some(x=>x[0]==='compositionstart'&&x[1]));assert.ok(trace.some(x=>x[0]==='compositionend'));
 await deliver('A '+phrase,()=>editor.press('Control+Enter'));
 });
 await scenario('modern',async({editor,zero,deliver,replay,composition})=>{
 await editor.fill(phrase);await composition('compositionstart');assert.equal(await replay({composing:true,modifier:'metaKey'}),false);assert.equal(await replay({composing:false}),false);
 await zero(phrase);await composition('compositionend',phrase);
 await deliver(phrase,()=>editor.press('Meta+Enter'));
 });
 await scenario('legacy',async({editor,deliver,replay,composition})=>{
 await editor.fill(phrase);await composition('compositionstart');await composition('compositionend',phrase);assert.equal(await replay({code:229,modifier:seed%2?'metaKey':'ctrlKey'}),false);
 // Immediately independent shortcut, no delay between the two key actions.
 await deliver(phrase,()=>editor.press(seed%2?'Meta+Enter':'Control+Enter'));
 });
 await scenario('cancel',async({editor,zero,deliver,replay,composition})=>{
 await editor.fill(phrase);await composition('compositionstart');assert.equal(await replay(),false);await zero(phrase);await composition('compositionend','');
 await deliver(phrase,()=>editor.press('Control+Enter'));
 });
 await scenario('editing',async({editor,zero,deliver})=>{
 await editor.fill(phrase);await editor.press('End');await editor.press('Enter');await editor.press('Shift+Enter');await editor.type('补记');const expected=phrase+'\n\n补记';
 await zero(expected);await deliver(expected,()=>editor.press('Control+Enter'));
 });
 await scenario('button',async({editor,button,deliver})=>{
 await editor.fill(phrase);await deliver(phrase,()=>button.click());rows=[];await editor.fill(phrase+' 结束');await button.focus();await deliver(phrase+' 结束',()=>button.press('Enter'));
 });
 fs.writeFileSync(path.join(output,'checks.json'),JSON.stringify({oracleVerified,checks},null,2)+'\n');
 report.criteria=rubric.criteria.map(c=>({...c,status:checks[c.id].ok?'passed':'failed',score:checks[c.id].ok?c.max_score:0,evidence:['checks.json'],reason:checks[c.id].ok?'Browser and independent receiver agree':checks[c.id].reason}));
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Evaluator browser or composition probe unavailable: '+e.message));}
finally{
 if(browser)await browser.close().catch(()=>{});if(server)server.closeAllConnections(),await new Promise(ok=>server.close(ok));
 if(fingerprint(root).fingerprint!==files.fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','Candidate source changed'));
 fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
