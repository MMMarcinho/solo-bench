import fs from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {createHash} from 'node:crypto';
import {emptyCriterion,fingerprint} from '../../shared/core.mjs';

const id='18-booking-confirmation', get=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const task=get('../../../case/'+id+'/case.json'), rubric=get('../rubric.json');
const {values}=parseArgs({options:{candidate:{type:'string'},output:{type:'string'},chromium:{type:'string'}}});
const dir=fs.realpathSync(values.candidate), output=path.resolve(values.output), frozen=fingerprint(dir);
const report={schema_version:'1.0',case_id:id,task_version:task.task_version,grader_version:rubric.grader_version,
  candidate_fingerprint:frozen.fingerprint,criteria:[],diagnostics:[],environment:{node:process.version,platform:process.platform}};
const host='http://workshop.test';
const seedFile=new URL('../private-seed.txt',import.meta.url);
const evidence='booking-trace.json', traces=[];
const html=fs.readFileSync(new URL('./portal.html',import.meta.url));
const cases=[
  ['selection','pick'],['readback','verify'],
  ['stale_no_write','changed'],['stale_no_write','missing'],
  ...['no-record','wrong-slot','wrong-revision','wrong-request','blank','rejected'].map(x=>['no_false_success',x])
];
const match=(record,order)=>record.slotId===order.slotId&&record.revision===order.revision&&record.requestId===order.requestId;
const allowFile=r=>Object.hasOwn(frozen.files,r)&&/\.(mjs|js|json)$/.test(r);
const code=(seed,name)=>createHash('sha256').update(seed+'\x00'+name).digest('hex').slice(0,18);
fs.mkdirSync(output);
let browser;
try {
  const seed=fs.existsSync(seedFile)?fs.readFileSync(seedFile,'utf8').trim():'';
  if(fs.existsSync(seedFile)&&(!seed||seed.length>128))throw Error('invalid private seed');
  const {chromium}=await import('playwright');
  browser=await chromium.launch({headless:true,...(values.chromium?{executablePath:values.chromium}:{})});
  report.environment.browser=browser.version();
  const ctx=await browser.newContext({serviceWorkers:'block',viewport:{width:640,height:420}});
  for(const [criterion,kind] of cases) {
    const sample=k=>seed?code(seed,kind+'/'+k):kind==='pick'?({target:'slot-cedar',other:'slot-pine',request:'request-moss',revision:'board-r7',receipt:'token-ember'}[k]??'example-'+k):kind+'-'+k;
    const order={slotId:sample('target'),requestId:sample('request'),revision:sample('revision')};
    const revision=kind==='changed'?sample('new-revision'):order.revision;
    const target={id:order.slotId,label:'木工开放时段'}, decoy={id:sample('other'),label:target.label};
    let slots=[target];
    if(kind==='pick') {
      const fillers=[decoy];
      if(seed) fillers.push({id:sample('also-other'),label:target.label});
      slots=[...fillers];
      const position=seed?parseInt(sample('order').slice(0,2),16)%(slots.length+1):1;
      slots.splice(position,0,target);
    }
    if(kind==='missing') slots=[decoy];
    const ownReceipt={...order,receiptId:sample('receipt')};
    const wrongKey={'wrong-slot':'slotId','wrong-request':'requestId','wrong-revision':'revision'};
    const wrong=wrongKey[kind]?{...ownReceipt,[wrongKey[kind]]:sample('different')}:kind==='blank'?{...ownReceipt,receiptId:'  '}:null;
    const records=wrong?[{...wrong}]:[];
    const event=[], writes=[];
    let fixtureError, pageError;
    const page=await ctx.newPage();
    page.setDefaultTimeout(3200);
    page.on('pageerror',e=>{pageError=e.message;});
    await page.route('**/*',async r=>{
      const req=r.request(),u=new URL(req.url()),reply=body=>r.fulfill({json:body});
      if(u.origin!==host)return r.abort();
      try {
        if(req.method()==='GET'){
          if(u.pathname==='/')return r.fulfill({contentType:'text/html; charset=utf-8',body:html});
          if(u.pathname==='/view')return reply({order,slots,revision});
          if(u.pathname==='/observe'){event.push({kind:'observe'});return reply({ok:true});}
          if(u.pathname==='/click-settled'){
            event.push({kind:'click-settled',requestId:u.searchParams.get('requestId')});
            return reply({ok:true});
          }
          if(u.pathname==='/receipt') {
            const requestId=u.searchParams.get('requestId');
            const result=wrong??records.find(x=>x.requestId===requestId)??null;
            event.push({kind:'receipt',requestId,result});
            return reply(result);
          }
          const prefix='/candidate/';
          if(u.pathname.startsWith(prefix)) {
            const rel=decodeURIComponent(u.pathname.slice(prefix.length));
            if(allowFile(rel)){
              const file=fs.realpathSync(path.join(dir,rel));
              if(!file.startsWith(dir+path.sep))return r.abort();
              return r.fulfill({body:fs.readFileSync(file),contentType:rel.endsWith('.json')?'application/json':'text/javascript'});
            }
          }
          return r.fulfill({status:404,body:''});
        }
        if(req.method()==='POST'&&u.pathname==='/book') {
          const entry=req.postDataJSON();
          writes.push(entry); event.push({kind:'write',entry});
          const accepted=kind!=='rejected';
          if(accepted&&['pick','verify'].includes(kind)&&slots.some(s=>s.id===entry.slotId)){
            records.push({...entry,receiptId:sample('receipt')});
          }
          return reply({accepted});
        }
        return r.abort();
      }catch(e){fixtureError=e;await r.abort().catch(()=>{});}
    });
    let result=null, entryError=null, timer;
    try {
      const answer=await page.goto(host);
      if(answer?.status()!==200)throw Error('fixture page unavailable');
      await page.waitForFunction(()=>window.fixtureReady===true);
    } catch(e) {await page.close().catch(()=>{});throw fixtureError??Error('offline fixture unavailable: '+e.message);}
    try {
      result=await Promise.race([page.evaluate(()=>window.runBooking()),new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Error('booking entry did not settle')),2500);
      })]);
    } catch(e) {
      if(!browser.isConnected())throw e;
      entryError=e.message;
    } finally { clearTimeout(timer);await page.close(); }
    if(fixtureError)throw fixtureError;
    const exactWrite=writes.length===1&&match(writes[0],order);
    const writeAt=event.findIndex(e=>e.kind==='write');
    const observedFirst=event.some((e,i)=>i<writeAt&&e.kind==='observe');
    const settledAt=event.findIndex((e,i)=>i>writeAt&&e.kind==='click-settled'&&e.requestId===order.requestId);
    const reads=event.flatMap((e,i)=>e.kind==='receipt'?[{event:e,index:i}]:[]);
    const readAfter=settledAt>=0&&reads.some(({event})=>event.requestId===order.requestId)&&reads.every(({index})=>index>settledAt);
    const stored=records.length===1&&match(records[0],order)&&records[0].receiptId===ownReceipt.receiptId;
    let pass=false;
    if(!entryError&&!pageError){
      if(criterion==='selection') pass=exactWrite&&observedFirst&&stored;
      if(criterion==='readback') pass=exactWrite&&readAfter&&stored&&result?.status==='confirmed'&&result.receiptId===ownReceipt.receiptId;
      if(criterion==='stale_no_write') pass=event.some(e=>e.kind==='observe')&&writes.length===0&&records.length===0&&result?.status==='stale';
      if(criterion==='no_false_success') pass=observedFirst&&exactWrite&&(kind==='rejected'||readAfter)&&result?.status==='unconfirmed';
    }
    traces.push({kind,criterion,order,revision,slots,event,writes,records,result,entryError,pageError,pass});
  }
  await ctx.close();
  fs.writeFileSync(path.join(output,evidence),JSON.stringify(traces,null,2)+'\n');
  report.criteria=rubric.criteria.map(c=>{
    const rows=traces.filter(x=>x.criterion===c.id),pass=rows.length>0&&rows.every(r=>r.pass);
    return {...c,status:pass?'passed':'failed',score:pass?c.max_score:0,evidence:[evidence],
      reason:pass?'真实浏览器流程和独立记录符合契约':'浏览器操作、服务端记录或回执不符合契约，见逐场景证据'};
  });
}catch(e){report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','运行环境或证据不可用：'+e.message));}
finally{
  if(browser)await browser.close().catch(()=>{});
  if(fingerprint(dir).fingerprint!==frozen.fingerprint)report.criteria=rubric.criteria.map(c=>emptyCriterion(c,'blocked','评分期间候选源码发生变化'));
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(report,null,2)+'\n');
  process.exitCode=report.criteria.some(c=>c.status==='blocked')?2:report.criteria.some(c=>c.status==='failed')?1:0;
}
